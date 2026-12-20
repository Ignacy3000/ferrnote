//! Ferrnote – wspólny kod dla Windowsa i Androida.

#[cfg(desktop)]
mod audio;
mod librus;
pub mod model;
mod sync;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use chrono::Local;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;
#[cfg(mobile)]
use tauri_plugin_ferrnote_native::{AlarmItem as NativeAlarm, DayItem as NativeDay, NativeExt};
use tauri_plugin_opener::OpenerExt;

use librus::Librus;
use model::*;
use sync::Sync;

#[cfg(desktop)]
use audio::AudioCmd;
#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
#[cfg(desktop)]
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const VERSION: &str = env!("CARGO_PKG_VERSION");
#[cfg(windows)]
const APP_ID: &str = "pl.ferrnote.app";
#[allow(dead_code)]
const BUILTIN: &[&str] = &["krysztal", "poranek", "puls", "echo", "iskra"];

const BUILTIN_SOUNDS: &[(&str, &str, &[u8])] = &[
    ("krysztal", "Kryształ", include_bytes!("../sounds/krysztal.wav")),
    ("poranek", "Poranek", include_bytes!("../sounds/poranek.wav")),
    ("puls", "Puls", include_bytes!("../sounds/puls.wav")),
    ("echo", "Echo", include_bytes!("../sounds/echo.wav")),
    ("iskra", "Iskra", include_bytes!("../sounds/iskra.wav")),
];

#[derive(Serialize, Clone, Debug)]
pub struct AlarmItem {
    id: String,
    title: String,
    note: String,
    time: String,
    color: String,
}

pub struct AppState {
    pub db: Mutex<Db>,
    data_path: Mutex<PathBuf>,
    root: PathBuf,
    #[cfg(desktop)]
    school_check: Mutex<chrono::NaiveDateTime>,
    /// dzień, dla którego pokazano już powiadomienia o ważnych dniach
    #[cfg(desktop)]
    day_toast: Mutex<String>,
    sounds_dir: PathBuf,
    #[cfg(desktop)]
    audio: Mutex<std::sync::mpsc::Sender<AudioCmd>>,
    alarms: Mutex<Vec<AlarmItem>>,
}

#[derive(Serialize)]
struct Snapshot {
    db: Db,
    version: &'static str,
    now: String,
    platform: &'static str,
    account: Option<ProfileInfo>,
}

/// Konta zapamiętane na tym urządzeniu (profiles.json w głównym folderze danych).
#[derive(Serialize, serde::Deserialize, Clone, Default)]
struct Profiles {
    #[serde(default)]
    active: String,
    #[serde(default)]
    known: Vec<ProfileInfo>,
}

#[derive(Serialize, serde::Deserialize, Clone, Debug)]
pub struct ProfileInfo {
    id: String,
    provider: String,
    email: String,
    #[serde(default)]
    logged_in: bool,
    #[serde(default)]
    nick: String,
    /// miniaturka zdjęcia (data URL)
    #[serde(default)]
    thumb: String,
}

fn profiles_path(root: &Path) -> PathBuf {
    root.join("profiles.json")
}
/// profiles.json trzymamy w pamięci – snapshot jest wołany przy każdej akcji
static PROFILES: Mutex<Option<Profiles>> = Mutex::new(None);
fn read_profiles(root: &Path) -> Profiles {
    let mut c = PROFILES.lock().unwrap();
    if let Some(p) = c.as_ref() {
        return p.clone();
    }
    let p: Profiles = fs::read_to_string(profiles_path(root)).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default();
    *c = Some(p.clone());
    p
}
fn write_profiles(root: &Path, p: &Profiles) {
    let _ = fs::write(profiles_path(root), serde_json::to_string(p).unwrap_or_default());
    *PROFILES.lock().unwrap() = Some(p.clone());
}
fn profile_dir(root: &Path, id: &str) -> PathBuf {
    if id.is_empty() {
        root.to_path_buf()
    } else {
        root.join("accounts").join(id)
    }
}
fn profile_id(a: &sync::Auth) -> String {
    let raw = if a.provider == "email" { format!("e-{}", a.user_id) } else { format!("g-{}", a.email.to_lowercase()) };
    raw.chars().map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '.' { c } else { '_' }).collect()
}

static COUNTER: AtomicU32 = AtomicU32::new(0);
fn new_id() -> String {
    let ms = Local::now().timestamp_millis();
    format!("{:x}{:04x}", ms, COUNTER.fetch_add(1, Ordering::Relaxed) & 0xffff)
}

pub(crate) fn now_naive() -> chrono::NaiveDateTime {
    Local::now().naive_local()
}
fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

const PLATFORM: &str = if cfg!(target_os = "android") {
    "android"
} else if cfg!(windows) {
    "windows"
} else {
    "desktop"
};

impl AppState {
    pub(crate) fn save(&self, db: &Db) -> Result<(), String> {
        // bez wcięć: mniejszy plik i szybszy zapis (zdjęcie profilu, plan lekcji…)
        let json = serde_json::to_string(db).map_err(|e| e.to_string())?;
        let path = self.data_path.lock().unwrap().clone();
        let tmp = path.with_extension("json.tmp");
        fs::write(&tmp, json).map_err(|e| e.to_string())?;
        fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
        Ok(())
    }
    fn snapshot(&self) -> Snapshot {
        let p = read_profiles(&self.root);
        let account = p.known.iter().find(|k| k.id == p.active).cloned();
        Snapshot { db: self.db.lock().unwrap().clone(), version: VERSION, now: fmt_dt(now_naive()), platform: PLATFORM, account }
    }
    /// Plik dźwięku + fragment + głośność samego dźwięku.
    #[cfg(desktop)]
    fn sound_clip(&self, db: &Db, id: &str) -> Option<Clip> {
        let id = if id.is_empty() { db.settings.default_sound.as_str() } else { id };
        let s = db
            .sounds
            .iter()
            .find(|s| s.id == id)
            .or_else(|| db.sounds.iter().find(|s| s.id == db.settings.default_sound))
            .or_else(|| db.sounds.first())?;
        Some(Clip { path: self.sounds_dir.join(&s.file), start: s.start.max(0.0), end: s.end.max(0.0), gain: s.volume.clamp(0.0, 1.0) })
    }
    #[cfg(desktop)]
    fn play(&self, c: Clip, volume: f32, secs: u32, looped: bool) {
        let _ = self.audio.lock().unwrap().send(AudioCmd::Play { path: c.path, volume: volume * c.gain, secs, looped, start: c.start, end: c.end });
    }
    fn stop_audio(&self, app: &AppHandle) {
        #[cfg(desktop)]
        {
            let _ = app;
            let _ = self.audio.lock().unwrap().send(AudioCmd::Stop);
        }
        #[cfg(mobile)]
        app.native().stop_sound();
    }
}

/// Na Androidzie dzwonić mogą tylko wbudowane dźwięki.
#[allow(dead_code)]
#[cfg(desktop)]
struct Clip {
    path: PathBuf,
    start: f32,
    end: f32,
    gain: f32,
}

#[derive(Serialize)]
struct SoundWave {
    duration: f32,
    peaks: Vec<f32>,
}

#[cfg(mobile)]
fn sound_wave_of(_path: &Path, _buckets: usize) -> Option<SoundWave> {
    None
}

/// Dekoduje plik i liczy szczyty głośności w `buckets` przedziałach.
#[cfg(desktop)]
fn sound_wave_of(path: &Path, buckets: usize) -> Option<SoundWave> {
    use rodio::Source;
    let f = fs::File::open(path).ok()?;
    let dec = rodio::Decoder::new(std::io::BufReader::new(f)).ok()?;
    let ch = dec.channels().max(1) as usize;
    let rate = dec.sample_rate().max(1) as f32;
    // szczyty w blokach po 1024 próbki, potem zagęszczenie do `buckets`
    let mut blocks: Vec<f32> = Vec::new();
    let (mut n, mut mx, mut total) = (0usize, 0f32, 0usize);
    for smp in dec {
        let v = (smp as f32 / 32768.0).abs();
        if v > mx {
            mx = v;
        }
        n += 1;
        total += 1;
        if n == 1024 {
            blocks.push(mx);
            n = 0;
            mx = 0.0;
        }
    }
    if n > 0 {
        blocks.push(mx);
    }
    let duration = total as f32 / ch as f32 / rate;
    let buckets = buckets.max(1);
    let mut peaks = vec![0f32; buckets];
    if !blocks.is_empty() {
        for (i, b) in blocks.iter().enumerate() {
            let k = (i * buckets / blocks.len()).min(buckets - 1);
            if *b > peaks[k] {
                peaks[k] = *b;
            }
        }
    }
    Some(SoundWave { duration, peaks })
}

