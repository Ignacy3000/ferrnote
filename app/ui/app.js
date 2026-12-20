"use strict";
// Ferrnote – interfejs

const T = window.__TAURI__;
const api = (cmd, args = {}) => T.core.invoke(cmd, args);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ───────── daty ─────────
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const todayIso = () => iso(new Date());
const EN_UI = window.LANG === "en";
const MONTHS = EN_UI ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  : ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const MONTHS_GEN = EN_UI ? MONTHS : ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
const DAYS = EN_UI ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] : ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const DAYS_PL_PLURAL = EN_UI ? ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"] : ["niedziele", "poniedziałki", "wtorki", "środy", "czwartki", "piątki", "soboty"];
const DOW = EN_UI ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// po angielsku: „December 19, 2026” / „December 19”
const longDate = (d) => (EN_UI ? `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` : `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`);
const shortDate = (d) => (EN_UI ? `${MONTHS[d.getMonth()]} ${d.getDate()}` : `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`);
function rel(dateIso) {
  const diff = Math.round((fromIso(dateIso) - fromIso(todayIso())) / 864e5);
  if (diff === 0) return "dziś";
  if (diff === 1) return "jutro";
  if (diff === 2) return "pojutrze";
  if (diff > 2 && diff < 7) return `za ${diff} dni`;
  if (diff < 0) return shortDate(fromIso(dateIso));
  const d = fromIso(dateIso);
  return d.getFullYear() === new Date().getFullYear() ? shortDate(d) : `${shortDate(d)} ${d.getFullYear()}`;
}
const REPEAT = { none: "Jednorazowo", daily: "Codziennie", weekly: "Co tydzień", monthly: "Co miesiąc", yearly: "Co roku" };
function describe(r) {
  const d = fromIso(r.date);
  switch (r.repeat) {
    case "daily": return "Codziennie";
    case "weekly": return `Co tydzień · ${DAYS_PL_PLURAL[d.getDay()]}`;
    case "monthly": return `Co miesiąc · dnia ${d.getDate()}.`;
    case "yearly": return `Co roku · ${shortDate(d)}`;
    default: return `Jednorazowo · ${longDate(d)}`;
  }
}

