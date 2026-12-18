//! Librus Synergia (nieoficjalnie): logowanie loginem i hasłem ucznia, pobieranie
//! sprawdzianów/kartkówek (terminarz), zadań domowych i planu lekcji.
//! Hasło zostaje na urządzeniu, w folderze konta (librus.json) – nie trafia do chmury.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use chrono::{Datelike, Duration as CDuration, NaiveDate};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};

use crate::model::{School, SchoolItem, SchoolLesson};
use crate::AppState;

const AUTH_START: &str = "https://api.librus.pl/OAuth/Authorization?client_id=46&response_type=code&scope=mydata";
const AUTH_LOGIN: &str = "https://api.librus.pl/OAuth/Authorization?client_id=46";
const AUTH_GRANT: &str = "https://api.librus.pl/OAuth/Authorization/Grant?client_id=46";
const API: &str = "https://synergia.librus.pl/gateway/api/2.0/";
const UA: &str = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

#[derive(Serialize, Deserialize, Clone, Default)]
struct Creds {
    login: String,
    password: String,
}

#[derive(Serialize, Clone, Default)]
pub struct LibrusStatus {
    pub connected: bool,
    pub login: String,
    pub updated: String,
    pub error: String,
    pub busy: bool,
}

pub struct Librus {
    dir: Mutex<PathBuf>,
    creds: Mutex<Option<Creds>>,
    error: Mutex<String>,
    busy: AtomicBool,
    last_try: AtomicI64,
}

fn now_s() -> i64 {
    chrono::Utc::now().timestamp()
}

fn read_creds(dir: &Path) -> Option<Creds> {
    fs::read_to_string(dir.join("librus.json")).ok().and_then(|s| serde_json::from_str(&s).ok())
}

impl Librus {
    pub fn new(dir: PathBuf) -> Self {
        let creds = read_creds(&dir);
        Self { dir: Mutex::new(dir), creds: Mutex::new(creds), error: Mutex::new(String::new()), busy: AtomicBool::new(false), last_try: AtomicI64::new(0) }
    }

    /// Przełączenie konta – Librus każdego konta jest osobny.
    pub fn set_dir(&self, dir: PathBuf) {
        *self.creds.lock().unwrap() = read_creds(&dir);
        *self.dir.lock().unwrap() = dir;
        self.error.lock().unwrap().clear();
        self.last_try.store(0, Ordering::Relaxed);
    }

    pub fn status(&self, school: &School) -> LibrusStatus {
        let c = self.creds.lock().unwrap();
        LibrusStatus {
            connected: c.is_some(),
            login: c.as_ref().map(|c| c.login.clone()).unwrap_or_default(),
            updated: school.updated.clone(),
            error: self.error.lock().unwrap().clone(),
            busy: self.busy.load(Ordering::Relaxed),
        }
    }

    pub fn connected(&self) -> bool {
        self.creds.lock().unwrap().is_some()
    }

    pub fn connect(&self, app: &AppHandle, login: String, password: String) -> Result<(), String> {
        let c = Creds { login: login.trim().to_string(), password };
        if c.login.is_empty() || c.password.is_empty() {
            return Err("Podaj login i hasło do Librusa".into());
        }
        let school = fetch(&c.login, &c.password, chrono::Local::now().date_naive())?;
        let dir = self.dir.lock().unwrap().clone();
        fs::write(dir.join("librus.json"), serde_json::to_string(&c).unwrap_or_default()).map_err(|e| e.to_string())?;
        *self.creds.lock().unwrap() = Some(c);
        self.error.lock().unwrap().clear();
        store(app, school);
        Ok(())
    }

    pub fn disconnect(&self, app: &AppHandle) {
        let dir = self.dir.lock().unwrap().clone();
        let _ = fs::remove_file(dir.join("librus.json"));
        *self.creds.lock().unwrap() = None;
        self.error.lock().unwrap().clear();
        store(app, School::default());
    }

    pub fn refresh(&self, app: &AppHandle) -> Result<(), String> {
        let Some(c) = self.creds.lock().unwrap().clone() else { return Err("Librus nie jest połączony".into()) };
        if self.busy.swap(true, Ordering::Relaxed) {
            return Ok(());
        }
        let _ = app.emit("librus-status", ());
        self.last_try.store(now_s(), Ordering::Relaxed);
        let res = fetch(&c.login, &c.password, chrono::Local::now().date_naive());
        self.busy.store(false, Ordering::Relaxed);
        let out = match res {
            Ok(school) => {
                self.error.lock().unwrap().clear();
                store(app, school);
                Ok(())
            }
            Err(e) => {
                *self.error.lock().unwrap() = e.clone();
                Err(e)
            }
        };
        let _ = app.emit("librus-status", ());
        out
    }
}

