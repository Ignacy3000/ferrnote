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
const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const MONTHS_GEN = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
const DAYS = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const DAYS_PL_PLURAL = ["niedziele", "poniedziałki", "wtorki", "środy", "czwartki", "piątki", "soboty"];
const DOW = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const longDate = (d) => `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`;
const shortDate = (d) => `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}`;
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
  edit: I('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  trash: I('<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>'),
  play: I('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>'),
  stop: I('<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>'),
  pin: I('<path d="M9 3.5h6l-1 6 3 3v1.5H7V12.5l3-3z"/><path d="M12 15v6"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  repeat: I('<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5V10a4.5 4.5 0 0 1 4.5-4.5H20M7 21.5l-3-3 3-3"/><path d="M20 12.5V14a4.5 4.5 0 0 1-4.5 4.5H4"/>'),
  upload: I('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  star: I('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>'),
  power: I('<path d="M12 3v9"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>'),
};
const COLORS = ["#e11d48", "#ff4d79", "#c026d3", "#8b3dff", "#6366f1", "#38bdf8", "#10b981", "#f59e0b"];

// ───────── stan ─────────
const S = { db: null, version: "", platform: "windows", google: null, update: null, view: "today", cal: null, rem: { filter: "all", q: "" }, noteQ: "", playing: null };
const NAV = [
  ["today", "Dziś", ICON.today],
  ["calendar", "Kalendarz", ICON.calendar],
  ["reminders", "Przypomnienia", ICON.bell],
  ["notes", "Zapiski", ICON.notes],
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
  document.body.classList.toggle("is-android", S.platform === "android");
  document.body.classList.toggle("calm", !!S.db.settings.reduce_motion);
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
function updateBadges(todayCount) {
  const el = $('[data-badge="today"]');
  if (todayCount > 0) { el.hidden = false; el.textContent = todayCount; } else el.hidden = true;
}

const VIEWS = {};
let renderSeq = 0;
async function go(view, opts = {}) {
  const changed = view !== S.view;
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
    <span class="tm">${esc(o.time)}</span><span class="bar"></span>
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
  updateBadges(active.filter((o) => o.time >= nowHM).length);
  const pinned = S.db.notes.filter((n) => n.pinned).sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 6);
  const upcoming = next.map(([, o]) => o).filter((o) => !(o.date === t));
  const d = new Date();
  return {
    html: `
    <div class="today-hero">
      <div>
        <div class="greet">${greeting()} ✦</div>
        <h1>${cap(DAYS[d.getDay()])}</h1>
        <div class="date">${longDate(d)} · ${dayOfYear(d)}. dzień roku</div>
      </div>
      <div class="clock" id="clock">${clockHtml()}</div>
    </div>
    <div class="today-grid stagger">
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
      <div class="card" style="--i:3">
        <h3><span class="dot"></span>Przypięte zapiski <span class="act"><button class="btn sm" data-new-note>${ICON.plus}Zapisek</button></span></h3>
        ${pinned.length ? `<div class="mini-notes">${pinned.map(noteCard).join("")}</div>` : `<div class="empty"><b>Brak przypiętych</b>Przypnij ważny zapisek, a pojawi się tutaj.</div>`}
      </div>
    </div>`,
    bind: (el) => {
      bindDayNote($("#dayNote", el), t, $("#saved", el));
      bindCommon(el);
    },
  };
};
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
  const t = todayIso();
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const k = iso(d);
    const list = (byDay[k] || []).filter((o) => o.enabled);
    const cls = ["cell", d.getMonth() !== c.m && "out", k === t && "today", k === c.sel && "sel", (d.getDay() === 0 || d.getDay() === 6) && "weekend"].filter(Boolean).join(" ");
    cells += `<div class="${cls}" data-day="${k}">
      <span class="n">${d.getDate()}</span>
      ${S.db.days[k] ? `<span class="note-mark" title="Notatka"></span>` : ""}
      ${list.slice(0, 2).map((o) => `<span class="ev" title="${esc(o.time)} · ${esc(o.title)}" style="${o.color ? `--c:${o.color}` : ""}">${esc(o.title)}</span>`).join("")}
      ${list.length > 2 ? `<span class="more">+${list.length - 2} więcej</span>` : ""}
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
      bindSeg(el, "calmode", (v) => { if (v === "year") { c.mode = "year"; c.sel = null; render({ anim: true }); } });
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-cal]");
        if (b) {
          const a = b.dataset.cal;
          if (a === "prev" || a === "next") {
            c.m += a === "next" ? 1 : -1;
            if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; }
            c.dir = a === "next" ? "slide-l" : "slide-r";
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
      <div style="flex:1"><h2>${d.getDate()} ${MONTHS_GEN[d.getMonth()]}</h2><div class="sub">${cap(DAYS[d.getDay()])}, ${d.getFullYear()} · ${rel(k)}</div></div>
      <button class="btn ghost icon-btn" data-cal="close-day" title="Zamknij">✕</button>
    </div>
    <h3><span class="dot"></span>Notatka dnia <span class="act saved" id="panelSaved"></span></h3>
    <textarea class="input textarea" id="panelNote" placeholder="Zapisz coś na ten dzień…">${esc(S.db.days[k] || "")}</textarea>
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
      cells += `<i class="${[h && "h", S.db.days[k] && "nt", k === t && "td"].filter(Boolean).join(" ")}">${d}</i>`;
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
        if (y) { c.y += Number(y.dataset.y); render(); return; }
        const mEl = e.target.closest("[data-month]");
        if (mEl) {
          c.m = Number(mEl.dataset.month); c.mode = "month"; c.sel = null;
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
    const snd = S.db.sounds.find((s) => s.id === (r.sound || S.db.settings.default_sound));
    return `<div class="card rem ${r.enabled ? "" : "off"}" style="--i:${Math.min(i, 12)};${r.color ? `--c:${r.color}` : ""}">
      <span class="cbar"></span>
      <div class="body" data-edit-rem="${r.id}">
        <b>${esc(r.title)}</b>
        <div class="meta"><span>${describe(r)} · ${esc(r.time)}</span>${snd ? `<span class="tag">♪ ${esc(snd.name)}</span>` : ""}${r.note ? `<span>${esc(r.note.slice(0, 60))}</span>` : ""}</div>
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
  const m = r ? { ...r } : { id: "", title: "", note: "", date: date || todayIso(), time: nextHour, repeat: "none", sound: "", enabled: true, color: COLORS[0] };
  const sounds = S.db.sounds;
  openModal(`
    <h2>${isNew ? "Nowe przypomnienie" : "Edytuj przypomnienie"}</h2>
    <div class="stack">
      <input class="input title-input" id="rTitle" placeholder="Nazwa, np. Urodziny Ani" value="${esc(m.title)}">
      <div class="grid2">
        <div class="field"><label>Data</label><input class="input" type="date" id="rDate" value="${m.date}"></div>
        <div class="field"><label>Godzina</label><input class="input" type="time" id="rTime" value="${m.time}"></div>
      </div>
      <div class="field"><label>Powtarzanie</label>${segHtml("repeat", [["none", "Raz"], ["daily", "Codziennie"], ["weekly", "Co tydzień"], ["monthly", "Co miesiąc"], ["yearly", "Co rok"]], m.repeat)}</div>
      <div class="field"><label>Dzwonek</label>
        <div style="display:flex;gap:8px">
          <select class="input" id="rSound"><option value="">Domyślny (${esc(sounds.find((s) => s.id === S.db.settings.default_sound)?.name || "—")})</option>${sounds.map((s) => `<option value="${s.id}" ${s.id === m.sound ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select>
          <button class="btn icon-btn" id="rPrev" title="Odsłuchaj" style="--h:42px;width:42px">${ICON.play}</button>
        </div>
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
      bindSeg(dlg, "repeat", (v) => (m.repeat = v));
      $(".swatches", dlg).addEventListener("click", (e) => {
        const s = e.target.closest("[data-c]"); if (!s) return;
        m.color = s.dataset.c; $$(".sw", dlg).forEach((x) => x.classList.toggle("on", x === s));
      });
      $("#rPrev", dlg).addEventListener("click", () => api("preview_sound", { id: $("#rSound", dlg).value }));
      $("#rDel", dlg)?.addEventListener("click", async () => {
        if (await confirmBox(`Usunąć „${m.title}”?`, "Tej operacji nie można cofnąć.")) {
          apply(await api("delete_reminder", { id: m.id })); closeModal(); toast("Usunięto przypomnienie"); render(); refreshSide();
        }
      });
      $("#rSave", dlg).addEventListener("click", async () => {
        m.title = $("#rTitle", dlg).value.trim(); m.date = $("#rDate", dlg).value; m.time = $("#rTime", dlg).value;
        m.note = $("#rNote", dlg).value; m.sound = $("#rSound", dlg).value;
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
      ${S.db.sounds.filter((s) => S.platform !== "android" || s.builtin).map((s, i) => `<div class="card snd ${S.playing === s.id ? "playing" : ""}" data-snd="${s.id}" style="--i:${i}">
        <button class="play" data-play="${s.id}" title="Odsłuchaj">${ICON.play}<span class="eq"><i></i><i></i><i></i><i></i></span></button>
        <div class="nm"><b>${esc(s.name)}</b><small>${s.builtin ? "Wbudowany" : "Własny plik"}</small></div>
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
        const d = e.target.closest("[data-def]");
        if (d) { apply(await api("save_settings", { settings: { ...S.db.settings, default_sound: d.dataset.def } })); toast("Ustawiono domyślny dzwonek"); render(); return; }
        const x = e.target.closest("[data-del-snd]");
        if (x && (await confirmBox("Usunąć ten dźwięk?", "Przypomnienia z tym dźwiękiem przejdą na domyślny."))) {
          apply(await api("delete_sound", { id: x.dataset.delSnd })); toast("Usunięto dźwięk"); render();
        }
      });
      $("#importSnd", el)?.addEventListener("click", async () => {
        const snap = await api("import_sound");
        if (snap) { apply(snap); toast("Dodano dźwięk ♪"); render(); }
      });
      $("#testAlarm", el).addEventListener("click", () => api("test_alarm"));
    },
  };
};

// ───────── Ustawienia ─────────
VIEWS.settings = async () => {
  const s = S.db.settings;
  const android = S.platform === "android";
  await loadGoogle();
  const sw = (k, label, sub) => `<div class="row"><div class="lbl"><b>${label}</b><small>${sub}</small></div><label class="switch"><input type="checkbox" data-set="${k}" ${s[k] ? "checked" : ""}><span></span></label></div>`;
  const rg = (k, label, sub, min, max, step, fmt) => `<div class="row"><div class="lbl"><b>${label}</b><small>${sub}</small></div><input class="range" type="range" min="${min}" max="${max}" step="${step}" data-range="${k}" value="${s[k]}"><span class="val" data-val="${k}">${fmt(s[k])}</span></div>`;
  const FMT = { volume: (v) => `${Math.round(v * 100)}%`, ring_seconds: (v) => `${v} s`, snooze_minutes: (v) => `${v} min` };
  return {
    html: `
    <div class="view-head"><div><h1>Ustawienia</h1><div class="sub">Ferrnote działa w tle i pilnuje Twoich dzwonków.</div></div></div>
    <div class="settings stagger">
      <div class="card google-card" style="--i:0;grid-column:1/-1" id="googleCard">${googleCardHtml()}</div>
      <div class="card" style="--i:1"><h3><span class="dot"></span>${android ? "Aplikacja" : "System"}</h3>
        ${android ? "" : sw("autostart", "Uruchamiaj z Windowsem", "Startuje po cichu w zasobniku po włączeniu komputera")}
        ${android ? "" : sw("close_to_tray", "Zamykaj do zasobnika", "Krzyżyk chowa okno, dzwonki dalej działają")}
        ${android ? "" : sw("notifications", "Powiadomienia Windows", "Dymek w rogu ekranu przy każdym przypomnieniu")}
        ${sw("reduce_motion", "Ogranicz animacje", "Wyłącza przejścia i ruch w tle")}
        ${android ? `<div class="row"><div class="lbl"><b>Uprawnienia</b><small>Powiadomienia i dokładne budziki</small></div><button class="btn sm" id="perm">Sprawdź</button></div>` : ""}
      </div>
      <div class="card" style="--i:2"><h3><span class="dot"></span>Dzwonek</h3>
        ${android ? "" : rg("volume", "Głośność", "Dla wszystkich dzwonków", 0, 1, 0.05, FMT.volume)}
        ${android ? "" : rg("ring_seconds", "Czas dzwonienia", "Jak długo grać, zanim ucichnie", 5, 180, 5, FMT.ring_seconds)}
        ${rg("snooze_minutes", "Drzemka", "Przycisk „Odłóż” w oknie dzwonka", 1, 60, 1, FMT.snooze_minutes)}
        <div class="row"><div class="lbl"><b>Sprawdź</b><small>Zadzwoni testowe przypomnienie</small></div><button class="btn" id="testAlarm2">${ICON.bell}Testuj</button></div>
      </div>
      <div class="card about" style="--i:3;grid-column:1/-1;display:flex;align-items:center;gap:18px">
        <img src="logo.png" style="width:56px;height:56px;border-radius:14px;box-shadow:var(--glow)">
        <div style="flex:1"><b style="font:700 18px var(--display)">Ferrnote ${esc(S.version)}</b><div class="sub" style="color:var(--muted)">Notatki, kalendarz roku, coroczne przypomnienia i dzwonki. Napisane w Rust.</div></div>
        ${android ? "" : `<button class="btn danger" id="quit">${ICON.power}Zakończ aplikację</button>`}
      </div>
    </div>`,
    bind: (el) => {
      const save = debounce(async () => { apply(await api("save_settings", { settings: S.db.settings })); }, 250);
      el.addEventListener("change", (e) => {
        const t = e.target.closest("[data-set]");
        if (t) { S.db.settings[t.dataset.set] = t.checked; document.body.classList.toggle("calm", !!S.db.settings.reduce_motion); save(); toast("Zapisano ustawienia"); }
      });
      $$("[data-range]", el).forEach((r) => {
        const k = r.dataset.range;
        const paint = () => r.style.setProperty("--p", `${((r.value - r.min) / (r.max - r.min)) * 100}%`);
        paint();
        r.addEventListener("input", () => { const v = Number(r.value); S.db.settings[k] = v; $(`[data-val="${k}"]`, el).textContent = FMT[k](v); paint(); save(); });
      });
      $("#testAlarm2", el)?.addEventListener("click", () => api("test_alarm"));
      $("#quit", el)?.addEventListener("click", () => api("quit_app"));
      $("#perm", el)?.addEventListener("click", () => api("android_setup", { force: true }));
      bindGoogle(el);
    },
  };
};

// ───────── konto Google ─────────
const GOOGLE_G = `<svg viewBox="0 0 48 48" width="18" height="18"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
let googleBusy = false;
async function loadGoogle() { try { S.google = await api("google_status"); } catch (e) { S.google = null; } }
function googleCardHtml() {
  const g = S.google;
  if (!g) return "";
  const head = `<h3><span class="dot"></span>Konto Google i synchronizacja</h3>`;
  if (!g.configured) return `${head}<div class="row"><div class="lbl"><b>Synchronizacja niedostępna</b><small>Ta wersja nie ma klucza Google. Wersja z GitHuba będzie go mieć.</small></div></div>`;
  if (!g.logged_in) return `${head}<div class="row"><div class="lbl"><b>Zaloguj się, żeby mieć notatki wszędzie</b><small>Komputer i telefon zsynchronizują się przez ukryty folder na Twoim Google Drive.</small></div>
    <button class="btn gbtn" id="gLogin">${GOOGLE_G}<span>${googleBusy ? "Czekam na przeglądarkę…" : "Zaloguj przez Google"}</span></button></div>`;
  const state = g.syncing ? "Synchronizuję…" : g.error ? esc(g.error) : g.last_sync ? `Zsynchronizowano o ${esc(g.last_sync)}` : "Gotowe do synchronizacji";
  return `${head}<div class="row"><div class="avatar">${esc((g.email || "?")[0].toUpperCase())}</div><div class="lbl"><b>${esc(g.email || "Zalogowano")}</b><small class="${g.error ? "err" : ""}">${g.syncing ? `<span class="spin"></span>` : ""}${state}</small></div>
    <button class="btn sm" id="gSync">Synchronizuj</button><button class="btn sm ghost danger" id="gOut">Wyloguj</button></div>`;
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
    try { const email = await api("google_login"); toast(`Zalogowano: ${email}`); await load(); render(); }
    catch (e) { toast(String(e)); }
    googleBusy = false; await loadGoogle(); paintGoogle();
  });
  $("#gSync", root)?.addEventListener("click", async () => {
    try { const changed = await api("sync_now"); toast(changed ? "Pobrano zmiany z innego urządzenia ✦" : "Wszystko aktualne"); } catch (e) { toast(String(e)); }
    await loadGoogle(); paintGoogle();
  });
  $("#gOut", root)?.addEventListener("click", async () => {
    if (await confirmBox("Wylogować z Google?", "Dane zostaną na tym urządzeniu, ale przestaną się synchronizować.", "Wyloguj")) {
      await api("google_logout"); await loadGoogle(); paintGoogle(); toast("Wylogowano");
    }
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
  requestAnimationFrame(() => root.classList.add("open"));
  bind?.(dlg);
}
function closeModal() {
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
    requestAnimationFrame(() => root.classList.add("open"));
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a]");
      if (!b && !e.target.classList.contains("scrim")) return;
      root.classList.remove("open");
      setTimeout(() => root.remove(), 400);
      res(b?.dataset.a === "1");
    });
  });
}
function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.innerHTML = `<i></i>${esc(msg)}`;
  $("#toasts").appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 2400);
}
function shake(el) {
  el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-4px)" }, { transform: "translateX(0)" }], { duration: 380, easing: "ease-out" });
  el.focus();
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
  setInterval(() => { const c = $("#clock"); if (c) c.innerHTML = clockHtml(); }, 1000);
  let lastDay = todayIso();
  setInterval(() => {
    refreshSide();
    if (todayIso() !== lastDay) { lastDay = todayIso(); if (!isTyping()) render(); }
  }, 30000);
  const refresh = async () => {
    await load(); refreshSide();
    if (!isTyping() && !$("#modal").classList.contains("open")) render();
  };
  T.event.listen("db-changed", refresh);
  T.event.listen("sync-status", async () => { await loadGoogle(); paintGoogle(); });
  T.event.listen("update-progress", (e) => { const p = $("#ubProg"); if (p) p.style.width = `${Math.round(e.payload * 100)}%`; });
  await loadGoogle(); paintSyncChip();
  if (S.platform === "android") {
    api("android_setup");
    checkUpdate();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh(); api("sync_now").catch(() => {}); } });
  }
  window.addEventListener("resize", () => { $$(".seg").forEach(placeThumb); moveNavPill(); });
})();
function isTyping() {
  const a = document.activeElement;
  return a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && a.type !== "checkbox" && a.type !== "range"));
}
