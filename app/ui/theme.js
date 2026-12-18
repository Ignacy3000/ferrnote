"use strict";
// Ferrnote – motywy kolorów (ciemne i jasne).

window.THEMES = {
  ferrnote: { name: "Ferrnote", acc: "#e11d48", acc2: "#7c3aed", mid: "#b0249d", soft: "#ffb3cc", soft2: "#ff8fb0", hot: "#ff6b95", orbs: ["#6d28d9", "#e11d48", "#a21caf"], bg: "#0e0812", tint: [34, 18, 42], line: [230, 180, 255] },
  ocean: { name: "Ocean", acc: "#06b6d4", acc2: "#1e40af", mid: "#0284c7", soft: "#a5f3fc", soft2: "#67e8f9", hot: "#22d3ee", orbs: ["#1e3a8a", "#0891b2", "#0e7490"], bg: "#060b14", tint: [16, 28, 46], line: [170, 220, 255] },
  las: { name: "Las", acc: "#10b981", acc2: "#166534", mid: "#059669", soft: "#bbf7d0", soft2: "#86efac", hot: "#34d399", orbs: ["#14532d", "#059669", "#0f766e"], bg: "#06100b", tint: [16, 36, 26], line: [170, 255, 210] },
  zachod: { name: "Zachód słońca", acc: "#f43f5e", acc2: "#ea580c", mid: "#fb7185", soft: "#fed7aa", soft2: "#fdba74", hot: "#fb923c", orbs: ["#c2410c", "#e11d48", "#d97706"], bg: "#140a08", tint: [44, 22, 18], line: [255, 200, 170] },
  wisnia: { name: "Wiśnia", acc: "#e11d48", acc2: "#881337", mid: "#be123c", soft: "#fecdd3", soft2: "#fda4af", hot: "#fb7185", orbs: ["#7f1d1d", "#be123c", "#881337"], bg: "#12070a", tint: [42, 14, 22], line: [255, 180, 195] },
  zorza: { name: "Zorza", acc: "#22c55e", acc2: "#7c3aed", mid: "#14b8a6", soft: "#bbf7d0", soft2: "#99f6e4", hot: "#4ade80", orbs: ["#6d28d9", "#16a34a", "#0d9488"], bg: "#070c12", tint: [18, 28, 38], line: [190, 240, 230] },
  neon: { name: "Neon", acc: "#ec4899", acc2: "#06b6d4", mid: "#a855f7", soft: "#f5d0fe", soft2: "#f0abfc", hot: "#f472b6", orbs: ["#0891b2", "#db2777", "#7c3aed"], bg: "#07060f", tint: [22, 18, 42], line: [220, 190, 255] },
  grafit: { name: "Grafit", acc: "#94a3b8", acc2: "#475569", mid: "#64748b", soft: "#e2e8f0", soft2: "#cbd5e1", hot: "#cbd5e1", orbs: ["#334155", "#475569", "#1e293b"], bg: "#0b0d10", tint: [30, 34, 42], line: [210, 220, 235] },
  ksiezniczka: { name: "Księżniczka", acc: "#e0959e", acc2: "#f4c4c4", mid: "#eeb0b4", soft: "#fbe3e3", soft2: "#f7d0d0", hot: "#f4c4c4", orbs: ["#f4c4c4", "#e8a6ad", "#f9d6d0"], bg: "#140c0d", tint: [46, 30, 32], line: [255, 215, 215], paper: [240, 228, 212], card: [250, 243, 232] },
  zloto: { name: "Złoto", acc: "#eab308", acc2: "#92400e", mid: "#ca8a04", soft: "#fef08a", soft2: "#fde68a", hot: "#facc15", orbs: ["#713f12", "#a16207", "#854d0e"], bg: "#0c0a06", tint: [38, 32, 18], line: [255, 230, 170] },
};

(function () {
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
  const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
  const darkQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  let current = { theme: "ferrnote", mode: "dark" };

  window.applyTheme = function (theme, mode) {
    current = { theme: THEMES[theme] ? theme : "ferrnote", mode: mode || "dark" };
    const t = THEMES[current.theme];
    const light = current.mode === "light" || (current.mode === "system" && darkQ && !darkQ.matches);
    const r = document.documentElement.style;
    const set = (k, v) => r.setProperty(k, v);
    set("--acc", t.acc); set("--acc-rgb", rgb(t.acc).join(", "));
    set("--acc2", t.acc2); set("--acc2-rgb", rgb(t.acc2).join(", "));
    set("--mid", t.mid); set("--mid-rgb", rgb(t.mid).join(", "));
    set("--orb1", t.orbs[0]); set("--orb2", t.orbs[1]); set("--orb3", t.orbs[2]);
    if (!light) {
      set("--acc-soft", t.soft); set("--acc-soft2", t.soft2); set("--acc-hot", t.hot); set("--hot-rgb", rgb(t.hot).join(", "));
      set("--bg", t.bg); set("--bg-2", hex(mix(rgb(t.bg), t.tint, 0.4)));
      set("--surface-solid", hex(mix(rgb(t.bg), t.tint, 0.85)));
      set("--tint-rgb", t.tint.join(", ")); set("--deep-rgb", mix(rgb(t.bg), [0, 0, 0], 0.3).join(", "));
      set("--ov-rgb", "255, 255, 255"); set("--line-rgb", t.line.join(", "));
      set("--text", hex(mix([255, 255, 255], t.line, 0.12))); set("--text2", hex(mix([255, 255, 255], t.line, 0.3)));
      set("--muted", hex(mix(t.line, t.tint, 0.38))); set("--faint", hex(mix(t.line, t.tint, 0.62)));
    } else {
      const card = t.card || [255, 255, 255];
      const base = t.paper || mix([250, 248, 252], rgb(t.acc2), 0.05);
      const deep = mix(rgb(t.acc), [0, 0, 0], 0.32);
      set("--acc-soft", hex(deep)); set("--acc-soft2", hex(mix(rgb(t.acc), [0, 0, 0], 0.2))); set("--acc-hot", t.acc); set("--hot-rgb", rgb(t.acc).join(", "));
      set("--bg", hex(base)); set("--bg-2", hex(mix(base, card, 0.5)));
      set("--surface-solid", hex(card));
      set("--tint-rgb", card.join(", ")); set("--deep-rgb", card.join(", "));
      set("--ov-rgb", mix([30, 20, 40], rgb(t.acc2), 0.25).join(", ")); set("--line-rgb", mix([60, 40, 80], rgb(t.acc2), 0.3).join(", "));
      set("--text", hex(mix([24, 16, 30], rgb(t.acc2), 0.12))); set("--text2", hex(mix([50, 40, 60], rgb(t.acc2), 0.15)));
      set("--muted", hex(mix([110, 96, 120], rgb(t.acc2), 0.15))); set("--faint", hex(mix([160, 150, 168], rgb(t.acc2), 0.1)));
    }
    document.documentElement.dataset.mode = light ? "light" : "dark";
    document.documentElement.style.colorScheme = light ? "light" : "dark";
  };
  if (darkQ) darkQ.addEventListener("change", () => current.mode === "system" && applyTheme(current.theme, current.mode));
})();
