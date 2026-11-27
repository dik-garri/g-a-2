// «Рубеж обороны» — synthesized audio (Web Audio API, no files).
// Public API (see CONTRACT.md):
//   audio.unlock(); audio.play(name); audio.setMusic('menu'|'build'|'wave'|'boss'|null)
//   audio.setVolumes({music, sfx}); audio.setEnabled({music, sfx})
// Everything is a no-op (never throws) when Web Audio is unavailable or not unlocked yet.

const Ctor = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;

const MAX_VOICES = 24;
const MUSIC_FADE = 1.4;      // crossfade seconds
const LOOKAHEAD = 0.15;      // music scheduling horizon, seconds
const TICK_MS = 40;          // scheduler interval

// Max plays per second per sound.
const RATE = {
  mg: 12, kill: 10, hit: 8, explosion: 6, explosion_big: 4, artillery: 6, missile: 6, sniper: 6,
  emp: 5, kill_vehicle: 6, coin: 8, sell: 6, build: 6, upgrade: 6, click: 15, error: 4, base_hit: 4,
  wave_start: 1, wave_clear: 1, boss: 1, victory: 0.5, defeat: 0.5, airstrike: 2,
};
// Sounds dropped when the voice pool is full (combat spam). Others always play.
const LOW_PRIORITY = new Set(['mg', 'hit', 'kill', 'explosion', 'artillery', 'missile', 'sniper', 'emp', 'kill_vehicle', 'coin']);

let ctx = null;
let master = null, sfxBus = null, musicBus = null, noiseBuf = null;
let unlocked = false;
let listenersInstalled = false;
const vol = { music: 0.5, sfx: 0.8 };
const on = { music: true, sfx: true };
const lastPlay = Object.create(null);
let voiceEnds = [];

// music state
let desiredMusic = null;
let current = null;          // active track instance
let fading = [];             // tracks fading out
let timer = null;

const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const now = () => ctx.currentTime;
const running = () => !!ctx && ctx.state === 'running';

// ---------------------------------------------------------------- init

function init() {
  if (ctx) return true;
  if (!Ctor) return false;
  try {
    try { ctx = new Ctor({ latencyHint: 'interactive' }); } catch { ctx = new Ctor(); }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 6;
    comp.attack.value = 0.003; comp.release.value = 0.25;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.001; limiter.release.value = 0.1;
    master = ctx.createGain(); master.gain.value = 0.85;
    sfxBus = ctx.createGain(); musicBus = ctx.createGain();
    sfxBus.connect(master); musicBus.connect(master);
    master.connect(comp); comp.connect(limiter); limiter.connect(ctx.destination);
    applyVolumes(true);

    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    ctx.onstatechange = () => { if (running()) syncMusic(); };
    return true;
  } catch {
    ctx = null;
    return false;
  }
}

function applyVolumes(instant) {
  if (!ctx) return;
  const s = on.sfx ? vol.sfx : 0;
  const m = on.music ? vol.music * 0.7 : 0;
  const t = now();
  for (const [bus, v] of [[sfxBus, s], [musicBus, m]]) {
    bus.gain.cancelScheduledValues(t);
    if (instant) bus.gain.setValueAtTime(v, t);
    else { bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.setTargetAtTime(v, t, 0.05); }
  }
}

function playSilent() {
  try {
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination); s.start(0);
  } catch { /* ignore */ }
}

function tryResume() {
  if (!ctx || !unlocked || document.hidden) return;
  if (ctx.state !== 'running') {
    playSilent();
    try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ }
  }
}

function installListeners() {
  if (listenersInstalled) return;
  listenersInstalled = true;
  // Any later gesture re-resumes the context (iOS "interrupted" state, autoplay policies).
  const opts = { capture: true, passive: true };
  for (const ev of ['pointerdown', 'touchend', 'mousedown', 'keydown']) window.addEventListener(ev, tryResume, opts);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    try {
      if (document.hidden) { if (ctx.state === 'running') ctx.suspend().catch(() => {}); }
      else tryResume();
    } catch { /* ignore */ }
  });
}

// ---------------------------------------------------------------- synthesis helpers

