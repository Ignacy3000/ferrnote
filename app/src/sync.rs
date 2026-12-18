//! Logowanie przez Google (OAuth 2.0 + PKCE, przekierowanie na 127.0.0.1)
//! i synchronizacja danych w ukrytym folderze aplikacji na Google Drive (zakres drive.appdata).

use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, Manager};

use crate::model::SyncDoc;
use crate::AppState;

const SYNC_FILE: &str = "ferrnote-sync.json";
const SCOPES: &str = "openid email https://www.googleapis.com/auth/drive.appdata";

#[derive(Serialize, Deserialize, Clone, Default)]
struct Auth {
    refresh_token: String,
    #[serde(default)]
    access_token: String,
    #[serde(default)]
    expires_at: i64,
    #[serde(default)]
    email: String,
}

#[derive(Deserialize, Clone, Default)]
struct ClientCfg {
    client_id: String,
    #[serde(default)]
    client_secret: String,
}

#[derive(Serialize, Clone, Default)]
pub struct SyncStatus {
    pub configured: bool,
    pub logged_in: bool,
    pub email: String,
    pub last_sync: String,
    pub error: String,
    pub syncing: bool,
}

pub struct Sync {
    dir: PathBuf,
    auth: Mutex<Option<Auth>>,
    status: Mutex<SyncStatus>,
    running: Mutex<()>,
    due_at: AtomicI64,
    last_ok: AtomicI64,
    busy: AtomicBool,
}

fn now_s() -> i64 {
    chrono::Utc::now().timestamp()
}

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(10))
        .timeout_read(Duration::from_secs(30))
        .user_agent("Ferrnote/1.0")
        .build()
}

fn err_text(e: ureq::Error) -> String {
    match e {
        ureq::Error::Status(code, resp) => {
            let body = resp.into_string().unwrap_or_default();
            format!("Google: błąd {code} {}", body.chars().take(200).collect::<String>())
        }
        ureq::Error::Transport(t) => format!("Brak połączenia: {t}"),
    }
}

fn enc(s: &str) -> String {
    let mut o = String::new();
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => o.push(b as char),
            _ => o.push_str(&format!("%{b:02X}")),
        }
    }
    o
}