// ───────── święta ─────────
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
const VOIVODESHIPS = ["dolnośląskie", "kujawsko-pomorskie", "lubelskie", "lubuskie", "łódzkie", "małopolskie", "mazowieckie", "opolskie", "podkarpackie", "podlaskie", "pomorskie", "śląskie", "świętokrzyskie", "warmińsko-mazurskie", "wielkopolskie", "zachodniopomorskie"];
// terminy ferii zimowych ogłoszone przez MEN (rok kalendarzowy -> tury)
const FERIE = {
  2026: [["2026-01-19", "2026-02-01", "mazowieckie,pomorskie,podlaskie,świętokrzyskie,warmińsko-mazurskie"], ["2026-02-02", "2026-02-15", "dolnośląskie,kujawsko-pomorskie,łódzkie,zachodniopomorskie,małopolskie,opolskie"], ["2026-02-16", "2026-03-01", "podkarpackie,lubelskie,wielkopolskie,lubuskie,śląskie"]],
  2027: [["2027-01-18", "2027-01-31", "dolnośląskie,łódzkie,opolskie,podkarpackie,podlaskie,śląskie"], ["2027-02-01", "2027-02-14", "lubelskie,mazowieckie,pomorskie,świętokrzyskie"], ["2027-02-15", "2027-02-28", "kujawsko-pomorskie,lubuskie,małopolskie,warmińsko-mazurskie,wielkopolskie,zachodniopomorskie"]],
};
const HOL_CACHE = {};
function holidaysOfYear(y, voiv) {
  const key = y + "|" + voiv;
  if (HOL_CACHE[key]) return HOL_CACHE[key];
  const out = {};
  const add = (d, name, kind, extra = {}) => { const k = typeof d === "string" ? d : iso(d); (out[k] ||= []).push({ name, kind, ...extra }); };
  const md = (m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const E = easter(y), ed = (n) => addDays(E, n);
  const range = (from, to, name) => { for (let d = fromIso(from); d <= fromIso(to); d = addDays(d, 1)) add(d, name, "school", { band: true }); };
  // dni ustawowo wolne
  [[md(1, 1), "Nowy Rok"], [md(1, 6), "Trzech Króli"], [ed(0), "Wielkanoc"], [ed(1), "Poniedziałek Wielkanocny"], [md(5, 1), "Święto Pracy"], [md(5, 3), "Święto Konstytucji 3 Maja"],
   [ed(49), "Zielone Świątki"], [ed(60), "Boże Ciało"], [md(8, 15), "Wniebowzięcie NMP"], [md(11, 1), "Wszystkich Świętych"], [md(11, 11), "Święto Niepodległości"],
   ...(y >= 2025 ? [[md(12, 24), "Wigilia"]] : []), [md(12, 25), "Boże Narodzenie"], [md(12, 26), "Drugi dzień świąt"]].forEach(([d, n]) => add(d, n, "public", { off: true }));
  // okazje rodzinne
  [[md(1, 21), "Dzień Babci"], [md(1, 22), "Dzień Dziadka"], [md(5, 26), "Dzień Matki"], [md(6, 1), "Dzień Dziecka"], [md(6, 23), "Dzień Ojca"]].forEach(([d, n]) => add(d, n, "family"));
  // inne popularne dni
  [[ed(-52), "Tłusty czwartek"], [md(2, 14), "Walentynki"], [md(3, 8), "Dzień Kobiet"], [md(4, 1), "Prima aprilis"], [md(9, 30), "Dzień Chłopaka"], [md(10, 31), "Halloween"],
   [md(11, 2), "Zaduszki"], [md(11, 29), "Andrzejki"], [md(12, 6), "Mikołajki"], [md(12, 31), "Sylwester"]].forEach(([d, n]) => add(d, n, "other"));
  // szkoła
  add(md(10, 14), "Dzień Nauczyciela", "school");
  let start = new Date(y, 8, 1);
  if (start.getDay() === 5 || start.getDay() === 6) start = addDays(start, 8 - start.getDay()); // pt/sob -> poniedziałek
  add(start, "Początek roku szkolnego", "school");
  let end = new Date(y, 5, 21);
  while (end.getDay() !== 5) end = addDays(end, 1); // pierwszy piątek po 20 czerwca
  add(end, "Koniec roku szkolnego", "school");
  range(iso(addDays(end, 1)), md(8, 31), "Wakacje");
  range(md(12, 23), md(12, 31), "Przerwa świąteczna");
  range(iso(ed(-3)), iso(ed(2)), "Przerwa wielkanocna");
  for (const [from, to, list] of FERIE[y] || []) if (list.split(",").includes(voiv)) range(from, to, "Ferie zimowe");
  return (HOL_CACHE[key] = out);
}
function holidaysOn(k) {
  const s = (S.db && S.db.settings) || {};
  const on = { public: s.hol_public !== false, family: s.hol_family !== false, other: s.hol_other !== false, school: s.hol_school !== false };
  return (holidaysOfYear(Number(k.slice(0, 4)), s.voivodeship || "mazowieckie")[k] || []).filter((h) => on[h.kind]);
}

// ───────── ikony ─────────
const I = (p, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
const ICON = {
  today: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  calendar: I('<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><circle cx="8" cy="14" r=".6" fill="currentColor"/><circle cx="12" cy="14" r=".6" fill="currentColor"/><circle cx="16" cy="14" r=".6" fill="currentColor"/>'),
  bell: I('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  notes: I('<path d="M5 3.5h10l4 4V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"/><path d="M14.5 3.5V8H19M8 12.5h8M8 16.5h5"/>'),
  sound: I('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'),
  settings: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'),
  left: I('<path d="M15 18l-6-6 6-6"/>'),
  right: I('<path d="M9 18l6-6-6-6"/>'),
  cut: I('<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.6L20 18M8.2 16.4L20 6"/>'),
  edit: I('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  trash: I('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  play: I('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  stop: I('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>'),
  pin: I('<path d="M9 3.5h6l-1 6 3 3v1.5H7V12.5l3-3z"/><path d="M12 15v6"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  repeat: I('<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5V10a4.5 4.5 0 0 1 4.5-4.5H20M7 21.5l-3-3 3-3"/><path d="M20 12.5V14a4.5 4.5 0 0 1-4.5 4.5H4"/>'),
  upload: I('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  star: I('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>'),
  school: I('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/><path d="M22 9v6"/>'),
  bellOff: I('<path d="M6 16V11a6 6 0 0 1 9.5-4.9M18 11v5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0M3 3l18 18"/>'),
  user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  power: I('<path d="M12 3v9"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>'),
};
const COLORS = ["#e11d48", "#ff4d79", "#c026d3", "#8b3dff", "#6366f1", "#38bdf8", "#10b981", "#f59e0b"];

// ───────── stan ─────────
const S = { db: null, version: "", platform: "windows", google: null, update: null, account: null, accounts: null, librus: null, schoolDay: null, view: "today", cal: null, rem: { filter: "all", q: "" }, noteQ: "", playing: null };
const NAV = [
  ["today", "Dziś", ICON.today],
  ["calendar", "Kalendarz", ICON.calendar],
  ["reminders", "Przypomnienia", ICON.bell],
  ["notes", "Zapiski", ICON.notes],
  ["school", "Szkoła", ICON.school],
  ["sounds", "Dzwonki", ICON.sound],
  ["settings", "Ustawienia", ICON.settings],
];

async function load() {
  const snap = await api("get_state");
  apply(snap);
}
function apply(snap) {
  S.db = snap.db;
  S.version = snap.version;
  S.platform = snap.platform || "windows";
  S.account = snap.account || null;
  document.body.classList.toggle("is-android", S.platform === "android");
  document.body.classList.toggle("calm", !!S.db.settings.reduce_motion);
  const pr = S.db.profile || {};
  applyTheme(pr.theme || "ferrnote", pr.mode || "dark");
  flintSplash();
  if (typeof syncAppLang === "function") syncAppLang(S.db.settings.lang || "pl");
  applyFx();
  // dźwięki tylko na komputerze
  SFX.configure(S.platform !== "android" && S.db.settings.ui_sounds !== false, S.db.settings.ui_volume ?? 0.4);
}

// ───────── nawigacja ─────────
function buildNav() {
  const nav = $("#nav");
  nav.insertAdjacentHTML("beforeend", NAV.map(([id, label, ic]) => `<button data-nav="${id}">${ic}<span>${label}</span><span class="badge" data-badge="${id}" hidden></span></button>`).join(""));
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("[data-nav]");
    if (b) go(b.dataset.nav);
  });
}
function moveNavPill() {
  const b = $(`[data-nav="${S.view}"]`);
  $$("[data-nav]").forEach((x) => x.classList.toggle("active", x === b));
  const pill = $("#navPill");
  if (!b) return;
  if (isMobile()) { pill.style.width = b.offsetWidth + "px"; pill.style.transform = `translateX(${b.offsetLeft}px)`; }
  else { pill.style.width = ""; pill.style.transform = `translateY(${b.offsetTop}px)`; }
}
const isMobile = () => window.matchMedia("(max-width: 760px)").matches;
function updateNavVisibility() {
  const hasSchool = !!(S.librus && S.librus.connected);
  const b = $('[data-nav="school"]');
  if (b) b.style.display = hasSchool ? "" : "none";
  if (!hasSchool && S.view === "school") go("today");
  moveNavPill();
}
function updateBadges(todayCount) {
  const el = $('[data-badge="today"]');
  if (todayCount > 0) { el.hidden = false; el.textContent = todayCount; } else el.hidden = true;
}

const VIEWS = {};
let renderSeq = 0;
async function go(view, opts = {}) {
  const changed = view !== S.view;
  if (changed) SFX.view();
  S.view = view;
  moveNavPill();
  await render({ anim: opts.anim ?? changed, transition: opts.transition });
}
async function render({ anim = false, transition = null } = {}) {
  const seq = ++renderSeq;
  const build = VIEWS[S.view];
  const out = await build();
  if (seq !== renderSeq) return;
  const el = $("#view");
  const swap = () => {
    el.classList.toggle("noanim", !anim);
    el.innerHTML = `<div class="vwrap">${out.html}</div>`;
    if (anim) el.scrollTop = 0;
    out.bind?.(el.firstElementChild);
  };
  const calm = document.body.classList.contains("calm");
  if (anim && document.startViewTransition && !calm) {
    transition?.before?.();
    const vt = document.startViewTransition(swap);
    vt.finished.finally(() => transition?.after?.());
  } else swap();
}

// ───────── Dziś ─────────
function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Dobrej nocy";
  if (h < 12) return "Dzień dobry";
  if (h < 18) return "Miłego popołudnia";
  return "Dobry wieczór";
}
function clockHtml() {
  const n = new Date();
  return `${pad(n.getHours())}:${pad(n.getMinutes())}<small>${pad(n.getSeconds())}</small>`;
}
function occRow(o, { showWhen = false, past = false } = {}) {
  const repIco = o.repeat !== "none" ? `<span class="rep-ico" title="${REPEAT[o.repeat]}">${ICON.repeat}</span>` : "";
  return `<div class="occ ${past ? "past" : ""}" data-edit-rem="${o.id}" style="${o.color ? `--c:${o.color}` : ""}">
    <span class="tm">${esc(o.time)}</span>${markHtml(S.db.reminders.find((r) => r.id === o.id))}
    <span class="info"><b>${esc(o.title)}</b><small>${repIco}${REPEAT[o.repeat]}</small></span>
    ${showWhen ? `<span class="when">${rel(o.date)}</span>` : ""}
  </div>`;
}

VIEWS.today = async () => {
  const t = todayIso();
  const [todays, next] = await Promise.all([api("occurrences", { from: t, to: t }), api("next_occurrences", { limit: 8 })]);
  const now = new Date();
  const nowHM = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const active = todays.filter((o) => o.enabled);
  const important = active.map((o) => S.db.reminders.find((r) => r.id === o.id)).filter((r) => r && isImportant(r) && r.ack !== t);
  updateBadges(active.filter((o) => o.time >= nowHM).length);
  const pinned = S.db.notes.filter((n) => n.pinned).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 6);
  const upcoming = next.map(([, o]) => o).filter((o) => !(o.date === t));
  const school = S.db.school || { items: [], lessons: [] };
  const hasSchool = S.librus && S.librus.connected;
  const lessonDay = pickLessonDay(school.lessons, nowHM);
  const dayLessons = school.lessons.filter((l) => l.date === lessonDay);
  const soon = school.items.filter((x) => x.date >= t && x.date <= iso(addDays(new Date(), 14)));
  const d = new Date();
  return {
    html: `
    <div class="today-hero">
      <div>
        <div class="greet">${avatarHtml("sm")}${greeting()}${myNick() ? `, ${esc(myNick())}` : ""} ✦</div>
        <h1>${cap(DAYS[d.getDay()])}</h1>
        <div class="date">${longDate(d)} · ${dayOfYear(d)}. dzień roku</div>
        ${holidaysOn(t).filter((h) => !h.band).length ? `<div class="hol-today">${holidaysOn(t).filter((h) => !h.band).map((h) => `<span class="${h.off ? "off" : ""}">✦ ${esc(h.name)}</span>`).join("")}</div>` : ""}
      </div>
      <div class="clock" id="clock">${clockHtml()}</div>
    </div>
    ${important.length ? `<div class="important stagger">${important.map((r, i) => `<div class="card imp" style="--i:${i};${r.color ? `--c:${r.color}` : ""}">
        <div class="imp-ico">${esc(r.emoji || (r.repeat === "yearly" ? "🎂" : "✦"))}</div>
        <div class="imp-txt"><small>Dziś ważny dzień</small><b>${esc(r.title)}</b>${r.note ? `<span>${esc(r.note)}</span>` : ""}</div>
        <button class="btn primary" data-ack="${r.id}">Odhacz</button></div>`).join("")}</div>` : ""}
    ${soonHtml()}
    <div class="today-grid stagger">
      ${dailyCardHtml(t)}
      <div class="card" style="--i:0">
        <h3><span class="dot"></span>Notatka na dziś <span class="act saved" id="saved">${S.db.days[t] ? "Zapisane" : ""}</span></h3>
        <textarea class="input textarea day-note" id="dayNote" placeholder="Co dziś ważnego? Plany, myśli, rzeczy do zapamiętania…">${esc(S.db.days[t] || "")}</textarea>
      </div>
      <div class="card" style="--i:1">
        <h3><span class="dot"></span>Dzisiaj <span class="act"><button class="btn sm primary" data-new-rem="${t}">${ICON.plus}Przypomnienie</button></span></h3>
        ${active.length ? active.map((o) => occRow(o, { past: o.time < nowHM })).join("") : `<div class="empty"><b>Spokojny dzień</b>Brak przypomnień na dziś.</div>`}
      </div>
      <div class="card" style="--i:2">
        <h3><span class="dot"></span>Nadchodzące</h3>
        ${upcoming.length ? upcoming.slice(0, 6).map((o) => occRow(o, { showWhen: true })).join("") : `<div class="empty"><b>Nic na horyzoncie</b>Dodaj urodziny, rocznice albo codzienne dzwonki.</div>`}
      </div>
      ${hasSchool ? `<div class="card" style="--i:3">
        <h3><span class="dot"></span>${lessonDay === t ? "Lekcje dziś" : lessonDay ? `Lekcje · ${rel(lessonDay)}` : "Lekcje"}</h3>
        ${dayLessons.length ? dayLessons.map(lessonRow).join("") : `<div class="empty"><b>Brak lekcji</b>W planie nic nie ma na najbliższe dni.</div>`}
      </div>
      <div class="card" style="--i:4">
        <h3><span class="dot"></span>Szkoła · 2 tygodnie <span class="act"><button class="btn sm" data-go="school">Wszystko</button></span></h3>
        ${soon.length ? soon.slice(0, 7).map((x) => schoolRow(x, true)).join("") : `<div class="empty"><b>Luz</b>Żadnych sprawdzianów ani zadań w najbliższych dniach.</div>`}
      </div>` : ""}
      <div class="card" style="--i:5">
        <h3><span class="dot"></span>Przypięte zapiski <span class="act"><button class="btn sm" data-new-note>${ICON.plus}Zapisek</button></span></h3>
        ${pinned.length ? `<div class="mini-notes">${pinned.map(noteCard).join("")}</div>` : `<div class="empty"><b>Brak przypiętych</b>Przypnij ważny zapisek, a pojawi się tutaj.</div>`}
      </div>
    </div>`,
    bind: (el) => {
      $$("[data-ack]", el).forEach((b) => b.addEventListener("click", async () => {
        b.closest(".imp").classList.add("leaving");
        SFX.success();
        apply(await api("ack_day", { id: b.dataset.ack }));
        toast("Odhaczone – przypomni się następnym razem ✦");
        setTimeout(() => render(), 450); refreshSide();
      }));
      bindDayNote($("#dayNote", el), t, $("#saved", el));
      bindCommon(el);
      fillDayInfo(el, t);
    },
  };
};
// ───────── szkoła (Librus) ─────────
function pickLessonDay(lessons, nowHM) {
  const t = todayIso();
  const days = [...new Set(lessons.map((l) => l.date))].sort();
  const today = lessons.filter((l) => l.date === t);
  if (today.length && today[today.length - 1].to > nowHM) return t;
  return days.find((d) => d > t) || (today.length ? t : "");
}
function lessonRow(l) {
  const cls = l.cancelled ? "cancelled" : l.substitution ? "subst" : "";
  return `<div class="lesson ${cls}"><span class="no">${l.no || ""}</span><span class="tm">${esc(l.from)}<small>${esc(l.to)}</small></span>
    <span class="info"><b>${esc(l.subject)}</b><small>${l.cancelled ? "Odwołana" : l.substitution ? "Zastępstwo · " + esc(l.teacher) : esc(l.teacher)}</small></span></div>`;
}
const KIND = { exam: { label: "Sprawdzian", color: "#f59e0b" }, homework: { label: "Zadanie", color: "#38bdf8" } };
function schoolRow(x, showWhen) {
  const k = KIND[x.kind] || KIND.exam;
  const title = x.kind === "exam" ? (x.title || "Sprawdzian") : (x.title || x.text || "Zadanie domowe");
  return `<div class="occ school-item" style="--c:${k.color}" data-school="${esc(x.id)}">
    <span class="tag-kind">${x.kind === "exam" ? "SPR" : "ZAD"}</span><span class="bar"></span>
    <span class="info"><b>${esc(x.subject || title)}</b><small>${esc(x.subject ? title : "")}${x.time ? " · " + esc(x.time) : ""}</small></span>
    ${showWhen ? `<span class="when">${rel(x.date)}</span>` : ""}
  </div>`;
}
function showSchoolItem(id) {
  const x = (S.db.school.items || []).find((i) => i.id === id);
  if (!x) return;
  const k = KIND[x.kind] || KIND.exam;
  openModal(`<h2><span class="pill" style="background:${k.color}">${x.kind === "exam" ? esc(x.title || "Sprawdzian") : "Zadanie domowe"}</span></h2>
    <div class="stack">
      <div><b style="font:700 20px var(--display)">${esc(x.subject || "Librus")}</b><div style="color:var(--muted)">${cap(DAYS[fromIso(x.date).getDay()])}, ${longDate(fromIso(x.date))}${x.time ? ", " + esc(x.time) : ""} · ${rel(x.date)}</div></div>
      ${x.kind === "homework" && x.title ? `<div><b>${esc(x.title)}</b></div>` : ""}
      ${x.text ? `<div style="white-space:pre-wrap;line-height:1.6">${esc(x.text)}</div>` : `<div style="color:var(--faint)">Brak opisu w Librusie.</div>`}
    </div>
    <div class="foot"><span class="spacer"></span><button class="btn primary" data-close>OK</button></div>`);
}

VIEWS.school = async () => {
  const school = S.db.school || { items: [], lessons: [] };
  const t = todayIso();
  const days = [...new Set(school.lessons.map((l) => l.date))].sort();
  const nowHM = `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
  if (!S.schoolDay || !days.includes(S.schoolDay)) S.schoolDay = pickLessonDay(school.lessons, nowHM) || days[0] || t;
  const exams = school.items.filter((x) => x.kind === "exam" && x.date >= t);
  const hws = school.items.filter((x) => x.kind === "homework" && x.date >= t);
  const L = S.librus || {};
  return {
    html: `
    <div class="view-head">
      <div><h1>Szkoła</h1><div class="sub">Z Librusa${L.updated ? ` · aktualne na ${esc(L.updated.slice(11))}` : ""}${L.error ? ` · <span style="color:#ff8fb0">${esc(L.error)}</span>` : ""}</div></div>
      <div class="spacer"></div>
      <button class="btn" id="lRefresh">${L.busy ? `<span class="spin"></span>` : ""}Odśwież</button>
    </div>
    <div class="school-grid stagger">
      <div class="card" style="--i:0">
        <h3><span class="dot"></span>Plan lekcji</h3>
        <div class="chips" style="margin-bottom:10px">${days.map((d) => `<button class="chip ${d === S.schoolDay ? "on" : ""}" data-sday="${d}">${DOW[(fromIso(d).getDay() + 6) % 7]} ${fromIso(d).getDate()}</button>`).join("")}</div>
        ${school.lessons.filter((l) => l.date === S.schoolDay).map(lessonRow).join("") || `<div class="empty"><b>Brak lekcji</b>Tego dnia nic nie ma w planie.</div>`}
      </div>
      <div class="card" style="--i:1">
        <h3><span class="dot" style="background:#f59e0b;box-shadow:0 0 10px #f59e0b"></span>Sprawdziany i kartkówki</h3>
        ${exams.map((x) => schoolRow(x, true)).join("") || `<div class="empty"><b>Nic nie zapowiedziano</b>Gdy nauczyciel wpisze sprawdzian, pojawi się tutaj.</div>`}
      </div>
      <div class="card" style="--i:2">
        <h3><span class="dot" style="background:#38bdf8;box-shadow:0 0 10px #38bdf8"></span>Zadania domowe</h3>
        ${hws.map((x) => schoolRow(x, true)).join("") || `<div class="empty"><b>Brak zadań</b>Twoja szkoła może nie wpisywać zadań do Librusa.</div>`}
      </div>
    </div>`,
    bind: (el) => {
      el.addEventListener("click", (e) => {
        const d = e.target.closest("[data-sday]");
        if (d) { S.schoolDay = d.dataset.sday; render(); return; }
        const x = e.target.closest("[data-school]");
        if (x) showSchoolItem(x.dataset.school);
      });
      $("#lRefresh", el).addEventListener("click", librusRefresh);
    },
  };
};
async function loadLibrus() { try { S.librus = await api("librus_status"); } catch (e) { S.librus = null; } updateNavVisibility(); }
async function librusRefresh() {
  toast("Pobieram z Librusa…");
  try { await api("librus_refresh"); await load(); toast("Librus aktualny ✦"); } catch (e) { toast(String(e)); }
  await loadLibrus(); render();
}

// ───────── ekran startowy Flint Studio ─────────
function flintSplash() {
  if (S.splashed) return;
  S.splashed = true;
  if (S.db?.profile?.no_splash || S.db?.settings?.reduce_motion || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = document.createElement("div");
  el.className = "flint-splash";
  el.innerHTML = `<div class="fs-in"><img src="flint.svg" alt=""><b>Flint Studio</b><small translate="no">Ferrnote</small></div>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("out"), 1250);
  setTimeout(() => el.remove(), 1900);
}

// ───────── efekty w tle ─────────
const WX = { state: "idle", data: null, err: "", timer: 0, at: 0 };
/** Zapis efektów: lista po przecinku, np. "snow,stars" (puste / "off" = wyłączone). */
const fxCfg = () => {
  const p = S.db?.profile || {};
  const list = (p.fx || "off").split(",").map((x) => x.trim()).filter((x) => x && x !== "off");
  return { list, level: p.fx_level || 0.5 };
};
/** Włącza wybrane efekty (przy „według pogody” – dokłada śnieg/deszcz, gdy naprawdę pada). */
function applyFx() {
  if (typeof setFxList !== "function") return;
  const { list, level } = fxCfg();
  if (S.db?.settings?.reduce_motion || !list.length) { clearInterval(WX.timer); WX.timer = 0; return setFxList([]); }
  const out = new Map(list.filter((k) => k !== "weather").map((k) => [k, level]));
  if (list.includes("weather")) {
    if (WX.data) {
      const [k, w] = fxFromWeather(WX.data.code);
      if (k !== "off") out.set(k, Math.max(out.get(k) || 0, Math.min(1, w * (level / 0.5))));
    }
    if (!WX.timer) WX.timer = setInterval(() => !document.hidden && refreshWeather(), 30 * 60 * 1000);
    if (!WX.at || Date.now() - WX.at > 25 * 60 * 1000) refreshWeather();
  } else { clearInterval(WX.timer); WX.timer = 0; }
  setFxList([...out.entries()]);
}
function refreshWeather() {
  if (!navigator.geolocation) { WX.state = "err"; WX.err = "To urządzenie nie udostępnia lokalizacji."; return paintWx(); }
  WX.state = "loading"; WX.at = Date.now(); paintWx();
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      WX.data = await api("weather", { lat: pos.coords.latitude, lon: pos.coords.longitude });
      WX.state = "ok"; WX.err = "";
    } catch (e) { WX.state = "err"; WX.err = String(e); }
    paintWx(); if (fxCfg().list.includes("weather")) applyFx();
  }, (e) => {
    WX.state = "err";
    WX.err = e.code === 1 ? "Brak zgody na lokalizację – zezwól w ustawieniach systemu." : "Nie udało się ustalić lokalizacji (włącz usługi lokalizacji).";
    paintWx();
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 30 * 60 * 1000 });
}
function wxHtml() {
  if (!fxCfg().list.includes("weather")) return "";
  if (WX.state === "loading") return `<span class="wx">📍 Sprawdzam pogodę…</span>`;
  if (WX.state === "err") return `<span class="wx err">⚠️ ${esc(WX.err)} <button class="btn ghost sm" data-wx-retry>Spróbuj ponownie</button></span>`;
  if (WX.data) {
    const [k] = fxFromWeather(WX.data.code);
    const what = { snow: "pada śnieg", rain: "pada deszcz", off: "nic nie pada" }[k];
    return `<span class="wx">📍 Teraz u Ciebie: <b>${esc(weatherLabel(WX.data.code))}</b>, ${Math.round(WX.data.temp)}°C · ${what}</span>`;
  }
  return "";
}
function paintWx() { const el = $("#wxInfo"); if (el) el.innerHTML = wxHtml(); }