// Gain envelope: linear attack to peak, optional hold, exponential decay.
function envGain(t, { attack = 0.002, peak = 0.5, hold = 0, decay = 0.1 }, dest) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  if (hold > 0) g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay);
  g.connect(dest);
  return g;
}

// Frequency automation: f start, then fx = [[dt, f], ...] exponential ramps (or f2 over slide).
function automate(param, t, f, f2, slide, fx) {
  param.setValueAtTime(f, t);
  if (fx) for (const [dt, v] of fx) param.exponentialRampToValueAtTime(Math.max(1, v), t + dt);
  else if (f2) param.exponentialRampToValueAtTime(Math.max(1, f2), t + slide);
}

function makeFilter(t, flt) {
  const f = ctx.createBiquadFilter();
  f.type = flt.type || 'lowpass';
  automate(f.frequency, t, flt.f, flt.f2, flt.slide, flt.fx);
  f.Q.value = flt.Q ?? 0.7;
  return f;
}

function osc(t, o, dest) {
  const { type = 'sine', f, f2, slide, fx, detune = 0, attack = 0.002, gain = 0.3, hold = 0, decay = 0.1, filter } = o;
  const node = ctx.createOscillator();
  node.type = type;
  automate(node.frequency, t, f, f2, slide ?? decay, fx);
  if (detune) node.detune.value = detune;
  const g = envGain(t, { attack, peak: gain, hold, decay }, dest);
  if (filter) { const fl = makeFilter(t, filter); node.connect(fl); fl.connect(g); }
  else node.connect(g);
  node.start(t);
  node.stop(t + attack + hold + decay + 0.05);
  return node;
}

function noise(t, o, dest) {
  const { type = 'bandpass', f = 1000, f2, slide, fx, Q = 1, attack = 0.001, gain = 0.3, hold = 0, decay = 0.1 } = o;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const fl = makeFilter(t, { type, f, f2, slide: slide ?? decay, fx, Q });
  const g = envGain(t, { attack, peak: gain, hold, decay }, dest);
  src.connect(fl); fl.connect(g);
  src.start(t, Math.random() * 1.5);
  src.stop(t + attack + hold + decay + 0.05);
  return src;
}

// Brass-like note (detuned saws through an enveloped lowpass).
function brass(t, midi, dur, gain, dest, bright = 2200) {
  const f = mf(midi);
  const fl = ctx.createBiquadFilter();
  fl.type = 'lowpass'; fl.Q.value = 1.2;
  fl.frequency.setValueAtTime(300, t);
  fl.frequency.exponentialRampToValueAtTime(bright, t + 0.05);
  fl.frequency.exponentialRampToValueAtTime(Math.max(400, bright * 0.4), t + Math.max(0.1, dur));
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.03);
  g.gain.setValueAtTime(gain * 0.8, t + Math.max(0.04, dur - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.18);
  fl.connect(g); g.connect(dest);
  for (const det of [-7, 7]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    o.connect(fl); o.start(t); o.stop(t + dur + 0.25);
  }
}

// ---------------------------------------------------------------- SFX
// Each: [durationSeconds, fn(t, out, v)] where v ≈ 1 ± 5% random pitch variation.

