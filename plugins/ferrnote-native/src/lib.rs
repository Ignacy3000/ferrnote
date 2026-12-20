//! Natywna część Ferrnote na Androida (Kotlin: android/). Na komputerze wszystkie metody nic nie robią.

use serde::Serialize;
use tauri::{plugin::{Builder, TauriPlugin}, Manager, Runtime};

#[cfg(target_os = "android")]
use tauri::plugin::PluginHandle;

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct AlarmItem {
    /// unikalny klucz wystąpienia (id@data)
    pub key: String,
    pub id: String,
    pub title: String,
    pub body: String,
    pub at_ms: i64,
    pub sound: String,
    /// false = ciche powiadomienie bez dzwonka
    pub ring: bool,
}

/// „Ważny dzień”: przypominaj przy każdym włączeniu ekranu tego dnia.
#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct DayItem {
    pub date: String,
    /// początek dnia (lokalnie), ms
    pub start_ms: i64,
    pub id: String,
    pub title: String,
    pub body: String,
}

pub struct Native<R: Runtime> {
    #[cfg(target_os = "android")]
    handle: PluginHandle<R>,
    #[cfg(not(target_os = "android"))]
    _p: std::marker::PhantomData<fn() -> R>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ScheduleArgs {
    alarms: Vec<AlarmItem>,
    days: Vec<DayItem>,
    snooze_minutes: u32,
    lang: String,
}

#[derive(Serialize)]
struct SoundArgs<'a> {
    sound: &'a str,
}

#[derive(Serialize)]
struct PermArgs {
    force: bool,
}

#[derive(Serialize)]
struct PathArgs<'a> {
    path: &'a str,
}

impl<R: Runtime> Native<R> {
    #[cfg(target_os = "android")]
    fn call<A: Serialize>(&self, cmd: &str, args: A) -> Result<serde_json::Value, String> {
        self.handle.run_mobile_plugin::<serde_json::Value>(cmd, args).map_err(|e| e.to_string())
    }

    pub fn schedule(&self, alarms: Vec<AlarmItem>, days: Vec<DayItem>, snooze_minutes: u32, lang: String) -> Result<(), String> {
        #[cfg(target_os = "android")]
        self.call("schedule", ScheduleArgs { alarms, days, snooze_minutes, lang })?;
        #[cfg(not(target_os = "android"))]
        let _ = ScheduleArgs { alarms, days, snooze_minutes, lang };
        Ok(())
    }

    /// force = true otwiera ekrany ustawień nawet, jeśli już raz o nie pytaliśmy.
    pub fn request_permissions(&self, force: bool) {
        #[cfg(target_os = "android")]
        let _ = self.call("askPermissions", PermArgs { force });
        #[cfg(not(target_os = "android"))]
        let _ = PermArgs { force };
    }

    pub fn preview_sound(&self, sound: &str) {
        #[cfg(target_os = "android")]
        let _ = self.call("previewSound", SoundArgs { sound });
        #[cfg(not(target_os = "android"))]
        let _ = SoundArgs { sound };
    }

    pub fn stop_sound(&self) {
        #[cfg(target_os = "android")]
        let _ = self.call("stopSound", ());
    }

    pub fn test_alarm(&self, sound: &str) {
        #[cfg(target_os = "android")]
        let _ = self.call("testAlarm", SoundArgs { sound });
        #[cfg(not(target_os = "android"))]
        let _ = sound;
    }

    /// Zwraca "ok" albo "permission" (trzeba zezwolić na instalowanie z nieznanych źródeł).
    pub fn install_apk(&self, path: &str) -> Result<String, String> {
        #[cfg(target_os = "android")]
        {
            let v = self.call("installApk", PathArgs { path })?;
            return Ok(if v["needsPermission"].as_bool().unwrap_or(false) { "permission".into() } else { "ok".into() });
        }
        #[cfg(not(target_os = "android"))]
        {
            let _ = PathArgs { path };
            Err("Tylko na Androidzie".into())
        }
    }
}

pub trait NativeExt<R: Runtime> {
    fn native(&self) -> &Native<R>;
}

impl<R: Runtime, T: Manager<R>> NativeExt<R> for T {
    fn native(&self) -> &Native<R> {
        self.state::<Native<R>>().inner()
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("ferrnote-native")
        .setup(|app, api| {
            #[cfg(target_os = "android")]
            {
                let handle = api.register_android_plugin("pl.ferrnote.nativebridge", "FerrnotePlugin")?;
                app.manage(Native { handle });
            }
            #[cfg(not(target_os = "android"))]
            {
                let _ = api;
                app.manage(Native::<R> { _p: std::marker::PhantomData });
            }
            Ok(())
        })
        .build()
}
