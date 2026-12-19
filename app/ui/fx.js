// Ferrnote – efekty w tle: śnieg (głębia, wiatr, osiadanie na kartach), deszcz, kwiatki, serduszka,
// liście, gwiazdki (ze spadającymi gwiazdami). Kilka efektów naraz. Reagują na myszkę i palec.
// Jedno płótno nad treścią (bez klikania); kształty rysowane raz do „naklejek” i kopiowane drawImage.
(() => {
  const FX_LIST = [
    ["off", "Wyłączone", "✕"],
    ["weather", "Według pogody", "📍"],
    ["snow", "Śnieg", "❄️"],
    ["rain", "Deszcz", "🌧️"],
    ["flowers", "Kwiatki", "🌸"],
    ["hearts", "Serduszka", "💗"],
    ["leaves", "Liście", "🍂"],
    ["stars", "Gwiazdki", "✨"],
  ];
  window.FX_LIST = FX_LIST;

  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];

  let cv = null, g = null, W = 0, H = 0, dpr = 1, light = false;
  let systems = []; // { kind, level, parts }
  let raf = 0, last = 0, sp = {}; // sp = naklejki
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0 };
  const piles = new Map(); // karta → zaspa
  let shooting = [], nextShoot = 0;

  // ───────── naklejki ─────────
  function sprite(size, draw, pad = 0) {
    const n = size + pad * 2;
    const c = document.createElement("canvas");
    c.width = c.height = Math.ceil(n * dpr);
    const x = c.getContext("2d");
    x.scale(dpr, dpr);
    x.translate(n / 2, n / 2);
    draw(x, size / 2);
    c.sz = n; // rozmiar w px CSS
    return c;
  }

  function buildSprites() {
    sp = {};
    // śnieg: 7 warstw głębi – od małych, bladych, przez ostre, po duże rozmyte „bokeh” z przodu
    const snowRGB = "255,255,255";
    sp.snow = [
      [1.2, 0, 0.5], [1.7, 0, 0.68], [2.3, 0.2, 0.85], [3.0, 0.5, 0.95], [3.9, 0.9, 0.95], [5.2, 1.6, 0.72], [7.4, 3.2, 0.5],
    ].map(([r, blur, a]) =>
      sprite(r * 2, (x, R) => {
        const outer = R + blur;
        if (light) {
          // na jasnym tle: biały płatek z miękkim chłodnym cieniem, żeby był widoczny
          const sh = x.createRadialGradient(0, R * 0.25, 0, 0, R * 0.25, outer + 1.6);
          sh.addColorStop(0, `rgba(90,110,155,${a * 0.5})`); sh.addColorStop(1, "rgba(90,110,155,0)");
          x.fillStyle = sh; x.beginPath(); x.arc(0, R * 0.25, outer + 1.6, 0, TAU); x.fill();
        }
        const gr = x.createRadialGradient(0, 0, 0, 0, 0, outer);
        const core = blur ? Math.max(0.15, R / outer) * 0.7 : 0.62;
        gr.addColorStop(0, `rgba(${snowRGB},${a})`);
        gr.addColorStop(core, `rgba(${snowRGB},${a * 0.92})`);
        gr.addColorStop(1, `rgba(${snowRGB},0)`);
        x.fillStyle = gr;
        x.beginPath(); x.arc(0, 0, outer, 0, TAU); x.fill();
      }, Math.ceil((blur || 0) + 3))
    );

    // kwiatki: sakura z wcięciem, stokrotka, niezapominajka, pojedyncze płatki
    const sakura = (p1, p2, mid) => sprite(30, (x, R) => {
      for (let i = 0; i < 5; i++) {
        x.save(); x.rotate((i * TAU) / 5);
        const gr = x.createLinearGradient(0, 0, 0, -R);
        gr.addColorStop(0, p2); gr.addColorStop(1, p1);
        x.fillStyle = gr;
        x.beginPath();
        x.moveTo(0, 0);
        x.bezierCurveTo(R * 0.55, -R * 0.25, R * 0.5, -R * 0.85, R * 0.14, -R * 0.98);
        x.lineTo(0, -R * 0.82); // wcięcie płatka
        x.lineTo(-R * 0.14, -R * 0.98);
        x.bezierCurveTo(-R * 0.5, -R * 0.85, -R * 0.55, -R * 0.25, 0, 0);
        x.fill();
        x.restore();
      }
      x.fillStyle = mid;
      for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 + 0.6; x.beginPath(); x.arc(Math.cos(a) * R * 0.22, Math.sin(a) * R * 0.22, R * 0.06, 0, TAU); x.fill(); }
      const c = x.createRadialGradient(0, 0, 0, 0, 0, R * 0.18);
      c.addColorStop(0, "#fff7d6"); c.addColorStop(1, mid);
      x.fillStyle = c; x.beginPath(); x.arc(0, 0, R * 0.16, 0, TAU); x.fill();
    });
    const daisy = (pet, mid) => sprite(30, (x, R) => {
      x.fillStyle = pet;
      for (let i = 0; i < 13; i++) {
        x.save(); x.rotate((i * TAU) / 13);
        x.beginPath(); x.ellipse(0, -R * 0.55, R * 0.12, R * 0.42, 0, 0, TAU); x.fill();
        x.restore();
      }
      const c = x.createRadialGradient(-R * 0.08, -R * 0.08, 0, 0, 0, R * 0.3);
      c.addColorStop(0, "#fde68a"); c.addColorStop(1, mid);
      x.fillStyle = c; x.beginPath(); x.arc(0, 0, R * 0.27, 0, TAU); x.fill();
    });
    const forget = (pet) => sprite(18, (x, R) => {
      x.fillStyle = pet;
      for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; x.beginPath(); x.arc(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.46, 0, TAU); x.fill(); }
      x.fillStyle = "#fef08a"; x.beginPath(); x.arc(0, 0, R * 0.22, 0, TAU); x.fill();
    });
    const petal = (p1, p2) => sprite(16, (x, R) => {
      const gr = x.createLinearGradient(0, R, 0, -R);
      gr.addColorStop(0, p2); gr.addColorStop(1, p1);
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(0, R);
      x.bezierCurveTo(R * 0.9, R * 0.2, R * 0.7, -R * 0.8, R * 0.15, -R);
      x.lineTo(0, -R * 0.8); x.lineTo(-R * 0.15, -R);
      x.bezierCurveTo(-R * 0.7, -R * 0.8, -R * 0.9, R * 0.2, 0, R);
      x.fill();
    });
    sp.flowers = [
      sakura("#ffd6e7", "#f472b6", "#db2777"), sakura("#ffe4ef", "#f9a8d4", "#be185d"), sakura("#fae8ff", "#e879f9", "#a21caf"),
      daisy(light ? "#fff1f2" : "#ffffff", "#f59e0b"), daisy("#fde68a", "#ea580c"),
      forget("#93c5fd"), forget("#c4b5fd"),
    ];
    sp.petals = [petal("#ffe4ef", "#f9a8d4"), petal("#fce7f3", "#f472b6"), petal("#fae8ff", "#e879f9")];

    // serduszka z cieniowaniem i połyskiem
    const heartPath = (x, R) => {
      x.beginPath();
      x.moveTo(0, R * 0.85);
      x.bezierCurveTo(-R * 1.15, R * 0.05, -R * 0.9, -R * 0.95, 0, -R * 0.45);
      x.bezierCurveTo(R * 0.9, -R * 0.95, R * 1.15, R * 0.05, 0, R * 0.85);
    };
    sp.hearts = [["#fecdd3", "#e11d48"], ["#fbcfe8", "#db2777"], ["#fda4af", "#be123c"], ["#f5d0fe", "#c026d3"], ["#fecaca", "#dc2626"]].map(([a, b]) =>
      sprite(26, (x, R) => {
        x.shadowColor = b; x.shadowBlur = R * 0.6;
        const gr = x.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.2);
        gr.addColorStop(0, a); gr.addColorStop(1, b);
        x.fillStyle = gr; heartPath(x, R); x.fill();
        x.shadowBlur = 0;
        x.fillStyle = "rgba(255,255,255,.55)";
        x.beginPath(); x.ellipse(-R * 0.42, -R * 0.38, R * 0.17, R * 0.1, -0.7, 0, TAU); x.fill();
        x.fillStyle = "rgba(255,255,255,.3)";
        x.beginPath(); x.arc(-R * 0.18, -R * 0.52, R * 0.05, 0, TAU); x.fill();
      }, 8)
    );

    // liście: klon, dąb, brzoza – gradient i żyłki
    const maple = (() => {
      const half = [[0, -1], [0.1, -0.62], [0.34, -0.8], [0.3, -0.42], [0.66, -0.56], [0.56, -0.3], [0.96, -0.2], [0.68, 0.0], [0.78, 0.22], [0.36, 0.18], [0.3, 0.38], [0.04, 0.3]];
      return half.concat(half.slice(0, -1).reverse().map(([a, b]) => [-a, b]));
    })();
    const oakW = (t) => Math.sin(t * Math.PI) * 0.48 * (1 + 0.28 * Math.sin(t * Math.PI * 7));
    const leaf = (c1, c2, kind) => sprite(30, (x, R) => {
      x.rotate(-0.35);
      const gr = x.createLinearGradient(-R, -R, R, R);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      x.fillStyle = gr;
      x.beginPath();
      if (kind === "maple") {
        maple.forEach(([a, b], i) => (i ? x.lineTo(a * R, b * R) : x.moveTo(a * R, b * R)));
        x.closePath();
      } else if (kind === "oak") {
        for (let i = 0; i <= 24; i++) { const t = i / 24; const yy = -R * 0.95 + t * R * 1.7; i ? x.lineTo(oakW(t) * R, yy) : x.moveTo(0, yy); }
        for (let i = 24; i >= 0; i--) { const t = i / 24; x.lineTo(-oakW(t) * R, -R * 0.95 + t * R * 1.7); }
      } else {
        x.moveTo(0, -R * 0.95);
        x.quadraticCurveTo(R * 0.7, -R * 0.2, 0, R * 0.75);
        x.quadraticCurveTo(-R * 0.7, -R * 0.2, 0, -R * 0.95);
      }
      x.fill();
      x.strokeStyle = "rgba(60,20,0,.35)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, -R * 0.8); x.lineTo(0, R * 0.95); x.stroke(); // ogonek i żyłka
      x.lineWidth = 0.7;
      for (let i = 0; i < 3; i++) {
        const yy = -R * 0.45 + i * R * 0.32;
        x.beginPath(); x.moveTo(0, yy + R * 0.12); x.lineTo(R * 0.42, yy - R * 0.08); x.moveTo(0, yy + R * 0.12); x.lineTo(-R * 0.42, yy - R * 0.08); x.stroke();
      }
    });
    sp.leaves = [
      leaf("#f97316", "#b91c1c", "maple"), leaf("#fbbf24", "#ea580c", "maple"), leaf("#dc2626", "#7f1d1d", "maple"),
      leaf("#d97706", "#92400e", "oak"), leaf("#a16207", "#713f12", "oak"),
      leaf("#facc15", "#ca8a04", "birch"), leaf("#fb923c", "#c2410c", "birch"),
    ];

    // gwiazdki: pięcioramienne z poświatą i czteroramienne iskierki
    const starCol = light ? "#b45309" : "#fff7d6", glow = light ? "rgba(217,119,6,.6)" : "rgba(255,236,170,.9)";
    const star5 = (s) => sprite(s, (x, R) => {
      x.shadowColor = glow; x.shadowBlur = R * 1.2;
      x.fillStyle = starCol;
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? R * 0.42 : R, a = (i * Math.PI) / 5 - Math.PI / 2;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath(); x.fill();
    }, Math.ceil(s * 0.7));
    const sparkle = (s) => sprite(s, (x, R) => {
      x.shadowColor = glow; x.shadowBlur = R * 0.9;
      x.fillStyle = starCol;
      x.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? R * 0.16 : R, a = (i * Math.PI) / 4;
        x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      x.closePath(); x.fill();
      x.beginPath(); x.arc(0, 0, R * 0.18, 0, TAU); x.fill();
    }, Math.ceil(s * 0.6));
    const dot = sprite(4, (x, R) => {
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, R * 2);
      gr.addColorStop(0, starCol); gr.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, R * 2, 0, TAU); x.fill();
    }, 3);
    sp.stars = [star5(10), star5(14), sparkle(12), sparkle(18), sparkle(24), dot, dot, dot];
  }

  // ───────── cząstki ─────────
  const BASE = { snow: 320, rain: 160, flowers: 22, hearts: 20, leaves: 22, stars: 70 };
  function count(kind, level) {
    const area = Math.min(1.6, Math.max(0.35, (W * H) / (1200 * 800)));
    const k = kind === "snow" ? 0.15 + level * 1.7 : Math.max(0.12, level); // śnieg: od prószenia do zamieci
    return Math.round((BASE[kind] || 0) * k * area);
  }

  function spawn(kind, top) {
    const y = top ? rnd(-60, -10) : rnd(-30, H);
    switch (kind) {
      case "snow": {
        const z = Math.random() ** 1.6; // więcej dalekich, mniej bliskich
        const i = Math.min(6, Math.floor(z * 7));
        return { s: sp.snow[i], z, x: rnd(-50, W + 50), y, vx: 0, vy2: 0, vy: 16 + z * 78 + rnd(-4, 4), ph: rnd(0, TAU), sw: rnd(0.5, 1.6), amp: 4 + z * 18 };
      }
      case "rain":
        return { x: rnd(-40, W + 40), y, vy: rnd(620, 900), len: rnd(10, 22), a: rnd(0.25, 0.55) };
      case "flowers": case "hearts": case "leaves": {
        const pool = kind === "flowers" && Math.random() < 0.45 ? sp.petals : sp[kind];
        const s = pick(pool);
        return {
          s, sc: rnd(0.55, 1.15), x: rnd(0, W), y, vx: 0, vy2: 0,
          vy: kind === "hearts" ? rnd(20, 40) : kind === "leaves" ? rnd(38, 70) : rnd(26, 50),
          sw: rnd(0.3, 1.0), ph: rnd(0, TAU), amp: kind === "leaves" ? rnd(25, 60) : rnd(12, 34),
          r: rnd(0, TAU), vr: rnd(-1.4, 1.4) * (kind === "hearts" ? 0.2 : 1),
          flip: kind !== "hearts" ? rnd(0.8, 2.4) : 0, a: rnd(0.75, 1),
        };
      }
      case "stars":
        return { s: pick(sp.stars), x: rnd(0, W), y: rnd(0, H), ox: 0, oy: 0, vx: 0, vy2: 0, ph: rnd(0, TAU), tw: rnd(0.5, 1.8), dx: rnd(-3, 3), dy: rnd(-2, 2) };
    }
    return null;
  }

  function fill(sys) {
    const n = count(sys.kind, sys.level);
    sys.parts = [];
    for (let i = 0; i < n; i++) sys.parts.push(spawn(sys.kind, false));
  }

  // ───────── wiatr z podmuchami ─────────
  let gust = { t0: -99, len: 1, amp: 0 };
  function wind(t) {
    if (t - gust.t0 > gust.len + 3 && Math.random() < 0.004) gust = { t0: t, len: rnd(2, 4.5), amp: rnd(70, 160) * (Math.random() < 0.5 ? -1 : 1) };
    const k = (t - gust.t0) / gust.len;
    const g1 = k >= 0 && k <= 1 ? Math.sin(k * Math.PI) ** 2 * gust.amp : 0;
    return 14 + 22 * Math.sin(t * 0.11) + 9 * Math.sin(t * 0.37 + 1.3) + g1;
  }

  // ───────── reakcja na myszkę / palec ─────────
  function push(p, px, py, dt, R, F) {
    const dx = px - ptr.x, dy = py - ptr.y, d2 = dx * dx + dy * dy;
    if (d2 > R * R) return;
    const d = Math.sqrt(d2) || 1, f = (1 - d / R) * F * dt;
    p.vx += (dx / d) * f + ptr.vx * 0.05;
    p.vy2 += (dy / d) * f * 0.6 + ptr.vy * 0.03;
  }
  const onPtr = (e) => {
    const now = performance.now(), dt = Math.max(16, now - ptr.t);
    const fresh = now - ptr.t < 200;
    ptr.vx = fresh ? Math.max(-60, Math.min(60, ((e.clientX - ptr.x) / dt) * 16)) : 0;
    ptr.vy = fresh ? Math.max(-60, Math.min(60, ((e.clientY - ptr.y) / dt) * 16)) : 0;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = now;
  };
  window.addEventListener("pointermove", onPtr, { passive: true });
  window.addEventListener("pointerdown", onPtr, { passive: true });
  const ptrActive = () => performance.now() - ptr.t < 1200;

  // ───────── zaspy na kartach ─────────
  const STEP = 3, MAXH = 13;
  let pileT = 0;
  function updatePiles() {
    const seen = new Set();
    for (const el of document.querySelectorAll(".card")) {
      const r = el.getBoundingClientRect();
      if (r.width < 80 || r.top < 46 || r.top > H - 10) continue;
      let p = piles.get(el);
      const n = Math.ceil(r.width / STEP) + 1;
      if (!p || p.n !== n) { p = { el, n, h: new Float32Array(n) }; piles.set(el, p); }
      p.x = r.left; p.y = r.top; p.w = r.width;
      seen.add(el);
    }
    for (const el of piles.keys()) if (!seen.has(el)) piles.delete(el);
  }
  function land(px, py0, py1, amount) {
    for (const p of piles.values()) {
      if (px < p.x + 12 || px > p.x + p.w - 12) continue;
      const i = Math.round((px - p.x) / STEP);
      const top = p.y - p.h[i];
      if (py0 < top && py1 >= top) {
        if (Math.random() > 0.5) return false; // część przelatuje „za” kartą
        for (let k = -2; k <= 2; k++) {
          const j = i + k;
          if (j >= 0 && j < p.n) p.h[j] = Math.min(MAXH, p.h[j] + amount * Math.exp(-(k * k) / 2.2));
        }
        return true;
      }
    }
    return false;
  }
  function drawPiles(dt) {
    const fillC = light ? "rgba(255,255,255,.97)" : "rgba(248,251,255,.95)";
    const shade = light ? "rgba(120,140,190,.5)" : "rgba(160,185,235,.4)";
    for (const p of piles.values()) {
      const h = p.h;
      let any = false;
      const k = Math.min(0.06, 0.35 * dt); // śnieg lekko się układa (zsypuje z górek), ale nie rozpływa
      for (let i = 1; i < p.n - 1; i++) {
        const lap = h[i - 1] + h[i + 1] - 2 * h[i];
        h[i] += lap * k * 0.5 - 0.003 * dt;
        if (h[i] < 0) h[i] = 0; else if (h[i] > 0.25) any = true;
      }
      if (!any) continue;
      const taper = (i) => { const e = Math.min(1, (Math.min(i, p.n - 1 - i) * STEP) / 20); return e * e * (3 - 2 * e); };
      // do rysowania: wygładzony profil (miękka czapa śniegu, nie „trawa”)
      const n = p.n, sm = p.sm && p.sm.length === n ? p.sm : (p.sm = new Float32Array(n));
      const R = 4;
      for (let i = 0; i < n; i++) { let sum = 0, c = 0; for (let k = -R; k <= R; k++) { const j = i + k; if (j >= 0 && j < n) { sum += h[j]; c++; } } sm[i] = (sum / c) * taper(i); }
      g.beginPath();
      g.moveTo(p.x + 2, p.y + 1.5);
      for (let i = 1; i < n; i++) {
        const x0 = p.x + (i - 1) * STEP, x1 = p.x + i * STEP;
        g.quadraticCurveTo(x0, p.y + 1 - sm[i - 1], (x0 + x1) / 2, p.y + 1 - (sm[i - 1] + sm[i]) / 2);
      }
      g.lineTo(p.x + p.w - 2, p.y + 1.5);
      g.closePath();
      g.shadowColor = shade; g.shadowBlur = 5; g.shadowOffsetY = 1.5;
      g.fillStyle = fillC; g.fill();
      g.shadowBlur = 0; g.shadowOffsetY = 0;
    }
  }

  // ───────── spadające gwiazdy ─────────
  function shootStep(t, dt, level) {
    if (!nextShoot) nextShoot = t + rnd(1, 3);
    if (t > nextShoot) {
      const fromLeft = Math.random() < 0.5, v = rnd(650, 1000), ang = rnd(0.3, 0.6);
      shooting.push({ x: fromLeft ? rnd(-50, W * 0.55) : rnd(W * 0.45, W + 50), y: rnd(-20, H * 0.35), vx: (fromLeft ? 1 : -1) * Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.7, 1.3) });
      nextShoot = t + rnd(2.5, 7) / Math.max(0.3, level);
    }
    const col = light ? "180,83,9" : "255,245,210";
    for (const s of shooting) {
      s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      const a = Math.sin(Math.min(1, s.life / s.max) * Math.PI);
      const len = 150, nx = s.vx / 1000, ny = s.vy / 1000;
      const gr = g.createLinearGradient(s.x, s.y, s.x - nx * len, s.y - ny * len);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.strokeStyle = gr; g.lineWidth = 2; g.lineCap = "round";
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - nx * len, s.y - ny * len); g.stroke();
      g.fillStyle = `rgba(${col},${a})`;
      g.shadowColor = `rgba(${col},1)`; g.shadowBlur = 8;
      g.beginPath(); g.arc(s.x, s.y, 2.2, 0, TAU); g.fill();
      g.shadowBlur = 0;
    }
    shooting = shooting.filter((s) => s.life < s.max);
  }

  // ───────── klatka ─────────
  function frame(now) {
    raf = 0;
    if (!systems.length || document.hidden) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const t = now / 1000;
    g.clearRect(0, 0, W, H);
    const hasSnow = systems.some((s) => s.kind === "snow");
    if (hasSnow && now - pileT > 300) { pileT = now; updatePiles(); }
    const wnd = wind(t);
    const act = ptrActive();

    for (const sys of systems) {
      const P = sys.parts;
      if (sys.kind === "rain") {
        g.strokeStyle = light ? "rgba(70,90,130,1)" : "rgba(190,210,255,1)";
        g.lineWidth = 1.1; g.lineCap = "round";
        const k = 0.18;
        for (const p of P) {
          p.y += p.vy * dt; p.x += p.vy * k * dt;
          if (p.y > H + 30) Object.assign(p, spawn("rain", true));
          g.globalAlpha = p.a;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.len * k, p.y - p.len); g.stroke();
        }
        g.globalAlpha = 1;
      } else if (sys.kind === "snow") {
        const dmp = Math.pow(0.05, dt), dmp2 = Math.pow(0.02, dt);
        for (const p of P) {
          if (act) push(p, p.x, p.y, dt, 120, 900 * (0.4 + p.z));
          p.vx *= dmp; p.vy2 *= dmp2;
          const y0 = p.y;
          p.y += (p.vy + p.vy2) * dt;
          p.x += (wnd * (0.25 + p.z * 1.1) + p.vx) * dt + Math.sin(t * p.sw + p.ph) * p.amp * dt;
          if (p.x < -60) p.x += W + 120; else if (p.x > W + 60) p.x -= W + 120;
          if (p.z > 0.36 && p.z < 0.9 && land(p.x, y0, p.y, 2.2 + p.z * 3.4)) { Object.assign(p, spawn("snow", true)); continue; }
          if (p.y > H + 20) { Object.assign(p, spawn("snow", true)); continue; }
          const w = p.s.sz;
          g.drawImage(p.s, p.x - w / 2, p.y - w / 2, w, w);
        }
      } else if (sys.kind === "stars") {
        const dmp = Math.pow(0.04, dt), back = Math.pow(0.4, dt);
        for (const p of P) {
          if (act) push(p, p.x + p.ox, p.y + p.oy, dt, 120, 700);
          p.vx *= dmp; p.vy2 *= dmp;
          p.ox = (p.ox + p.vx * dt) * back; p.oy = (p.oy + p.vy2 * dt) * back; // wraca na swoje miejsce
          p.x += p.dx * dt; p.y += p.dy * dt;
          if (p.x < -20) p.x = W + 10; else if (p.x > W + 20) p.x = -10;
          if (p.y < -20) p.y = H + 10; else if (p.y > H + 20) p.y = -10;
          const tw = Math.sin(t * p.tw + p.ph);
          g.globalAlpha = 0.25 + 0.75 * Math.abs(tw);
          const w = p.s.sz * (0.85 + 0.2 * tw);
          g.drawImage(p.s, p.x + p.ox - w / 2, p.y + p.oy - w / 2, w, w);
        }
        g.globalAlpha = 1;
        shootStep(t, dt, sys.level);
      } else {
        const windK = sys.kind === "hearts" ? 0.15 : sys.kind === "leaves" ? 0.6 : 0.4;
        const dmp = Math.pow(0.05, dt), dmp2 = Math.pow(0.02, dt);
        for (const p of P) {
          if (act) push(p, p.x, p.y, dt, 120, 1100);
          p.vx *= dmp; p.vy2 *= dmp2;
          p.y += (p.vy + p.vy2) * dt;
          p.x += (wnd * windK + p.vx) * dt + Math.sin(t * p.sw + p.ph) * p.amp * dt;
          if (p.x < -40) p.x += W + 80; else if (p.x > W + 40) p.x -= W + 80;
          if (p.y > H + 40) { Object.assign(p, spawn(sys.kind, true)); continue; }
          p.r += (p.vr + p.vx * 0.01) * dt;
          const w = p.s.sz * p.sc;
          g.globalAlpha = p.a;
          g.save();
          g.translate(p.x, p.y); g.rotate(p.r);
          if (p.flip) g.scale(0.35 + 0.65 * Math.abs(Math.cos(t * p.flip + p.ph)), 1); // płatek/liść obraca się
          g.drawImage(p.s, -w / 2, -w / 2, w, w);
          g.restore();
        }
        g.globalAlpha = 1;
      }
    }
    if (hasSnow) drawPiles(dt);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (!raf && systems.length && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
  }

  function resize() {
    if (!cv) return;
    dpr = Math.min(1.5, window.devicePixelRatio || 1); // mniej pikseli do malowania
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildSprites();
    systems.forEach(fill);
    piles.clear();
  }

  /** Ustaw efekty: lista [[rodzaj, siła 0..1], …]; pusta = wyłączone. */
  window.setFxList = (list) => {
    list = (list || []).filter(([k]) => BASE[k] !== undefined);
    const isLight = document.documentElement.dataset.mode === "light";
    if (!list.length) {
      systems = [];
      if (cv) { cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = null; piles.clear(); shooting = []; }
      return;
    }
    if (!cv) {
      light = isLight;
      cv = document.createElement("canvas");
      cv.className = "fx-layer";
      g = cv.getContext("2d");
      document.body.appendChild(cv);
      systems = list.map(([kind, level]) => ({ kind, level, parts: [] }));
      resize();
    } else {
      const lightChanged = isLight !== light;
      light = isLight;
      if (lightChanged) buildSprites();
      const old = new Map(systems.map((s) => [s.kind, s]));
      systems = list.map(([kind, level]) => {
        const s = old.get(kind);
        if (s && Math.abs(s.level - level) < 0.001 && !lightChanged) return s;
        const ns = { kind, level, parts: [] };
        fill(ns);
        return ns;
      });
      if (!systems.some((s) => s.kind === "snow")) piles.clear();
      if (!systems.some((s) => s.kind === "stars")) shooting = [];
    }
    start();
  };
  /** Zgodność wstecz: jeden efekt. */
  window.setFx = (k, lvl = 0.5) => window.setFxList(k && k !== "off" ? [[k, lvl]] : []);

  window.addEventListener("resize", () => cv && resize());
  document.addEventListener("visibilitychange", start);
  // przewijanie: zaspy jadą razem z kartami
  document.addEventListener("scroll", () => { pileT = 0; }, { capture: true, passive: true });

  // ── pogoda (kody WMO z Open-Meteo) → efekt i siła
  window.fxFromWeather = (code) => {
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ["snow", { 71: 0.35, 73: 0.65, 75: 1, 77: 0.3, 85: 0.5, 86: 0.9 }[code]];
    if ([51, 53, 55, 56, 57].includes(code)) return ["rain", 0.25];
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["rain", { 61: 0.4, 63: 0.65, 65: 1, 66: 0.4, 67: 0.8, 80: 0.45, 81: 0.7, 82: 1 }[code]];
    if ([95, 96, 99].includes(code)) return ["rain", 1];
    return ["off", 0];
  };
  window.weatherLabel = (code) => {
    if (code === 0) return "Bezchmurnie";
    if (code <= 3) return "Pochmurno";
    if (code === 45 || code === 48) return "Mgła";
    if (code >= 51 && code <= 57) return "Mżawka";
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Deszcz";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Śnieg";
    if (code >= 95) return "Burza";
    return "—";
  };
})();