const SFX = {
  mg: [0.12, (t, o, v) => {
    noise(t, { type: 'bandpass', f: 2200 * v, Q: 0.9, gain: 0.5, decay: 0.05 }, o);
    noise(t, { type: 'lowpass', f: 900 * v, gain: 0.3, decay: 0.08 }, o);
    osc(t, { type: 'square', f: 190 * v, f2: 60, gain: 0.16, decay: 0.04 }, o);
  }],

  artillery: [0.9, (t, o, v) => {
    noise(t, { type: 'bandpass', f: 1500, Q: 1, gain: 0.55, decay: 0.04 }, o);
    noise(t, { type: 'lowpass', f: 700 * v, f2: 110, gain: 0.8, decay: 0.75 }, o);
    osc(t, { f: 115 * v, f2: 32, slide: 0.35, gain: 0.9, decay: 0.6 }, o);
    osc(t, { type: 'triangle', f: 58 * v, f2: 30, gain: 0.3, decay: 0.5 }, o);
  }],

  missile: [0.8, (t, o, v) => {
    noise(t, { type: 'bandpass', f: 3000, Q: 1, gain: 0.45, decay: 0.03 }, o);
    osc(t, { type: 'square', f: 95, f2: 40, gain: 0.18, decay: 0.07 }, o);
    noise(t + 0.02, { type: 'bandpass', f: 450 * v, f2: 2800 * v, slide: 0.55, Q: 2.5, attack: 0.08, gain: 0.55, decay: 0.6 }, o);
    noise(t + 0.02, { type: 'highpass', f: 4000, attack: 0.05, gain: 0.12, decay: 0.4 }, o);
  }],

  emp: [0.6, (t, o, v) => {
    // amplitude-modulated (zappy) bus
    const am = ctx.createGain(); am.gain.value = 0.5; am.connect(o);
    const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.setValueAtTime(42, t);
    lfo.frequency.linearRampToValueAtTime(18, t + 0.45);
    const depth = ctx.createGain(); depth.gain.value = 0.5;
    lfo.connect(depth); depth.connect(am.gain); lfo.start(t); lfo.stop(t + 0.55);
    osc(t, { type: 'sawtooth', f: 1900 * v, f2: 110, slide: 0.38, gain: 0.3, decay: 0.45,
      filter: { type: 'bandpass', f: 2200, f2: 400, slide: 0.4, Q: 4 } }, am);
    osc(t, { f: 3200 * v, f2: 500, gain: 0.08, decay: 0.25 }, o);
    noise(t, { type: 'bandpass', f: 5000, f2: 800, Q: 6, gain: 0.25, decay: 0.32 }, am);
  }],

  sniper: [0.75, (t, o, v) => {
    noise(t, { type: 'highpass', f: 2500, attack: 0.0005, gain: 0.85, decay: 0.03 }, o);
    osc(t, { type: 'square', f: 1400 * v, f2: 240, slide: 0.03, gain: 0.22, decay: 0.045 }, o);
    noise(t, { type: 'bandpass', f: 900, Q: 0.8, gain: 0.5, decay: 0.12 }, o);
    noise(t + 0.03, { type: 'lowpass', f: 1300, f2: 300, attack: 0.02, gain: 0.16, decay: 0.55 }, o);
    noise(t + 0.19, { type: 'bandpass', f: 1200, Q: 1.2, gain: 0.1, decay: 0.08 }, o);
  }],

  explosion: [0.8, (t, o, v) => {
    noise(t, { type: 'lowpass', f: 2000 * v, f2: 150, gain: 0.8, decay: 0.6 }, o);
    osc(t, { f: 95 * v, f2: 30, slide: 0.3, gain: 0.8, decay: 0.5 }, o);
    noise(t, { type: 'highpass', f: 3000, gain: 0.18, decay: 0.08 }, o);
  }],

  explosion_big: [1.7, (t, o, v) => {
    noise(t, { type: 'lowpass', f: 1600 * v, f2: 80, slide: 1.2, attack: 0.004, gain: 1.0, decay: 1.35 }, o);
    osc(t, { f: 72 * v, f2: 22, slide: 0.8, gain: 1.0, decay: 1.25 }, o);
    osc(t, { type: 'triangle', f: 46, f2: 25, gain: 0.35, decay: 1.0 }, o);
    noise(t, { type: 'highpass', f: 2500, gain: 0.25, decay: 0.12 }, o);
    noise(t + 0.15, { type: 'bandpass', f: 2400, Q: 1, gain: 0.14, decay: 0.5 }, o);
    noise(t + 0.05, { type: 'lowpass', f: 320, attack: 0.2, gain: 0.4, decay: 1.2 }, o);
  }],

  hit: [0.12, (t, o, v) => {
    noise(t, { type: 'bandpass', f: 2800 * v, Q: 2, gain: 0.32, decay: 0.035 }, o);
    osc(t, { type: 'triangle', f: 520 * v, f2: 240, gain: 0.14, decay: 0.05 }, o);
  }],

  kill: [0.22, (t, o, v) => {
    osc(t, { f: 170 * v, f2: 52, gain: 0.5, decay: 0.15 }, o);
    noise(t, { type: 'lowpass', f: 700 * v, gain: 0.32, decay: 0.09 }, o);
  }],

  kill_vehicle: [0.75, (t, o, v) => {
    osc(t, { f: 115 * v, f2: 38, gain: 0.6, decay: 0.32 }, o);
    noise(t, { type: 'bandpass', f: 1400, Q: 0.8, gain: 0.45, decay: 0.35 }, o);
    for (const f of [327, 461, 689, 913, 1247]) {
      osc(t, { type: 'square', f: f * v, f2: f * v * 0.86, slide: 0.3, gain: 0.035, decay: 0.3 }, o);
    }
    noise(t + 0.07, { type: 'highpass', f: 2200, gain: 0.25, decay: 0.16 }, o);
    noise(t + 0.13, { type: 'bandpass', f: 900, Q: 2, gain: 0.2, decay: 0.2 }, o);
  }],

  build: [0.5, (t, o, v) => {
    for (let i = 0; i < 4; i++) {
      const tt = t + i * 0.05;
      noise(tt, { type: 'bandpass', f: 3500 * v, Q: 3, gain: 0.38, decay: 0.016 }, o);
      osc(tt, { type: 'square', f: 2200, gain: 0.04, decay: 0.01 }, o);
    }
    const c = t + 0.22;
    for (const f of [620, 941, 1333]) osc(c, { type: 'square', f: f * v, gain: 0.05, decay: 0.25 }, o);
    noise(c, { type: 'bandpass', f: 1800, Q: 1, gain: 0.35, decay: 0.05 }, o);
    osc(c, { f: 210, f2: 110, gain: 0.32, decay: 0.12 }, o);
  }],

  upgrade: [0.6, (t, o) => {
    const notes = [74, 78, 81, 86];
    notes.forEach((m, i) => {
      const tt = t + i * 0.065;
      const last = i === notes.length - 1;
      osc(tt, { type: 'square', f: mf(m), gain: 0.07, hold: last ? 0.08 : 0.02, decay: last ? 0.3 : 0.1 }, o);
      osc(tt, { type: 'triangle', f: mf(m + 12), gain: 0.1, hold: last ? 0.08 : 0.02, decay: last ? 0.3 : 0.12 }, o);
    });
  }],

  sell: [0.45, (t, o) => {
    [2093, 1760, 1397].forEach((f, i) => {
      const tt = t + i * 0.07;
      osc(tt, { f, gain: 0.2, decay: 0.18 }, o);
      osc(tt, { f: f * 1.5, gain: 0.05, decay: 0.12 }, o);
    });
  }],

  wave_start: [1.6, (t, o) => {
    // air-raid siren wail
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1800;
    const g = envGain(t, { attack: 0.12, peak: 0.18, hold: 1.05, decay: 0.3 }, o);
    fl.connect(g);
    for (const det of [0, 9]) {
      const s = ctx.createOscillator(); s.type = 'sawtooth'; s.detune.value = det;
      s.frequency.setValueAtTime(260, t);
      s.frequency.exponentialRampToValueAtTime(640, t + 0.55);
      s.frequency.setValueAtTime(640, t + 0.75);
      s.frequency.exponentialRampToValueAtTime(300, t + 1.5);
      s.connect(fl); s.start(t); s.stop(t + 1.55);
    }
    osc(t, { type: 'triangle', f: mf(50), gain: 0.18, hold: 0.9, decay: 0.4, attack: 0.1 }, o);
  }],

  wave_clear: [1.0, (t, o) => {
    [[0, 67, 0.1], [0.1, 72, 0.1], [0.2, 76, 0.1], [0.3, 79, 0.5]].forEach(([dt, m, d]) => brass(t + dt, m, d, 0.13, o, 2600));
    brass(t + 0.3, 72, 0.5, 0.07, o, 1800);
  }],

  base_hit: [0.45, (t, o) => {
    osc(t, { type: 'square', f: 880, gain: 0.16, hold: 0.07, decay: 0.02 }, o);
    osc(t + 0.15, { type: 'square', f: 880, gain: 0.16, hold: 0.07, decay: 0.02 }, o);
    osc(t, { f: 120, f2: 55, gain: 0.45, decay: 0.22 }, o);
    noise(t, { type: 'lowpass', f: 600, gain: 0.3, decay: 0.15 }, o);
  }],

  boss: [2.8, (t, o) => {
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2;
    fl.frequency.setValueAtTime(140, t);
    fl.frequency.exponentialRampToValueAtTime(950, t + 0.7);
    fl.frequency.exponentialRampToValueAtTime(220, t + 2.5);
    const g = envGain(t, { attack: 0.45, peak: 0.32, hold: 1.4, decay: 0.8 }, o);
    fl.connect(g);
    for (const [m, det] of [[26, 0], [38, -8], [38, 8], [45, 5], [50, -4]]) {
      const s = ctx.createOscillator(); s.type = 'sawtooth'; s.detune.value = det;
      s.frequency.setValueAtTime(mf(m), t);
      s.frequency.setValueAtTime(mf(m), t + 1.8);
      s.frequency.exponentialRampToValueAtTime(mf(m) * 0.94, t + 2.6);
      s.connect(fl); s.start(t); s.stop(t + 2.75);
    }
    osc(t, { f: 62, f2: 28, slide: 1.0, gain: 0.55, decay: 1.3 }, o);
    noise(t, { type: 'lowpass', f: 250, gain: 0.35, decay: 1.2 }, o);
  }],

  victory: [2.6, (t, o) => {
    [[0, 67, 0.1], [0.14, 67, 0.1], [0.28, 67, 0.1], [0.42, 72, 0.42], [0.9, 71, 0.12], [1.05, 72, 0.12], [1.2, 76, 0.95]]
      .forEach(([dt, m, d]) => brass(t + dt, m, d, 0.14, o, 2800));
    for (const m of [60, 64, 67]) brass(t + 1.2, m, 1.0, 0.06, o, 1600);
    osc(t + 0.42, { f: 98, f2: 80, gain: 0.45, decay: 0.45 }, o);
    osc(t + 1.2, { f: 98, f2: 78, gain: 0.5, decay: 0.8 }, o);
    noise(t + 1.2, { type: 'highpass', f: 5000, gain: 0.12, decay: 0.9 }, o);
  }],

  defeat: [2.9, (t, o) => {
    [[0, 67, 0.32], [0.38, 65, 0.32], [0.76, 63, 0.32], [1.14, 62, 1.3]]
      .forEach(([dt, m, d]) => brass(t + dt, m, d, 0.12, o, 1400));
    for (const m of [50, 53, 57]) brass(t + 1.14, m, 1.3, 0.05, o, 900);
    osc(t, { f: 55, f2: 41, slide: 2.4, attack: 0.3, gain: 0.3, hold: 1.4, decay: 1.0 }, o);
    osc(t + 1.14, { f: 70, f2: 40, gain: 0.45, decay: 0.9 }, o);
  }],

  click: [0.05, (t, o) => {
    osc(t, { f: 1500, gain: 0.14, decay: 0.022 }, o);
    noise(t, { type: 'highpass', f: 4000, gain: 0.08, decay: 0.012 }, o);
  }],

  error: [0.35, (t, o) => {
    for (const dt of [0, 0.16]) {
      for (const f of [140, 147]) {
        osc(t + dt, { type: 'square', f, gain: 0.1, hold: 0.1, decay: 0.03, filter: { type: 'lowpass', f: 1200 } }, o);
      }
    }
  }],

  airstrike: [2.4, (t, o) => {
    // jet flyby (doppler-ish noise sweep + low engine rumble)
    noise(t, { type: 'bandpass', f: 350, fx: [[0.55, 2600], [1.6, 450]], Q: 1.3, attack: 0.5, gain: 0.55, decay: 1.2 }, o);
    noise(t, { type: 'highpass', f: 3000, fx: [[0.55, 6000], [1.4, 2000]], attack: 0.5, gain: 0.12, decay: 0.9 }, o);
    osc(t, { type: 'sawtooth', f: 70, fx: [[0.55, 120], [1.5, 55]], attack: 0.5, gain: 0.14, decay: 1.1,
      filter: { type: 'lowpass', f: 400 } }, o);
    // falling bomb whistle, landing at ~AIRSTRIKE.delay (1.2 s)
    osc(t + 0.45, { f: 2300, f2: 600, slide: 0.75, attack: 0.25, gain: 0.09, decay: 0.55 }, o);
  }],

  coin: [0.28, (t, o) => {
    osc(t, { f: 1568, gain: 0.14, decay: 0.08 }, o);
    osc(t + 0.06, { f: 2093, gain: 0.14, decay: 0.2 }, o);
  }],
};