// ───────── emoji ─────────
const EMOJI_GRID = [
  ["Okazje", "🎂 🎁 🎉 🥳 💐 💍 ❤️ 🎄 🐣 🎈 🍾 🕯️"],
  ["Zdrowie", "💊 🩺 🦷 🏋️ 🏃 🧘 🚴 🏊 💧 🛏️ 🍎 😷"],
  ["Szkoła i praca", "📚 📝 🏫 🎓 💼 💻 📞 ✉️ 📅 📊 🧪 🖊️"],
  ["Dom", "🛒 🧹 🧺 🍽️ ☕ 🌱 🗑️ 🔑 🐕 🐈 🛠️ 💡"],
  ["Pieniądze", "💸 💰 🧾 💳 🏦 📈"],
  ["Podróże", "✈️ 🧳 🚆 🚗 ⛽ 🏖️ 🏔️ 🗺️"],
  ["Rozrywka", "🎬 🎵 ⚽ 🎮 📖 🎨 🎤 🎟️"],
  ["Inne", "⏰ ⭐ 🔥 ✅ ❗ 🌙 ☀️ 📌"],
];
const EMOJI_HINTS = [
  [/urodzin|osiemnastk|birthday|bday/, "🎂"], [/imienin|name day/, "💐"], [/rocznic|ślub|anniversary|wedding/, "💍"], [/lek|tablet|witamin|pigułk|pill|medicine|vitamin/, "💊"],
  [/doctor|dentist/, "🩺"], [/workout|gym|training/, "🏋️"], [/test|exam|quiz/, "📝"], [/homework|study|school/, "📚"], [/shopping|groceries/, "🛒"], [/gift|present/, "🎁"],
  [/call|phone/, "📞"], [/bill|rent|payment/, "💸"], [/flight|airport/, "✈️"], [/trip|holiday|vacation/, "🧳"], [/party/, "🎉"], [/movie|film/, "🎬"], [/dog|walk/, "🐕"], [/christmas/, "🎄"],
  [/lekarz|wizyt|przychodn/, "🩺"], [/dentyst/, "🦷"], [/trening|siłown|gym/, "🏋️"], [/bieg/, "🏃"], [/basen|pływ/, "🏊"], [/rower/, "🚴"],
  [/sprawdzian|kartkówk|egzamin|test/, "📝"], [/zadani|lekcj|nauk|szkoł/, "📚"], [/książ|czyta/, "📖"], [/zakup|sklep|lista/, "🛒"],
  [/prezent/, "🎁"], [/spotkani|zebrani/, "🤝"], [/zadzwoń|telefon|rozmow/, "📞"], [/mail/, "✉️"],
  [/rachun|opłat|czynsz|przelew|faktur/, "💸"], [/wypłat|pensj/, "💰"], [/samolot|lot |lotnisk/, "✈️"], [/podróż|wyjazd|wakacj|urlop/, "🧳"],
  [/pociąg/, "🚆"], [/samoch|auto|przegląd|serwis|opon/, "🚗"], [/imprez|party|domówk/, "🎉"], [/kino|film|serial/, "🎬"],
  [/koncert|muzyk|gitar|pianin/, "🎵"], [/mecz|piłk/, "⚽"], [/gra |gier|granie/, "🎮"], [/pies|psa|spacer/, "🐕"], [/kot/, "🐈"],
  [/kwiat|podlać|podlewa/, "🌱"], [/sprząt|odkurz/, "🧹"], [/pranie|pralk/, "🧺"], [/obiad|kolacj|gotow/, "🍽️"], [/kaw/, "☕"],
  [/wod|pić/, "💧"], [/spać|sen /, "🛏️"], [/wstać|budzik/, "⏰"], [/śmieci|kosz/, "🗑️"], [/fryzjer/, "💇"],
  [/wigili|święt|boże narodzenie/, "🎄"], [/wielkanoc/, "🐣"], [/walentyn/, "❤️"],
];
function suggestEmoji(title) {
  const t = " " + (title || "").toLowerCase() + " ";
  for (const [re, e] of EMOJI_HINTS) if (re.test(t)) return e;
  return "";
}
/** Kreska w kolorze albo emoji. */
function markHtml(r, cls = "bar") {
  return r && r.emoji ? `<span class="emo">${esc(r.emoji)}</span>` : `<span class="${cls}"></span>`;
}