#[cfg(mobile)]
fn builtin_sound(db: &Db, id: &str) -> String {
    let id = if id.is_empty() { db.settings.default_sound.as_str() } else { id };
    if BUILTIN.contains(&id) {
        id.to_string()
    } else if BUILTIN.contains(&db.settings.default_sound.as_str()) {
        db.settings.default_sound.clone()
    } else {
        "krysztal".into()
    }
}

fn load_db(path: &Path) -> Db {
    match fs::read_to_string(path) {
        Ok(s) => serde_json::from_str(&s).unwrap_or_else(|_| {
            let _ = fs::copy(path, path.with_extension("json.broken"));
            Db::default()
        }),
        Err(_) => Db::default(),
    }
}

#[cfg(desktop)]
fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Po każdej zmianie danych: odśwież UI, zaplanuj synchronizację, na Androidzie przestaw budziki.
pub(crate) fn after_data_change(app: &AppHandle, local_edit: bool) {
    if local_edit {
        app.state::<Sync>().mark_dirty();
    } else {
        let _ = app.emit("db-changed", ());
    }
    #[cfg(mobile)]
    schedule_native(app);
}

/// Android: przekaż systemowi wszystkie dzwonki na najbliższe 45 dni (maks. 400).
#[cfg(mobile)]
fn schedule_native(app: &AppHandle) {
    let st = app.state::<AppState>();
    let (items, days, snooze, lang) = {
        let db = st.db.lock().unwrap();
        let now = now_naive();
        let today = now.date();
        let mut items: Vec<NativeAlarm> = Vec::new();
        for o in db.occurrences(today, today + chrono::Duration::days(45)) {
            if !o.enabled {
                continue;
            }
            let Some(r) = db.reminders.iter().find(|r| r.id == o.id) else { continue };
            let (Some(d), Some(t)) = (parse_date(&o.date), parse_time(&o.time)) else { continue };
            let at = d.and_time(t);
            if at <= now {
                continue;
            }
            let Some(local) = at.and_local_timezone(Local).earliest() else { continue };
            items.push(NativeAlarm {
                key: format!("{}@{}", r.id, fmt_dt(at)),
                id: r.id.clone(),
                title: r.label(),
                body: if r.note.trim().is_empty() { format!("{} {}", if db.settings.lang == "en" { "At" } else { "Godzina" }, r.time) } else { r.note.clone() },
                at_ms: local.timestamp_millis(),
                sound: builtin_sound(&db, &r.sound),
                ring: r.ring,
            });
            if items.len() >= 400 {
                break;
            }
        }
        for (at, key, title, body) in db.heads_up_alarms(now, now + chrono::Duration::days(45)) {
            let Some(local) = at.and_local_timezone(Local).earliest() else { continue };
            items.push(NativeAlarm { key, id: "soon".into(), title, body, at_ms: local.timestamp_millis(), sound: builtin_sound(&db, ""), ring: false });
            if items.len() >= 450 {
                break;
            }
        }
        for (at, key, title, body) in db.school_alarms(now, now + chrono::Duration::days(45)) {
            let Some(local) = at.and_local_timezone(Local).earliest() else { continue };
            items.push(NativeAlarm {
                key,
                id: "school".into(),
                title,
                body,
                at_ms: local.timestamp_millis(),
                sound: builtin_sound(&db, ""),
                ring: db.settings.school_ring,
            });
        }
        let days: Vec<NativeDay> = db
            .important_days(today, today + chrono::Duration::days(45))
            .into_iter()
            .filter_map(|(d, r)| {
                let start = d.and_hms_opt(0, 0, 5)?.and_local_timezone(Local).earliest()?;
                Some(NativeDay {
                    date: d.format(DATE_FMT).to_string(),
                    start_ms: start.timestamp_millis(),
                    id: r.id.clone(),
                    title: r.label(),
                    body: if r.note.trim().is_empty() { model::tr(&db.settings.lang, "Dziś ważny dzień – otwórz Ferrnote, żeby odhaczyć", "Important day today – open Ferrnote to tick it off") } else { r.note.clone() },
                })
            })
            .collect();
        (items, days, db.settings.snooze_minutes, db.settings.lang.clone())
    };
    let _ = app.native().schedule(items, days, snooze, lang);
}

// ───────────────────────── powiadomienia Windows ─────────────────────────

#[cfg(windows)]
fn register_aumid(icon: &Path) {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    let hk = RegKey::predef(HKEY_CURRENT_USER);
    if let Ok((k, _)) = hk.create_subkey(format!("Software\\Classes\\AppUserModelId\\{APP_ID}")) {
        let _ = k.set_value("DisplayName", &"Ferrnote");
        let _ = k.set_value("IconUri", &icon.to_string_lossy().to_string());
    }
}

#[cfg(windows)]
fn toast(title: &str, body: &str) {
    use tauri_winrt_notification::{Duration as TD, Toast};
    let _ = Toast::new(APP_ID).title(title).text1(body).sound(None).duration(TD::Short).show();
}

#[cfg(all(desktop, not(windows)))]
fn toast(_title: &str, _body: &str) {}

// ───────────────────────── dzwonek (komputer) ─────────────────────────

#[cfg(desktop)]
fn open_alarm_window(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("alarm") {
        let _ = w.show();
        let _ = w.set_focus();
        let _ = app.emit_to("alarm", "alarms-changed", ());
        return;
    }
    let (w, h) = (430.0, 340.0);
    let mut b = WebviewWindowBuilder::new(app, "alarm", WebviewUrl::App("alarm.html".into()))
        .title("Ferrnote – dzwonek")
        .inner_size(w, h)
        .resizable(false)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(false)
        .focused(true)
        .background_color(tauri::window::Color(14, 8, 18, 255));
    if let Ok(Some(m)) = app.primary_monitor() {
        let sf = m.scale_factor();
        let size = m.size().to_logical::<f64>(sf);
        let pos = m.position().to_logical::<f64>(sf);
        b = b.position(pos.x + size.width - w - 24.0, pos.y + size.height - h - 72.0);
    } else {
        b = b.center();
    }
    let _ = b.build();
}

#[cfg(desktop)]
fn fire(app: &AppHandle, r: &Reminder) {
    let st = app.state::<AppState>();
    let (path, vol, secs, notif, en) = {
        let db = st.db.lock().unwrap();
        (st.sound_clip(&db, &r.sound), r.volume.unwrap_or(db.settings.volume).clamp(0.0, 1.0), db.settings.ring_seconds, db.settings.notifications, db.settings.lang == "en")
    };
    let body = if r.note.trim().is_empty() { format!("{} {}", if en { "At" } else { "Godzina" }, r.time) } else { r.note.clone() };
    let label = r.label();
    if !r.ring {
        // ciche przypomnienie: tylko powiadomienie systemowe
        toast(&label, &body);
        let _ = app.emit("alarm-fired", r.id.clone());
        return;
    }
    {
        let mut a = st.alarms.lock().unwrap();
        a.retain(|x| x.id != r.id);
        a.push(AlarmItem { id: r.id.clone(), title: label.clone(), note: r.note.clone(), time: r.time.clone(), color: r.color.clone() });
    }
    if let Some(p) = path {
        st.play(p, vol, secs, true);
    }
    if notif {
        toast(&label, &body);
    }
    open_alarm_window(app);
    let _ = app.emit("alarm-fired", r.id.clone());
}