function play(name) {
  try {
    if (!running() || !on.sfx || vol.sfx <= 0) return;
    const def = SFX[name];
    if (!def) return;
    const tNow = now();
    const rate = RATE[name] || 10;
    const last = lastPlay[name];
    if (last !== undefined && tNow - last < 1 / rate) return;
    if (voiceEnds.length) voiceEnds = voiceEnds.filter((e) => e > tNow);
    if (voiceEnds.length >= MAX_VOICES && LOW_PRIORITY.has(name)) return;
    lastPlay[name] = tNow;
    voiceEnds.push(tNow + def[0]);
    const out = ctx.createGain();
    out.connect(sfxBus);
    const v = 1 + (Math.random() - 0.5) * 0.1;
    def[1](tNow + 0.005, out, v);
    // release the voice bus after the sound has finished
    setTimeout(() => { try { out.disconnect(); } catch { /* ignore */ } }, (def[0] + 0.5) * 1000);
  } catch { /* never throw from audio */ }
}

// ---------------------------------------------------------------- music

const ROOT = 38; // D2
const CH = { m: [0, 3, 7], M: [0, 4, 7] };

function mKick(t, out, g) { osc(t, { f: 140, f2: 42, slide: 0.12, gain: g, decay: 0.32 }, out); }
function mSnare(t, out, g) {
  noise(t, { type: 'highpass', f: 1300, Q: 0.7, gain: g, decay: 0.13 }, out);
  noise(t, { type: 'bandpass', f: 3200, Q: 1, gain: g * 0.4, decay: 0.06 }, out);
  osc(t, { type: 'triangle', f: 210, f2: 160, gain: g * 0.45, decay: 0.07 }, out);
}
function mHat(t, out, g) { noise(t, { type: 'highpass', f: 7500, gain: g, decay: 0.035 }, out); }
function mTom(t, out, f, g) { osc(t, { f, f2: f * 0.7, gain: g, decay: 0.45 }, out); }
function mBass(t, out, midi, dur, g, bright = 700, type = 'sawtooth') {
  osc(t, { type, f: mf(midi), attack: 0.006, gain: g, hold: dur * 0.6, decay: dur * 0.5,
    filter: { type: 'lowpass', f: bright, f2: bright * 0.35, slide: dur, Q: 3 } }, out);
}
function mPad(t, out, midis, dur, g, cutoff = 700) {
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cutoff; fl.Q.value = 0.5;
  const gn = ctx.createGain();
  const a = Math.min(0.6, dur * 0.3);
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.linearRampToValueAtTime(g, t + a);
  gn.gain.setValueAtTime(g, t + dur - 0.1);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
  fl.connect(gn); gn.connect(out);
  for (const m of midis) {
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mf(m); o.detune.value = det;
      o.connect(fl); o.start(t); o.stop(t + dur + 0.6);
    }
  }
}
function mLead(t, out, midi, dur, g) {
  osc(t, { type: 'triangle', f: mf(midi), attack: 0.05, gain: g, hold: dur * 0.7, decay: dur * 0.5 }, out);
  osc(t, { type: 'sawtooth', f: mf(midi), detune: 4, attack: 0.08, gain: g * 0.35, hold: dur * 0.6, decay: dur * 0.5,
    filter: { type: 'lowpass', f: 1400 } }, out);
}
const chordNotes = (base, ch) => CH[ch[1]].map((i) => base + ch[0] + i);

