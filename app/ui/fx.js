// Ferrnote – efekty w tle: śnieg, deszcz, kwiatki, serduszka, liście, gwiazdki.
// Jedno płótno nad treścią (bez klikania), gotowe „naklejki” rysowane drawImage – lekko dla CPU/GPU.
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

  let cv = null, g = null, W = 0, H = 0, dpr = 1;
  let kind = "off", level = 0.5, parts = [], raf = 0, last = 0, sprites = {}, light = false;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];

  function sprite(size, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = Math.ceil(size * dpr);
    const x = c.getContext("2d");
    x.scale(dpr, dpr);
    draw(x, size);
    return c;
  }

  function buildSprites() {
    const snowCol = light ? "rgba(120,140,175,.85)" : "rgba(255,255,255,.95)";
    sprites.snow = [6, 9, 13].map((s) =>
      sprite(s, (x, n) => {
        const gr = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
        gr.addColorStop(0, snowCol); gr.addColorStop(0.55, snowCol); gr.addColorStop(1, "rgba(255,255,255,0)");
        x.fillStyle = gr; x.beginPath(); x.arc(n / 2, n / 2, n / 2, 0, Math.PI * 2); x.fill();
      })
    );
    const flowerCols = [["#f9a8d4", "#fde68a"], ["#fbcfe8", "#fcd34d"], ["#f0abfc", "#fef3c7"], [light ? "#fda4af" : "#ffffff", "#facc15"], ["#fda4af", "#fff7ed"]];
    sprites.flowers = flowerCols.map(([p, c]) =>
      sprite(27, (x, n) => {
        x.translate(n / 2, n / 2);
        x.fillStyle = p;
        for (let i = 0; i < 5; i++) {
          x.rotate((Math.PI * 2) / 5);
          x.beginPath(); x.ellipse(0, -n * 0.24, n * 0.15, n * 0.24, 0, 0, Math.PI * 2); x.fill();
        }
        x.fillStyle = c; x.beginPath(); x.arc(0, 0, n * 0.12, 0, Math.PI * 2); x.fill();
      })
    );
    const heartCols = ["#fb7185", "#f472b6", "#e11d48", "#fda4af", "#f9a8d4"];
    sprites.hearts = heartCols.map((col) =>
      sprite(20, (x, n) => {
        x.fillStyle = col;
        x.beginPath();
        x.moveTo(n / 2, n * 0.86);
        x.bezierCurveTo(n * 0.05, n * 0.55, n * 0.05, n * 0.12, n * 0.3, n * 0.12);
        x.bezierCurveTo(n * 0.42, n * 0.12, n / 2, n * 0.22, n / 2, n * 0.3);
        x.bezierCurveTo(n / 2, n * 0.22, n * 0.58, n * 0.12, n * 0.7, n * 0.12);
        x.bezierCurveTo(n * 0.95, n * 0.12, n * 0.95, n * 0.55, n / 2, n * 0.86);
        x.fill();
        x.fillStyle = "rgba(255,255,255,.35)";
        x.beginPath(); x.ellipse(n * 0.32, n * 0.3, n * 0.07, n * 0.045, -0.6, 0, Math.PI * 2); x.fill();
      })
    );
    const leafCols = ["#ea580c", "#f59e0b", "#b91c1c", "#ca8a04", "#9a3412"];
    sprites.leaves = leafCols.map((col) =>
      sprite(24, (x, n) => {
        x.translate(n / 2, n / 2); x.rotate(-0.5);
        x.fillStyle = col;
        x.beginPath(); x.moveTo(0, -n * 0.42);
        x.quadraticCurveTo(n * 0.36, -n * 0.1, 0, n * 0.4);
        x.quadraticCurveTo(-n * 0.36, -n * 0.1, 0, -n * 0.42); x.fill();
        x.strokeStyle = "rgba(0,0,0,.25)"; x.lineWidth = 1;
        x.beginPath(); x.moveTo(0, -n * 0.36); x.lineTo(0, n * 0.46); x.stroke();
      })
    );
    const starCol = light ? "#a16207" : "#fff7d6";
    sprites.stars = [8, 12, 16].map((s) =>
      sprite(s, (x, n) => {
        x.translate(n / 2, n / 2);
        x.fillStyle = starCol;
        x.shadowColor = starCol; x.shadowBlur = n * 0.4;
        x.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? n * 0.12 : n * 0.46, a = (i * Math.PI) / 4;
          x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        x.closePath(); x.fill();
      })
    );
  }

  function count() {
    const area = (W * H) / (1200 * 800);
    const base = { snow: 140, rain: 160, flowers: 26, hearts: 24, leaves: 26, stars: 70 }[kind] || 0;
    return Math.round(base * Math.max(0.15, level) * Math.min(1.6, Math.max(0.35, area)));
  }

  function spawn(top) {
    const y = top ? rnd(-40, -10) : rnd(-20, H);
    switch (kind) {
      case "snow": {
        const s = pick(sprites.snow);
        return { s, x: rnd(0, W), y, vy: rnd(28, 60) * (s.width / dpr / 9), sw: rnd(0.4, 1.4), ph: rnd(0, 6.28), amp: rnd(8, 26), a: rnd(0.55, 1) };
      }
      case "rain":
        return { x: rnd(-40, W + 40), y, vy: rnd(620, 900), len: rnd(10, 22), a: rnd(0.25, 0.55) };
      case "flowers":
      case "hearts":
      case "leaves": {
        const s = pick(sprites[kind]), sc = rnd(0.6, 1.25);
        return {
          s, sc, x: rnd(0, W), y,
          vy: kind === "hearts" ? rnd(22, 42) : rnd(30, 60),
          sw: rnd(0.3, 1.1), ph: rnd(0, 6.28), amp: rnd(14, 40),
          r: rnd(0, 6.28), vr: rnd(-1.2, 1.2) * (kind === "hearts" ? 0.25 : 1), a: rnd(0.7, 1),
        };
      }
      case "stars": {
        const s = pick(sprites.stars);
        return { s, x: rnd(0, W), y: rnd(0, H), ph: rnd(0, 6.28), tw: rnd(0.6, 1.8), vx: rnd(-3, 3), vy: rnd(-2, 2) };
      }
    }
    return null;
  }

  function resize() {
    if (!cv) return;
    dpr = Math.min(1.5, window.devicePixelRatio || 1); // cap: mniej pikseli do malowania
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildSprites();
    reseed();
  }

  function reseed() {
    parts = [];
    const n = count();
    for (let i = 0; i < n; i++) { const p = spawn(false); if (p) parts.push(p); }
    // istniejące cząstki dostają nowe naklejki (np. po zmianie trybu jasny/ciemny)
  }

  function frame(t) {
    raf = 0;
    if (kind === "off" || document.hidden) return;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    g.clearRect(0, 0, W, H);
    const time = t / 1000;
    if (kind === "rain") {
      g.strokeStyle = light ? "rgba(70,90,130,1)" : "rgba(190,210,255,1)";
      g.lineWidth = 1.1; g.lineCap = "round";
      const wind = 0.18;
      for (const p of parts) {
        p.y += p.vy * dt; p.x += p.vy * wind * dt;
        if (p.y > H + 30) Object.assign(p, spawn(true));
        g.globalAlpha = p.a;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.len * wind, p.y - p.len); g.stroke();
      }
    } else if (kind === "stars") {
      for (const p of parts) {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < -20) p.x = W + 10; if (p.x > W + 20) p.x = -10;
        if (p.y < -20) p.y = H + 10; if (p.y > H + 20) p.y = -10;
        g.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(time * p.tw + p.ph));
        const s = p.s, w = s.width / dpr;
        g.drawImage(s, p.x - w / 2, p.y - w / 2, w, w);
      }
    } else {
      for (const p of parts) {
        p.y += p.vy * dt;
        const x = p.x + Math.sin(time * p.sw + p.ph) * p.amp;
        if (p.y > H + 30) Object.assign(p, spawn(true));
        const s = p.s, w = (s.width / dpr) * (p.sc || 1);
        g.globalAlpha = p.a;
        if (p.vr !== undefined) {
          p.r += p.vr * dt;
          g.save(); g.translate(x, p.y); g.rotate(p.r); g.drawImage(s, -w / 2, -w / 2, w, w); g.restore();
        } else {
          g.drawImage(s, x - w / 2, p.y - w / 2, w, w);
        }
      }
    }
    g.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (!raf && kind !== "off" && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
  }

  /** Ustaw efekt: kind = snow|rain|flowers|hearts|leaves|stars|off, lvl 0..1. */
  window.setFx = (k, lvl) => {
    const isLight = document.documentElement.dataset.mode === "light";
    const changed = k !== kind || Math.abs((lvl ?? level) - level) > 0.001 || isLight !== light;
    kind = k || "off"; level = lvl ?? level; light = isLight;
    if (kind === "off") {
      if (cv) { cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = null; parts = []; }
      return;
    }
    if (!cv) {
      cv = document.createElement("canvas");
      cv.className = "fx-layer";
      g = cv.getContext("2d");
      document.body.appendChild(cv);
      resize();
    } else if (changed) {
      buildSprites();
      reseed();
    }
    start();
  };
  window.addEventListener("resize", () => cv && resize());
  document.addEventListener("visibilitychange", start);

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