fn dec(s: &str) -> String {
    let b = s.as_bytes();
    let hex = |c: u8| (c as char).to_digit(16).map(|d| d as u8);
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b'+' => out.push(b' '),
            b'%' if i + 2 < b.len() => match (hex(b[i + 1]), hex(b[i + 2])) {
                (Some(h), Some(l)) => {
                    out.push(h * 16 + l);
                    i += 2;
                }
                _ => out.push(b'%'),
            },
            c => out.push(c),
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn random_token(n: usize) -> String {
    let mut buf = vec![0u8; n];
    getrandom::getrandom(&mut buf).expect("rng");
    URL_SAFE_NO_PAD.encode(buf)
}

impl Sync {
    pub fn new(dir: PathBuf) -> Self {
        let auth: Option<Auth> = fs::read_to_string(dir.join("google.json")).ok().and_then(|s| serde_json::from_str(&s).ok());
        let s = Self {
            dir,
            auth: Mutex::new(auth),
            status: Mutex::new(SyncStatus::default()),
            running: Mutex::new(()),
            due_at: AtomicI64::new(0),
            last_ok: AtomicI64::new(0),
            busy: AtomicBool::new(false),
        };
        s.refresh_status();
        s
    }

    /// Klucz klienta OAuth: wbudowany przy kompilacji (GitHub Actions) albo z pliku google_client.json w folderze danych.
    fn client(&self) -> Option<ClientCfg> {
        if let Ok(s) = fs::read_to_string(self.dir.join("google_client.json")) {
            if let Ok(c) = serde_json::from_str::<ClientCfg>(&s) {
                if !c.client_id.is_empty() {
                    return Some(c);
                }
            }
        }
        let id = option_env!("FERRNOTE_GOOGLE_CLIENT_ID").unwrap_or("");
        if id.is_empty() {
            return None;
        }
        Some(ClientCfg { client_id: id.into(), client_secret: option_env!("FERRNOTE_GOOGLE_CLIENT_SECRET").unwrap_or("").into() })
    }

    fn refresh_status(&self) {
        let auth = self.auth.lock().unwrap();
        let mut st = self.status.lock().unwrap();
        st.configured = self.client().is_some();
        st.logged_in = auth.is_some();
        st.email = auth.as_ref().map(|a| a.email.clone()).unwrap_or_default();
        st.syncing = self.busy.load(Ordering::Relaxed);
    }

    pub fn status(&self) -> SyncStatus {
        self.refresh_status();
        self.status.lock().unwrap().clone()
    }

    fn save_auth(&self, a: &Auth) {
        let _ = fs::write(self.dir.join("google.json"), serde_json::to_string_pretty(a).unwrap_or_default());
        *self.auth.lock().unwrap() = Some(a.clone());
    }

    pub fn logout(&self) {
        if let Some(a) = self.auth.lock().unwrap().take() {
            let _ = agent().post("https://oauth2.googleapis.com/revoke").send_form(&[("token", a.refresh_token.as_str())]);
        }
        let _ = fs::remove_file(self.dir.join("google.json"));
        let mut st = self.status.lock().unwrap();
        st.last_sync.clear();
        st.error.clear();
    }

    /// Zaznacz, że dane się zmieniły – synchronizacja ruszy za kilka sekund.
    pub fn mark_dirty(&self) {
        self.due_at.store(now_s() + 4, Ordering::Relaxed);
    }

    /// Pełne logowanie: otwiera przeglądarkę i czeka na powrót z Google.
    pub fn login(&self, open: impl FnOnce(&str) -> Result<(), String>) -> Result<String, String> {
        let c = self.client().ok_or("Ta wersja nie ma skonfigurowanego klucza Google")?;
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        let redirect = format!("http://127.0.0.1:{port}");
        let verifier = random_token(48);
        let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
        let state = random_token(16);
        let url = format!(
            "https://accounts.google.com/o/oauth2/v2/auth?client_id={}&redirect_uri={}&response_type=code&scope={}&code_challenge={}&code_challenge_method=S256&state={}&access_type=offline&prompt=consent",
            enc(&c.client_id),
            enc(&redirect),
            enc(SCOPES),
            challenge,
            state
        );
        open(&url)?;

        listener.set_nonblocking(true).map_err(|e| e.to_string())?;
        let deadline = Instant::now() + Duration::from_secs(300);
        let code = loop {
            if Instant::now() > deadline {
                return Err("Przekroczono czas logowania".into());
            }
            match listener.accept() {
                Ok((mut sock, _)) => {
                    let _ = sock.set_nonblocking(false);
                    let _ = sock.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buf = [0u8; 8192];
                    let n = sock.read(&mut buf).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]).to_string();
                    let path = req.split_whitespace().nth(1).unwrap_or("").to_string();
                    let query = path.split_once('?').map(|x| x.1).unwrap_or("");
                    let mut code = None;
                    let mut got_state = String::new();
                    let mut error = None;
                    for kv in query.split('&') {
                        if let Some((k, v)) = kv.split_once('=') {
                            match k {
                                "code" => code = Some(dec(v)),
                                "state" => got_state = dec(v),
                                "error" => error = Some(dec(v)),
                                _ => {}
                            }
                        }
                    }
                    if code.is_none() && error.is_none() {
                        // np. /favicon.ico
                        let _ = sock.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                        continue;
                    }
                    let ok = code.is_some() && got_state == state;
                    let _ = sock.write_all(done_page(ok).as_bytes());
                    let _ = sock.flush();
                    if let Some(e) = error {
                        return Err(format!("Logowanie anulowane ({e})"));
                    }
                    if !ok {
                        return Err("Niepoprawna odpowiedź logowania".into());
                    }
                    break code.unwrap();
                }
                Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => std::thread::sleep(Duration::from_millis(150)),
                Err(e) => return Err(e.to_string()),
            }
        };

        let mut form = vec![
            ("code", code.as_str()),
            ("client_id", c.client_id.as_str()),
            ("redirect_uri", redirect.as_str()),
            ("grant_type", "authorization_code"),
            ("code_verifier", verifier.as_str()),
        ];
        if !c.client_secret.is_empty() {
            form.push(("client_secret", c.client_secret.as_str()));
        }
        let v: serde_json::Value = agent()
            .post("https://oauth2.googleapis.com/token")
            .send_form(&form)
            .map_err(err_text)?
            .into_json()
            .map_err(|e| e.to_string())?;
        let refresh = v["refresh_token"].as_str().ok_or("Google nie zwrócił tokenu odświeżania")?.to_string();
        let email = v["id_token"].as_str().and_then(email_from_id_token).unwrap_or_default();
        let a = Auth {
            refresh_token: refresh,
            access_token: v["access_token"].as_str().unwrap_or("").into(),
            expires_at: now_s() + v["expires_in"].as_i64().unwrap_or(3600) - 60,
            email: email.clone(),
        };
        self.save_auth(&a);
        self.status.lock().unwrap().error.clear();
        Ok(email)
    }

    fn token(&self) -> Result<String, String> {
        let mut a = self.auth.lock().unwrap().clone().ok_or("Nie zalogowano")?;
        if !a.access_token.is_empty() && a.expires_at > now_s() {
            return Ok(a.access_token);
        }
        let c = self.client().ok_or("Brak klucza Google")?;
        let mut form = vec![("refresh_token", a.refresh_token.as_str()), ("client_id", c.client_id.as_str()), ("grant_type", "refresh_token")];
        if !c.client_secret.is_empty() {
            form.push(("client_secret", c.client_secret.as_str()));
        }
        let res = agent().post("https://oauth2.googleapis.com/token").send_form(&form);
        let v: serde_json::Value = match res {
            Ok(r) => r.into_json().map_err(|e| e.to_string())?,
            Err(ureq::Error::Status(400 | 401, _)) => {
                // token cofnięty – trzeba zalogować się ponownie
                self.logout();
                return Err("Sesja Google wygasła – zaloguj się ponownie".into());
            }
            Err(e) => return Err(err_text(e)),
        };
        a.access_token = v["access_token"].as_str().unwrap_or("").into();
        a.expires_at = now_s() + v["expires_in"].as_i64().unwrap_or(3600) - 60;
        self.save_auth(&a);
        Ok(a.access_token)
    }

    fn find_file(&self, tok: &str) -> Result<Option<String>, String> {
        let q = enc(&format!("name='{SYNC_FILE}'"));
        let v: serde_json::Value = agent()
            .get(&format!("https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q={q}&fields=files(id)"))
            .set("Authorization", &format!("Bearer {tok}"))
            .call()
            .map_err(err_text)?
            .into_json()
            .map_err(|e| e.to_string())?;
        Ok(v["files"].as_array().and_then(|f| f.first()).and_then(|f| f["id"].as_str()).map(String::from))
    }

    fn download(&self, tok: &str, id: &str) -> Result<SyncDoc, String> {
        let body = agent()
            .get(&format!("https://www.googleapis.com/drive/v3/files/{id}?alt=media"))
            .set("Authorization", &format!("Bearer {tok}"))
            .call()
            .map_err(err_text)?
            .into_string()
            .map_err(|e| e.to_string())?;
        serde_json::from_str(&body).map_err(|e| format!("Uszkodzony plik synchronizacji: {e}"))
    }

    fn upload(&self, tok: &str, id: Option<&str>, doc: &SyncDoc) -> Result<(), String> {
        let json = serde_json::to_string(doc).map_err(|e| e.to_string())?;
        match id {
            Some(id) => {
                agent()
                    .request("PATCH", &format!("https://www.googleapis.com/upload/drive/v3/files/{id}?uploadType=media"))
                    .set("Authorization", &format!("Bearer {tok}"))
                    .set("Content-Type", "application/json")
                    .send_string(&json)
                    .map_err(err_text)?;
            }
            None => {
                let boundary = format!("ferrnote{}", random_token(8).replace(['-', '_'], "x"));
                let body = format!(
                    "--{b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{{\"name\":\"{SYNC_FILE}\",\"parents\":[\"appDataFolder\"]}}\r\n--{b}\r\nContent-Type: application/json\r\n\r\n{json}\r\n--{b}--",
                    b = boundary
                );
                agent()
                    .post("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart")
                    .set("Authorization", &format!("Bearer {tok}"))
                    .set("Content-Type", &format!("multipart/related; boundary={boundary}"))
                    .send_string(&body)
                    .map_err(err_text)?;
            }
        }
        Ok(())
    }

    /// Pobierz → scal → wyślij. Zwraca true, jeśli zmieniły się dane lokalne.
    pub fn sync_now(&self, app: &AppHandle) -> Result<bool, String> {
        if self.auth.lock().unwrap().is_none() {
            return Err("Nie zalogowano".into());
        }
        let _guard = self.running.lock().unwrap();
        self.busy.store(true, Ordering::Relaxed);
        let _ = app.emit("sync-status", ());
        let res = (|| -> Result<bool, String> {
            let tok = self.token()?;
            let id = self.find_file(&tok)?;
            let remote = match &id {
                Some(id) => Some(self.download(&tok, id)?),
                None => None,
            };
            let st = app.state::<AppState>();
            let (changed, local) = {
                let mut db = st.db.lock().unwrap();
                let before = db.to_sync();
                if let Some(r) = &remote {
                    db.merge(r, crate::now_naive());
                }
                let after = db.to_sync();
                let changed = before != after;
                if changed {
                    st.save(&db)?;
                }
                (changed, after)
            };
            if remote.as_ref() != Some(&local) {
                self.upload(&tok, id.as_deref(), &local)?;
            }
            Ok(changed)
        })();
        self.busy.store(false, Ordering::Relaxed);
        {
            let mut s = self.status.lock().unwrap();
            match &res {
                Ok(_) => {
                    s.error.clear();
                    s.last_sync = chrono::Local::now().format("%H:%M").to_string();
                    self.last_ok.store(now_s(), Ordering::Relaxed);
                }
                Err(e) => s.error = e.clone(),
            }
        }
        if let Ok(true) = res {
            crate::after_data_change(app, false);
        }
        let _ = app.emit("sync-status", ());
        res
    }
}

