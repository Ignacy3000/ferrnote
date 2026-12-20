//! Dane aplikacji i logika powtarzania przypomnień (bez zależności od Tauri – łatwa do testowania).

use chrono::{Datelike, Duration, NaiveDate, NaiveDateTime, NaiveTime};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const DATE_FMT: &str = "%Y-%m-%d";
pub const DT_FMT: &str = "%Y-%m-%dT%H:%M";

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Debug, Default)]
#[serde(rename_all = "lowercase")]
pub enum Repeat {
    #[default]
    None,
    Daily,
    Weekly,
    Monthly,
    Yearly,
}

fn yes() -> bool {
    true
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Reminder {
    #[serde(default)]
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub note: String,
    /// Data pierwszego wystąpienia, "YYYY-MM-DD"
    pub date: String,
    /// Godzina, "HH:MM"
    pub time: String,
    #[serde(default)]
    pub repeat: Repeat,
    /// id dźwięku; pusty = domyślny z ustawień
    #[serde(default)]
    pub sound: String,
    #[serde(default = "yes")]
    pub enabled: bool,
    #[serde(default)]
    pub color: String,
    #[serde(default)]
    pub last_fired: Option<String>,
    #[serde(default)]
    pub snoozed_until: Option<String>,
    /// znacznik ostatniej zmiany (ms) – do synchronizacji
    #[serde(default)]
    pub updated: i64,
    /// true = dzwonek, false = ciche powiadomienie
    #[serde(default = "yes")]
    pub ring: bool,
    /// „Ważny dzień”: przypomina przy każdym włączeniu ekranu, aż odhaczysz.
    /// None = domyślnie (coroczne są ważne).
    #[serde(default)]
    pub important: Option<bool>,
    /// dzień, w którym odhaczono („YYYY-MM-DD”)
    #[serde(default)]
    pub ack: String,
    /// emoji zamiast kolorowej kreski (puste = kreska)
    #[serde(default)]
    pub emoji: String,
    /// własna głośność dzwonka 0..1 (None = z ustawień)
    #[serde(default)]
    pub volume: Option<f32>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Note {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub body: String,
    #[serde(default)]
    pub color: String,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default)]
    pub created: String,
    #[serde(default)]
    pub updated: String,
    /// znacznik ostatniej zmiany (ms) – do synchronizacji
    #[serde(default)]
    pub stamp: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Sound {
    pub id: String,
    pub name: String,
    pub file: String,
    #[serde(default)]
    pub builtin: bool,
    /// fragment utworu w sekundach (end = 0 → do końca)
    #[serde(default)]
    pub start: f32,
    #[serde(default)]
    pub end: f32,
    /// głośność samego dźwięku 0..1 (domyślnie 1)
    #[serde(default = "one")]
    pub volume: f32,
    /// długość całego pliku w sekundach (0 = nieznana)
    #[serde(default)]
    pub duration: f32,
}

fn one() -> f32 {
    1.0
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Settings {
    pub default_sound: String,
    pub volume: f32,
    pub ring_seconds: u32,
    pub snooze_minutes: u32,
    pub close_to_tray: bool,
    pub autostart: bool,
    pub notifications: bool,
    pub reduce_motion: bool,
    /// Librus: przypominaj dzień wcześniej o sprawdzianach i zadaniach
    pub school_remind: bool,
    pub school_remind_time: String,
    pub school_ring: bool,
    /// święta w kalendarzu
    pub hol_public: bool,
    pub hol_family: bool,
    pub hol_other: bool,
    pub hol_school: bool,
    pub voivodeship: String,
    /// zapowiedzi urodzin i okazji
    pub heads_up_birthdays: bool,
    pub heads_up_occasions: bool,
    pub heads_up_days: Vec<u32>,
    pub heads_up_time: String,
    /// karty na ekranie Dziś
    pub today_fact: bool,
    pub today_names: bool,
    pub today_history: bool,
    pub today_quote: bool,
    /// dźwięki interfejsu (komputer)
    pub ui_sounds: bool,
    pub ui_volume: f32,
    /// język interfejsu i powiadomień: "pl" (domyślnie) albo "en"
    pub lang: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            default_sound: "krysztal".into(),
            volume: 0.8,
            ring_seconds: 30,
            snooze_minutes: 5,
            close_to_tray: true,
            autostart: true,
            notifications: true,
            reduce_motion: false,
            school_remind: true,
            school_remind_time: "18:00".into(),
            school_ring: false,
            hol_public: true,
            hol_family: true,
            hol_other: true,
            hol_school: true,
            voivodeship: "mazowieckie".into(),
            heads_up_birthdays: true,
            heads_up_occasions: true,
            heads_up_days: vec![7],
            heads_up_time: "10:00".into(),
            today_fact: true,
            today_names: true,
            today_history: true,
            today_quote: true,
            ui_sounds: true,
            ui_volume: 0.4,
            lang: "pl".into(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Db {
    /// Notatki przypięte do dni: "YYYY-MM-DD" -> tekst
    #[serde(default)]
    pub days: BTreeMap<String, String>,
    #[serde(default)]
    pub notes: Vec<Note>,
    #[serde(default)]
    pub reminders: Vec<Reminder>,
    #[serde(default)]
    pub sounds: Vec<Sound>,
    #[serde(default)]
    pub settings: Settings,
    /// znaczniki zmian notatek dni (ms); pusty tekst + znacznik = usunięcie
    #[serde(default)]
    pub day_stamps: BTreeMap<String, i64>,
    /// usunięte notatki/przypomnienia: id -> kiedy (ms)
    #[serde(default)]
    pub deleted: BTreeMap<String, i64>,
    #[serde(default)]
    pub school: School,
    #[serde(default)]
    pub profile: Profile,
}

/// Profil konta: nick i zdjęcie (data URL JPEG), synchronizowany.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Profile {
    #[serde(default)]
    pub nick: String,
    #[serde(default)]
    pub avatar: String,
    #[serde(default)]
    pub stamp: i64,
    /// motyw kolorów (ferrnote, ocean, las…) i tryb (dark, light, system) – wspólne dla konta
    #[serde(default)]
    pub theme: String,
    #[serde(default)]
    pub mode: String,
    /// efekt w tle: off, weather, snow, rain, flowers, hearts, leaves, stars (puste = off)
    #[serde(default)]
    pub fx: String,
    /// intensywność efektu 0..1 (0 = domyślna 0.5)
    #[serde(default)]
    pub fx_level: f32,
    /// wyłączony ekran startowy Flint Studio (wspólne dla konta)
    #[serde(default)]
    pub no_splash: bool,
}

/// Okazje, przy których warto pomyśleć o prezencie (miesiąc, dzień, nazwa).
pub const GIFT_OCCASIONS: &[(u32, u32, &str)] = &[
    (1, 21, "Dzień Babci"),
    (1, 22, "Dzień Dziadka"),
    (2, 14, "Walentynki"),
    (3, 8, "Dzień Kobiet"),
    (5, 26, "Dzień Matki"),
    (6, 1, "Dzień Dziecka"),
    (6, 23, "Dzień Ojca"),
    (9, 30, "Dzień Chłopaka"),
    (12, 6, "Mikołajki"),
    (12, 24, "Wigilia"),
];

/// Czy przypomnienie wygląda na urodziny/imieniny/rocznicę (po nazwie).
pub fn is_celebration(title: &str) -> bool {
    let t = title.to_lowercase();
    ["urodzin", "imienin", "rocznic", "osiemnastk", "birthday", "name day", "anniversary", "bday"].iter().any(|k| t.contains(k))
}

/// Tekst w języku ustawień ("en" albo polski).
pub fn tr(lang: &str, pl: &str, en: &str) -> String {
    if lang == "en" { en.to_string() } else { pl.to_string() }
}

/// Angielskie nazwy okazji z prezentem (powiadomienia po angielsku).
pub fn occasion_en(name: &str) -> &str {
    match name {
        "Dzień Babci" => "Grandma's Day",
        "Dzień Dziadka" => "Grandpa's Day",
        "Walentynki" => "Valentine's Day",
        "Dzień Kobiet" => "Women's Day",
        "Dzień Matki" => "Mother's Day",
        "Dzień Dziecka" => "Children's Day",
        "Dzień Ojca" => "Father's Day",
        "Dzień Chłopaka" => "Boys' Day",
        "Mikołajki" => "St Nicholas Day",
        _ => name,
    }
}

/// Sprawdzian/kartkówka (kind = "exam") albo zadanie domowe (kind = "homework") z Librusa.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct SchoolItem {
    pub id: String,
    pub kind: String,
    /// dzień sprawdzianu / termin oddania, "YYYY-MM-DD"
    pub date: String,
    #[serde(default)]
    pub time: String,
    #[serde(default)]
    pub subject: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub text: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct SchoolLesson {
    pub date: String,
    #[serde(default)]
    pub no: i64,
    pub from: String,
    pub to: String,
    #[serde(default)]
    pub subject: String,
    #[serde(default)]
    pub teacher: String,
    #[serde(default)]
    pub substitution: bool,
    #[serde(default)]
    pub cancelled: bool,
}

/// Dane z Librusa – tylko na tym urządzeniu (nie trafiają na Google Drive).
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct School {
    #[serde(default)]
    pub updated: String,
    #[serde(default)]
    pub items: Vec<SchoolItem>,
    #[serde(default)]
    pub lessons: Vec<SchoolLesson>,
}

/// To, co trafia na Google Drive (bez ustawień i dźwięków – te są per urządzenie).
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct SyncDoc {
    #[serde(default)]
    pub days: BTreeMap<String, String>,
    #[serde(default)]
    pub day_stamps: BTreeMap<String, i64>,
    #[serde(default)]
    pub notes: Vec<Note>,
    #[serde(default)]
    pub reminders: Vec<Reminder>,
    #[serde(default)]
    pub deleted: BTreeMap<String, i64>,
    #[serde(default)]
    pub profile: Option<Profile>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Occurrence {
    pub id: String,
    pub title: String,
    pub date: String,
    pub time: String,
    pub color: String,
    pub repeat: Repeat,
    pub enabled: bool,
}

pub fn parse_date(s: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(s.trim(), DATE_FMT).ok()
}

pub fn parse_time(s: &str) -> Option<NaiveTime> {
    let s = s.trim();
    NaiveTime::parse_from_str(s, "%H:%M")
        .or_else(|_| NaiveTime::parse_from_str(s, "%H:%M:%S"))
        .ok()
}

pub fn parse_dt(s: &str) -> Option<NaiveDateTime> {
    NaiveDateTime::parse_from_str(s.trim(), DT_FMT).ok()
}

pub fn fmt_dt(dt: NaiveDateTime) -> String {
    dt.format(DT_FMT).to_string()
}

fn is_leap(y: i32) -> bool {
    (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
}

pub fn days_in_month(y: i32, m: u32) -> u32 {
    match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        _ => {
            if is_leap(y) {
                29
            } else {
                28
            }
        }
    }
}

impl Reminder {
    pub fn start(&self) -> Option<NaiveDate> {
        parse_date(&self.date)
    }
    pub fn at(&self) -> Option<NaiveTime> {
        parse_time(&self.time)
    }

    /// Czy przypomnienie wypada w danym dniu.
    pub fn occurs_on(&self, day: NaiveDate) -> bool {
        let Some(d0) = self.start() else { return false };
        if day < d0 {
            return false;
        }
        match self.repeat {
            Repeat::None => day == d0,
            Repeat::Daily => true,
            Repeat::Weekly => day.weekday() == d0.weekday(),
            Repeat::Monthly => day.day() == d0.day().min(days_in_month(day.year(), day.month())),
            Repeat::Yearly => {
                let want = if d0.month() == 2 && d0.day() == 29 && !is_leap(day.year()) {
                    28
                } else {
                    d0.day()
                };
                day.month() == d0.month() && day.day() == want
            }
        }
    }

    /// Tytuł z emoji – do powiadomień.
    pub fn label(&self) -> String {
        if self.emoji.trim().is_empty() {
            self.title.clone()
        } else {
            format!("{} {}", self.emoji.trim(), self.title)
        }
    }

    pub fn is_important(&self) -> bool {
        self.important.unwrap_or(self.repeat == Repeat::Yearly)
    }

    /// Ostatnie wystąpienie <= now.
    pub fn last_occurrence(&self, now: NaiveDateTime) -> Option<NaiveDateTime> {
        let t = self.at()?;
        let today = now.date();
        for back in 0..=370 {
            let day = today - Duration::days(back);
            if self.occurs_on(day) {
                let dt = day.and_time(t);
                if dt <= now {
                    return Some(dt);
                }
            }
            if let Some(d0) = self.start() {
                if day < d0 {
                    break;
                }
            }
        }
        None
    }

    /// Najbliższe wystąpienie > now.
    pub fn next_occurrence(&self, now: NaiveDateTime) -> Option<NaiveDateTime> {
        let t = self.at()?;
        let today = now.date();
        for fwd in 0..=370 {
            let day = today + Duration::days(fwd);
            if self.occurs_on(day) {
                let dt = day.and_time(t);
                if dt > now {
                    return Some(dt);
                }
            }
        }
        None
    }

    /// Jeśli przypomnienie powinno teraz zadzwonić, zwraca moment wystąpienia.
    /// Zaległe wystąpienia (np. gdy komputer był wyłączony) dzwonią, o ile minęło mniej niż 6 h.
    pub fn due(&self, now: NaiveDateTime) -> Option<NaiveDateTime> {
        if !self.enabled {
            return None;
        }
        if let Some(s) = self.snoozed_until.as_deref().and_then(parse_dt) {
            if s <= now {
                return Some(s);
            }
        }
        let occ = self.last_occurrence(now)?;
        let fired = self.last_fired.as_deref().and_then(parse_dt);
        if fired.map_or(true, |f| occ > f) && now - occ <= Duration::hours(6) {
            Some(occ)
        } else {
            None
        }
    }

    /// Po zapisaniu: przeszłe wystąpienia uznajemy za "już obsłużone",
    /// żeby nowo dodane przypomnienie nie zadzwoniło od razu za coś, co minęło.
    pub fn arm(&mut self, now: NaiveDateTime) {
        self.last_fired = self.last_occurrence(now).map(fmt_dt);
        self.snoozed_until = None;
    }
}

impl Db {
    /// Stare dane (bez znaczników) dostają znacznik 1, żeby dało się je zsynchronizować.
    pub fn migrate(&mut self) {
        for k in self.days.keys() {
            self.day_stamps.entry(k.clone()).or_insert(1);
        }
        for n in self.notes.iter_mut().filter(|n| n.stamp == 0) {
            n.stamp = 1;
        }
        for r in self.reminders.iter_mut().filter(|r| r.updated == 0) {
            r.updated = 1;
        }
    }

    pub fn to_sync(&self) -> SyncDoc {
        let mut notes = self.notes.clone();
        notes.sort_by(|a, b| a.id.cmp(&b.id));
        let mut reminders: Vec<Reminder> = self
            .reminders
            .iter()
            .filter(|r| r.id != "__test__")
            .map(|r| Reminder { last_fired: None, snoozed_until: None, ..r.clone() })
            .collect();
        reminders.sort_by(|a, b| a.id.cmp(&b.id));
        SyncDoc {
            days: self.days.clone(),
            day_stamps: self.day_stamps.clone(),
            notes,
            reminders,
            deleted: self.deleted.clone(),
            profile: if self.profile.stamp > 0 { Some(self.profile.clone()) } else { None },
        }
    }

    /// Scala dane z innego urządzenia: wygrywa nowsza zmiana, usunięcia są zapamiętywane.
    pub fn merge(&mut self, r: &SyncDoc, now: NaiveDateTime) {
        if let Some(p) = &r.profile {
            if p.stamp > self.profile.stamp {
                self.profile = p.clone();
            } else if p.stamp == self.profile.stamp && self.profile.theme.is_empty() && !p.theme.is_empty() {
                // starsza wersja aplikacji zgubiła motyw przy tym samym znaczniku – uzupełnij
                self.profile.theme = p.theme.clone();
                self.profile.mode = p.mode.clone();
            }
            if p.stamp == self.profile.stamp && p.no_splash && !self.profile.no_splash {
                self.profile.no_splash = true;
            }
            if p.stamp == self.profile.stamp && self.profile.fx.is_empty() && !p.fx.is_empty() {
                self.profile.fx = p.fx.clone();
                self.profile.fx_level = p.fx_level;
            }
        }
        for (id, t) in &r.deleted {
            let e = self.deleted.entry(id.clone()).or_insert(0);
            if *t > *e {
                *e = *t;
            }
        }
        for rn in &r.notes {
            match self.notes.iter_mut().find(|n| n.id == rn.id) {
                Some(n) => {
                    if rn.stamp > n.stamp {
                        *n = rn.clone();
                    }
                }
                None => self.notes.push(rn.clone()),
            }
        }
        for rr in &r.reminders {
            match self.reminders.iter_mut().find(|l| l.id == rr.id) {
                Some(l) => {
                    if rr.updated > l.updated {
                        let snooze = l.snoozed_until.take();
                        *l = rr.clone();
                        l.arm(now);
                        l.snoozed_until = snooze;
                    } else if rr.updated == l.updated {
                        // Ten sam znacznik, ale starsza wersja aplikacji mogła zgubić nowe pola
                        // (emoji, głośność) – bez tego nigdy by do siebie nie dotarły.
                        if l.emoji.is_empty() && !rr.emoji.is_empty() {
                            l.emoji = rr.emoji.clone();
                        }
                        if l.volume.is_none() && rr.volume.is_some() {
                            l.volume = rr.volume;
                        }
                    }
                }
                None => {
                    let mut x = rr.clone();
                    x.arm(now);
                    self.reminders.push(x);
                }
            }
        }
        let del = &self.deleted;
        self.notes.retain(|n| del.get(&n.id).map_or(true, |t| n.stamp > *t));
        self.reminders.retain(|x| del.get(&x.id).map_or(true, |t| x.updated > *t));
        for (k, t) in &r.day_stamps {
            let lt = self.day_stamps.get(k).copied().unwrap_or(0);
            if *t > lt {
                self.day_stamps.insert(k.clone(), *t);
                match r.days.get(k) {
                    Some(txt) if !txt.trim().is_empty() => {
                        self.days.insert(k.clone(), txt.clone());
                    }
                    _ => {
                        self.days.remove(k);
                    }
                }
            }
        }
    }

    /// Przypomnienia o sprawdzianach i zadaniach: dzień wcześniej o ustalonej godzinie.
    /// Zwraca (kiedy, klucz, tytuł, treść) dla momentów w przedziale (from, to].
    pub fn school_alarms(&self, from: NaiveDateTime, to: NaiveDateTime) -> Vec<(NaiveDateTime, String, String, String)> {
        let mut out = Vec::new();
        if !self.settings.school_remind {
            return out;
        }
        let Some(t) = parse_time(&self.settings.school_remind_time) else { return out };
        for it in &self.school.items {
            let Some(d) = parse_date(&it.date) else { continue };
            let at = (d - Duration::days(1)).and_time(t);
            if at <= from || at > to {
                continue;
            }
            let subj = if it.subject.is_empty() { String::new() } else { format!(" – {}", it.subject) };
            let en = self.settings.lang == "en";
            let (title, body) = if it.kind == "exam" {
                let what = if it.title.is_empty() { tr(&self.settings.lang, "Sprawdzian", "Test") } else { it.title.clone() };
                (format!("{}{what}{subj}", if en { "Tomorrow: " } else { "Jutro: " }), it.text.clone())
            } else {
                let what = if it.title.is_empty() { it.text.clone() } else { it.title.clone() };
                (format!("{}{subj}", if en { "Due tomorrow: homework" } else { "Na jutro: zadanie" }), what)
            };
            out.push((at, format!("school:{}@{}", it.id, fmt_dt(at)), title, body));
        }
        out.sort_by(|a, b| a.0.cmp(&b.0));
        out
    }

    /// Ważne dni (przypomnienia z „Ważny dzień”) w przedziale dat, bez odhaczonych.
    pub fn important_days(&self, from: NaiveDate, to: NaiveDate) -> Vec<(NaiveDate, &Reminder)> {
        let mut out = Vec::new();
        let mut day = from;
        while day <= to {
            let key = day.format(DATE_FMT).to_string();
            for r in &self.reminders {
                if r.enabled && r.is_important() && r.ack != key && r.occurs_on(day) {
                    out.push((day, r));
                }
            }
            day += Duration::days(1);
        }
        out
    }

    /// Zapowiedzi: urodziny (po nazwie przypomnienia) i okazje z prezentem, N dni wcześniej.
    /// Zwraca (kiedy, klucz, tytuł, treść) dla momentów w przedziale (from, to].
    pub fn heads_up_alarms(&self, from: NaiveDateTime, to: NaiveDateTime) -> Vec<(NaiveDateTime, String, String, String)> {
        let st = &self.settings;
        let mut out = Vec::new();
        let Some(t) = parse_time(&st.heads_up_time) else { return out };
        let en = st.lang == "en";
        let when = |n: u32| match (n, en) {
            (1, false) => "Jutro".to_string(),
            (2, false) => "Pojutrze".to_string(),
            (7, false) => "Za tydzień".to_string(),
            (14, false) => "Za dwa tygodnie".to_string(),
            (n, false) => format!("Za {n} dni"),
            (1, true) => "Tomorrow".to_string(),
            (2, true) => "In 2 days".to_string(),
            (7, true) => "In a week".to_string(),
            (14, true) => "In two weeks".to_string(),
            (n, true) => format!("In {n} days"),
        };
        let mut day = from.date();
        while day <= to.date() {
            let at = day.and_time(t);
            if at > from && at <= to {
                for &n in &st.heads_up_days {
                    if n == 0 {
                        continue;
                    }
                    let target = day + Duration::days(n as i64);
                    let tkey = target.format(DATE_FMT).to_string();
                    if st.heads_up_birthdays {
                        for r in self.reminders.iter().filter(|r| r.enabled && is_celebration(&r.title) && r.occurs_on(target)) {
                            out.push((at, format!("soon:{}:{}:{}", r.id, tkey, n), format!("{}: {}", when(n), r.label()), tr(&st.lang, "Pomyśl o życzeniach i prezencie 🎁", "Think about wishes and a gift 🎁")));
                        }
                    }
                    if st.heads_up_occasions {
                        for (m, d, name) in GIFT_OCCASIONS {
                            if target.month() == *m && target.day() == *d {
                                let shown = if en { occasion_en(name) } else { name };
                                out.push((at, format!("soon:{name}:{tkey}:{n}"), format!("{}: {shown}", when(n)), tr(&st.lang, "Może warto coś przygotować 🎁", "Maybe prepare something 🎁")));
                            }
                        }
                    }
                }
            }
            day += Duration::days(1);
        }
        out
    }

    pub fn occurrences(&self, from: NaiveDate, to: NaiveDate) -> Vec<Occurrence> {
        let mut out = Vec::new();
        if to < from || (to - from).num_days() > 800 {
            return out;
        }
        let mut day = from;
        while day <= to {
            for r in &self.reminders {
                if r.occurs_on(day) {
                    out.push(Occurrence {
                        id: r.id.clone(),
                        title: r.title.clone(),
                        date: day.format(DATE_FMT).to_string(),
                        time: r.time.clone(),
                        color: r.color.clone(),
                        repeat: r.repeat,
                        enabled: r.enabled,
                    });
                }
            }
            day += Duration::days(1);
        }
        out.sort_by(|a, b| (&a.date, &a.time).cmp(&(&b.date, &b.time)));
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dt(s: &str) -> NaiveDateTime {
        parse_dt(s).unwrap()
    }
    fn rem(date: &str, time: &str, repeat: Repeat) -> Reminder {
        Reminder {
            id: "x".into(),
            title: "t".into(),
            date: date.into(),
            time: time.into(),
            repeat,
            enabled: true,
            ..Default::default()
        }
    }

    #[test]
    fn once() {
        let r = rem("2026-12-20", "08:30", Repeat::None);
        assert!(r.due(dt("2026-12-20T08:29")).is_none());
        assert_eq!(r.due(dt("2026-12-20T08:30")), Some(dt("2026-12-20T08:30")));
        assert!(r.due(dt("2026-12-20T15:00")).is_none()); // > 6 h
        assert_eq!(r.next_occurrence(dt("2026-12-01T00:00")), Some(dt("2026-12-20T08:30")));
        assert!(r.next_occurrence(dt("2026-12-21T00:00")).is_none());
    }

    #[test]
    fn fired_once_only() {
        let mut r = rem("2026-01-01", "07:00", Repeat::Daily);
        let now = dt("2026-03-05T07:00");
        let occ = r.due(now).unwrap();
        r.last_fired = Some(fmt_dt(occ));
        assert!(r.due(dt("2026-03-05T07:01")).is_none());
        assert_eq!(r.due(dt("2026-03-06T07:00")), Some(dt("2026-03-06T07:00")));
    }

    #[test]
    fn arm_skips_past() {
        let mut r = rem("2026-03-05", "07:00", Repeat::None);
        r.arm(dt("2026-03-05T09:00"));
        assert!(r.due(dt("2026-03-05T09:00")).is_none());
        let mut r2 = rem("2026-03-05", "10:00", Repeat::None);
        r2.arm(dt("2026-03-05T09:00"));
        assert!(r2.due(dt("2026-03-05T10:00")).is_some());
    }

    #[test]
    fn weekly_monthly_yearly() {
        let w = rem("2026-12-17", "12:00", Repeat::Weekly); // czwartek
        assert!(w.occurs_on(parse_date("2026-12-24").unwrap()));
        assert!(!w.occurs_on(parse_date("2026-12-23").unwrap()));
        let m = rem("2026-01-31", "12:00", Repeat::Monthly);
        assert!(m.occurs_on(parse_date("2026-02-28").unwrap()));
        assert!(m.occurs_on(parse_date("2026-04-30").unwrap()));
        assert!(!m.occurs_on(parse_date("2026-04-29").unwrap()));
        let y = rem("2024-02-29", "09:00", Repeat::Yearly);
        assert!(y.occurs_on(parse_date("2025-02-28").unwrap()));
        assert!(y.occurs_on(parse_date("2028-02-29").unwrap()));
        assert!(!y.occurs_on(parse_date("2028-02-28").unwrap()));
        let b = rem("1990-05-12", "08:00", Repeat::Yearly);
        assert_eq!(b.next_occurrence(dt("2026-12-17T23:00")), Some(dt("2027-05-12T08:00")));
    }

    #[test]
    fn snooze() {
        let mut r = rem("2026-01-01", "07:00", Repeat::Daily);
        r.last_fired = Some("2026-03-05T07:00".into());
        r.snoozed_until = Some("2026-03-05T07:05".into());
        assert!(r.due(dt("2026-03-05T07:04")).is_none());
        assert_eq!(r.due(dt("2026-03-05T07:05")), Some(dt("2026-03-05T07:05")));
    }

    #[test]
    fn merge_two_devices() {
        let now = dt("2026-12-18T09:00");
        let mut pc = Db::default();
        let mut phone = Db::default();
        let mut r = rem("2026-12-18", "08:00", Repeat::Daily);
        r.updated = 100;
        pc.reminders.push(r.clone());
        pc.days.insert("2026-12-18".into(), "z komputera".into());
        pc.day_stamps.insert("2026-12-18".into(), 100);
        phone.merge(&pc.to_sync(), now);
        assert_eq!(phone.reminders.len(), 1);
        // zaległe 08:00 nie dzwoni po synchronizacji
        assert!(phone.reminders[0].due(now).is_none());
        assert_eq!(phone.days["2026-12-18"], "z komputera");
        // telefon edytuje, komputer usuwa wcześniej -> edycja wygrywa
        phone.reminders[0].title = "nowa".into();
        phone.reminders[0].updated = 300;
        pc.reminders.clear();
        pc.deleted.insert("x".into(), 200);
        pc.merge(&phone.to_sync(), now);
        assert_eq!(pc.reminders.len(), 1);
        assert_eq!(pc.reminders[0].title, "nowa");
        // późniejsze usunięcie wygrywa
        pc.reminders.clear();
        pc.deleted.insert("x".into(), 400);
        phone.merge(&pc.to_sync(), now);
        assert!(phone.reminders.is_empty());
        // usunięcie notatki dnia
        pc.days.remove("2026-12-18");
        pc.day_stamps.insert("2026-12-18".into(), 500);
        phone.merge(&pc.to_sync(), now);
        assert!(phone.days.get("2026-12-18").is_none());
        assert_eq!(phone.to_sync(), pc.to_sync());
    }

    #[test]
    fn school_reminders() {
        let mut db = Db::default();
        db.school.items.push(SchoolItem { id: "ex-1".into(), kind: "exam".into(), date: "2026-12-21".into(), subject: "Matematyka".into(), title: "Sprawdzian".into(), ..Default::default() });
        db.school.items.push(SchoolItem { id: "hw-2".into(), kind: "homework".into(), date: "2026-12-22".into(), subject: "Fizyka".into(), title: "Zad. 5-8".into(), ..Default::default() });
        let a = db.school_alarms(dt("2026-12-20T00:00"), dt("2026-12-22T00:00"));
        assert_eq!(a.len(), 2);
        assert_eq!(a[0].0, dt("2026-12-20T18:00"));
        assert_eq!(a[0].2, "Jutro: Sprawdzian – Matematyka");
        assert_eq!(a[1].2, "Na jutro: zadanie – Fizyka");
        assert!(db.school_alarms(dt("2026-12-20T18:00"), dt("2026-12-20T19:00")).is_empty());
        db.settings.school_remind = false;
        assert!(db.school_alarms(dt("2026-12-20T00:00"), dt("2026-12-22T00:00")).is_empty());
        // stare dane bez pola ring dzwonią jak dawniej
        let r: Reminder = serde_json::from_str(r#"{"title":"a","date":"2026-01-01","time":"08:00"}"#).unwrap();
        assert!(r.ring);
    }

    #[test]
    fn important_days() {
        let mut db = Db::default();
        let mut b = rem("2000-12-20", "08:00", Repeat::Yearly);
        b.id = "bday".into();
        let mut w = rem("2026-12-01", "09:00", Repeat::Weekly);
        w.id = "gym".into();
        db.reminders = vec![b, w];
        let d = |s: &str| parse_date(s).unwrap();
        let ids = |db: &Db, x: &str| db.important_days(d(x), d(x)).iter().map(|(_, r)| r.id.clone()).collect::<Vec<_>>();
        assert_eq!(ids(&db, "2026-12-20"), vec!["bday"]);
        db.reminders[0].ack = "2026-12-20".into();
        assert!(ids(&db, "2026-12-20").is_empty());
        // za rok znowu aktywne
        assert_eq!(ids(&db, "2027-12-20"), vec!["bday"]);
        // zwykłe tylko po włączeniu „Ważny dzień”
        assert!(ids(&db, "2026-12-22").is_empty());
        db.reminders[1].important = Some(true);
        assert_eq!(ids(&db, "2026-12-22"), vec!["gym"]);
        db.reminders[0].important = Some(false);
        db.reminders[0].ack.clear();
        assert!(ids(&db, "2026-12-20").is_empty());
    }

    #[test]
    fn heads_up() {
        let mut db = Db::default();
        let mut b = rem("2001-12-25", "08:00", Repeat::Yearly);
        b.title = "Urodziny Ani".into();
        db.reminders.push(b);
        let a = db.heads_up_alarms(dt("2026-12-18T00:00"), dt("2026-12-19T00:00"));
        assert_eq!(a.len(), 1);
        assert_eq!(a[0].0, dt("2026-12-18T10:00"));
        assert_eq!(a[0].2, "Za tydzień: Urodziny Ani");
        // okazje: 26 maja – Dzień Matki, tydzień wcześniej 19 maja
        let m = db.heads_up_alarms(dt("2027-05-19T00:00"), dt("2027-05-20T00:00"));
        assert!(m.iter().any(|x| x.2 == "Za tydzień: Dzień Matki"));
        db.settings.heads_up_days = vec![7, 1];
        let both = db.heads_up_alarms(dt("2026-12-24T00:00"), dt("2026-12-25T00:00"));
        assert!(both.iter().any(|x| x.2 == "Jutro: Urodziny Ani"));
        assert!(!is_celebration("Leki"));
        assert!(is_celebration("ROCZNICA ślubu"));
    }

    #[test]
    fn disabled_and_range() {
        let mut r = rem("2026-01-01", "07:00", Repeat::Daily);
        r.enabled = false;
        assert!(r.due(dt("2026-03-05T07:00")).is_none());
        let db = Db { reminders: vec![rem("2026-12-01", "09:00", Repeat::Weekly)], ..Default::default() };
        let o = db.occurrences(parse_date("2026-12-01").unwrap(), parse_date("2026-12-31").unwrap());
        assert_eq!(o.len(), 5);
    }

    #[test]
    fn merge_fills_lost_emoji() {
        let now = dt("2026-03-05T07:00");
        let mut pc = Db::default();
        let mut r = Reminder { id: "a".into(), title: "Leki".into(), date: "2026-03-05".into(), time: "08:00".into(), updated: 5, ..Default::default() };
        r.emoji = "💊".into();
        r.volume = Some(0.5);
        pc.reminders.push(r.clone());
        // telefon ze starszą wersją: to samo przypomnienie, ten sam znacznik, bez emoji
        let mut phone = Db::default();
        let mut old = r.clone();
        old.emoji.clear();
        old.volume = None;
        phone.reminders.push(old);
        phone.merge(&pc.to_sync(), now);
        assert_eq!(phone.reminders[0].emoji, "💊");
        assert_eq!(phone.reminders[0].volume, Some(0.5));
        // i w drugą stronę nic nie psuje
        pc.merge(&phone.to_sync(), now);
        assert_eq!(pc.reminders[0].emoji, "💊");
    }
}