// Melody for the menu theme (offsets from D3), one entry per bar of the progression: [step, offset, lenSteps]
const MENU_MELODY = [
  [[0, 12, 6], [6, 10, 2], [8, 7, 8]],
  [[0, 8, 6], [6, 10, 2], [8, 12, 8]],
  [[0, 10, 6], [6, 8, 2], [8, 5, 8]],
  [[0, 14, 6], [6, 11, 2], [8, 7, 8]],
];

const TRACKS = {
  menu: {
    bpm: 84, level: 1,
    prog: [[0, 'm'], [-4, 'M'], [5, 'm'], [7, 'M']],
    step(s, t, d, out) {
      const pos = s % 16, bar = Math.floor(s / 16), ch = this.prog[bar % 4];
      if (pos === 0) {
        mPad(t, out, chordNotes(ROOT + 12, ch), d * 16, 0.035, 650);
        mTom(t, out, mf(ROOT + 12 + ch[0]), 0.32);
      }
      if (pos === 8) mTom(t, out, mf(ROOT + 12 + ch[0]), 0.2);
      if (pos % 4 === 0) mBass(t, out, ROOT + ch[0] + [0, 0, 7, 0][pos / 4], d * 3, 0.2, 500);
      if (bar % 2 === 1 && pos >= 12) mSnare(t, out, [0.08, 0, 0.11, 0.16][pos - 12]);
      if (bar % 2 === 0 && pos === 4) mSnare(t, out, 0.07);
      if (bar % 8 >= 4) {
        for (const [p, off, len] of MENU_MELODY[bar % 4]) if (p === pos) mLead(t, out, 50 + off, len * d, 0.07);
      }
    },
  },
  build: {
    bpm: 70, level: 0.9,
    prog: [[0, 'm'], [5, 'm'], [-4, 'M'], [7, 'M']],
    step(s, t, d, out) {
      const pos = s % 16, bar = Math.floor(s / 16), ch = this.prog[bar % 4];
      if (pos === 0) mPad(t, out, chordNotes(ROOT + 12, ch), d * 16, 0.03, 520);
      if (pos === 0 || pos === 8) mBass(t, out, ROOT + ch[0] + (pos ? 7 : 0), d * 7, 0.17, 380);
      if (pos === 0 && bar % 2 === 0) mTom(t, out, mf(ROOT + 12), 0.18);
      if (pos === 12) mSnare(t, out, 0.05);
      if (pos % 4 === 2) mHat(t, out, 0.025);
    },
  },
  wave: {
    bpm: 116, level: 0.9,
    prog: [[0, 'm'], [-4, 'M'], [-2, 'M'], [7, 'M']],
    kick: { 0: 0.9, 6: 0.45, 8: 0.8, 11: 0.4 },
    snare: [0.7, 0, 0.22, 0.22, 0.9, 0, 0.3, 0, 0.7, 0, 0.22, 0.22, 0.9, 0.3, 0.5, 0.7],
    bass: [0, 0, 12, 0, 7, 0, 12, 7],
    step(s, t, d, out) {
      const pos = s % 16, bar = Math.floor(s / 16), ch = this.prog[bar % 4];
      if (this.kick[pos]) mKick(t, out, this.kick[pos]);
      if (this.snare[pos]) mSnare(t, out, this.snare[pos] * 0.32);
      if (pos % 2 === 0) mHat(t, out, pos % 4 === 2 ? 0.07 : 0.04);
      if (pos % 2 === 0) mBass(t, out, ROOT + ch[0] + this.bass[pos / 2], d * 1.6, 0.2, 900);
      if (pos === 0) {
        mPad(t, out, chordNotes(ROOT + 12, ch), d * 16, 0.022, 900);
        if (bar % 2 === 0) for (const m of chordNotes(ROOT + 24, ch)) brass(t, m, d * 3, 0.045, out, 1800);
      }
    },
  },
  boss: {
    bpm: 136, level: 0.95,
    prog: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'M']],
    kick: { 0: 1, 4: 0.75, 8: 1, 10: 0.5, 12: 0.75, 14: 0.4 },
    bass: [0, 0, 12, 0, 0, 12, 0, 0, 0, 0, 12, 0, 13, 12, 1, 0],
    step(s, t, d, out) {
      const pos = s % 16, bar = Math.floor(s / 16), ch = this.prog[bar % 4];
      if (this.kick[pos]) mKick(t, out, this.kick[pos]);
      if (pos === 4 || pos === 12) mSnare(t, out, 0.24);
      else if (bar % 4 === 3 && pos >= 13) mSnare(t, out, 0.12 + (pos - 13) * 0.06);
      else if (pos % 2 === 1) mSnare(t, out, 0.045);
      if (bar % 4 === 3 && (pos === 8 || pos === 10)) mTom(t, out, pos === 8 ? 130 : 98, 0.4);
      mHat(t, out, pos % 4 === 2 ? 0.06 : 0.03);
      mBass(t, out, ROOT + ch[0] + this.bass[pos], d * 0.9, 0.16, 1100, 'square');
      if (pos === 0) {
        osc(t, { type: 'sawtooth', f: mf(ROOT - 12 + ch[0]), attack: 0.1, gain: 0.16, hold: d * 14, decay: d * 2,
          filter: { type: 'lowpass', f: 220 } }, out);
        for (const m of chordNotes(ROOT + 12, ch)) brass(t, m, d * 3, 0.06, out, 1500);
      }
      if (pos === 6 && bar % 2 === 1) for (const m of chordNotes(ROOT + 12, ch)) brass(t, m, d * 1.5, 0.045, out, 1300);
    },
  },
};