/// Wątek w tle: synchronizacja po zmianach (z opóźnieniem) i co 5 minut.
pub fn spawn_worker(app: AppHandle) {
    std::thread::Builder::new()
        .name("ferrnote-sync".into())
        .spawn(move || {
            // pierwsza synchronizacja zaraz po starcie
            app.state::<Sync>().due_at.store(now_s() + 2, Ordering::Relaxed);
            let mut fails = 0u32;
            loop {
                std::thread::sleep(Duration::from_secs(1));
                let s = app.state::<Sync>();
                if s.auth.lock().unwrap().is_none() {
                    continue;
                }
                let now = now_s();
                let due = s.due_at.load(Ordering::Relaxed);
                let backoff = 300i64.max(60 * 2i64.pow(fails.min(5)));
                let periodic = now - s.last_ok.load(Ordering::Relaxed) >= backoff;
                if (due != 0 && now >= due) || periodic {
                    s.due_at.store(0, Ordering::Relaxed);
                    match s.sync_now(&app) {
                        Ok(_) => fails = 0,
                        Err(_) => {
                            fails += 1;
                            s.last_ok.store(now, Ordering::Relaxed);
                        }
                    }
                }
            }
        })
        .expect("sync thread");
}

fn email_from_id_token(t: &str) -> Option<String> {
    let payload = t.split('.').nth(1)?;
    let bytes = URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?;
    let v: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    v["email"].as_str().map(String::from)
}