fn store(app: &AppHandle, school: School) {
    let st = app.state::<AppState>();
    {
        let mut db = st.db.lock().unwrap();
        db.school = school;
        let _ = st.save(&db);
    }
    crate::after_data_change(app, false);
}

/// W tle: odświeżaj co 3 godziny (po starcie – po kilku sekundach).
pub fn spawn_worker(app: AppHandle) {
    std::thread::Builder::new()
        .name("ferrnote-librus".into())
        .spawn(move || {
            std::thread::sleep(Duration::from_secs(8));
            loop {
                let l = app.state::<Librus>();
                if l.connected() && now_s() - l.last_try.load(Ordering::Relaxed) >= 3 * 3600 {
                    let _ = l.refresh(&app);
                }
                std::thread::sleep(Duration::from_secs(60));
            }
        })
        .expect("librus thread");
}

// ───────────────────────── protokół ─────────────────────────

fn agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .redirects(10)
        .timeout_connect(Duration::from_secs(10))
        .timeout_read(Duration::from_secs(30))
        .user_agent(UA)
        .build()
}

fn status_err(e: ureq::Error) -> String {
    match e {
        ureq::Error::Status(code, r) => {
            let body = r.into_string().unwrap_or_default();
            // logowanie zwraca JSON z listą błędów
            if let Ok(v) = serde_json::from_str::<Value>(&body) {
                if let Some(m) = v["errors"].as_array().and_then(|a| a.first()).and_then(|e| e["message"].as_str()) {
                    return format!("Librus: {m}");
                }
            }
            match code {
                401 | 403 => "Librus: zły login lub hasło".into(),
                429 => "Librus: za dużo prób, spróbuj za chwilę".into(),
                503 => "Librus jest chwilowo niedostępny".into(),
                _ => format!("Librus: błąd {code}"),
            }
        }
        ureq::Error::Transport(t) => format!("Brak połączenia z Librusem: {t}"),
    }
}

fn login(agent: &ureq::Agent, login: &str, pass: &str) -> Result<(), String> {
    agent.get(AUTH_START).call().map_err(status_err)?;
    agent
        .post(AUTH_LOGIN)
        .send_form(&[("action", "login"), ("login", login), ("pass", pass)])
        .map_err(status_err)?;
    agent.get(AUTH_GRANT).call().map_err(status_err)?;
    match agent.get(&format!("{API}Auth/TokenInfo/")).call() {
        Ok(_) => Ok(()),
        Err(ureq::Error::Status(..)) => Err("Librus: zły login lub hasło".into()),
        Err(e) => Err(status_err(e)),
    }
}

/// Zasób, którego szkoła nie udostępnia (403/404), jest po prostu pusty.
fn get(agent: &ureq::Agent, path: &str) -> Result<Value, String> {
    match agent.get(&format!("{API}{path}")).set("Content-Type", "application/json").call() {
        Ok(r) => r.into_json::<Value>().map_err(|e| e.to_string()),
        Err(ureq::Error::Status(403 | 404, _)) => Ok(Value::Null),
        Err(e) => Err(status_err(e)),
    }
}

fn names(v: &Value, key: &str) -> HashMap<i64, String> {
    v[key]
        .as_array()
        .map(|a| a.iter().filter_map(|x| Some((x["Id"].as_i64()?, x["Name"].as_str().unwrap_or("").trim().to_string()))).collect())
        .unwrap_or_default()
}

fn id_of(v: &Value, key: &str) -> Option<i64> {
    v[key]["Id"].as_i64()
}

fn clean(s: &str) -> String {
    s.replace("\r\n", "\n").replace('\r', "\n").trim().to_string()
}