function startTrack(name) {
  const def = TRACKS[name];
  if (!def) return null;
  const t = now();
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(def.level, t + MUSIC_FADE);
  out.connect(musicBus);
  return { name, def, out, step: 0, nextTime: t + 0.08, stepDur: 60 / def.bpm / 4, stopAt: Infinity };
}

function fadeOut(tr) {
  const t = now();
  const g = tr.out.gain;
  const cur = g.value;
  g.cancelScheduledValues(t);
  g.setValueAtTime(cur, t);
  g.linearRampToValueAtTime(0, t + MUSIC_FADE);
  tr.stopAt = t + MUSIC_FADE;
  fading.push(tr);
}

function tick() {
  try {
    if (!running()) return;
    const t = now();
    for (const tr of current ? [current, ...fading] : fading) {
      if (tr.nextTime < t - 0.25) tr.nextTime = t + 0.05; // timers were throttled — skip ahead, don't burst
      while (tr.nextTime < t + LOOKAHEAD && tr.nextTime < tr.stopAt) {
        try { tr.def.step(tr.step, tr.nextTime, tr.stepDur, tr.out); } catch { /* ignore */ }
        tr.nextTime += tr.stepDur;
        tr.step++;
      }
    }
    fading = fading.filter((tr) => {
      if (t > tr.stopAt + 0.7) { try { tr.out.disconnect(); } catch { /* ignore */ } return false; }
      return true;
    });
    if (!current && !fading.length) { clearInterval(timer); timer = null; }
  } catch { /* ignore */ }
}

