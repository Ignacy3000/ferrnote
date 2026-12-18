#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Ferrnote Launcher: sprawdza aktualizacje, pobiera nową wersję i uruchamia aplikację.
//!
//! Konfiguracja: plik `launcher.json` obok launchera:
//! { "update_url": "https://github.com/<ty>/<repo>/releases/latest/download/latest.json" }
//!
//! Manifest `latest.json`:
//! { "version": "1.0.1", "url": "https://.../Ferrnote.exe", "sha256": "<hex>", "notes": "co nowego" }

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Manager, State};

const APP_EXE: &str = "Ferrnote.exe";

#[derive(Serialize, Clone, Default)]
struct Status {
    /// check | download | launch | done | error
    stage: String,
    text: String,
    detail: String,
    progress: Option<f64>,
    version: String,
}

struct Shared(Mutex<Status>);

#[derive(Deserialize, Default)]
struct Config {
    #[serde(default)]
    update_url: String,
}

#[derive(Deserialize)]
struct Manifest {
    version: String,
    url: String,
    #[serde(default)]
    sha256: String,
    #[serde(default)]
    notes: String,
}

fn set(app: &AppHandle, stage: &str, text: &str, detail: &str, progress: Option<f64>) {
    let st = app.state::<Shared>();
    let mut s = st.0.lock().unwrap();
    s.stage = stage.into();
    s.text = text.into();
    s.detail = detail.into();
    s.progress = progress;
}

fn base_dir() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf))
        .unwrap_or_else(|| PathBuf::from("."))
}

fn parse_ver(v: &str) -> Vec<u64> {
    v.trim()
        .trim_start_matches('v')
        .split(|c| c == '.' || c == '-')
        .map(|p| p.parse().unwrap_or(0))
        .collect()
}

fn newer(remote: &str, local: &str) -> bool {
    let (mut a, mut b) = (parse_ver(remote), parse_ver(local));
    let n = a.len().max(b.len());
    a.resize(n, 0);
    b.resize(n, 0);
    a > b
}

fn agent() -> Result<ureq::Agent, String> {
    let tls = native_tls::TlsConnector::new().map_err(|e| e.to_string())?;
    Ok(ureq::AgentBuilder::new()
        .tls_connector(Arc::new(tls))
        .timeout_connect(Duration::from_secs(6))
        .timeout_read(Duration::from_secs(20))
        .user_agent("FerrnoteLauncher/1.0")
        .build())
}

fn fetch_manifest(url: &str) -> Result<Manifest, String> {
    let resp = agent()?.get(url).call().map_err(|e| e.to_string())?;
    let body = resp.into_string().map_err(|e| e.to_string())?;
    // PowerShell lubi dopisywać BOM na początku pliku
    serde_json::from_str::<Manifest>(body.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())
}

fn download(app: &AppHandle, m: &Manifest, dest: &Path) -> Result<(), String> {
    let resp = agent()?.get(&m.url).call().map_err(|e| e.to_string())?;
    let total: Option<u64> = resp.header("Content-Length").and_then(|v| v.parse().ok());
    let mut reader = resp.into_reader();
    let mut out = Vec::with_capacity(total.unwrap_or(8 << 20) as usize);
    let mut buf = vec![0u8; 64 * 1024];
    let mut hasher = Sha256::new();
    let mut last = Instant::now();
    loop {
        let n = reader.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
        out.extend_from_slice(&buf[..n]);
        if last.elapsed() > Duration::from_millis(80) {
            last = Instant::now();
            let mb = out.len() as f64 / 1_048_576.0;
            let (p, d) = match total {
                Some(t) if t > 0 => (Some(out.len() as f64 / t as f64), format!("{mb:.1} / {:.1} MB", t as f64 / 1_048_576.0)),
                _ => (None, format!("{mb:.1} MB")),
            };
            set(app, "download", &format!("Pobieram wersję {}", m.version), &d, p);
        }
    }
    let digest: String = hasher.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if !m.sha256.is_empty() && !m.sha256.eq_ignore_ascii_case(&digest) {
        return Err("Suma kontrolna się nie zgadza – pominięto aktualizację".into());
    }
    fs::write(dest, &out).map_err(|e| e.to_string())?;
    Ok(())
}