pub fn fetch(user: &str, pass: &str, today: NaiveDate) -> Result<School, String> {
    let a = agent();
    login(&a, user, pass)?;
    let from = today - CDuration::days(1);
    let to = today + CDuration::days(90);
    let in_range = |d: &str| crate::model::parse_date(d).map_or(false, |d| d >= from && d <= to);

    let subjects = names(&get(&a, "Subjects")?, "Subjects");
    let categories = names(&get(&a, "HomeWorks/Categories")?, "Categories");
    let lessons_v = get(&a, "Lessons")?;
    let lesson_subject: HashMap<i64, i64> = lessons_v["Lessons"]
        .as_array()
        .map(|a| a.iter().filter_map(|x| Some((x["Id"].as_i64()?, id_of(x, "Subject")?))).collect())
        .unwrap_or_default();
    let subj = |id: Option<i64>| id.and_then(|i| subjects.get(&i).cloned()).unwrap_or_default();

    let mut items = Vec::new();

    // terminarz: sprawdziany, kartkówki, projekty…
    if let Some(arr) = get(&a, "HomeWorks")?["HomeWorks"].as_array() {
        for x in arr {
            let date = x["Date"].as_str().unwrap_or("").chars().take(10).collect::<String>();
            if !in_range(&date) {
                continue;
            }
            items.push(SchoolItem {
                id: format!("ex-{}", x["Id"].as_i64().unwrap_or(0)),
                kind: "exam".into(),
                date,
                time: x["TimeFrom"].as_str().unwrap_or("").chars().take(5).collect(),
                subject: subj(id_of(x, "Subject")),
                title: id_of(x, "Category").and_then(|i| categories.get(&i).cloned()).unwrap_or_default(),
                text: clean(x["Content"].as_str().unwrap_or("")),
            });
        }
    }

    // zadania domowe
    if let Some(arr) = get(&a, "HomeWorkAssignments")?["HomeWorkAssignments"].as_array() {
        for x in arr {
            let date = x["DueDate"].as_str().unwrap_or("").chars().take(10).collect::<String>();
            if !in_range(&date) {
                continue;
            }
            let sid = id_of(x, "Subject").or_else(|| id_of(x, "Lesson").and_then(|l| lesson_subject.get(&l).copied()));
            let id = x["Id"].as_i64().map(|i| i.to_string()).unwrap_or_else(|| format!("{date}-{}", items.len()));
            items.push(SchoolItem {
                id: format!("hw-{id}"),
                kind: "homework".into(),
                date,
                time: String::new(),
                subject: subj(sid),
                title: clean(x["Topic"].as_str().unwrap_or("")),
                text: clean(x["Text"].as_str().unwrap_or("")),
            });
        }
    }
    items.sort_by(|a, b| (&a.date, &a.time).cmp(&(&b.date, &b.time)));

    // plan lekcji: ten i następny tydzień
    let monday = today - CDuration::days(today.weekday().num_days_from_monday() as i64);
    let mut lessons = Vec::new();
    for week in [monday, monday + CDuration::days(7)] {
        let v = get(&a, &format!("Timetables?weekStart={}", week.format("%Y-%m-%d")))?;
        let Some(days) = v["Timetable"].as_object() else { continue };
        for (date, slots) in days {
            for slot in slots.as_array().into_iter().flatten() {
                for l in slot.as_array().into_iter().flatten() {
                    let (from, to) = (l["HourFrom"].as_str().unwrap_or(""), l["HourTo"].as_str().unwrap_or(""));
                    if from.is_empty() || to.is_empty() {
                        continue;
                    }
                    let t = &l["Teacher"];
                    lessons.push(SchoolLesson {
                        date: date.clone(),
                        no: l["LessonNo"].as_i64().or_else(|| l["LessonNo"].as_str().and_then(|s| s.parse().ok())).unwrap_or(0),
                        from: from.chars().take(5).collect(),
                        to: to.chars().take(5).collect(),
                        subject: l["Subject"]["Name"].as_str().unwrap_or("?").trim().to_string(),
                        teacher: format!("{} {}", t["FirstName"].as_str().unwrap_or(""), t["LastName"].as_str().unwrap_or("")).trim().to_string(),
                        substitution: l["IsSubstitutionClass"].as_bool().unwrap_or(false),
                        cancelled: l["IsCanceled"].as_bool().unwrap_or(false),
                    });
                }
            }
        }
    }
    lessons.sort_by(|a, b| (&a.date, &a.from).cmp(&(&b.date, &b.from)));

    Ok(School { updated: chrono::Local::now().format("%Y-%m-%d %H:%M").to_string(), items, lessons })
}