function syncMusic() {
  try {
    if (!running()) return;
    const target = on.music && vol.music > 0 ? desiredMusic : null;
    if ((current ? current.name : null) === target) return;
    if (current) { fadeOut(current); current = null; }
    if (target) current = startTrack(target);
    if ((current || fading.length) && !timer) timer = setInterval(tick, TICK_MS);
    tick();
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------- public API

export const audio = {
  unlock() {
    try {
      if (!init()) return;
      unlocked = true;
      installListeners();
      if (ctx.state !== 'running' && !document.hidden) {
        playSilent();
        const p = ctx.resume();
        if (p && p.then) p.then(syncMusic, () => {});
      } else {
        syncMusic();
      }
    } catch { /* ignore */ }
  },

  play,

  setMusic(name) {
    desiredMusic = name && TRACKS[name] ? name : null;
    syncMusic();
  },

  setVolumes({ music, sfx } = {}) {
    if (typeof music === 'number' && isFinite(music)) vol.music = Math.min(1, Math.max(0, music));
    if (typeof sfx === 'number' && isFinite(sfx)) vol.sfx = Math.min(1, Math.max(0, sfx));
    try { applyVolumes(false); } catch { /* ignore */ }
    syncMusic();
  },

  setEnabled({ music, sfx } = {}) {
    if (typeof music === 'boolean') on.music = music;
    if (typeof sfx === 'boolean') on.sfx = sfx;
    try { applyVolumes(false); } catch { /* ignore */ }
    syncMusic();
  },

  // Debug info (not part of the contract).
  debug() {
    return {
      supported: !!Ctor, state: ctx ? ctx.state : 'none', unlocked,
      music: current ? current.name : null, fading: fading.length,
      voices: ctx ? voiceEnds.filter((e) => e > ctx.currentTime).length : 0,
    };
  },
};