fn done_page(ok: bool) -> String {
    let (title, text) = if ok {
        ("Zalogowano ✦", "Możesz wrócić do Ferrnote. Twoje notatki zaczną się synchronizować.")
    } else {
        ("Coś poszło nie tak", "Wróć do Ferrnote i spróbuj zalogować się jeszcze raz.")
    };
    let html = format!(
        r#"<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ferrnote</title>
<style>body{{margin:0;height:100vh;display:grid;place-items:center;background:#0e0812;color:#f6ecf8;font:16px "Segoe UI",system-ui,sans-serif}}
.c{{text-align:center;padding:40px 46px;border-radius:24px;background:rgba(34,18,42,.8);border:1px solid rgba(230,180,255,.16);box-shadow:0 30px 80px -30px #e11d48}}
h1{{margin:0 0 10px;font-size:28px;background:linear-gradient(120deg,#a78bfa,#ff4d79);-webkit-background-clip:text;background-clip:text;color:transparent}}p{{color:#a991b3;margin:0}}</style></head>
<body><div class="c"><h1>{title}</h1><p>{text}</p></div></body></html>"#
    );
    format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        html.len(),
        html
    )
}

#[cfg(test)]
mod tests {
    #[test]
    fn url_codec() {
        assert_eq!(super::dec("4%2F0Ab_x%20y+z"), "4/0Ab_x y z");
        assert_eq!(super::enc("a b/c"), "a%20b%2Fc");
    }
}
