"use strict";
// Ferrnote – delikatne dźwięki interfejsu (tylko komputer). Syntezowane w Web Audio, bez plików.

window.SFX = (() => {
  let ctx = null, master = null, noise = null;
  let enabled = false, volume = 0.4;

  function init() {
    if (ctx) return ctx.state === "suspended" ? ctx.resume().then(() => ctx) : Promise.resolve(ctx);
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.resolve(null);
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume * 0.7;
    // lekki pogłos dla miękkości
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
    // bufor szumu do „szuu”
    const len = ctx.sampleRate * 1;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1; // szum różowawy (łagodniejszy od białego)
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    return Promise.resolve(ctx);
  }

  const ok = () => enabled && !document.hidden;

  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  function tone(freq, { type = "sine", start = 0, dur = 0.08, peak = 0.18, to = null, pan = 0 } = {}) {
    const t = ctx.currentTime + start;
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    env(g, t, 0.004, peak, dur);
    p.pan.value = pan;
    o.connect(g).connect(p).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function whoosh({ dur = 0.32, from = 500, to = 2600, peak = 0.22, panFrom = -0.35, panTo = 0.35, q = 0.9, start = 0 } = {}) {
    const t = ctx.currentTime + start;
    const src = ctx.createBufferSource(); src.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.8);
    const g = ctx.createGain(); env(g, t, dur * 0.35, peak, dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(panFrom, t); p.pan.linearRampToValueAtTime(panTo, t + dur);
    src.connect(f).connect(g).connect(p).connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  const play = (fn) => { if (!ok()) return; init().then((c) => c && fn()); };

  return {
    configure(on, vol) {
      enabled = !!on;
      volume = Math.max(0, Math.min(1, vol ?? 0.4));
      if (master) master.gain.value = volume * 0.7;
    },
    /** przejście między widokami – miękkie „szuu” */
    view: () => play(() => { whoosh(); tone(880, { dur: 0.12, peak: 0.035, to: 1320, start: 0.08 }); }),
    /** najechanie kursorem – krótkie, ciche „tik” (jak w SnapCiachu) */
    hover: () => play(() => { tone(2300, { dur: 0.022, peak: 0.035, to: 2000 }); }),
    /** kliknięcie przycisku */
    click: () => play(() => { tone(1900, { dur: 0.035, peak: 0.09, to: 1300 }); }),
    /** przełącznik w górę / w dół */
    toggle: (on) => play(() => {
      if (on) { tone(620, { dur: 0.06, peak: 0.12 }); tone(930, { dur: 0.08, peak: 0.12, start: 0.05 }); }
      else { tone(930, { dur: 0.06, peak: 0.1 }); tone(620, { dur: 0.08, peak: 0.1, start: 0.05 }); }
    }),
    /** otwarcie okienka */
    open: () => play(() => { whoosh({ dur: 0.26, from: 300, to: 1800, peak: 0.16, panFrom: 0, panTo: 0 }); tone(520, { dur: 0.16, peak: 0.06, to: 780, type: "triangle" }); }),
    /** zamknięcie okienka */
    close: () => play(() => { whoosh({ dur: 0.22, from: 1800, to: 350, peak: 0.13, panFrom: 0, panTo: 0 }); tone(700, { dur: 0.14, peak: 0.05, to: 460, type: "triangle" }); }),
    /** komunikat „Zapisano” */
    pop: () => play(() => { tone(1046, { dur: 0.22, peak: 0.07, type: "triangle" }); tone(1568, { dur: 0.3, peak: 0.035, start: 0.03 }); }),
    /** sukces, np. odhaczenie */
    success: () => play(() => { [784, 988, 1318].forEach((f, i) => tone(f, { dur: 0.22, peak: 0.08, start: i * 0.07, type: "triangle" })); }),
    /** przewinięcie miesiąca w lewo/prawo */
    swipe: (dir) => play(() => { whoosh({ dur: 0.22, from: 700, to: 2200, peak: 0.16, panFrom: dir > 0 ? 0.5 : -0.5, panTo: dir > 0 ? -0.5 : 0.5 }); }),
    /** zbliżenie z widoku roku do miesiąca */
    zoom: () => play(() => { whoosh({ dur: 0.5, from: 200, to: 4200, peak: 0.2, panFrom: 0, panTo: 0, q: 0.7 }); tone(440, { dur: 0.4, peak: 0.04, to: 880 }); }),
    /** oddalenie do widoku roku */
    zoomOut: () => play(() => { whoosh({ dur: 0.45, from: 3800, to: 250, peak: 0.18, panFrom: 0, panTo: 0, q: 0.7 }); }),
  };
})();