/// Komputer: budzi się na początku każdej minuty (godziny i drzemki mają dokładność do minuty),
/// zamiast co 5 s – mniej wybudzeń procesora, a dzwonek gra dokładnie o :00. (Android: AlarmManager.)
#[cfg(desktop)]
fn scheduler(app: AppHandle) {
    std::thread::Builder::new()
        .name("ferrnote-scheduler".into())
        .spawn(move || loop {
            let n = Local::now();
            let ms = chrono::Timelike::second(&n) as u64 * 1000 + n.timestamp_subsec_millis().min(999) as u64;
            // do następnej pełnej minuty (+150 ms zapasu)
            std::thread::sleep(Duration::from_millis(60_000 - ms.min(59_999) + 150));
            let now = now_naive();
            let st = app.state::<AppState>();
            let mut due: Vec<Reminder> = Vec::new();
            {
                let mut db = st.db.lock().unwrap();
                let mut changed = false;
                for r in db.reminders.iter_mut() {
                    if let Some(occ) = r.due(now) {
                        let snooze_fire = r.snoozed_until.as_deref().and_then(parse_dt).map_or(false, |s| s <= now);
                        if snooze_fire {
                            r.snoozed_until = None;
                        } else {
                            r.last_fired = Some(fmt_dt(occ));
                        }
                        changed = true;
                        due.push(r.clone());
                    }
                }
                if changed {
                    let _ = st.save(&db);
                }
            }
            // ważne dni: powiadomienie przy starcie i po zmianie daty
            {
                let today = now.date();
                let key = today.format(DATE_FMT).to_string();
                let mut shown = st.day_toast.lock().unwrap();
                if *shown != key {
                    *shown = key;
                    let (list, en): (Vec<(String, String)>, bool) = {
                        let db = st.db.lock().unwrap();
                        (db.important_days(today, today).into_iter().map(|(_, r)| (r.label(), r.note.clone())).collect(), db.settings.lang == "en")
                    };
                    for (title, note) in list {
                        let (pre, def) = if en { ("Today: ", "Important day – tick it off in Ferrnote") } else { ("Dziś: ", "Ważny dzień – odhacz go w Ferrnote") };
                        toast(&format!("{pre}{title}"), if note.trim().is_empty() { def } else { &note });
                    }
                }
            }
            let school: Vec<Reminder> = {
                let mut last = st.school_check.lock().unwrap();
                let db = st.db.lock().unwrap();
                let mut list = db.school_alarms(*last, now);
                list.extend(db.heads_up_alarms(*last, now).into_iter().map(|(a, k, t, b)| (a, k, t, b)));
                *last = now;
                list.into_iter()
                    .map(|(at, key, title, body)| Reminder {
                        id: key.clone(),
                        title,
                        note: body,
                        time: at.format("%H:%M").to_string(),
                        ring: db.settings.school_ring && !key_is_soon(&key),
                        ..Default::default()
                    })
                    .collect()
            };
            for r in due.iter().chain(school.iter()) {
                fire(&app, r);
            }
            if !due.is_empty() {
                let _ = app.emit("db-changed", ());
            }
        })
        .expect("scheduler thread");
}

#[cfg(desktop)]
fn remove_alarm(app: &AppHandle, id: &str) {
    let st = app.state::<AppState>();
    let empty = {
        let mut a = st.alarms.lock().unwrap();
        a.retain(|x| x.id != id);
        a.is_empty()
    };
    if empty {
        st.stop_audio(app);
        if let Some(w) = app.get_webview_window("alarm") {
            let _ = w.close();
        }
    } else {
        let _ = app.emit_to("alarm", "alarms-changed", ());
    }
}

// ───────────────────────── komendy: dane ─────────────────────────

#[tauri::command]
fn get_state(st: State<'_, AppState>) -> Snapshot {
    st.snapshot()
}

#[tauri::command]
fn set_day_note(app: AppHandle, st: State<'_, AppState>, date: String, text: String) -> Result<(), String> {
    if parse_date(&date).is_none() {
        return Err("Zła data".into());
    }
    {
        let mut db = st.db.lock().unwrap();
        if text.trim().is_empty() {
            db.days.remove(&date);
        } else {
            db.days.insert(date.clone(), text);
        }
        db.day_stamps.insert(date, now_ms());
        st.save(&db)?;
    }
    app.state::<Sync>().mark_dirty();
    Ok(())
}