fn install(dir: &Path, new_file: &Path, version: &str) -> Result<(), String> {
    let exe = dir.join(APP_EXE);
    let old = dir.join("Ferrnote.old.exe");
    let _ = fs::remove_file(&old);
    if exe.exists() {
        // Windows pozwala zmienić nazwę działającego pliku exe.
        fs::rename(&exe, &old).map_err(|e| e.to_string())?;
    }
    if let Err(e) = fs::rename(new_file, &exe) {
        let _ = fs::rename(&old, &exe);
        return Err(e.to_string());
    }
    let _ = fs::write(dir.join("version.txt"), version);
    Ok(())
}

fn run(app: AppHandle) {
    let dir = base_dir();
    let _ = fs::remove_file(dir.join("Ferrnote.old.exe"));
    let local = fs::read_to_string(dir.join("version.txt")).unwrap_or_else(|_| "0.0.0".into()).trim().to_string();
    {
        let st = app.state::<Shared>();
        st.0.lock().unwrap().version = local.clone();
    }
    let cfg: Config = fs::read_to_string(dir.join("launcher.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();

    thread::sleep(Duration::from_millis(900));
    let exe = dir.join(APP_EXE);
    let mut msg = String::from("Uruchamiam Ferrnote");
    let mut detail = String::new();

    if !cfg.update_url.trim().is_empty() {
        set(&app, "check", "Szukam aktualizacji", "", None);
        match fetch_manifest(cfg.update_url.trim()) {
            Ok(m) if newer(&m.version, &local) || !exe.exists() => {
                set(&app, "download", &format!("Pobieram wersję {}", m.version), "", Some(0.0));
                let tmp = dir.join("Ferrnote.download");
                match download(&app, &m, &tmp).and_then(|_| install(&dir, &tmp, &m.version)) {
                    Ok(()) => {
                        msg = format!("Zaktualizowano do {}", m.version);
                        detail = m.notes.clone();
                        let st = app.state::<Shared>();
                        st.0.lock().unwrap().version = m.version.clone();
                    }
                    Err(e) => {
                        let _ = fs::remove_file(&tmp);
                        detail = e;
                    }
                }
            }
            Ok(_) => detail = "Masz najnowszą wersję".into(),
            Err(_) => detail = "Brak połączenia – pomijam aktualizację".into(),
        }
        set(&app, "launch", &msg, &detail, Some(1.0));
        thread::sleep(Duration::from_millis(if detail.is_empty() { 500 } else { 1100 }));
    } else {
        thread::sleep(Duration::from_millis(400));
    }

    if !exe.exists() {
        set(&app, "error", "Nie znaleziono Ferrnote.exe", "Zainstaluj aplikację ponownie.", None);
        return;
    }
    set(&app, "launch", &msg, &detail, Some(1.0));
    let mut cmd = Command::new(&exe);
    cmd.current_dir(&dir);
    if hidden() {
        cmd.arg("--hidden");
    }
    if let Err(e) = cmd.spawn() {
        set(&app, "error", "Nie udało się uruchomić", &e.to_string(), None);
        return;
    }
    thread::sleep(Duration::from_millis(500));
    set(&app, "done", &msg, &detail, Some(1.0));
    thread::sleep(Duration::from_millis(520));
    app.exit(0);
}

fn hidden() -> bool {
    std::env::args().any(|a| a == "--hidden")
}

#[tauri::command]
fn status(st: State<'_, Shared>) -> Status {
    st.0.lock().unwrap().clone()
}

#[tauri::command]
fn close(app: AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        .manage(Shared(Mutex::new(Status {
            stage: "check".into(),
            text: "Przygotowuję".into(),
            ..Default::default()
        })))
        .setup(|app| {
            // autostart z Windowsem: bez ekranu powitalnego, tylko cicha aktualizacja
            if hidden() {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            let h = app.handle().clone();
            thread::spawn(move || run(h));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![status, close])
        .run(tauri::generate_context!())
        .expect("launcher");
}

#[cfg(test)]
mod tests {
    #[test]
    fn versions() {
        assert!(super::newer("1.0.1", "1.0.0"));
        assert!(super::newer("1.1", "1.0.9"));
        assert!(!super::newer("1.0.0", "1.0.0"));
        assert!(super::newer("v2.0.0", "1.9.9"));
    }
}