// ───────── profil ─────────
function myNick() { return S.account && S.db.profile && S.db.profile.nick ? S.db.profile.nick : ""; }
function avatarHtml(size = "", fallback = "") {
  const p = S.db.profile || {};
  if (S.account && p.avatar) return `<img class="avatar ${size}" src="${p.avatar}" alt="">`;
  if (!size || size === "sm") return size === "sm" ? "" : `<span class="avatar">${esc((fallback || "?")[0].toUpperCase())}</span>`;
  return `<span class="avatar ${size}">${esc((fallback || "?")[0].toUpperCase())}</span>`;
}
/** Wczytaj zdjęcie, przytnij do kwadratu i zmniejsz (256 px + miniaturka 64 px). */
function pickAvatar() {
  return new Promise((res) => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/*";
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return res(null);
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const crop = (n, q) => {
          const c = document.createElement("canvas"); c.width = c.height = n;
          const s = Math.min(img.width, img.height);
          c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, n, n);
          return c.toDataURL("image/jpeg", q);
        };
        res({ avatar: crop(256, 0.82), thumb: crop(64, 0.75) });
        URL.revokeObjectURL(url);
      };
      img.onerror = () => { toast("Nie udało się wczytać zdjęcia"); res(null); };
      img.src = url;
    };
    inp.click();
  });
}

// ───────── zapowiedzi urodzin i okazji ─────────
const GIFT = [[1, 21, "Dzień Babci"], [1, 22, "Dzień Dziadka"], [2, 14, "Walentynki"], [3, 8, "Dzień Kobiet"], [5, 26, "Dzień Matki"], [6, 1, "Dzień Dziecka"], [6, 23, "Dzień Ojca"], [9, 30, "Dzień Chłopaka"], [12, 6, "Mikołajki"], [12, 24, "Wigilia"]];
const isCelebration = (t) => /urodzin|imienin|rocznic|osiemnastk|birthday|name day|anniversary|bday/i.test(t || "");
function upcomingSoon() {
  const s = S.db.settings, horizon = Math.max(14, ...(s.heads_up_days || [7]));
  const out = [], today = fromIso(todayIso());
  for (let n = 1; n <= horizon; n++) {
    const d = addDays(today, n), k = iso(d);
    if (s.heads_up_birthdays !== false) for (const r of S.db.reminders) if (r.enabled && isCelebration(r.title) && occursOnJs(r, d)) out.push({ n, k, title: r.title, kind: "bday", color: r.color, emoji: r.emoji });
    if (s.heads_up_occasions !== false) for (const [m, dd, name] of GIFT) if (d.getMonth() + 1 === m && d.getDate() === dd) out.push({ n, k, title: name, kind: "occ" });
  }
  return out;
}
function occursOnJs(r, d) {
  const d0 = fromIso(r.date); if (d < d0) return false;
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  switch (r.repeat) {
    case "none": return iso(d) === r.date;
    case "daily": return true;
    case "weekly": return d.getDay() === d0.getDay();
    case "monthly": return d.getDate() === Math.min(d0.getDate(), dim(d.getFullYear(), d.getMonth()));
    case "yearly": {
      const want = d0.getMonth() === 1 && d0.getDate() === 29 && dim(d.getFullYear(), 1) === 28 ? 28 : d0.getDate();
      return d.getMonth() === d0.getMonth() && d.getDate() === want;
    }
  }
  return false;
}
function soonHtml() {
  const list = upcomingSoon();
  if (!list.length) return "";
  const when = (n) => (n === 1 ? "jutro" : n === 2 ? "pojutrze" : n === 7 ? "za tydzień" : `za ${n} dni`);
  return `<div class="soon stagger">${list.slice(0, 6).map((x, i) => `<div class="soon-item" style="--i:${i};${x.color ? `--c:${x.color}` : ""}">
      <span class="soon-ico">${esc(x.emoji || (x.kind === "bday" ? "🎂" : "🎁"))}</span>
      <span class="soon-txt"><b>${esc(x.title)}</b><small>${cap(when(x.n))} · ${shortDate(fromIso(x.k))}</small></span></div>`).join("")}</div>`;
}

// ───────── dzień w pigułce ─────────
function dailyCardHtml(t) {
  const s = S.db.settings;
  const parts = [];
  if (s.today_fact !== false) parts.push(`<div class="pill-sec"><small>💡 Ciekawostka</small><p>${esc(pickForDay(EN_UI && window.FACTS_EN ? FACTS_EN : FACTS, t, 1))}</p></div>`);
  if (s.today_names !== false) parts.push(`<div class="pill-sec"><small>🎉 Imieniny</small><p id="diNames" class="muted">Sprawdzam…</p></div>`);
  if (s.today_history !== false) parts.push(`<div class="pill-sec"><small>📜 Ten dzień w historii</small><div id="diHist" class="muted">Sprawdzam…</div></div>`);
  if (s.today_quote !== false) { const q = pickForDay(EN_UI && window.QUOTES_EN ? QUOTES_EN : QUOTES, t, 7); parts.push(`<div class="pill-sec quote"><small>❝ Cytat dnia</small><p translate="no">${EN_UI ? "“" : "„"}${esc(q[0])}”</p><span translate="no">— ${esc(q[1])}</span></div>`); }
  if (!parts.length) return "";
  return `<div class="card daily" style="--i:0"><h3><span class="dot"></span>Dzień w pigułce</h3>${parts.join("")}</div>`;
}
const DAYINFO = {};
async function fillDayInfo(el, t) {
  const n = $("#diNames", el), h = $("#diHist", el);
  if (!n && !h) return;
  const [y, m, d] = t.split("-").map(Number);
  let info = DAYINFO[t];
  if (!info) { try { info = DAYINFO[t] = await api("day_info", { month: m, day: d, lang: EN_UI ? "en" : "pl" }); } catch (e) { info = null; } }
  if (n) { n.textContent = info && info.names.length ? info.names.join(", ") : "Brak danych – sprawdź połączenie z internetem"; n.classList.toggle("muted", !(info && info.names.length)); }
  if (h) {
    const pool = info ? [...info.events.map((e) => [...e, "🇵🇱"]), ...info.world.map((e) => [...e, "🌍"])] : [];
    if (!pool.length) { h.textContent = "Brak danych – sprawdź połączenie z internetem"; return; }
    const a = pickForDay(info.events.length ? info.events : pool, t, 3);
    let b = info.world.length ? pickForDay(info.world, t, 5) : null;
    if (b && a && b[1] === a[1]) b = info.world.length > 1 ? info.world[(info.world.indexOf(b) + 1) % info.world.length] : null;
    h.classList.remove("muted");
    h.innerHTML = [a, b].filter(Boolean).map((e) => `<p class="hist" translate="no"><b>${esc(e[0])}</b> ${esc(e[1])}</p>`).join("") + `<span class="src">Źródło: Wikipedia</span>`;
  }
}

function isImportant(r) { return r.important === null || r.important === undefined ? r.repeat === "yearly" : !!r.important; }

function dayOfYear(d) {
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / 864e5) + 1;
}

let noteTimer = null;
function bindDayNote(ta, date, savedEl) {
  if (!ta) return;
  ta.addEventListener("input", () => {
    clearTimeout(noteTimer);
    if (savedEl) { savedEl.textContent = "Zapisuję…"; savedEl.classList.remove("on"); }
    const val = ta.value;
    noteTimer = setTimeout(async () => {
      await api("set_day_note", { date, text: val });
      if (val.trim()) S.db.days[date] = val; else delete S.db.days[date];
      if (savedEl) { savedEl.textContent = "Zapisane ✓"; savedEl.classList.add("on"); }
    }, 450);
  });
}

function bindCommon(el) {
  el.addEventListener("click", (e) => {
    const sc = e.target.closest("[data-school]");
    if (sc) { showSchoolItem(sc.dataset.school); return; }
    const g = e.target.closest("[data-go]");
    if (g) { go(g.dataset.go); return; }
    const t = e.target.closest("[data-edit-rem],[data-new-rem],[data-new-note],[data-edit-note]");
    if (!t) return;
    if (t.dataset.editRem !== undefined) {
      const r = S.db.reminders.find((x) => x.id === t.dataset.editRem);
      if (r) editReminder(r);
    } else if (t.dataset.newRem !== undefined) editReminder(null, t.dataset.newRem || todayIso());
    else if (t.dataset.newNote !== undefined) editNote(null);
    else if (t.dataset.editNote !== undefined) editNote(S.db.notes.find((n) => n.id === t.dataset.editNote));
  });
}

// ───────── Kalendarz ─────────
function calState() {
  if (!S.cal) { const n = new Date(); S.cal = { y: n.getFullYear(), m: n.getMonth(), mode: "month", sel: null, dir: "" }; }
  return S.cal;
}
VIEWS.calendar = async () => {
  const c = calState();
  return c.mode === "year" ? yearView(c) : monthView(c);
};

async function monthView(c) {
  const first = new Date(c.y, c.m, 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const end = addDays(start, 41);
  const occ = await api("occurrences", { from: iso(start), to: iso(end) });
  const byDay = {};
  occ.forEach((o) => (byDay[o.date] ||= []).push(o));
  const schoolBy = {};
  ((S.db.school && S.db.school.items) || []).forEach((x) => (schoolBy[x.date] ||= []).push(x));
  const t = todayIso();
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const k = iso(d);
    const list = (byDay[k] || []).filter((o) => o.enabled);
    const sch = schoolBy[k] || [];
    const evs = [
      ...sch.map((x) => ({ title: (x.kind === "exam" ? "📝 " : "📘 ") + (x.subject || x.title), color: KIND[x.kind]?.color, tip: `${KIND[x.kind]?.label}: ${x.subject} ${x.title}` })),
      ...list.map((o) => { const rr = S.db.reminders.find((r) => r.id === o.id); return { title: (rr && rr.emoji ? rr.emoji + " " : "") + o.title, color: o.color, tip: `${o.time} · ${o.title}` }; }),
    ];
    const hols = holidaysOn(k);
    const named = hols.filter((h) => !h.band);
    const band = hols.find((h) => h.band);
    const cls = ["cell", d.getMonth() !== c.m && "out", k === t && "today", k === c.sel && "sel", (d.getDay() === 0 || d.getDay() === 6) && "weekend", hols.some((h) => h.off) && "holiday", band && "band"].filter(Boolean).join(" ");
    cells += `<div class="${cls}" data-day="${k}" ${band ? `title="${esc(band.name)}"` : ""}>
      <span class="n">${d.getDate()}</span>
      ${named.length ? `<span class="hol ${named[0].off ? "off" : ""}" title="${esc(named.map((h) => h.name).join(", "))}">${esc(named[0].name)}</span>` : band && d.getDay() === 1 ? `<span class="hol band-l">${esc(band.name)}</span>` : ""}
      ${S.db.days[k] ? `<span class="note-mark" title="Notatka"></span>` : ""}
      ${evs.slice(0, 2).map((o) => `<span class="ev" title="${esc(o.tip)}" style="${o.color ? `--c:${o.color}` : ""}">${esc(o.title)}</span>`).join("")}
      ${evs.length > 2 ? `<span class="more">+${evs.length - 2} więcej</span>` : ""}
    </div>`;
  }
  const panel = c.sel ? await dayPanel(c.sel, byDay[c.sel] || []) : "";
  return {
    html: `
    <div class="view-head">
      <div class="cal-nav">
        <button class="btn icon-btn" data-cal="prev">${ICON.left}</button>
        <button class="btn icon-btn" data-cal="next">${ICON.right}</button>
      </div>
      <div class="cal-title">${cap(MONTHS[c.m])} <span>${c.y}</span></div>
      <div class="spacer"></div>
      <button class="btn" data-cal="today">Dziś</button>
      ${segHtml("calmode", [["month", "Miesiąc"], ["year", "Rok"]], "month")}
    </div>
    <div class="cal-wrap ${c.sel ? "with-day" : ""}">
      <div class="month">
        <div class="dow">${DOW.map((d) => `<div>${d}</div>`).join("")}</div>
        <div class="grid ${c.dir}">${cells}</div>
      </div>
      ${panel}
    </div>`,
    bind: (el) => {
      c.dir = "";
      bindSeg(el, "calmode", (v) => { if (v === "year") { c.mode = "year"; c.sel = null; SFX.zoomOut(); render({ anim: true }); } });
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-cal]");
        if (b) {
          const a = b.dataset.cal;
          if (a === "prev" || a === "next") {
            c.m += a === "next" ? 1 : -1;
            if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; }
            c.dir = a === "next" ? "slide-l" : "slide-r";
            SFX.swipe(a === "next" ? 1 : -1);
            render();
          } else if (a === "today") {
            const n = new Date(); c.y = n.getFullYear(); c.m = n.getMonth(); c.sel = todayIso(); c.dir = "slide-l"; render();
          } else if (a === "close-day") { c.sel = null; render(); }
          return;
        }
        const cell = e.target.closest("[data-day]");
        if (cell) {
          const k = cell.dataset.day;
          const d = fromIso(k);
          if (d.getMonth() !== c.m) { c.dir = d > new Date(c.y, c.m, 1) ? "slide-l" : "slide-r"; c.y = d.getFullYear(); c.m = d.getMonth(); }
          c.sel = c.sel === k && !c.dir ? null : k;
          render();
        }
      });
      bindDayNote($("#panelNote", el), c.sel, $("#panelSaved", el));
      bindCommon(el);
    },
  };
}
async function dayPanel(k, list) {
  const d = fromIso(k);
  return `<aside class="card day-panel">
    <div style="display:flex;align-items:flex-start;gap:8px">
      <div style="flex:1"><h2>${shortDate(d)}</h2><div class="sub">${cap(DAYS[d.getDay()])}, ${d.getFullYear()} · ${rel(k)}</div>
      ${holidaysOn(k).length ? `<div class="hol-today" style="margin-top:6px">${holidaysOn(k).map((h) => `<span class="${h.off ? "off" : ""}">✦ ${esc(h.name)}</span>`).join("")}</div>` : ""}</div>
      <button class="btn ghost icon-btn" data-cal="close-day" title="Zamknij">✕</button>
    </div>
    <h3><span class="dot"></span>Notatka dnia <span class="act saved" id="panelSaved"></span></h3>
    <textarea class="input textarea" id="panelNote" placeholder="Zapisz coś na ten dzień…">${esc(S.db.days[k] || "")}</textarea>
    ${((S.db.school && S.db.school.items) || []).filter((x) => x.date === k).length ? `<h3 style="margin-top:18px"><span class="dot"></span>Szkoła</h3>${S.db.school.items.filter((x) => x.date === k).map((x) => schoolRow(x, false)).join("")}` : ""}
    ${((S.db.school && S.db.school.lessons) || []).some((l) => l.date === k) ? `<h3 style="margin-top:18px"><span class="dot"></span>Lekcje</h3>${S.db.school.lessons.filter((l) => l.date === k).map(lessonRow).join("")}` : ""}
    <h3 style="margin-top:18px"><span class="dot"></span>Przypomnienia</h3>
    ${list.length ? list.map((o) => occRow(o)).join("") : `<div class="empty" style="padding:12px">Brak przypomnień tego dnia.</div>`}
    <button class="btn primary" style="width:100%;margin-top:12px" data-new-rem="${k}">${ICON.plus}Dodaj przypomnienie</button>
  </aside>`;
}

async function yearView(c) {
  const occ = await api("occurrences", { from: `${c.y}-01-01`, to: `${c.y}-12-31` });
  // codzienne i cotygodniowe pomijamy – zaznaczałyby prawie cały rok
  const has = new Set(occ.filter((o) => o.enabled && o.repeat !== "daily" && o.repeat !== "weekly").map((o) => o.date));
  const t = todayIso();
  const now = new Date();
  let months = "";
  for (let m = 0; m < 12; m++) {
    const first = new Date(c.y, m, 1);
    const off = (first.getDay() + 6) % 7;
    const dim = new Date(c.y, m + 1, 0).getDate();
    let cells = "<i></i>".repeat(off);
    let count = 0;
    for (let d = 1; d <= dim; d++) {
      const k = `${c.y}-${pad(m + 1)}-${pad(d)}`;
      const h = has.has(k);
      if (h) count++;
      const hd = holidaysOn(k);
      cells += `<i class="${[h && "h", S.db.days[k] && "nt", k === t && "td", hd.some((x) => x.off) && "hd", hd.some((x) => x.band) && "bd"].filter(Boolean).join(" ")}" ${hd.length ? `title="${esc(hd.map((x) => x.name).join(", "))}"` : ""}>${d}</i>`;
    }
    const cur = c.y === now.getFullYear() && m === now.getMonth();
    months += `<div class="ym ${cur ? "cur" : ""}" data-month="${m}" style="--i:${m}">
      <h4>${MONTHS[m]} <small>${count ? `${count} ✦` : ""}</small></h4>
      <div class="ymg">${DOW.map((x) => `<i style="color:var(--faint)">${x[0]}</i>`).join("")}${cells}</div>
    </div>`;
  }
  return {
    html: `
    <div class="view-head">
      <div class="cal-nav">
        <button class="btn icon-btn" data-y="-1">${ICON.left}</button>
        <button class="btn icon-btn" data-y="1">${ICON.right}</button>
      </div>
      <div class="cal-title">Rok <span>${c.y}</span></div>
      <div class="spacer"></div>
      ${segHtml("calmode", [["month", "Miesiąc"], ["year", "Rok"]], "year")}
    </div>
    <div class="year stagger">${months}</div>`,
    bind: (el) => {
      bindSeg(el, "calmode", (v) => { if (v === "month") { c.mode = "month"; render({ anim: true }); } });
      el.addEventListener("click", (e) => {
        const y = e.target.closest("[data-y]");
        if (y) { c.y += Number(y.dataset.y); SFX.swipe(Number(y.dataset.y)); render(); return; }
        const mEl = e.target.closest("[data-month]");
        if (mEl) {
          c.m = Number(mEl.dataset.month); c.mode = "month"; c.sel = null; SFX.zoom();
          render({ anim: true, transition: { before: () => (mEl.style.viewTransitionName = "month-zoom") } });
        }
      });
    },
  };
}

// segmentowany przełącznik z przesuwanym wskaźnikiem
function segHtml(name, opts, val) {
  return `<div class="seg" data-seg="${name}"><span class="thumb"></span>${opts.map(([v, l]) => `<button data-v="${v}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>`;
}
function placeThumb(seg) {
  const on = $("button.on", seg), th = $(".thumb", seg);
  if (on && th) { th.style.width = on.offsetWidth + "px"; th.style.transform = `translateX(${on.offsetLeft}px)`; }
}
function bindSeg(root, name, onChange) {
  const seg = $(`[data-seg="${name}"]`, root);
  if (!seg) return;
  const th = $(".thumb", seg);
  th.style.transition = "none";
  requestAnimationFrame(() => { placeThumb(seg); requestAnimationFrame(() => (th.style.transition = "")); });
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b || b.classList.contains("on")) return;
    $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
    placeThumb(seg);
    setTimeout(() => onChange(b.dataset.v), 160);
  });
}

// ───────── Przypomnienia ─────────
VIEWS.reminders = async () => {
  const next = await api("next_occurrences", { limit: 9999 });
  const nextBy = Object.fromEntries(next.map(([, o]) => [o.id, o]));
  const f = S.rem.filter, q = S.rem.q.toLowerCase();
  const list = S.db.reminders
    .filter((r) => f === "all" || r.repeat === f)
    .filter((r) => !q || (r.title + " " + r.note).toLowerCase().includes(q))
    .sort((a, b) => {
      const na = nextBy[a.id], nb = nextBy[b.id];
      if (!!na !== !!nb) return na ? -1 : 1;
      return na ? (na.date + na.time).localeCompare(nb.date + nb.time) : a.title.localeCompare(b.title);
    });
  const chips = [["all", "Wszystkie"], ["none", "Jednorazowe"], ["daily", "Codzienne"], ["weekly", "Co tydzień"], ["monthly", "Co miesiąc"], ["yearly", "Co rok"]];
  const row = (r, i) => {
    const n = nextBy[r.id];
    const snd = r.ring ? S.db.sounds.find((s) => s.id === (r.sound || S.db.settings.default_sound)) : null;
    return `<div class="card rem ${r.enabled ? "" : "off"}" style="--i:${Math.min(i, 12)};${r.color ? `--c:${r.color}` : ""}">
      ${markHtml(r, "cbar")}
      <div class="body" data-edit-rem="${r.id}">
        <b>${esc(r.title)}</b>
        <div class="meta"><span>${describe(r)} · ${esc(r.time)}</span>${snd ? `<span class="tag">♪ ${esc(snd.name)}</span>` : r.ring ? "" : `<span class="tag">🔕 ciche</span>`}${isImportant(r) ? `<span class="tag">✦ ważny dzień</span>` : ""}${r.note ? `<span>${esc(r.note.slice(0, 60))}</span>` : ""}</div>
      </div>
      <div class="next">${n ? `<b>${rel(n.date)}</b>${n.time}` : r.enabled ? "zakończone" : "wyłączone"}</div>
      <div class="acts">
        <button class="btn ghost icon-btn" data-edit-rem="${r.id}" title="Edytuj">${ICON.edit}</button>
        <button class="btn ghost icon-btn danger" data-del-rem="${r.id}" title="Usuń">${ICON.trash}</button>
      </div>
      <label class="switch" title="Włącz / wyłącz"><input type="checkbox" data-toggle-rem="${r.id}" ${r.enabled ? "checked" : ""}><span></span></label>
    </div>`;
  };
  return {
    html: `
    <div class="view-head">
      <div><h1>Przypomnienia</h1><div class="sub">Jednorazowe, codzienne i coroczne – z własnym dzwonkiem.</div></div>
      <div class="spacer"></div>
      <div class="search">${ICON.search}<input class="input" type="search" id="remQ" placeholder="Szukaj…" value="${esc(S.rem.q)}"></div>
      <button class="btn primary" data-new-rem="">${ICON.plus}Nowe</button>
    </div>
    <div class="chips" style="margin-bottom:16px">${chips.map(([v, l]) => `<button class="chip ${f === v ? "on" : ""}" data-filter="${v}">${l}</button>`).join("")}</div>
    <div class="rem-list stagger">
      ${list.length ? list.map(row).join("") : `<div class="card empty"><b>Brak przypomnień</b>Kliknij „Nowe”, żeby dodać pierwsze – np. urodziny, które zadzwonią co roku.</div>`}
    </div>`,
    bind: (el) => {
      bindCommon(el);
      el.addEventListener("click", async (e) => {
        const ch = e.target.closest("[data-filter]");
        if (ch) { S.rem.filter = ch.dataset.filter; render(); return; }
        const del = e.target.closest("[data-del-rem]");
        if (del) {
          const r = S.db.reminders.find((x) => x.id === del.dataset.delRem);
          if (await confirmBox(`Usunąć „${r.title}”?`, "Tej operacji nie można cofnąć.")) {
            apply(await api("delete_reminder", { id: r.id }));
            toast("Usunięto przypomnienie");
            render(); refreshSide();
          }
        }
      });
      el.addEventListener("change", async (e) => {
        const t = e.target.closest("[data-toggle-rem]");
        if (t) {
          apply(await api("toggle_reminder", { id: t.dataset.toggleRem, enabled: t.checked }));
          t.closest(".rem").classList.toggle("off", !t.checked);
          toast(t.checked ? "Przypomnienie włączone" : "Przypomnienie wyłączone");
          refreshSide();
        }
      });
      const qi = $("#remQ", el);
      qi.addEventListener("input", debounce(() => { S.rem.q = qi.value; render().then(() => { const n = $("#remQ"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 220));
    },
  };
};

function editReminder(r, date) {
  const isNew = !r;
  const now = new Date();
  const nextHour = `${pad((now.getHours() + 1) % 24)}:00`;
  const m = r ? { ...r } : { id: "", title: "", note: "", date: date || todayIso(), time: nextHour, repeat: "none", sound: "", enabled: true, ring: false, important: null, ack: "", emoji: "", volume: null, color: COLORS[0] };
  const sounds = S.db.sounds;
  openModal(`
    <h2>${isNew ? "Nowe przypomnienie" : "Edytuj przypomnienie"}</h2>
    <div class="stack">
      <div class="title-row">
        <button class="emo-btn" id="rEmoBtn" title="Ikona: emoji albo kreska">${m.emoji ? esc(m.emoji) : `<span class="cbar-mini"></span>`}</button>
        <input class="input title-input" id="rTitle" placeholder="Nazwa, np. Urodziny Ani" value="${esc(m.title)}">
      </div>
      <div class="emo-hint" id="rEmoHint" hidden></div>
      <div class="emo-panel" id="rEmoPanel" hidden>
        <div class="emo-top"><button class="chip ${m.emoji ? "" : "on"}" data-emo="">— Kreska</button>
          <input class="input emo-input" id="rEmoIn" maxlength="8" placeholder="lub wpisz / wklej emoji" value="${esc(m.emoji || "")}"></div>
        ${EMOJI_GRID.map(([cat, list]) => `<div class="emo-cat"><small>${cat}</small><div class="emo-grid">${list.split(" ").map((e) => `<button class="emo-cell ${e === m.emoji ? "on" : ""}" data-emo="${e}">${e}</button>`).join("")}</div></div>`).join("")}
      </div>
      <div class="grid2">
        <div class="field"><label>Data</label><input class="input" type="date" id="rDate" value="${m.date}"></div>
        <div class="field"><label>Godzina</label><input class="input" type="time" id="rTime" value="${m.time}"></div>
      </div>
      <div class="field"><label>Powtarzanie</label>${segHtml("repeat", [["none", "Raz"], ["daily", "Codziennie"], ["weekly", "Co tydzień"], ["monthly", "Co miesiąc"], ["yearly", "Co rok"]], m.repeat)}</div>
      <div class="row" style="padding:4px 0;border:0"><div class="lbl"><b>Dzwonek</b><small id="rRingSub">${m.ring ? "Zadzwoni i będzie dzwonić, dopóki nie wyłączysz" : "Tylko ciche powiadomienie"}</small></div>
        <label class="switch"><input type="checkbox" id="rRing" ${m.ring ? "checked" : ""}><span></span></label></div>
      <div class="row" style="padding:4px 0;border:0"><div class="lbl"><b>Ważny dzień</b><small>W ten dzień przypomina przy każdym włączeniu telefonu, aż odhaczysz</small></div>
        <label class="switch"><input type="checkbox" id="rImp" ${isImportant(m) ? "checked" : ""}><span></span></label></div>
      <div class="field" id="rSoundField" style="${m.ring ? "" : "display:none"}"><label>Melodia</label>
        <div style="display:flex;gap:8px">
          <select class="input" id="rSound"><option value="">Domyślny (${esc(sounds.find((s) => s.id === S.db.settings.default_sound)?.name || "—")})</option>${sounds.map((s) => `<option value="${s.id}" ${s.id === m.sound ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>
          <button class="btn icon-btn" id="rPrev" title="Odsłuchaj" style="--h:42px;width:42px">${ICON.play}</button>
        </div>
        ${S.platform === "android" ? "" : `<div class="vol-row">
          <label class="chk"><input type="checkbox" id="rVolOwn" ${m.volume != null ? "checked" : ""}> Własna głośność</label>
          <input class="range" type="range" min="0.05" max="1" step="0.05" id="rVol" value="${m.volume ?? S.db.settings.volume}" ${m.volume != null ? "" : "disabled"}>
          <span class="val" id="rVolVal">${Math.round((m.volume ?? S.db.settings.volume) * 100)}%</span>
        </div>`}
      </div>
      <div class="field"><label>Notatka</label><textarea class="input textarea" id="rNote" style="min-height:80px" placeholder="Szczegóły (opcjonalnie)">${esc(m.note)}</textarea></div>
      <div class="field"><label>Kolor</label><div class="swatches">${COLORS.map((c) => `<span class="sw ${c === m.color ? "on" : ""}" data-c="${c}" style="background:${c}"></span>`).join("")}</div></div>
    </div>
    <div class="foot">
      ${isNew ? "" : `<button class="btn danger" id="rDel">${ICON.trash}Usuń</button>`}
      <span class="spacer"></span>
      <button class="btn ghost" data-close>Anuluj</button>
      <button class="btn primary" id="rSave">${isNew ? "Dodaj" : "Zapisz"}</button>
    </div>`,
    (dlg) => {
      // ── emoji
      let emoTouched = !!m.emoji;
      const paintEmo = () => {
        $("#rEmoBtn", dlg).innerHTML = m.emoji ? esc(m.emoji) : `<span class="cbar-mini" style="background:${m.color || "var(--acc)"}"></span>`;
        $$("[data-emo]", dlg).forEach((b) => b.classList.toggle("on", b.dataset.emo === (m.emoji || "")));
        const sug = suggestEmoji($("#rTitle", dlg).value);
        const hint = $("#rEmoHint", dlg);
        if (sug && sug !== m.emoji && !emoTouched) { hint.hidden = false; hint.innerHTML = `Podpowiedź: <button class="chip" data-emo-sug="${sug}">${sug} użyj</button>`; } else hint.hidden = true;
      };
      $("#rEmoBtn", dlg).addEventListener("click", () => { const p = $("#rEmoPanel", dlg); p.hidden = !p.hidden; });
      $("#rEmoPanel", dlg).addEventListener("click", (e) => {
        const b = e.target.closest("[data-emo]"); if (!b) return;
        m.emoji = b.dataset.emo; emoTouched = true; $("#rEmoIn", dlg).value = m.emoji; paintEmo();
        $("#rEmoPanel", dlg).hidden = true;
      });
      $("#rEmoIn", dlg).addEventListener("input", (e) => { m.emoji = e.target.value.trim(); emoTouched = true; paintEmo(); });
      $("#rEmoHint", dlg).addEventListener("click", (e) => { const b = e.target.closest("[data-emo-sug]"); if (b) { m.emoji = b.dataset.emoSug; emoTouched = true; paintEmo(); } });
      $("#rTitle", dlg).addEventListener("input", paintEmo);
      paintEmo();
      let impTouched = m.important !== null && m.important !== undefined;
      bindSeg(dlg, "repeat", (v) => { m.repeat = v; if (!impTouched) $("#rImp", dlg).checked = v === "yearly"; });
      $("#rImp", dlg).addEventListener("change", () => (impTouched = true));
      $(".swatches", dlg).addEventListener("click", (e) => {
        const s = e.target.closest("[data-c]"); if (!s) return;
        m.color = s.dataset.c; $$(".sw", dlg).forEach((x) => x.classList.toggle("on", x === s));
        if (!m.emoji) $("#rEmoBtn", dlg).innerHTML = `<span class="cbar-mini" style="background:${m.color}"></span>`;
      });
      const vol = () => ($("#rVolOwn", dlg)?.checked ? Number($("#rVol", dlg).value) : null);
      $("#rPrev", dlg).addEventListener("click", () => api("preview_sound", { id: $("#rSound", dlg).value, volume: vol() }));
      $("#rVolOwn", dlg)?.addEventListener("change", (e) => {
        $("#rVol", dlg).disabled = !e.target.checked;
        if (!e.target.checked) { $("#rVol", dlg).value = S.db.settings.volume; $("#rVolVal", dlg).textContent = `${Math.round(S.db.settings.volume * 100)}%`; }
      });
      $("#rVol", dlg)?.addEventListener("input", (e) => { $("#rVolVal", dlg).textContent = `${Math.round(e.target.value * 100)}%`; });
      $("#rVol", dlg)?.addEventListener("change", () => api("preview_sound", { id: $("#rSound", dlg).value, volume: vol() }));
      $("#rRing", dlg).addEventListener("change", (e) => {
        m.ring = e.target.checked;
        $("#rSoundField", dlg).style.display = m.ring ? "" : "none";
        $("#rRingSub", dlg).textContent = m.ring ? "Zadzwoni i będzie dzwonić, dopóki nie wyłączysz" : "Tylko ciche powiadomienie";
      });
      $("#rDel", dlg)?.addEventListener("click", async () => {
        if (await confirmBox(`Usunąć „${m.title}”?`, "Tej operacji nie można cofnąć.")) {
          apply(await api("delete_reminder", { id: m.id })); closeModal(); toast("Usunięto przypomnienie"); render(); refreshSide();
        }
      });
      $("#rSave", dlg).addEventListener("click", async () => {
        m.title = $("#rTitle", dlg).value.trim(); m.date = $("#rDate", dlg).value; m.time = $("#rTime", dlg).value;
        m.note = $("#rNote", dlg).value; m.sound = $("#rSound", dlg).value;
        m.important = $("#rImp", dlg).checked;
        if (S.platform !== "android") m.volume = vol();
        if (!m.title) { shake($("#rTitle", dlg)); return; }
        try {
          apply(await api("save_reminder", { reminder: m }));
          api("stop_sound"); closeModal(); toast(isNew ? "Dodano przypomnienie ✦" : "Zapisano zmiany"); render(); refreshSide();
        } catch (err) { toast(String(err)); }
      });
      setTimeout(() => $("#rTitle", dlg).focus(), 80);
    }, () => api("stop_sound"));
}

// ───────── Zapiski ─────────
function noteCard(n, i = 0) {
  const d = n.updated ? fromIso(n.updated.slice(0, 10)) : null;
  return `<div class="card note-card" data-edit-note="${n.id}" style="--i:${Math.min(i, 14)};${n.color ? `--c:${n.color}` : ""}">
    <h4>${n.pinned ? ICON.pin : ""}${esc(n.title || "Bez tytułu")}</h4>
    ${n.body ? `<p>${esc(n.body)}</p>` : ""}
    ${d ? `<div class="d">${rel(iso(d)) === "dziś" ? `dziś, ${n.updated.slice(11)}` : shortDate(d) + " " + d.getFullYear()}</div>` : ""}
  </div>`;
}
VIEWS.notes = async () => {
  const q = S.noteQ.toLowerCase();
  const list = S.db.notes
    .filter((n) => !q || (n.title + " " + n.body).toLowerCase().includes(q))
    .sort((a, b) => (b.pinned - a.pinned) || b.updated.localeCompare(a.updated));
  return {
    html: `
    <div class="view-head">
      <div><h1>Zapiski</h1><div class="sub">Listy, pomysły, rzeczy do zapamiętania.</div></div>
      <div class="spacer"></div>
      <div class="search">${ICON.search}<input class="input" type="search" id="noteQ" placeholder="Szukaj w zapiskach…" value="${esc(S.noteQ)}"></div>
      <button class="btn primary" data-new-note>${ICON.plus}Nowy zapisek</button>
    </div>
    ${list.length ? `<div class="masonry stagger">${list.map(noteCard).join("")}</div>` : `<div class="card empty"><b>${q ? "Nic nie znaleziono" : "Pusto tutaj"}</b>${q ? "Spróbuj innego słowa." : "Dodaj pierwszy zapisek – listę zakupów, hasło do Wi-Fi gościa, cokolwiek."}</div>`}`,
    bind: (el) => {
      bindCommon(el);
      const qi = $("#noteQ", el);
      qi.addEventListener("input", debounce(() => { S.noteQ = qi.value; render().then(() => { const n = $("#noteQ"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 220));
    },
  };
};
function editNote(n) {
  const isNew = !n;
  const m = n ? { ...n } : { id: "", title: "", body: "", color: COLORS[3], pinned: false };
  openModal(`
    <h2>${isNew ? "Nowy zapisek" : "Zapisek"}<span class="spacer" style="flex:1"></span>
      <button class="btn sm ${m.pinned ? "primary" : ""}" id="nPin">${ICON.pin}${m.pinned ? "Przypięty" : "Przypnij"}</button></h2>
    <div class="stack">
      <input class="input title-input" id="nTitle" placeholder="Tytuł" value="${esc(m.title)}">
      <textarea class="input textarea" id="nBody" style="min-height:240px" placeholder="Pisz…">${esc(m.body)}</textarea>
      <div class="field"><label>Kolor</label><div class="swatches">${COLORS.map((c) => `<span class="sw ${c === m.color ? "on" : ""}" data-c="${c}" style="background:${c}"></span>`).join("")}</div></div>
    </div>
    <div class="foot">
      ${isNew ? "" : `<button class="btn danger" id="nDel">${ICON.trash}Usuń</button>`}
      <span class="spacer"></span>
      <button class="btn ghost" data-close>Anuluj</button>
      <button class="btn primary" id="nSave">Zapisz</button>
    </div>`,
    (dlg) => {
      $(".swatches", dlg).addEventListener("click", (e) => {
        const s = e.target.closest("[data-c]"); if (!s) return;
        m.color = s.dataset.c; $$(".sw", dlg).forEach((x) => x.classList.toggle("on", x === s));
      });
      $("#nPin", dlg).addEventListener("click", (e) => {
        m.pinned = !m.pinned; const b = e.currentTarget;
        b.classList.toggle("primary", m.pinned); b.lastChild.textContent = m.pinned ? "Przypięty" : "Przypnij";
      });
      $("#nDel", dlg)?.addEventListener("click", async () => {
        if (await confirmBox("Usunąć zapisek?", "Tej operacji nie można cofnąć.")) {
          apply(await api("delete_note", { id: m.id })); closeModal(); toast("Usunięto zapisek"); render();
        }
      });
      $("#nSave", dlg).addEventListener("click", async () => {
        m.title = $("#nTitle", dlg).value.trim(); m.body = $("#nBody", dlg).value;
        if (!m.title && !m.body.trim()) { shake($("#nTitle", dlg)); return; }
        apply(await api("save_note", { note: m })); closeModal(); toast("Zapisano ✦"); render();
      });
      setTimeout(() => $(isNew ? "#nTitle" : "#nBody", dlg).focus(), 80);
    });
}

// ───────── Dzwonki ─────────
let playTimer = null;
VIEWS.sounds = async () => {
  const def = S.db.settings.default_sound;
  return {
    html: `
    <div class="view-head">
      <div><h1>Dzwonki</h1><div class="sub">Wbudowane melodie i Twoje własne pliki (mp3, wav, ogg, flac).</div></div>
      <div class="spacer"></div>
      <button class="btn" id="testAlarm">${ICON.bell}Testuj dzwonek</button>
      ${S.platform === "android" ? "" : `<button class="btn primary" id="importSnd">${ICON.upload}Dodaj własny</button>`}
    </div>
    <div class="sounds stagger">
      ${S.db.sounds.filter((s) => S.platform !== "android" || s.builtin).map((s, i) => `<div class="card snd ${s.builtin ? "" : "own"} ${S.playing === s.id ? "playing" : ""}" data-snd="${s.id}" style="--i:${i}">
        <button class="play" data-play="${s.id}" title="Odsłuchaj">${ICON.play}<span class="eq"><i></i><i></i><i></i><i></i></span></button>
        <div class="nm" title="${esc(s.name)}"><b>${esc(s.name)}</b><small>${s.builtin ? "Wbudowany" : sndInfo(s)}</small></div>
        ${s.builtin ? "" : `<button class="btn ghost icon-btn" data-trim="${s.id}" title="Wybierz fragment i głośność">${ICON.cut}</button>`}
        ${s.id === def ? `<span class="pill">Domyślny</span>` : `<button class="btn ghost icon-btn" data-def="${s.id}" title="Ustaw jako domyślny">${ICON.star}</button>`}
        ${s.builtin ? "" : `<button class="btn ghost icon-btn danger" data-del-snd="${s.id}" title="Usuń">${ICON.trash}</button>`}
      </div>`).join("")}
    </div>`,
    bind: (el) => {
      el.addEventListener("click", async (e) => {
        const p = e.target.closest("[data-play]");
        if (p) {
          const id = p.dataset.play;
          clearTimeout(playTimer);
          if (S.playing === id) { S.playing = null; api("stop_sound"); }
          else { S.playing = id; api("preview_sound", { id }); playTimer = setTimeout(() => { S.playing = null; $$(".snd").forEach((x) => x.classList.remove("playing")); }, 6000); }
          $$(".snd").forEach((x) => x.classList.toggle("playing", x.dataset.snd === S.playing));
          return;
        }
        const tr = e.target.closest("[data-trim]");
        if (tr) { editSound(tr.dataset.trim); return; }
        const d = e.target.closest("[data-def]");
        if (d) { apply(await api("save_settings", { settings: { ...S.db.settings, default_sound: d.dataset.def } })); toast("Ustawiono domyślny dzwonek"); render(); return; }
        const x = e.target.closest("[data-del-snd]");
        if (x && (await confirmBox("Usunąć ten dźwięk?", "Przypomnienia z tym dźwiękiem przejdą na domyślny."))) {
          apply(await api("delete_sound", { id: x.dataset.delSnd })); toast("Usunięto dźwięk"); render();
        }
      });
      $("#importSnd", el)?.addEventListener("click", async () => {
        const snap = await api("import_sound");
        if (snap) {
          apply(snap); render();
          const last = S.db.sounds[S.db.sounds.length - 1];
          if (last && !last.builtin) editSound(last.id, true);
        }
      });
      $("#testAlarm", el).addEventListener("click", () => api("test_alarm"));
    },
  };
};

// ───────── edytor fragmentu dźwięku ─────────
const fmtT = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}.${Math.floor((t % 1) * 10)}`;
function sndInfo(s) {
  const m = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  const parts = [];
  if (s.end > s.start || s.start > 0) parts.push(`${m(s.start)}–${m(s.end > s.start ? s.end : s.duration || 0)}`);
  else parts.push("Własny plik");
  if (s.volume != null && s.volume < 0.999) parts.push(`${Math.round(s.volume * 100)}%`);
  return parts.join(" · ");
}
async function editSound(id, fresh = false) {
  const snd = S.db.sounds.find((x) => x.id === id);
  if (!snd) return;
  const st = { start: snd.start || 0, end: snd.end || 0, vol: snd.volume ?? 1, dur: snd.duration || 0, peaks: null, playing: false, t0: 0, raf: 0, timer: 0 };
  openModal(`
    <h2>${fresh ? "Nowy dzwonek – wybierz fragment" : "Fragment i głośność"}</h2>
    <div class="form">
      <div class="field"><label>Nazwa</label><input class="input" id="sName" value="${esc(snd.name)}"></div>
      <div class="field"><label>Fragment <small style="color:var(--faint);font-weight:500;text-transform:none;letter-spacing:0">– przeciągnij uchwyty albo zaznacz myszką</small></label>
        <div class="wave" id="sWave"><canvas></canvas>
          <div class="wave-sel" id="sSel"><span class="h l" data-h="l"></span><span class="h r" data-h="r"></span></div>
          <div class="wave-head" id="sHead"></div>
          <div class="wave-load" id="sLoad">Wczytuję falę dźwięku…</div>
        </div>
        <div class="wave-times"><span>Od <b id="sFrom">0:00.0</b></span><span>Długość <b id="sLen">—</b></span><span>Do <b id="sTo">—</b></span></div>
      </div>
      <div class="row" style="padding:4px 0;border:0">
        <button class="btn" id="sPlay">${ICON.play}Odsłuchaj fragment</button>
        <span class="spacer"></span>
        <button class="btn ghost sm" id="sAll">Cały utwór</button>
      </div>
      <div class="field"><label>Głośność tego dźwięku</label>
        <div class="vol-row"><input class="range" type="range" min="0.05" max="1" step="0.05" id="sVol" value="${st.vol}"><span class="val" id="sVolVal">${Math.round(st.vol * 100)}%</span></div>
        <small style="color:var(--faint)">Mnożona przez głośność z ustawień lub przypomnienia. Fragment powtarza się, dopóki nie wyłączysz dzwonka.</small>
      </div>
    </div>
    <div class="foot"><span class="spacer"></span><button class="btn ghost" data-close>Anuluj</button><button class="btn primary" id="sSave">Zapisz</button></div>`,
  async (dlg) => {
    const wave = $("#sWave", dlg), cv = $("canvas", wave), sel = $("#sSel", dlg), head = $("#sHead", dlg);
    const endOf = () => (st.end > st.start ? st.end : st.dur);
    const css = getComputedStyle(document.documentElement);
    const draw = () => {
      const w = wave.clientWidth, h = wave.clientHeight, dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + "px"; cv.style.height = h + "px";
      const g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
      if (!st.peaks) return;
      const n = st.peaks.length, bw = w / n, a = st.start / st.dur, b = endOf() / st.dur;
      const on = g.createLinearGradient(0, 0, w, 0);
      on.addColorStop(0, css.getPropertyValue("--acc2").trim() || "#7c3aed"); on.addColorStop(1, css.getPropertyValue("--acc").trim() || "#e11d48");
      const off = `rgba(${css.getPropertyValue("--line-rgb").trim() || "200,200,200"}, .28)`;
      const mx = Math.max(0.05, ...st.peaks);
      for (let i = 0; i < n; i++) {
        const v = Math.max(0.04, st.peaks[i] / mx), bh = v * (h - 10), x = i * bw, f = (i + 0.5) / n;
        g.fillStyle = f >= a && f <= b ? on : off;
        g.fillRect(x + bw * 0.15, (h - bh) / 2, Math.max(1, bw * 0.7), bh);
      }
    };
    const paint = () => {
      if (!st.dur) return;
      const a = (st.start / st.dur) * 100, b = (endOf() / st.dur) * 100;
      sel.style.left = a + "%"; sel.style.width = Math.max(0.5, b - a) + "%";
      $("#sFrom", dlg).textContent = fmtT(st.start); $("#sTo", dlg).textContent = fmtT(endOf());
      $("#sLen", dlg).textContent = `${(endOf() - st.start).toFixed(1)} s`;
      draw();
    };
    const stop = () => {
      st.playing = false; cancelAnimationFrame(st.raf); clearTimeout(st.timer); head.style.opacity = 0;
      $("#sPlay", dlg).innerHTML = `${ICON.play}Odsłuchaj fragment`; api("stop_sound");
    };
    const play = () => {
      stop();
      // cały zaznaczony fragment, raz
      const len = endOf() - st.start;
      api("preview_sound", { id, start: st.start, end: endOf(), gain: st.vol });
      st.playing = true; st.t0 = performance.now(); head.style.opacity = 1;
      $("#sPlay", dlg).innerHTML = `${ICON.stop}Zatrzymaj`;
      const tick = () => {
        const t = st.start + (performance.now() - st.t0) / 1000;
        head.style.left = (t / st.dur) * 100 + "%";
        if (st.playing) st.raf = requestAnimationFrame(tick);
      };
      tick();
      st.timer = setTimeout(stop, len * 1000 + 150);
    };
    $("#sPlay", dlg).addEventListener("click", () => (st.playing ? stop() : play()));
    $("#sAll", dlg).addEventListener("click", () => { st.start = 0; st.end = 0; paint(); });
    $("#sVol", dlg).addEventListener("input", (e) => { st.vol = Number(e.target.value); $("#sVolVal", dlg).textContent = `${Math.round(st.vol * 100)}%`; });
    // przeciąganie uchwytów / zaznaczanie
    const tAt = (ev) => { const r = wave.getBoundingClientRect(); return Math.min(st.dur, Math.max(0, ((ev.clientX - r.left) / r.width) * st.dur)); };
    let drag = null;
    wave.addEventListener("pointerdown", (ev) => {
      if (!st.dur) return;
      wave.setPointerCapture(ev.pointerId);
      const t = tAt(ev), hd = ev.target.dataset?.h;
      if (hd) drag = hd;
      else if (t > st.start && t < endOf() && ev.target.closest("#sSel")) drag = { move: t, s: st.start, e: endOf() };
      else { drag = "new"; st.start = t; st.end = t + 0.1; }
      if (st.playing) stop();
      paint();
    });
    wave.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      const t = tAt(ev);
      if (drag === "l") st.start = Math.min(t, endOf() - 0.3);
      else if (drag === "r" || drag === "new") { st.end = Math.max(t, st.start + 0.3); }
      else { const d = t - drag.move, len = drag.e - drag.s; st.start = Math.min(Math.max(0, drag.s + d), st.dur - len); st.end = st.start + len; }
      paint();
    });
    wave.addEventListener("pointerup", () => { if (drag) { drag = null; if (st.end >= st.dur - 0.05) st.end = 0; paint(); } });
    window.addEventListener("resize", draw);
    $("#sSave", dlg).addEventListener("click", async () => {
      try {
        apply(await api("save_sound", { id, name: $("#sName", dlg).value, start: st.start, end: st.end, volume: st.vol, duration: st.dur }));
        stop(); closeModal(); toast("Zapisano dzwonek ♪"); render();
      } catch (e) { toast(String(e)); }
    });
    try {
      const w = await api("sound_wave", { id });
      st.peaks = w.peaks; st.dur = w.duration || st.dur || 1;
      if (st.end > st.dur) st.end = 0;
      if (fresh && !snd.end) { st.start = 0; st.end = Math.min(st.dur, 30); if (st.end >= st.dur) st.end = 0; }
      $("#sLoad", dlg).remove(); paint();
    } catch (e) { $("#sLoad", dlg).textContent = String(e); }
  }, () => api("stop_sound"));
}

// ───────── Ustawienia ─────────
VIEWS.settings = async () => {
  const s = S.db.settings;
  const android = S.platform === "android";
  await loadGoogle();
  await loadLibrus();
  const sw = (k, label, sub) => `<div class="row"><div class="lbl"><b>${label}</b><small>${sub}</small></div><label class="switch"><input type="checkbox" data-set="${k}" ${s[k] ? "checked" : ""}><span></span></label></div>`;
  const rg = (k, label, sub, min, max, step, fmt) => `<div class="row"><div class="lbl"><b>${label}</b><small>${sub}</small></div><input class="range" type="range" min="${min}" max="${max}" step="${step}" data-range="${k}" value="${s[k]}"><span class="val" data-val="${k}">${fmt(s[k])}</span></div>`;
  const FMT = { volume: (v) => `${Math.round(v * 100)}%`, ring_seconds: (v) => `${v} s`, snooze_minutes: (v) => `${v} min` };
  return {
    html: `
    <div class="view-head"><div><h1>Ustawienia</h1><div class="sub">Ferrnote działa w tle i pilnuje Twoich dzwonków.</div></div></div>
    <div class="settings stagger">
      <div class="card google-card" style="--i:0;grid-column:1/-1" id="googleCard">${googleCardHtml()}</div>
      <div class="card" style="--i:0;grid-column:1/-1"><h3><span class="dot"></span>Wygląd <span class="act">${segHtml("tmode", [["dark", "Ciemny"], ["light", "Jasny"], ["system", "Jak w systemie"]], (S.db.profile || {}).mode || "dark")}</span></h3>
        <div class="themes">${Object.entries(THEMES).map(([id, t]) => `<button class="theme ${id === ((S.db.profile || {}).theme || "ferrnote") ? "on" : ""}" data-theme="${id}">
          <span class="theme-sw" style="background:linear-gradient(120deg, ${t.acc2}, ${t.mid} 52%, ${t.acc})"><i style="background:${t.bg}"></i></span><b>${esc(t.name)}</b></button>`).join("")}</div>
        <div class="sub" style="color:var(--faint);font-size:12px;margin-top:8px">Motyw jest wspólny dla konta – zmieni się też na Twoich innych urządzeniach.</div>
        <div class="row" style="margin-top:14px;border-top:1px solid var(--line);padding-top:14px"><div class="lbl"><b>Język aplikacji</b><small translate="no">Polski · English</small></div>${segHtml("lang", [["pl", "Polski"], ["en", "English"]], S.db.settings.lang === "en" ? "en" : "pl")}</div>
      </div>
      <div class="card" style="--i:0;grid-column:1/-1"><h3><span class="dot"></span>Efekty w tle</h3>
        <div class="fx-grid">${FX_LIST.map(([id, name, ico]) => `<button class="fx-opt ${(id === "off" ? !fxCfg().list.length : fxCfg().list.includes(id)) ? "on" : ""}" data-fx="${id}"><span>${ico}</span><b>${name}</b></button>`).join("")}</div>
        <div class="sub" style="color:var(--faint);font-size:12px;margin-top:6px">Możesz zaznaczyć kilka naraz, np. śnieg i gwiazdki. Efekty uciekają przed kursorem i palcem.</div>
        <div class="vol-row fx-lvl" ${fxCfg().list.length ? "" : "hidden"}><span class="sub" style="font-size:12.5px;color:var(--muted);white-space:nowrap">Intensywność</span>
          <input class="range" type="range" min="0.1" max="1" step="0.05" id="fxLvl" value="${fxCfg().level}"><span class="val" id="fxLvlVal">${Math.round(fxCfg().level * 100)}%</span></div>
        <div id="wxInfo" class="wx-box">${wxHtml()}</div>
        <div class="sub" style="color:var(--faint);font-size:12px;margin-top:8px">„Według pogody” używa lokalizacji urządzenia: śnieg i deszcz pojawiają się tylko wtedy, gdy naprawdę pada.${S.db.settings.reduce_motion ? " Efekty są wyłączone, bo włączone jest ograniczenie animacji." : ""}</div>
      </div>
      <div class="card" style="--i:0;grid-column:1/-1" id="librusCard">${librusCardHtml()}</div>
      <div class="card" style="--i:1"><h3><span class="dot"></span>${android ? "Aplikacja" : "System"}</h3>
        ${android ? "" : sw("autostart", "Uruchamiaj z Windowsem", "Startuje po cichu w zasobniku po włączeniu komputera")}
        ${android ? "" : sw("close_to_tray", "Zamykaj do zasobnika", "Krzyżyk chowa okno, dzwonki dalej działają")}
        ${android ? "" : sw("notifications", "Powiadomienia Windows", "Dymek w rogu ekranu przy każdym przypomnieniu")}
        ${sw("reduce_motion", "Ogranicz animacje", "Wyłącza przejścia i ruch w tle")}
        <div class="row"><div class="lbl"><b>Ekran startowy Flint Studio</b><small>Logo przy uruchomieniu · wspólne dla konta</small></div><label class="switch"><input type="checkbox" id="splashSw" ${(S.db.profile || {}).no_splash ? "" : "checked"}><span></span></label></div>
        ${android ? `<div class="row"><div class="lbl"><b>Uprawnienia</b><small>Powiadomienia i dokładne budziki</small></div><button class="btn sm" id="perm">Sprawdź</button></div>` : ""}
      </div>
      <div class="card" style="--i:2"><h3><span class="dot"></span>Dzwonek</h3>
        ${android ? `<div class="row"><div class="lbl"><b>Melodie</b><small>Odsłuchaj i wybierz domyślną</small></div><button class="btn sm" id="toSounds">${ICON.sound}Dzwonki</button></div>` : ""}
        ${android ? "" : rg("volume", "Głośność", "Dla wszystkich dzwonków", 0, 1, 0.05, FMT.volume)}
        ${android ? "" : rg("ring_seconds", "Czas dzwonienia", "Jak długo grać, zanim ucichnie", 5, 180, 5, FMT.ring_seconds)}
        ${rg("snooze_minutes", "Drzemka", "Przycisk „Odłóż” w oknie dzwonka", 1, 60, 1, FMT.snooze_minutes)}
        <div class="row"><div class="lbl"><b>Sprawdź</b><small>Zadzwoni testowe przypomnienie</small></div><button class="btn" id="testAlarm2">${ICON.bell}Testuj</button></div>
      </div>
      ${android ? "" : `<div class="card" style="--i:3"><h3><span class="dot"></span>Dźwięki interfejsu</h3>
        ${sw("ui_sounds", "Dźwięki przejść i kliknięć", "Delikatne „szuu” przy przełączaniu i kliknięcia przycisków")}
        ${rg("ui_volume", "Głośność dźwięków", "Niezależna od dzwonków", 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`)}
      </div>`}
      <div class="card" style="--i:3"><h3><span class="dot"></span>Ekran Dziś</h3>
        ${sw("today_fact", "Ciekawostka dnia", "Codziennie inna")}
        ${sw("today_names", "Imieniny", "Z Wikipedii, potrzebny internet")}
        ${sw("today_history", "Ten dzień w historii", "Z Wikipedii, potrzebny internet")}
        ${sw("today_quote", "Cytat dnia", "")}
      </div>
      <div class="card" style="--i:3"><h3><span class="dot"></span>Zapowiedzi</h3>
        ${sw("heads_up_birthdays", "Urodziny, imieniny, rocznice", "Rozpoznawane po nazwie przypomnienia, np. „Urodziny Ani”")}
        ${sw("heads_up_occasions", "Okazje z prezentem", "Dzień Matki, Ojca, Babci, Walentynki, Mikołajki…")}
        <div class="row"><div class="lbl"><b>Ile wcześniej</b><small>Możesz zaznaczyć kilka</small></div>
          <div class="chips" id="huDays">${[14, 7, 3, 2, 1].map((n) => `<button class="chip ${(s.heads_up_days || [7]).includes(n) ? "on" : ""}" data-hu="${n}">${n === 1 ? "1 dzień" : n === 7 ? "tydzień" : n === 14 ? "2 tygodnie" : n + " dni"}</button>`).join("")}</div></div>
        <div class="row"><div class="lbl"><b>O której</b><small>Ciche powiadomienie</small></div><input class="input" type="time" id="huTime" value="${esc(s.heads_up_time || "10:00")}" style="width:120px"></div>
      </div>
      <div class="card" style="--i:3"><h3><span class="dot" style="background:#e11d48"></span>Święta w kalendarzu</h3>
        ${sw("hol_public", "Dni wolne od pracy", "Wielkanoc, Boże Narodzenie, Wigilia, 11 listopada… – na czerwono")}
        ${sw("hol_family", "Okazje rodzinne", "Dzień Matki, Ojca, Babci, Dziadka, Dziecka")}
        ${sw("hol_other", "Inne popularne dni", "Walentynki, Tłusty czwartek, Andrzejki, Mikołajki, Sylwester…")}
        ${sw("hol_school", "Szkolne", "Ferie, przerwy świąteczne, wakacje, początek i koniec roku")}
        <div class="row"><div class="lbl"><b>Województwo</b><small>Od niego zależą terminy ferii</small></div>
          <select class="input" id="voiv" style="width:200px">${VOIVODESHIPS.map((v) => `<option ${v === (s.voivodeship || "mazowieckie") ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      </div>
      <div class="card about" style="--i:3;grid-column:1/-1">
        <h3><span class="dot"></span>O aplikacji</h3>
        <div class="about-top">
          <img class="about-app" src="logo.png" alt="">
          <div style="flex:1;min-width:180px"><b style="font:700 18px var(--display)">Ferrnote ${esc(S.version)}</b>
            <div class="sub" style="color:var(--muted)">Notatki, kalendarz roku, coroczne przypomnienia i dzwonki. Napisane w Rust.</div>
            <button class="flint-by" data-link="https://github.com/Ignacy3000"><img src="flint.svg" alt=""><span>od Flint Studio</span></button>
          </div>
          <div class="about-btns"><button class="btn" id="checkUpd">Sprawdź aktualizacje</button>
          ${android ? "" : `<button class="btn danger" id="quit">${ICON.power}Zakończ aplikację</button>`}</div>
        </div>
        <div class="flint-apps"><small>Inne aplikacje Flint Studio</small>
          <button class="flint-app" data-link="https://github.com/Ignacy3000/Glint"><img src="glint.png" alt=""><span><b>Glint</b><i>Szklane powiadomienia dla Windowsa</i></span></button>
          <button class="flint-app" data-link="https://github.com/Ignacy3000/SnapCiach"><img src="snapciach.png" alt=""><span><b>SnapCiach</b><i>Szybkie wycinanie ekranu</i></span></button>
          <button class="flint-app" data-link="https://github.com/Ignacy3000/ferrnote"><img src="logo.png" alt=""><span><b>Ferrnote</b><i>Kod na GitHubie</i></span></button>
        </div>
      </div>
    </div>`,
    bind: (el) => {
      const save = debounce(async () => { apply(await api("save_settings", { settings: S.db.settings })); }, 250);
      el.addEventListener("change", (e) => {
        const t = e.target.closest("[data-set]");
        if (t) { S.db.settings[t.dataset.set] = t.checked; document.body.classList.toggle("calm", !!S.db.settings.reduce_motion); SFX.configure(S.platform !== "android" && S.db.settings.ui_sounds !== false, S.db.settings.ui_volume ?? 0.4); save(); toast("Zapisano ustawienia"); }
      });
      $$("[data-range]", el).forEach((r) => {
        const k = r.dataset.range;
        const paint = () => r.style.setProperty("--p", `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
        paint();
        r.addEventListener("input", () => { const v = Number(r.value); S.db.settings[k] = v; $(`[data-val="${k}"]`, el).textContent = (FMT[k] || ((x) => `${Math.round(x * 100)}%`))(v); paint(); save(); if (k === "ui_volume") SFX.configure(S.db.settings.ui_sounds !== false, v); });
        if (k === "ui_volume") r.addEventListener("change", () => SFX.pop());
      });
      $("#testAlarm2", el)?.addEventListener("click", () => api("test_alarm"));
      $("#quit", el)?.addEventListener("click", () => api("quit_app"));
      $("#checkUpd", el)?.addEventListener("click", async () => {
        try { const u = await api("check_update"); if (u) { checkUpdate(); toast(`Jest wersja ${u.version}`); } else toast(`Masz najnowszą wersję (${S.version})`); }
        catch (e) { toast("Nie udało się sprawdzić: " + String(e)); }
      });
      $("#perm", el)?.addEventListener("click", () => api("android_setup", { force: true }));
      bindGoogle(el);
      bindLibrus(el);
      $("#splashSw", el)?.addEventListener("change", async (e) => {
        S.db.profile = { ...(S.db.profile || {}), no_splash: !e.target.checked };
        try { apply(await api("save_splash", { on: e.target.checked })); toast("Zapisano ustawienia"); } catch (err) { toast(String(err)); }
      });
      $$("[data-link]", el).forEach((b) => b.addEventListener("click", () => api("open_link", { url: b.dataset.link }).catch((e) => toast(String(e)))));
      const saveTheme = async (theme, mode) => {
        applyTheme(theme, mode);
        S.db.profile = { ...(S.db.profile || {}), theme, mode };
        try { apply(await api("save_theme", { theme, mode })); } catch (e) { toast(String(e)); }
      };
      $$("[data-theme]", el).forEach((b) => b.addEventListener("click", () => {
        $$("[data-theme]", el).forEach((x) => x.classList.toggle("on", x === b));
        saveTheme(b.dataset.theme, (S.db.profile || {}).mode || "dark");
        toast(`Motyw: ${THEMES[b.dataset.theme].name}`);
      }));
      bindSeg(el, "tmode", (v) => saveTheme((S.db.profile || {}).theme || "ferrnote", v));
      bindSeg(el, "lang", async (v) => {
        try { apply(await api("save_settings", { settings: { ...S.db.settings, lang: v } })); } catch (e) { toast(String(e)); }
        setAppLang(v);
      });
      const saveFx = async (fx, level) => {
        S.db.profile = { ...(S.db.profile || {}), fx, fx_level: level };
        applyFx(); paintWx();
        $(".fx-lvl", el).hidden = !fxCfg().list.length;
        $$("[data-fx]", el).forEach((x) => x.classList.toggle("on", x.dataset.fx === "off" ? !fxCfg().list.length : fxCfg().list.includes(x.dataset.fx)));
        try { apply(await api("save_fx", { fx, level })); } catch (e) { toast(String(e)); }
      };
      $$("[data-fx]", el).forEach((b) => b.addEventListener("click", () => {
        const id = b.dataset.fx;
        let list = fxCfg().list;
        if (id === "off") list = [];
        else if (list.includes(id)) list = list.filter((x) => x !== id);
        else { list = [...list, id]; if (id === "weather") WX.at = 0; }
        saveFx(list.length ? list.join(",") : "off", fxCfg().level);
      }));
      $("#fxLvl", el).addEventListener("input", (e) => {
        $("#fxLvlVal", el).textContent = `${Math.round(e.target.value * 100)}%`;
        S.db.profile = { ...(S.db.profile || {}), fx_level: Number(e.target.value) }; applyFx();
      });
      $("#fxLvl", el).addEventListener("change", (e) => saveFx(fxCfg().list.join(",") || "off", Number(e.target.value)));
      $("#wxInfo", el).addEventListener("click", (e) => { if (e.target.closest("[data-wx-retry]")) refreshWeather(); });
      $("#toSounds", el)?.addEventListener("click", () => go("sounds"));
      $("#huDays", el)?.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-hu]"); if (!b) return;
        b.classList.toggle("on");
        const days = $$("[data-hu].on", el).map((x) => Number(x.dataset.hu));
        S.db.settings.heads_up_days = days;
        apply(await api("save_settings", { settings: S.db.settings })); toast(days.length ? "Zapisano" : "Zapowiedzi wyłączone");
      });
      $("#huTime", el)?.addEventListener("change", async (e) => { S.db.settings.heads_up_time = e.target.value || "10:00"; apply(await api("save_settings", { settings: S.db.settings })); toast("Zapisano"); });
      $("#voiv", el)?.addEventListener("change", async (e) => { S.db.settings.voivodeship = e.target.value; apply(await api("save_settings", { settings: S.db.settings })); toast("Zapisano województwo"); });
    },
  };
};

// ───────── konto Google ─────────
const GOOGLE_G = `<svg viewBox="0 0 48 48" width="18" height="18"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
let googleBusy = false;
async function loadGoogle() {
  try { S.google = await api("google_status"); } catch (e) { S.google = null; }
  try { S.accounts = await api("accounts"); } catch (e) { S.accounts = null; }
}
async function afterAccountChange(msg) {
  await load(); await loadGoogle(); await loadLibrus();
  paintGoogle(); paintAccountChip(); refreshSide();
  if (msg) toast(msg);
  render({ anim: true });
}
function paintAccountChip() {
  const el = $("#accChip");
  if (!el) return;
  const pr = S.db.profile || {};
  el.innerHTML = S.account ? `${pr.avatar ? `<img class="avatar xs" src="${pr.avatar}" alt="">` : `<span class="avatar xs">${esc((pr.nick || S.account.email)[0].toUpperCase())}</span>`}<span>${esc(pr.nick || S.account.email)}</span>` : `<span class="avatar xs">${ICON.user}</span><span>Bez konta · zaloguj się</span>`;
}
function googleCardHtml() {
  const g = S.google, accs = S.accounts;
  if (!g) return "";
  const head = `<h3><span class="dot"></span>Konto i synchronizacja</h3>`;
  const others = ((accs && accs.known) || []).filter((k) => !S.account || k.id !== S.account.id);
  const othersHtml = others.length || S.account ? `<div class="acc-list">
      ${S.account ? `<div class="acc"><span class="avatar sm">?</span><div class="lbl"><b>Bez konta</b><small>Notatki tylko na tym urządzeniu</small></div><button class="btn sm" data-acc-switch="">Przełącz</button></div>` : ""}
      ${others.map((k) => `<div class="acc">${k.thumb ? `<img class="avatar sm" src="${k.thumb}" alt="">` : `<span class="avatar sm">${esc((k.nick || k.email || "?")[0].toUpperCase())}</span>`}<div class="lbl"><b>${esc(k.nick || k.email)}</b>${k.nick ? `<small>${esc(k.email)}</small><br>` : ""}<small>${k.provider === "google" ? "Google" : "E-mail"}${k.logged_in ? "" : " · wylogowane"}</small></div>
        ${k.logged_in ? `<button class="btn sm" data-acc-switch="${esc(k.id)}">Przełącz</button>` : ""}<button class="btn sm ghost danger" data-acc-forget="${esc(k.id)}" title="Usuń z tego urządzenia">${ICON.trash}</button></div>`).join("")}
    </div>` : "";
  if (!g.logged_in) {
    const emailForm = g.email_configured ? `<div class="login-form">
        <input class="input" type="email" id="aEmail" placeholder="E-mail" autocomplete="username">
        <input class="input" type="password" id="aPass" placeholder="Hasło (min. 6 znaków)" autocomplete="current-password">
        <div class="login-btns"><button class="btn primary" id="aLogin">${googleBusy ? "Loguję…" : "Zaloguj"}</button><button class="btn" id="aRegister">Załóż konto</button><button class="btn ghost sm" id="aReset">Nie pamiętam hasła</button></div>
      </div>` : "";
    const gBtn = g.configured ? `<button class="btn gbtn" id="gLogin">${GOOGLE_G}<span>${googleBusy ? "Czekam na przeglądarkę…" : "Zaloguj przez Google"}</span></button>` : "";
    const none = !g.configured && !g.email_configured ? `<div class="row"><div class="lbl"><b>Logowanie niedostępne</b><small>Ta wersja nie ma jeszcze skonfigurowanych kont.</small></div></div>` : "";
    return `${head}<div class="sub" style="color:var(--muted);margin:-4px 0 12px">Każde konto ma własne notatki, przypomnienia i Librusa. Po zalogowaniu wszystko synchronizuje się między urządzeniami.</div>
      ${emailForm}${g.configured && g.email_configured ? `<div class="or"><span>albo</span></div>` : ""}${gBtn}${none}${othersHtml}`;
  }
  const state = g.syncing ? "Synchronizuję…" : g.error ? esc(g.error) : g.last_sync ? `Zsynchronizowano o ${esc(g.last_sync)}` : "Gotowe do synchronizacji";
  const p = S.db.profile || {};
  return `${head}<div class="profile-edit">
      <button class="avatar-btn" id="pAvatar" title="Zmień zdjęcie">${p.avatar ? `<img class="avatar lg" src="${p.avatar}" alt="">` : `<span class="avatar lg">${esc((p.nick || g.email || "?")[0].toUpperCase())}</span>`}<span class="cam">📷</span></button>
      <div class="field" style="flex:1"><label>Nick</label><div style="display:flex;gap:8px"><input class="input" id="pNick" maxlength="32" placeholder="Jak mamy się do Ciebie zwracać?" value="${esc(p.nick || "")}"><button class="btn primary" id="pSave">Zapisz</button></div></div>
    </div>
    <div class="row"><div class="avatar">${esc((g.email || "?")[0].toUpperCase())}</div><div class="lbl"><b>${esc(g.email || "Zalogowano")}</b><small class="${g.error ? "err" : ""}">${g.syncing ? `<span class="spin"></span>` : ""}${g.provider === "google" ? "Google · " : "E-mail · "}${state}</small></div>
    <button class="btn sm" id="gSync">Synchronizuj</button><button class="btn sm ghost danger" id="gOut">Wyloguj</button></div>
    <div class="row" style="border:0"><div class="lbl"><small>Ktoś inny na tym urządzeniu? Wyloguj się – jego konto będzie miało osobne notatki.</small></div></div>${othersHtml}`;
}
function paintGoogle() {
  const c = $("#googleCard");
  if (c) { c.innerHTML = googleCardHtml(); bindGoogle(c.closest(".vwrap") || document); }
  paintSyncChip();
}
function paintSyncChip() {
  const g = S.google, el = $("#syncChip");
  if (!el) return;
  if (!g || !g.logged_in) { el.hidden = true; return; }
  el.hidden = false;
  el.className = "sync-chip" + (g.syncing ? " on" : "") + (g.error ? " err" : "");
  el.innerHTML = `<i></i>${g.syncing ? "Synchronizuję…" : g.error ? "Błąd synchronizacji" : g.last_sync ? `Zsynchronizowano ${esc(g.last_sync)}` : "Połączono z Google"}`;
}
function bindGoogle(root) {
  $("#gLogin", root)?.addEventListener("click", async () => {
    if (googleBusy) return;
    googleBusy = true; paintGoogle();
    try { const email = await api("google_login"); googleBusy = false; await afterAccountChange(`Zalogowano: ${email}`); return; }
    catch (e) { toast(String(e)); }
    googleBusy = false; await loadGoogle(); paintGoogle();
  });
  const emailAuth = async (register) => {
    const email = $("#aEmail", root).value.trim(), password = $("#aPass", root).value;
    if (!email) { shake($("#aEmail", root)); return; }
    if (password.length < 6) { shake($("#aPass", root)); toast("Hasło musi mieć co najmniej 6 znaków"); return; }
    googleBusy = true; $("#aLogin", root).textContent = register ? "Zakładam…" : "Loguję…";
    try {
      const r = await api("email_login", { email, password, register });
      googleBusy = false;
      if (r === "confirm") { toast("Sprawdź skrzynkę i kliknij link potwierdzający, potem zaloguj się"); paintGoogle(); return; }
      await afterAccountChange(register ? `Konto założone: ${r} ✦` : `Zalogowano: ${r}`);
    } catch (e) { googleBusy = false; toast(String(e)); paintGoogle(); }
  };
  $("#aLogin", root)?.addEventListener("click", () => emailAuth(false));
  $("#aRegister", root)?.addEventListener("click", () => emailAuth(true));
  $("#aPass", root)?.addEventListener("keydown", (e) => { if (e.key === "Enter") emailAuth(false); });
  $("#aReset", root)?.addEventListener("click", async () => {
    const email = $("#aEmail", root).value.trim();
    if (!email) { shake($("#aEmail", root)); toast("Wpisz e-mail, a wyślę link do zmiany hasła"); return; }
    try { await api("password_reset", { email }); toast("Wysłano link do zmiany hasła"); } catch (e) { toast(String(e)); }
  });
  $$("[data-acc-switch]", root).forEach((b) => b.addEventListener("click", async () => {
    try { await api("account_switch", { id: b.dataset.accSwitch }); await afterAccountChange(b.dataset.accSwitch ? "Przełączono konto" : "Bez konta"); } catch (e) { toast(String(e)); }
  }));
  $$("[data-acc-forget]", root).forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmBox("Usunąć konto z tego urządzenia?", "Notatki tego konta znikną z urządzenia, ale zostaną w chmurze.", "Usuń"))) return;
    try { await api("account_forget", { id: b.dataset.accForget }); await loadGoogle(); paintGoogle(); } catch (e) { toast(String(e)); }
  }));
  let pendingAvatar = null;
  $("#pAvatar", root)?.addEventListener("click", async () => {
    const r = await pickAvatar(); if (!r) return;
    pendingAvatar = r;
    $("#pAvatar", root).innerHTML = `<img class="avatar lg" src="${r.avatar}" alt=""><span class="cam">📷</span>`;
    toast("Kliknij Zapisz, żeby ustawić zdjęcie");
  });
  $("#pSave", root)?.addEventListener("click", async () => {
    const p = S.db.profile || {};
    try {
      apply(await api("save_profile", { nick: $("#pNick", root).value, avatar: pendingAvatar ? pendingAvatar.avatar : p.avatar || "", thumb: pendingAvatar ? pendingAvatar.thumb : "" }));
      pendingAvatar = null; await loadGoogle(); paintAccountChip(); toast("Zapisano profil ✦");
    } catch (e) { toast(String(e)); }
  });
  $("#gSync", root)?.addEventListener("click", async () => {
    try { const changed = await api("sync_now"); toast(changed ? "Pobrano zmiany z innego urządzenia ✦" : "Wszystko aktualne"); } catch (e) { toast(String(e)); }
    await loadGoogle(); paintGoogle();
  });
  $("#gOut", root)?.addEventListener("click", async () => {
    if (await confirmBox("Wylogować się?", "Notatki tego konta zostaną w chmurze. Na urządzeniu wrócisz do danych bez konta.", "Wyloguj")) {
      try { await api("account_logout"); await afterAccountChange("Wylogowano"); } catch (e) { toast(String(e)); }
    }
  });
}

// ───────── Librus (ustawienia) ─────────
function librusCardHtml() {
  const L = S.librus;
  if (!L) return "";
  const head = `<h3><span class="dot" style="background:#f59e0b;box-shadow:0 0 10px #f59e0b"></span>Librus</h3>`;
  if (!L.connected) return `${head}<div class="sub" style="color:var(--muted);margin:-4px 0 12px">Sprawdziany, zadania domowe i plan lekcji pojawią się w kalendarzu i na ekranie Dziś. Login i hasło do Librusa Synergia zostają tylko na tym urządzeniu.</div>
    <div class="login-form"><input class="input" id="lLogin" placeholder="Login Librusa (np. 1234567u)" autocomplete="off">
    <input class="input" type="password" id="lPass" placeholder="Hasło do Librusa" autocomplete="off">
    <div class="login-btns"><button class="btn primary" id="lConnect">Połącz z Librusem</button></div></div>`;
  const s = S.db.settings;
  return `${head}<div class="row"><div class="avatar" style="background:linear-gradient(120deg,#f59e0b,#e11d48)">${ICON.school}</div><div class="lbl"><b>${esc(L.login)}</b><small class="${L.error ? "err" : ""}">${L.busy ? `<span class="spin"></span>Pobieram…` : L.error ? esc(L.error) : L.updated ? `Aktualne na ${esc(L.updated)}` : "Połączono"}</small></div>
    <button class="btn sm" id="lRefresh2">Odśwież</button><button class="btn sm ghost danger" id="lOut">Rozłącz</button></div>
    <div class="row"><div class="lbl"><b>Przypominaj dzień wcześniej</b><small>O sprawdzianach i zadaniach na jutro</small></div><input class="input" type="time" id="lTime" value="${esc(s.school_remind_time)}" style="width:120px"><label class="switch"><input type="checkbox" data-set="school_remind" ${s.school_remind ? "checked" : ""}><span></span></label></div>
    <div class="row"><div class="lbl"><b>Z dzwonkiem</b><small>Wyłączone = ciche powiadomienie</small></div><label class="switch"><input type="checkbox" data-set="school_ring" ${s.school_ring ? "checked" : ""}><span></span></label></div>`;
}
function bindLibrus(root) {
  $("#lConnect", root)?.addEventListener("click", async () => {
    const login = $("#lLogin", root).value.trim(), password = $("#lPass", root).value;
    if (!login) { shake($("#lLogin", root)); return; }
    if (!password) { shake($("#lPass", root)); return; }
    const b = $("#lConnect", root); b.disabled = true; b.innerHTML = `<span class="spin"></span>Łączę z Librusem…`;
    try { await api("librus_connect", { login, password }); await load(); await loadLibrus(); toast("Połączono z Librusem ✦"); render(); }
    catch (e) { toast(String(e)); b.disabled = false; b.textContent = "Połącz z Librusem"; }
  });
  $("#lRefresh2", root)?.addEventListener("click", librusRefresh);
  $("#lOut", root)?.addEventListener("click", async () => {
    if (!(await confirmBox("Rozłączyć Librusa?", "Plan lekcji, sprawdziany i zadania znikną z Ferrnote.", "Rozłącz"))) return;
    await api("librus_disconnect"); await load(); await loadLibrus(); toast("Rozłączono Librusa"); render();
  });
  $("#lTime", root)?.addEventListener("change", async (e) => {
    S.db.settings.school_remind_time = e.target.value || "18:00";
    apply(await api("save_settings", { settings: S.db.settings })); toast("Zapisano");
  });
}

// ───────── aktualizacje (Android) ─────────
async function checkUpdate() {
  try { S.update = await api("check_update"); } catch (e) { S.update = null; }
  const b = $("#updateBar");
  document.body.classList.toggle("has-update", !!S.update);
  if (!S.update) { b.classList.remove("show"); return; }
  b.innerHTML = `<div class="ub-text"><b>Nowa wersja ${esc(S.update.version)}</b><small>${esc(S.update.notes || "Kliknij, żeby zaktualizować")}</small></div><div class="ub-bar"><i id="ubProg"></i></div><button class="btn sm primary" id="ubGo">Aktualizuj</button>`;
  b.classList.add("show");
  $("#ubGo").onclick = async () => {
    $("#ubGo").disabled = true; $("#ubGo").textContent = "Pobieram…"; b.classList.add("loading");
    try {
      if (S.platform !== "android") $("#ubGo").textContent = "Uruchamiam ponownie…";
      const r = await api("install_update", { info: S.update });
      if (r === "permission") toast("Zezwól Ferrnote na instalowanie aplikacji i kliknij jeszcze raz");
      $("#ubGo").textContent = "Aktualizuj"; $("#ubGo").disabled = false; b.classList.remove("loading");
    } catch (e) { toast(String(e)); $("#ubGo").textContent = "Spróbuj ponownie"; $("#ubGo").disabled = false; b.classList.remove("loading"); }
  };
}

// ───────── modal, potwierdzenia, toasty ─────────
let modalOnClose = null;
function openModal(html, bind, onClose) {
  const root = $("#modal"), dlg = $("#dialog");
  dlg.innerHTML = html;
  modalOnClose = onClose || null;
  SFX.open();
  requestAnimationFrame(() => root.classList.add("open"));
  bind?.(dlg);
}
function closeModal() {
  if ($("#modal").classList.contains("open")) SFX.close();
  $("#modal").classList.remove("open");
  modalOnClose?.(); modalOnClose = null;
}
$("#modal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("#modal").classList.contains("open")) closeModal();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n" && !$("#modal").classList.contains("open")) { e.preventDefault(); S.view === "notes" ? editNote(null) : editReminder(null); }
});
function confirmBox(title, sub, okLabel = "Usuń") {
  return new Promise((res) => {
    // osobna warstwa nad ewentualnym otwartym modalem
    const root = document.createElement("div");
    root.className = "modal-root"; root.style.zIndex = 85;
    root.innerHTML = `<div class="scrim"></div><div class="dialog" style="width:400px"><h2>${esc(title)}</h2><div style="color:var(--muted)">${esc(sub)}</div><div class="foot"><span class="spacer"></span><button class="btn ghost" data-a="0">Anuluj</button><button class="btn primary" data-a="1">${esc(okLabel)}</button></div></div>`;
    document.body.appendChild(root);
    SFX.open();
    requestAnimationFrame(() => root.classList.add("open"));
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]");
      if (!b && !e.target.classList.contains("scrim")) return;
      root.classList.remove("open");
      SFX.close();
      setTimeout(() => root.remove(), 400);
      res(b?.dataset.a === "1");
    });
  });
}
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.innerHTML = `<i></i>${esc(msg)}`;
  SFX.pop();
  $("#toasts").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 2400);
}
function shake(el) {
  el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 380, easing: "ease-out" });
  el.focus();
}
// dźwięki przycisków i przełączników (nawigacja i okienka mają własne)
document.addEventListener("pointerdown", (e) => {
  const b = e.target.closest("button, .chip, .cell, .ym, .sw, .occ, .note-card, .rem .body");
  if (!b || b.closest("[data-nav]") || b.closest(".winbtns") || b.matches("[data-close], [data-cal], [data-y], [data-month]")) return;
  SFX.click();
}, true);
document.addEventListener("change", (e) => {
  if (e.target.matches(".switch input")) SFX.toggle(e.target.checked);
}, true);
// dźwięk przy najechaniu na coś klikalnego (tylko mysz, raz na wejście, nie częściej niż co 60 ms)
{
  const HOVERABLE = "button, a[href], .chip, .cell, .ym, .sw, .switch, .occ, .note-card, .rem, [data-nav], .theme, .fx-opt, .emo-cell, .flint-app, .flint-by, .snd, .imp-card, .soon-card, select, input[type=range]";
  let lastEl = null, lastT = 0;
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = e.target.closest(HOVERABLE);
    if (el === lastEl) return;
    lastEl = el;
    if (!el || el.disabled) return;
    const t = performance.now();
    if (t - lastT < 60) return;
    lastT = t;
    SFX.hover();
  }, true);
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// ───────── pasek boczny ─────────
async function refreshSide() {
  const [n] = await api("next_occurrences", { limit: 1 });
  $("#nextCard").innerHTML = n
    ? `<div class="lbl">Następny dzwonek</div><div class="t">${esc(n[1].title)}</div><div class="w">${cap(rel(n[1].date))}, ${n[1].time}</div>`
    : `<div class="lbl">Następny dzwonek</div><div class="t">—</div><div class="w">Brak zaplanowanych</div>`;
  $("#ver").textContent = `Ferrnote ${S.version}`;
}

// ───────── okno ─────────
$(".winbtns").addEventListener("click", (e) => {
  const b = e.target.closest("[data-win]"); if (!b) return;
  ({ min: "win_minimize", max: "win_toggle_max", close: "win_close" })[b.dataset.win] && api(({ min: "win_minimize", max: "win_toggle_max", close: "win_close" })[b.dataset.win]);
});

// ───────── start ─────────
(async function init() {
  buildNav();
  await load();
  moveNavPill();
  $("#view").classList.add("enter");
  await render({ anim: false });
  $("#view").classList.remove("noanim");
  refreshSide();
  // zegar i odświeżanie tylko gdy okno jest widoczne – w trayu nic się nie liczy
  setInterval(() => { if (document.hidden) return; const c = $("#clock"); if (c) c.innerHTML = clockHtml(); }, 1000);
  let lastDay = todayIso();
  const tickSide = () => {
    refreshSide();
    if (todayIso() !== lastDay) { lastDay = todayIso(); if (!isTyping()) render(); }
  };
  setInterval(() => { if (!document.hidden) tickSide(); }, 30000);
  // animacje tła zatrzymane, gdy okno jest schowane albo nieaktywne
  const idle = () => {
    // schowane (tray / tło telefonu): wszystko stoi; nieaktywne okno na komputerze: tylko ozdobne tło
    document.body.classList.toggle("away", document.hidden);
    document.body.classList.toggle("idle", document.hidden || (S.platform !== "android" && !document.hasFocus()));
  };
  document.addEventListener("visibilitychange", () => { idle(); if (!document.hidden) tickSide(); });
  window.addEventListener("blur", idle);
  window.addEventListener("focus", idle);
  idle();
  const refresh = async () => {
    await load(); refreshSide();
    if (!isTyping() && !$("#modal").classList.contains("open")) render();
  };
  T.event.listen("db-changed", refresh);
  T.event.listen("sync-status", async () => { await loadGoogle(); paintGoogle(); });
  T.event.listen("update-progress", (e) => { const p = $("#ubProg"); if (p) p.style.width = `${Math.round(e.payload * 100)}%`; });
  await loadGoogle(); paintSyncChip(); paintAccountChip();
  await loadLibrus();
  T.event.listen("librus-status", async () => { await loadLibrus(); const c = $("#librusCard"); if (c) { c.innerHTML = librusCardHtml(); bindLibrus(c); } });
  $("#accChip").addEventListener("click", () => go("settings"));
  checkUpdate();
  setInterval(checkUpdate, 3 * 3600 * 1000);
  if (S.platform === "android") {
    api("android_setup");
    let lastUpd = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      refresh(); api("sync_now").catch(() => {});
      if (Date.now() - lastUpd > 20 * 60 * 1000) { lastUpd = Date.now(); checkUpdate(); }
    });
  }
  window.addEventListener("resize", () => { $$(".seg").forEach(placeThumb); moveNavPill(); });
})();
function isTyping() {
  const a = document.activeElement;
  return a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && a.type !== "checkbox" && a.type !== "range"));
}