#[tauri::command]
fn save_note(app: AppHandle, st: State<'_, AppState>, mut note: Note) -> Result<Snapshot, String> {
    let now = fmt_dt(now_naive());
    {
        let mut db = st.db.lock().unwrap();
        note.updated = now.clone();
        note.stamp = now_ms();
        if note.id.is_empty() {
            note.id = new_id();
            note.created = now;
            db.notes.push(note);
        } else if let Some(n) = db.notes.iter_mut().find(|n| n.id == note.id) {
            note.created = n.created.clone();
            *n = note;
        } else {
            note.created = now;
            db.notes.push(note);
        }
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

#[tauri::command]
fn delete_note(app: AppHandle, st: State<'_, AppState>, id: String) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        db.notes.retain(|n| n.id != id);
        db.deleted.insert(id, now_ms());
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

#[tauri::command]
fn save_reminder(app: AppHandle, st: State<'_, AppState>, mut reminder: Reminder) -> Result<Snapshot, String> {
    if reminder.title.trim().is_empty() {
        return Err("Podaj nazwę przypomnienia".into());
    }
    if reminder.start().is_none() || reminder.at().is_none() {
        return Err("Podaj poprawną datę i godzinę".into());
    }
    reminder.arm(now_naive());
    reminder.updated = now_ms();
    {
        let mut db = st.db.lock().unwrap();
        if reminder.id.is_empty() {
            reminder.id = new_id();
            db.reminders.push(reminder);
        } else if let Some(r) = db.reminders.iter_mut().find(|r| r.id == reminder.id) {
            *r = reminder;
        } else {
            db.reminders.push(reminder);
        }
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

#[tauri::command]
fn toggle_reminder(app: AppHandle, st: State<'_, AppState>, id: String, enabled: bool) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        if let Some(r) = db.reminders.iter_mut().find(|r| r.id == id) {
            r.enabled = enabled;
            r.updated = now_ms();
            if enabled {
                r.arm(now_naive());
            }
        }
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

#[tauri::command]
fn delete_reminder(app: AppHandle, st: State<'_, AppState>, id: String) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        db.reminders.retain(|r| r.id != id);
        db.deleted.insert(id, now_ms());
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

/// Odhacz ważny dzień – powiadomienia znikną do następnego razu (np. za rok).
#[tauri::command]
fn ack_day(app: AppHandle, st: State<'_, AppState>, id: String) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        let today = Local::now().format(DATE_FMT).to_string();
        if let Some(r) = db.reminders.iter_mut().find(|r| r.id == id) {
            r.ack = today;
            r.updated = now_ms();
        }
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

#[tauri::command]
fn occurrences(st: State<'_, AppState>, from: String, to: String) -> Result<Vec<Occurrence>, String> {
    let (Some(f), Some(t)) = (parse_date(&from), parse_date(&to)) else {
        return Err("Zła data".into());
    };
    Ok(st.db.lock().unwrap().occurrences(f, t))
}

#[tauri::command]
fn next_occurrences(st: State<'_, AppState>, limit: usize) -> Vec<(String, Occurrence)> {
    let now = now_naive();
    let db = st.db.lock().unwrap();
    let mut v: Vec<(String, Occurrence)> = db
        .reminders
        .iter()
        .filter(|r| r.enabled)
        .filter_map(|r| {
            let next = r.next_occurrence(now)?;
            Some((
                fmt_dt(next),
                Occurrence {
                    id: r.id.clone(),
                    title: r.title.clone(),
                    date: next.format(DATE_FMT).to_string(),
                    time: r.time.clone(),
                    color: r.color.clone(),
                    repeat: r.repeat,
                    enabled: r.enabled,
                },
            ))
        })
        .collect();
    v.sort_by(|a, b| a.0.cmp(&b.0));
    v.truncate(limit);
    v
}

// ───────────────────────── komendy: dźwięki i ustawienia ─────────────────────────

#[tauri::command]
async fn import_sound(app: AppHandle, st: State<'_, AppState>) -> Result<Option<Snapshot>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title(if st.db.lock().unwrap().settings.lang == "en" { "Choose a ringtone sound" } else { "Wybierz dźwięk dzwonka" })
        .add_filter(if st.db.lock().unwrap().settings.lang == "en" { "Sounds" } else { "Dźwięki" }, &["mp3", "wav", "ogg", "flac"])
        .blocking_pick_file();
    let Some(fp) = picked else { return Ok(None) };
    let src = fp.into_path().map_err(|e| e.to_string())?;
    let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("mp3").to_lowercase();
    let name = src.file_stem().and_then(|s| s.to_str()).unwrap_or("Mój dźwięk").to_string();
    let id = new_id();
    let file = format!("{id}.{ext}");
    fs::copy(&src, st.sounds_dir.join(&file)).map_err(|e| format!("Nie udało się skopiować: {e}"))?;
    {
        let mut db = st.db.lock().unwrap();
        let duration = sound_wave_of(&st.sounds_dir.join(&file), 1).map(|w| w.duration).unwrap_or(0.0);
        db.sounds.push(Sound { id, name, file, builtin: false, start: 0.0, end: 0.0, volume: 1.0, duration });
        st.save(&db)?;
    }
    Ok(Some(st.snapshot()))
}

#[tauri::command]
fn delete_sound(app: AppHandle, st: State<'_, AppState>, id: String) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        if let Some(pos) = db.sounds.iter().position(|s| s.id == id && !s.builtin) {
            let s = db.sounds.remove(pos);
            let _ = fs::remove_file(st.sounds_dir.join(&s.file));
            if db.settings.default_sound == id {
                db.settings.default_sound = "krysztal".into();
            }
        }
        st.save(&db)?;
    }
    after_data_change(&app, false);
    Ok(st.snapshot())
}

/// Odsłuch: opcjonalnie konkretny fragment i głośność (z edytora, przed zapisem).
#[tauri::command]
fn preview_sound(app: AppHandle, st: State<'_, AppState>, id: String, start: Option<f32>, end: Option<f32>, gain: Option<f32>, volume: Option<f32>) {
    #[cfg(desktop)]
    {
        let _ = &app;
        let (clip, vol) = {
            let db = st.db.lock().unwrap();
            (st.sound_clip(&db, &id), volume.unwrap_or(db.settings.volume).clamp(0.0, 1.0))
        };
        if let Some(mut c) = clip {
            if let Some(v) = start { c.start = v.max(0.0); }
            if let Some(v) = end { c.end = v.max(0.0); }
            if let Some(v) = gain { c.gain = v.clamp(0.0, 1.0); }
            // cały wybrany fragment, raz (bez fragmentu: cały utwór, maks. 15 min)
            let len = if c.end > c.start { (c.end - c.start).ceil() as u32 + 1 } else { 900 };
            st.play(c, vol, len.clamp(1, 900), false);
        }
    }
    #[cfg(mobile)]
    let _ = (start, end, gain, volume);
    #[cfg(mobile)]
    {
        let s = builtin_sound(&st.db.lock().unwrap(), &id);
        app.native().preview_sound(&s);
    }
}

/// Fala dźwięku do edytora fragmentu.
#[tauri::command]
async fn sound_wave(st: State<'_, AppState>, id: String) -> Result<SoundWave, String> {
    let path = {
        let db = st.db.lock().unwrap();
        db.sounds.iter().find(|s| s.id == id).map(|s| st.sounds_dir.join(&s.file))
    };
    let path = path.ok_or("Nie ma takiego dźwięku")?;
    let w = tauri::async_runtime::spawn_blocking(move || sound_wave_of(&path, 600)).await.map_err(|e| e.to_string())?;
    w.ok_or_else(|| "Nie udało się odczytać pliku".into())
}

/// Zapis nazwy, fragmentu i głośności własnego dźwięku.
#[tauri::command]
fn save_sound(st: State<'_, AppState>, id: String, name: String, start: f32, end: f32, volume: f32, duration: f32) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        let s = db.sounds.iter_mut().find(|s| s.id == id && !s.builtin).ok_or("Nie można edytować tego dźwięku")?;
        let n = name.trim();
        if !n.is_empty() {
            s.name = n.chars().take(60).collect();
        }
        s.start = start.max(0.0);
        s.end = if end > s.start + 0.2 { end } else { 0.0 };
        s.volume = volume.clamp(0.0, 1.0);
        if duration > 0.0 {
            s.duration = duration;
        }
        st.save(&db)?;
    }
    Ok(st.snapshot())
}

#[tauri::command]
fn stop_sound(app: AppHandle, st: State<'_, AppState>) {
    st.stop_audio(&app);
}

#[tauri::command]
fn save_settings(app: AppHandle, st: State<'_, AppState>, settings: Settings) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        let mut s = settings;
        s.volume = s.volume.clamp(0.0, 1.0);
        s.ui_volume = s.ui_volume.clamp(0.0, 1.0);
        s.ring_seconds = s.ring_seconds.clamp(5, 600);
        s.snooze_minutes = s.snooze_minutes.clamp(1, 240);
        db.settings = s;
        st.save(&db)?;
        #[cfg(desktop)]
        apply_autostart(&app, db.settings.autostart);
    }
    #[cfg(mobile)]
    schedule_native(&app);
    let _ = &app;
    Ok(st.snapshot())
}

#[cfg(desktop)]
fn apply_autostart(app: &AppHandle, on: bool) {
    // Windows: start przez launcher, żeby przy każdym włączeniu komputera sprawdzał aktualizacje
    #[cfg(windows)]
    if let Some(l) = launcher_path() {
        use winreg::enums::HKEY_CURRENT_USER;
        use winreg::RegKey;
        if let Ok(k) = RegKey::predef(HKEY_CURRENT_USER).open_subkey_with_flags("Software\\Microsoft\\Windows\\CurrentVersion\\Run", winreg::enums::KEY_SET_VALUE) {
            if on {
                let _ = k.set_value("Ferrnote", &format!("\"{}\" --hidden", l.display()));
            } else {
                let _ = k.delete_value("Ferrnote");
            }
        }
        return;
    }
    let al = app.autolaunch();
    let enabled = al.is_enabled().unwrap_or(false);
    if on {
        let _ = al.enable();
    } else if enabled {
        let _ = al.disable();
    }
}

// async: na Windowsie tworzenie okna w komendzie synchronicznej zawiesza aplikację
#[tauri::command]
async fn test_alarm(app: AppHandle) {
    #[cfg(desktop)]
    {
        let r = Reminder {
            id: "__test__".into(),
            title: tr(&app.state::<AppState>().db.lock().unwrap().settings.lang, "Test dzwonka", "Ringtone test"),
            note: tr(&app.state::<AppState>().db.lock().unwrap().settings.lang, "Tak będzie wyglądać Twoje przypomnienie.", "This is how your reminder will look."),
            time: Local::now().format("%H:%M").to_string(),
            ring: true,
            ..Default::default()
        };
        fire(&app, &r);
    }
    #[cfg(mobile)]
    {
        let sound = builtin_sound(&app.state::<AppState>().db.lock().unwrap(), "");
        app.native().test_alarm(&sound);
    }
}

#[tauri::command]
fn pending_alarms(st: State<'_, AppState>) -> Vec<AlarmItem> {
    st.alarms.lock().unwrap().clone()
}

#[tauri::command]
async fn dismiss_alarm(app: AppHandle, id: String) {
    #[cfg(desktop)]
    remove_alarm(&app, &id);
    let _ = (&app, &id);
}

#[tauri::command]
async fn snooze_alarm(app: AppHandle, id: String) {
    {
        let st = app.state::<AppState>();
        let mut db = st.db.lock().unwrap();
        let mins = db.settings.snooze_minutes as i64;
        if let Some(r) = db.reminders.iter_mut().find(|r| r.id == id) {
            r.snoozed_until = Some(fmt_dt(now_naive() + chrono::Duration::minutes(mins)));
        }
        let _ = st.save(&db);
    }
    #[cfg(desktop)]
    remove_alarm(&app, &id);
    let _ = app.emit("db-changed", ());
}

// ───────────────────────── komendy: okno ─────────────────────────

#[tauri::command]
fn open_main(app: AppHandle) {
    #[cfg(desktop)]
    show_main(&app);
    let _ = app;
}

#[tauri::command]
fn win_minimize(window: tauri::WebviewWindow) {
    #[cfg(desktop)]
    let _ = window.minimize();
    let _ = window;
}

#[tauri::command]
fn win_toggle_max(window: tauri::WebviewWindow) {
    #[cfg(desktop)]
    {
        if window.is_maximized().unwrap_or(false) {
            let _ = window.unmaximize();
        } else {
            let _ = window.maximize();
        }
    }
    let _ = window;
}

#[tauri::command]
fn win_close(app: AppHandle, window: tauri::WebviewWindow, st: State<'_, AppState>) {
    let to_tray = st.db.lock().unwrap().settings.close_to_tray;
    #[cfg(desktop)]
    {
        if to_tray {
            let _ = window.hide();
        } else {
            app.exit(0);
        }
    }
    let _ = (app, window, to_tray);
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

#[allow(dead_code)]
fn key_is_soon(k: &str) -> bool {
    k.starts_with("soon:")
}

// ───────────────────────── profil ─────────────────────────

/// Zapisz nick i zdjęcie – tylko dla zalogowanych. thumb: mała wersja na listę kont.
#[tauri::command]
fn save_profile(app: AppHandle, st: State<'_, AppState>, nick: String, avatar: String, thumb: String) -> Result<Snapshot, String> {
    if !app.state::<Sync>().status().logged_in {
        return Err("Zaloguj się, żeby ustawić profil".into());
    }
    let nick: String = nick.trim().chars().take(32).collect();
    if avatar.len() > 400_000 {
        return Err("Zdjęcie jest za duże".into());
    }
    {
        let mut db = st.db.lock().unwrap();
        let keep = db.profile.clone();
        db.profile = Profile { nick: nick.clone(), avatar, stamp: now_ms(), ..keep };
        st.save(&db)?;
    }
    let mut p = read_profiles(&st.root);
    let active = p.active.clone();
    if let Some(k) = p.known.iter_mut().find(|k| k.id == active) {
        k.nick = nick;
        k.thumb = thumb;
    }
    write_profiles(&st.root, &p);
    after_data_change(&app, true);
    Ok(st.snapshot())
}

/// Ekran startowy Flint Studio: włączony / wyłączony (wspólne dla konta).
#[tauri::command]
fn save_splash(app: AppHandle, st: State<'_, AppState>, on: bool) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        db.profile.no_splash = !on;
        db.profile.stamp = now_ms();
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

/// Otwiera w przeglądarce stronę Flint Studio / aplikacji (tylko repozytoria Ignacy3000 na GitHubie).
#[tauri::command]
fn open_link(app: AppHandle, url: String) -> Result<(), String> {
    if !(url == "https://github.com/Ignacy3000" || url.starts_with("https://github.com/Ignacy3000/")) {
        return Err("Niedozwolony adres".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

/// Motyw kolorów – wspólny dla konta (synchronizowany razem z profilem).
#[tauri::command]
fn save_theme(app: AppHandle, st: State<'_, AppState>, theme: String, mode: String) -> Result<Snapshot, String> {
    {
        let mut db = st.db.lock().unwrap();
        db.profile.theme = theme.chars().take(20).collect();
        db.profile.mode = match mode.as_str() {
            "light" | "system" => mode,
            _ => "dark".into(),
        };
        db.profile.stamp = now_ms();
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

/// Efekt w tle (śnieg, deszcz, kwiatki…) – wspólny dla konta.
#[tauri::command]
fn save_fx(app: AppHandle, st: State<'_, AppState>, fx: String, level: f32) -> Result<Snapshot, String> {
    const OK: [&str; 8] = ["off", "weather", "snow", "rain", "flowers", "hearts", "leaves", "stars"];
    {
        let mut db = st.db.lock().unwrap();
        // kilka efektów naraz: "snow,stars"
        let mut list: Vec<&str> = fx.split(',').map(str::trim).filter(|k| *k != "off" && OK.contains(k)).collect();
        list.dedup();
        db.profile.fx = if list.is_empty() { "off".into() } else { list.join(",") };
        db.profile.fx_level = level.clamp(0.05, 1.0);
        db.profile.stamp = now_ms();
        st.save(&db)?;
    }
    after_data_change(&app, true);
    Ok(st.snapshot())
}

#[derive(Serialize, Clone)]
struct Weather {
    code: i64,
    temp: f64,
    is_day: bool,
}

/// pamięć podręczna pogody: (szer., dł., kiedy, wynik) – odświeżana co 20 min
static WEATHER: Mutex<Option<(f64, f64, i64, Weather)>> = Mutex::new(None);

/// Aktualna pogoda z Open-Meteo (bez klucza) dla współrzędnych z GPS.
#[tauri::command]
async fn weather(lat: f64, lon: f64) -> Result<Weather, String> {
    let now = chrono::Utc::now().timestamp();
    if let Some((a, b, t, w)) = WEATHER.lock().unwrap().as_ref() {
        if (a - lat).abs() < 0.05 && (b - lon).abs() < 0.05 && now - t < 20 * 60 {
            return Ok(w.clone());
        }
    }
    let url = format!(
        "https://api.open-meteo.com/v1/forecast?latitude={lat:.3}&longitude={lon:.3}&current=weather_code,temperature_2m,is_day"
    );
    let w = tauri::async_runtime::spawn_blocking(move || -> Result<Weather, String> {
        let v: serde_json::Value = ureq::get(&url)
            .timeout(Duration::from_secs(12))
            .call()
            .map_err(|e| format!("Pogoda niedostępna: {e}"))?
            .into_json()
            .map_err(|e| e.to_string())?;
        let c = &v["current"];
        Ok(Weather {
            code: c["weather_code"].as_i64().unwrap_or(0),
            temp: c["temperature_2m"].as_f64().unwrap_or(0.0),
            is_day: c["is_day"].as_i64().unwrap_or(1) == 1,
        })
    })
    .await
    .map_err(|e| e.to_string())??;
    *WEATHER.lock().unwrap() = Some((lat, lon, now, w.clone()));
    Ok(w)
}

// ───────────────────────── dzień w pigułce ─────────────────────────

#[derive(Serialize, serde::Deserialize, Clone, Default)]
struct DayInfo {
    names: Vec<String>,
    events: Vec<(String, String)>,
    world: Vec<(String, String)>,
    fetched: i64,
}

/// Imieniny i wydarzenia z polskiej Wikipedii (strona „18 grudnia”), zapamiętywane na 30 dni.
#[tauri::command]
async fn day_info(app: AppHandle, month: u32, day: u32, lang: Option<String>) -> Result<DayInfo, String> {
    let root = app.state::<AppState>().root.clone();
    let en = lang.as_deref() == Some("en");
    tauri::async_runtime::spawn_blocking(move || {
        let pl = day_info_pl(&root, month, day);
        if !en {
            return pl;
        }
        // po angielsku: imieniny dalej z polskiej Wikipedii, historia z angielskiej
        let names = pl.as_ref().map(|i| i.names.clone()).unwrap_or_default();
        let dir = root.join("dayinfo");
        let cache = dir.join(format!("{month:02}-{day:02}-en.json"));
        let now = chrono::Utc::now().timestamp();
        let cached: Option<DayInfo> = fs::read_to_string(&cache).ok().and_then(|s| serde_json::from_str(&s).ok());
        if let Some(c) = &cached {
            if now - c.fetched < 30 * 86400 {
                return Ok(DayInfo { names, ..c.clone() });
            }
        }
        const EN_MONTHS: [&str; 12] = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        let url = format!(
            "https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&titles={}_{day}",
            EN_MONTHS[month as usize - 1]
        );
        let res = ureq::get(&url)
            .set("User-Agent", "Ferrnote/1.12 (https://github.com/Ignacy3000/ferrnote)")
            .timeout(Duration::from_secs(12))
            .call();
        let v: serde_json::Value = match res.map_err(|e| e.to_string()).and_then(|r| r.into_json().map_err(|e| e.to_string())) {
            Ok(v) => v,
            Err(e) => return cached.map(|c| DayInfo { names: names.clone(), ..c }).ok_or(format!("No connection to Wikipedia: {e}")),
        };
        let text = v["query"]["pages"][0]["extract"].as_str().unwrap_or("").to_string();
        let world = parse_en_events(&text);
        let info = DayInfo { fetched: now, names: Vec::new(), events: Vec::new(), world };
        let _ = fs::write(&cache, serde_json::to_string(&info).unwrap_or_default());
        Ok(DayInfo { names, ..info })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Wydarzenia z angielskiej strony dnia: sekcja „Events”, linie „1865 – …”.
fn parse_en_events(text: &str) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut in_events = false;
    for raw in text.lines() {
        let line = raw.trim();
        if line.starts_with("== ") && line.ends_with(" ==") {
            in_events = line == "== Events ==";
            continue;
        }
        if !in_events {
            continue;
        }
        if let Some((y, rest)) = line.split_once(" – ") {
            let y = y.trim();
            if !y.is_empty() && y.len() <= 9 && y.chars().next().is_some_and(|c| c.is_ascii_digit()) && rest.len() > 10 {
                out.push((y.to_string(), rest.trim().to_string()));
            }
        }
    }
    out
}

/// Polska strona dnia (imieniny + wydarzenia), z pamięcią podręczną na 30 dni.
fn day_info_pl(root: &Path, month: u32, day: u32) -> Result<DayInfo, String> {
    {
        const MONTHS: [&str; 12] = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
        if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
            return Err("Zła data".to_string());
        }
        let dir = root.join("dayinfo");
        let _ = fs::create_dir_all(&dir);
        let cache = dir.join(format!("{month:02}-{day:02}.json"));
        let now = chrono::Utc::now().timestamp();
        let cached: Option<DayInfo> = fs::read_to_string(&cache).ok().and_then(|s| serde_json::from_str(&s).ok());
        if let Some(c) = &cached {
            if now - c.fetched < 30 * 86400 {
                return Ok(c.clone());
            }
        }
        let title = format!("{day} {}", MONTHS[month as usize - 1]);
        let url = format!(
            "https://pl.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&titles={}",
            title.replace(' ', "%20").replace('ś', "%C5%9B").replace('ź', "%C5%BA")
        );
        let res = ureq::get(&url)
            .set("User-Agent", "Ferrnote/1.5 (https://github.com/Ignacy3000/ferrnote)")
            .timeout(Duration::from_secs(12))
            .call();
        let v: serde_json::Value = match res.map_err(|e| e.to_string()).and_then(|r| r.into_json().map_err(|e| e.to_string())) {
            Ok(v) => v,
            Err(e) => return cached.ok_or(format!("Brak połączenia z Wikipedią: {e}")),
        };
        let text = v["query"]["pages"][0]["extract"].as_str().unwrap_or("").to_string();
        let info = parse_day_page(&text, now);
        let _ = fs::write(&cache, serde_json::to_string(&info).unwrap_or_default());
        Ok(info)
    }
}

/// Parsuje tekst strony dnia z polskiej Wikipedii.
fn parse_day_page(text: &str, now: i64) -> DayInfo {
    let mut info = DayInfo { fetched: now, ..Default::default() };
    let mut section = String::new();
    for raw in text.lines() {
        let line = raw.trim();
        if line.starts_with("==") {
            section = line.trim_matches('=').trim().to_lowercase();
            continue;
        }
        if let Some(i) = line.find("Imieniny obchodzą") {
            let rest = &line[i + "Imieniny obchodzą".len()..];
            let rest = rest.trim_start_matches([':', ' ']);
            info.names = rest
                .split([',', ';'])
                .map(|n| n.trim().trim_end_matches('.').trim().to_string())
                .filter(|n| !n.is_empty() && n.chars().count() < 40)
                .collect();
            continue;
        }
        // „1918 – opis” (myślnik lub pauza)
        let parsed = line.split_once(" – ").or_else(|| line.split_once(" — ")).or_else(|| line.split_once(" - "));
        if let Some((year, what)) = parsed {
            let y = year.trim();
            if y.len() <= 4 && y.chars().all(|c| c.is_ascii_digit()) && !what.trim().is_empty() {
                let entry = (y.to_string(), what.trim().to_string());
                if section.contains("w polsce") {
                    info.events.push(entry);
                } else if section.contains("na świecie") {
                    info.world.push(entry);
                }
            }
        }
    }
    info
}

// ───────────────────────── konta ─────────────────────────

/// Przełącza aplikację na dane konta `id` ("" = bez konta).
/// adopt_guest: przenieś dane spoza konta do nowego konta (pierwsze konto na urządzeniu).
fn activate(app: &AppHandle, id: &str, adopt_guest: bool) -> Result<(), String> {
    let st = app.state::<AppState>();
    let root = st.root.clone();
    let dir = profile_dir(&root, id);
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let new_path = dir.join("ferrnote.json");
    let is_new = !new_path.exists();
    let (settings, sounds) = {
        let db = st.db.lock().unwrap();
        (db.settings.clone(), db.sounds.clone())
    };
    let mut newdb = if is_new && adopt_guest && !id.is_empty() {
        let guest_path = root.join("ferrnote.json");
        let g = load_db(&guest_path);
        // dane bez konta trafiają do pierwszego konta, a „gość” zaczyna od zera
        let empty = Db { settings: settings.clone(), sounds: sounds.clone(), ..Default::default() };
        let _ = fs::write(&guest_path, serde_json::to_string(&empty).unwrap_or_default());
        g
    } else {
        load_db(&new_path)
    };
    newdb.migrate();
    if is_new {
        newdb.settings = settings;
    }
    newdb.sounds = sounds;
    {
        let mut db = st.db.lock().unwrap();
        *db = newdb;
        *st.data_path.lock().unwrap() = new_path;
        st.save(&db)?;
    }
    #[cfg(desktop)]
    {
        *st.school_check.lock().unwrap() = now_naive();
    }
    app.state::<Sync>().set_dir(dir.clone());
    app.state::<Librus>().set_dir(dir);
    let mut p = read_profiles(&root);
    p.active = id.to_string();
    write_profiles(&root, &p);
    after_data_change(app, false);
    Ok(())
}

/// Po udanym logowaniu: przełącz na folder konta, zapisz sesję, zsynchronizuj.
fn finish_login(app: &AppHandle, auth: sync::Auth) -> Result<String, String> {
    let id = profile_id(&auth);
    let root = app.state::<AppState>().root.clone();
    let mut p = read_profiles(&root);
    let first = p.known.is_empty();
    activate(app, &id, first)?;
    app.state::<Sync>().save_auth(&auth);
    p = read_profiles(&root);
    p.known.retain(|k| k.id != id);
    p.known.push(ProfileInfo { id: id.clone(), provider: auth.provider.clone(), email: auth.email.clone(), logged_in: true, nick: String::new(), thumb: String::new() });
    p.active = id;
    write_profiles(&root, &p);
    let a = app.clone();
    std::thread::spawn(move || {
        let _ = a.state::<Sync>().sync_now(&a);
    });
    Ok(auth.email)
}

#[tauri::command]
fn google_status(s: State<'_, Sync>) -> sync::SyncStatus {
    s.status()
}

#[tauri::command]
fn accounts(st: State<'_, AppState>) -> Profiles {
    let mut p = read_profiles(&st.root);
    for k in p.known.iter_mut() {
        k.logged_in = profile_dir(&st.root, &k.id).join("auth.json").exists();
    }
    p
}

#[tauri::command]
async fn google_login(app: AppHandle) -> Result<String, String> {
    let a = app.clone();
    let auth = tauri::async_runtime::spawn_blocking(move || {
        let opener = a.clone();
        a.state::<Sync>().login_google(move |url| opener.opener().open_url(url, None::<&str>).map_err(|e| e.to_string()))
    })
    .await
    .map_err(|e| e.to_string())??;
    #[cfg(desktop)]
    show_main(&app);
    finish_login(&app, auth)
}

/// Zwraca e-mail po zalogowaniu albo "confirm", gdy trzeba potwierdzić adres.
#[tauri::command]
async fn email_login(app: AppHandle, email: String, password: String, register: bool) -> Result<String, String> {
    let a = app.clone();
    let auth = tauri::async_runtime::spawn_blocking(move || a.state::<Sync>().login_email(&email, &password, register))
        .await
        .map_err(|e| e.to_string())??;
    match auth {
        Some(auth) => finish_login(&app, auth),
        None => Ok("confirm".into()),
    }
}

#[tauri::command]
async fn password_reset(app: AppHandle, email: String) -> Result<(), String> {
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || a.state::<Sync>().reset_password(&email)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn account_logout(app: AppHandle) -> Result<(), String> {
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        // ostatnia synchronizacja przed wylogowaniem
        let _ = a.state::<Sync>().sync_now(&a);
        a.state::<Sync>().logout();
        activate(&a, "", false)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Przełącz na inne zalogowane konto ("" = bez konta).
#[tauri::command]
async fn account_switch(app: AppHandle, id: String) -> Result<(), String> {
    let root = app.state::<AppState>().root.clone();
    if !id.is_empty() && !profile_dir(&root, &id).join("auth.json").exists() {
        return Err("To konto jest wylogowane – zaloguj się ponownie".into());
    }
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || activate(&a, &id, false)).await.map_err(|e| e.to_string())?
}

/// Usuń konto z tego urządzenia (dane zostają w chmurze).
#[tauri::command]
fn account_forget(st: State<'_, AppState>, id: String) -> Result<(), String> {
    let mut p = read_profiles(&st.root);
    if p.active == id || id.is_empty() {
        return Err("Najpierw przełącz się na inne konto".into());
    }
    let _ = fs::remove_dir_all(profile_dir(&st.root, &id));
    p.known.retain(|k| k.id != id);
    write_profiles(&st.root, &p);
    Ok(())
}

#[tauri::command]
async fn sync_now(app: AppHandle) -> Result<bool, String> {
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || a.state::<Sync>().sync_now(&a)).await.map_err(|e| e.to_string())?
}

// ───────────────────────── Librus ─────────────────────────

#[tauri::command]
fn librus_status(app: AppHandle) -> librus::LibrusStatus {
    let school = app.state::<AppState>().db.lock().unwrap().school.clone();
    app.state::<Librus>().status(&school)
}

#[tauri::command]
async fn librus_connect(app: AppHandle, login: String, password: String) -> Result<(), String> {
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || a.state::<Librus>().connect(&a, login, password)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn librus_refresh(app: AppHandle) -> Result<(), String> {
    let a = app.clone();
    tauri::async_runtime::spawn_blocking(move || a.state::<Librus>().refresh(&a)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn librus_disconnect(app: AppHandle) {
    app.state::<Librus>().disconnect(&app);
}

// ───────────────────────── komendy: Android ─────────────────────────

#[tauri::command]
fn android_setup(app: AppHandle, force: Option<bool>) {
    #[cfg(mobile)]
    {
        app.native().request_permissions(force.unwrap_or(false));
        schedule_native(&app);
    }
    let _ = (app, force);
}

#[derive(Serialize, serde::Deserialize, Clone, Default)]
struct UpdateInfo {
    version: String,
    notes: String,
    url: String,
    sha256: String,
}

fn update_url() -> Option<&'static str> {
    option_env!("FERRNOTE_UPDATE_URL").filter(|s| !s.is_empty())
}

fn ver(v: &str) -> Vec<u64> {
    v.trim().trim_start_matches('v').split(['.', '-']).map(|p| p.parse().unwrap_or(0)).collect()
}

/// Android: sprawdź latest.json na GitHubie (pola apk_url / apk_sha256).
#[tauri::command]
async fn check_update() -> Result<Option<UpdateInfo>, String> {
    let android = cfg!(target_os = "android");
    // komputer: aktualizacje instaluje launcher – bez niego nie ma czym zaktualizować
    if !android && launcher_path().is_none() {
        return Ok(None);
    }
    let Some(url) = update_url() else { return Ok(None) };
    tauri::async_runtime::spawn_blocking(move || {
        let body = ureq::get(url).timeout(Duration::from_secs(10)).call().map_err(|e| e.to_string())?.into_string().map_err(|e| e.to_string())?;
        let v: serde_json::Value = serde_json::from_str(body.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())?;
        let remote = v["version"].as_str().unwrap_or("0");
        let apk = if android { v["apk_url"].as_str().unwrap_or("") } else { v["url"].as_str().unwrap_or("") };
        let (mut a, mut b) = (ver(remote), ver(VERSION));
        let n = a.len().max(b.len());
        a.resize(n, 0);
        b.resize(n, 0);
        if apk.is_empty() || a <= b {
            return Ok(None);
        }
        Ok(Some(UpdateInfo {
            version: remote.into(),
            notes: v["notes"].as_str().unwrap_or("").into(),
            url: apk.into(),
            sha256: if android { v["apk_sha256"].as_str().unwrap_or("").into() } else { v["sha256"].as_str().unwrap_or("").into() },
        }))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Komputer: launcher sam się nie aktualizuje, a to jego ikonę mają skróty i przypięta ikona na pasku.
/// Aplikacja w tle porównuje go z wersją z ostatniego wydania i w razie różnicy podmienia,
/// a potem każe Windowsowi odświeżyć ikony.
#[cfg(windows)]
fn update_launcher_bg() {
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(25));
        if let Err(e) = update_launcher() {
            eprintln!("launcher: {e}");
        }
    });
}

#[cfg(windows)]
fn update_launcher() -> Result<(), String> {
    use sha2::{Digest, Sha256};
    let Some(path) = launcher_path() else { return Ok(()) };
    let Some(url) = update_url() else { return Ok(()) };
    let v: serde_json::Value = ureq::get(url).timeout(Duration::from_secs(15)).call().map_err(|e| e.to_string())?.into_json().map_err(|e| e.to_string())?;
    let (Some(lurl), Some(lsha)) = (v["launcher_url"].as_str(), v["launcher_sha256"].as_str()) else { return Ok(()) };
    let hex = |b: &[u8]| b.iter().map(|x| format!("{x:02x}")).collect::<String>();
    let local = fs::read(&path).map_err(|e| e.to_string())?;
    if hex(&Sha256::digest(&local)).eq_ignore_ascii_case(lsha) {
        return Ok(()); // już aktualny
    }
    let mut buf = Vec::new();
    let rd = ureq::get(lurl).timeout(Duration::from_secs(120)).call().map_err(|e| e.to_string())?.into_reader();
    std::io::Read::read_to_end(&mut std::io::Read::take(rd, 60 << 20), &mut buf).map_err(|e| e.to_string())?;
    if !hex(&Sha256::digest(&buf)).eq_ignore_ascii_case(lsha) {
        return Err("zła suma kontrolna launchera".into());
    }
    let dir = path.parent().ok_or("brak folderu")?;
    let tmp = dir.join("FerrnoteLauncher.new");
    let old = dir.join("FerrnoteLauncher.old");
    fs::write(&tmp, &buf).map_err(|e| e.to_string())?;
    let _ = fs::remove_file(&old);
    fs::rename(&path, &old).map_err(|e| e.to_string())?; // działa też, gdy launcher jest uruchomiony
    if let Err(e) = fs::rename(&tmp, &path) {
        let _ = fs::rename(&old, &path);
        return Err(e.to_string());
    }
    let _ = fs::remove_file(&old);
    // odśwież pamięć ikon (skróty, Menu Start, przypięta ikona na pasku)
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("ie4uinit.exe").arg("-show").creation_flags(0x0800_0000).spawn();
    Ok(())
}

/// FerrnoteLauncher.exe obok aplikacji (instalacja z instalatora).
fn launcher_path() -> Option<PathBuf> {
    if !cfg!(windows) {
        return None;
    }
    let p = std::env::current_exe().ok()?.parent()?.join("FerrnoteLauncher.exe");
    p.exists().then_some(p)
}

/// Android: pobierz APK (z postępem), sprawdź sumę i otwórz systemowy instalator.
/// Komputer: uruchom launcher (pobierze i podmieni Ferrnote.exe) i zamknij aplikację.
#[tauri::command]
async fn install_update(app: AppHandle, info: UpdateInfo) -> Result<String, String> {
    if !cfg!(target_os = "android") {
        let l = launcher_path().ok_or("Brak launchera – zainstaluj Ferrnote instalatorem")?;
        std::process::Command::new(&l).spawn().map_err(|e| e.to_string())?;
        let _ = info;
        app.exit(0);
        return Ok("restart".into());
    }
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?;
    let a = app.clone();
    let path = tauri::async_runtime::spawn_blocking(move || -> Result<PathBuf, String> {
        use sha2::{Digest, Sha256};
        use std::io::Read;
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let resp = ureq::get(&info.url).timeout(Duration::from_secs(600)).call().map_err(|e| e.to_string())?;
        let total: f64 = resp.header("Content-Length").and_then(|v| v.parse().ok()).unwrap_or(0.0);
        let mut r = resp.into_reader();
        let mut out = Vec::new();
        let mut buf = vec![0u8; 64 * 1024];
        let mut h = Sha256::new();
        let mut last = std::time::Instant::now();
        loop {
            let n = r.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            h.update(&buf[..n]);
            out.extend_from_slice(&buf[..n]);
            if last.elapsed() > Duration::from_millis(120) && total > 0.0 {
                last = std::time::Instant::now();
                let _ = a.emit("update-progress", out.len() as f64 / total);
            }
        }
        let digest: String = h.finalize().iter().map(|b| format!("{b:02x}")).collect();
        if !info.sha256.is_empty() && !info.sha256.eq_ignore_ascii_case(&digest) {
            return Err("Suma kontrolna się nie zgadza".into());
        }
        let p = dir.join("ferrnote-update.apk");
        fs::write(&p, &out).map_err(|e| e.to_string())?;
        Ok(p)
    })
    .await
    .map_err(|e| e.to_string())??;
    #[cfg(mobile)]
    {
        return app.native().install_apk(&path.to_string_lossy());
    }
    #[allow(unreachable_code)]
    {
        let _ = path;
        Err("Tylko na Androidzie".into())
    }
}

// ───────────────────────── start ─────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--hidden"])));

    let builder = builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_ferrnote_native::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let dir = app.path().app_data_dir()?;
            let sounds_dir = dir.join("sounds");
            fs::create_dir_all(&sounds_dir)?;
            // aktywne konto (albo dane bez konta w głównym folderze)
            let profiles = read_profiles(&dir);
            let mut active = profiles.active.clone();
            if !active.is_empty() && !profile_dir(&dir, &active).join("ferrnote.json").exists() {
                active.clear();
            }
            let pdir = profile_dir(&dir, &active);
            fs::create_dir_all(&pdir)?;
            let data_path = pdir.join("ferrnote.json");
            let mut db = load_db(&data_path);
            db.migrate();

            for (id, name, bytes) in BUILTIN_SOUNDS {
                let file = format!("{id}.wav");
                let p = sounds_dir.join(&file);
                if !p.exists() {
                    fs::write(&p, bytes)?;
                }
                if !db.sounds.iter().any(|s| s.id == *id) {
                    db.sounds.push(Sound { id: id.to_string(), name: name.to_string(), file, builtin: true, start: 0.0, end: 0.0, volume: 1.0, duration: 0.0 });
                }
            }
            db.sounds.sort_by_key(|s| !s.builtin);

            // ikona do powiadomień – nadpisywana, gdy w nowej wersji jest inna
            let icon_path = dir.join("icon.png");
            let icon_bytes: &[u8] = include_bytes!("../icons/128x128@2x.png");
            if fs::read(&icon_path).map(|b| b != icon_bytes).unwrap_or(true) {
                let _ = fs::write(&icon_path, icon_bytes);
            }
            #[cfg(windows)]
            register_aumid(&icon_path);

            #[cfg(desktop)]
            let autostart = db.settings.autostart;
            let state = AppState {
                db: Mutex::new(db),
                data_path: Mutex::new(data_path),
                root: dir.clone(),
                #[cfg(desktop)]
                school_check: Mutex::new(now_naive()),
                #[cfg(desktop)]
                day_toast: Mutex::new(String::new()),
                sounds_dir,
                #[cfg(desktop)]
                audio: Mutex::new(audio::spawn()),
                alarms: Mutex::new(Vec::new()),
            };
            {
                let db = state.db.lock().unwrap();
                let _ = state.save(&db);
            }
            app.manage(state);
            app.manage(Sync::new(dir.clone(), pdir.clone()));
            app.manage(Librus::new(pdir.clone()));

            #[cfg(desktop)]
            {
                apply_autostart(&handle, autostart);
                #[cfg(windows)]
                update_launcher_bg();
                let en = app.state::<AppState>().db.lock().unwrap().settings.lang == "en";
                let l = |pl: &'static str, e: &'static str| if en { e } else { pl };
                let open_i = MenuItem::with_id(app, "open", l("Otwórz Ferrnote", "Open Ferrnote"), true, None::<&str>)?;
                let mute_i = MenuItem::with_id(app, "mute", l("Wycisz dzwonek", "Mute ringtone"), true, None::<&str>)?;
                let sync_i = MenuItem::with_id(app, "sync", l("Synchronizuj teraz", "Sync now"), true, None::<&str>)?;
                let sep = PredefinedMenuItem::separator(app)?;
                let quit_i = MenuItem::with_id(app, "quit", l("Zakończ", "Quit"), true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&open_i, &mute_i, &sync_i, &sep, &quit_i])?;
                TrayIconBuilder::with_id("ferrnote-tray")
                    .icon(app.default_window_icon().cloned().expect("icon"))
                    .tooltip("Ferrnote")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, ev| match ev.id().as_ref() {
                        "open" => show_main(app),
                        "mute" => app.state::<AppState>().stop_audio(app),
                        "sync" => {
                            let a = app.clone();
                            std::thread::spawn(move || {
                                let _ = a.state::<Sync>().sync_now(&a);
                            });
                        }
                        "quit" => app.exit(0),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, ev| {
                        if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = ev {
                            show_main(tray.app_handle());
                        }
                    })
                    .build(app)?;

                let start_hidden = std::env::args().any(|a| a == "--hidden");
                if !start_hidden {
                    show_main(&handle);
                }
                scheduler(handle.clone());
            }
            sync::spawn_worker(handle.clone());
            librus::spawn_worker(handle);
            Ok(())
        });

    #[cfg(desktop)]
    let builder = builder.on_window_event(|window, event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            if window.label() == "main" {
                let to_tray = window.state::<AppState>().db.lock().unwrap().settings.close_to_tray;
                if to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        }
    });

    builder
        .invoke_handler(tauri::generate_handler![
            get_state,
            set_day_note,
            save_note,
            delete_note,
            save_reminder,
            toggle_reminder,
            delete_reminder,
            occurrences,
            next_occurrences,
            ack_day,
            save_profile,
            save_theme,
            save_fx,
            open_link,
            save_splash,
            weather,
            sound_wave,
            save_sound,
            day_info,
            import_sound,
            delete_sound,
            preview_sound,
            stop_sound,
            save_settings,
            test_alarm,
            pending_alarms,
            dismiss_alarm,
            snooze_alarm,
            open_main,
            win_minimize,
            win_toggle_max,
            win_close,
            quit_app,
            google_status,
            accounts,
            google_login,
            email_login,
            password_reset,
            account_logout,
            account_switch,
            account_forget,
            sync_now,
            librus_status,
            librus_connect,
            librus_refresh,
            librus_disconnect,
            android_setup,
            check_update,
            install_update,
        ])
        .build(tauri::generate_context!())
        .expect("błąd uruchamiania Ferrnote")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { code: None, api, .. } = event {
                let to_tray = app.try_state::<AppState>().map_or(false, |s| s.db.lock().unwrap().settings.close_to_tray);
                if to_tray && cfg!(desktop) {
                    api.prevent_exit();
                }
            }
        });
}

#[cfg(test)]
mod tests {
    #[test]
    fn day_page() {
        let t = "18 grudnia – 352. dzień roku.\n\n== Wydarzenia ==\n\n=== W Polsce ===\n1271 – Bolesław Wstydliwy zawarł pokój.\n1970 – Zakończyły się protesty w Gdańsku.\n\n=== Na świecie ===\n1865 – Zniesiono niewolnictwo w USA.\n\n== Urodzili się ==\n1879 – Paul Klee, malarz\n\n== Święta ==\nImieniny obchodzą: Bogusław, Gracjan, Wilibald, Wszemir.\n";
        let d = super::parse_day_page(t, 1);
        assert_eq!(d.names, vec!["Bogusław", "Gracjan", "Wilibald", "Wszemir"]);
        let e = super::parse_en_events("December 18 is a day.\n\n== Events ==\n\n=== Pre-1600 ===\n218 BC – Second Punic War: Hannibal defeats the Romans.\n\n=== 1901–present ===\n1865 – The Thirteenth Amendment is proclaimed.\n\n== Births ==\n1879 – Paul Klee, painter\n");
        assert_eq!(e.len(), 2);
        assert_eq!(e[1].0, "1865");
        assert_eq!(d.events.len(), 2);
        assert_eq!(d.events[1].0, "1970");
        assert_eq!(d.world.len(), 1);
    }
}
