// App shell: boot, screen flow, game loop, input, and wiring of engine events to UI + audio.
import { Game } from './engine/game.js';
import { Renderer } from './render/renderer.js';
import { MAPS } from './data/maps.js';
import { endlessTier } from './data/endless.js';
import { audio } from './audio.js';
import { TOWERS, TOWER_ORDER } from './data/towers.js';
import {
  getSave, updateSettings, recordCampaignWin, recordGameEnd,
} from './storage.js';
import { $ } from './ui/dom.js';
import { Hud } from './ui/hud.js';
import { Sheet } from './ui/sheet.js';
import {
  initScreens, showMainMenu, hideScreens, currentScreen,
  showCampaign, showEndless,
} from './ui/screens.js';
import {
  toast, clearToasts, banner, closeModal, isModalOpen, isModalDismissible,
  initRotateHint, updateRotateHint, showUpdateBanner,
} from './ui/overlays.js';
import { showPause, showResult } from './ui/gamemodals.js';

const VEHICLES = new Set(['fast', 'heavy', 'heli', 'boss']);
const ERRORS = {
  no_credits: 'Недостаточно кредитов',
  occupied: 'Позиция занята',
  max_level: 'Максимальный уровень',
  not_ready: 'Ещё не готово',
  cooldown: 'Авиаудар перезаряжается',
};

// ---------------- State ----------------
const canvas = $('#game');
const stage = $('#stage');
const renderer = new Renderer(canvas);
const view = { selectedSlot: -1, previewType: null, airstrikeAim: false, pointer: null };

let game = null;
let level = { index: -1, mode: 'campaign' };
let finalized = false;
let running = false;
let rafId = 0;
let lastTs = 0;
let lastPhase = null;
let lastCredits = 0;
let errorFlag = false;
let updateErrorLogged = false;
let resultTimer = 0;
let version = 'dev';

const inPlay = () => !!game && game.phase !== 'won' && game.phase !== 'lost';

// ---------------- Audio settings ----------------
function applyAudio() {
  const s = getSave().settings;
  try {
    audio.setVolumes({ music: s.music, sfx: s.sfx });
    audio.setEnabled({ music: s.musicOn, sfx: s.sfxOn });
  } catch (e) { console.warn(e); }
}
const sfx = (name) => { try { audio.play(name); } catch { /* audio optional */ } };
const music = (name) => { try { audio.setMusic(name); } catch { /* audio optional */ } };

// ---------------- HUD + sheet ----------------
const hud = new Hud($('#hud'), {
  onPause: () => { if (inPlay()) game.togglePause(); },
  onSpeed: () => {
    if (!game) return;
    const next = (game.speed % 3) + 1;
    game.setSpeed(next);
    updateSettings({ speed: next });
  },
  onAuto: () => {
    if (!game) return;
    game.setAutoWave(!game.autoWave);
    updateSettings({ autoWave: game.autoWave });
    toast(game.autoWave ? 'Автоволны включены' : 'Автоволны выключены');
  },
  onMenu: () => openPause(),
  onWave: () => callWave(),
  onAirstrike: () => toggleAim(),
  onCancelAim: () => { view.airstrikeAim = false; },
}, (n) => { try { return endlessTier(n); } catch { return ''; } });

const sheet = new Sheet($('#sheet'), {
  getGame: () => game,
  renderer,
  view,
  stage,
  onBuild: (slot, type) => {
    if (!inPlay()) return;
    errorFlag = false;
    const ok = game.buildTower(slot, type);
    if (ok) sheet.close();
    else if (!errorFlag) { sfx('error'); toast(ERRORS.no_credits, 'warn'); }
  },
  onUpgrade: (slot) => {
    if (!inPlay()) return;
    errorFlag = false;
    const ok = game.upgradeTower(slot);
    if (!ok && !errorFlag) { sfx('error'); toast(ERRORS.no_credits, 'warn'); }
  },
  onSell: (slot) => {
    if (!inPlay()) return;
    const refund = game.sellTower(slot);
    if (refund) toast(`Продано +${refund}₵`, 'good', 1400);
    sheet.close();
  },
});

function callWave() {
  if (!inPlay() || !game.canCallWave) return;
  game.startNextWave();
}

function toggleAim() {
  if (!inPlay()) return;
  const a = game.airstrike;
  if (!a || !a.ready) {
    sfx('error');
    toast(a ? `Авиаудар будет готов через ${Math.ceil(a.cooldown)} с` : 'Авиаудар недоступен', 'warn');
    return;
  }
  view.airstrikeAim = !view.airstrikeAim;
  if (view.airstrikeAim) sheet.close();
}

// ---------------- Level flow ----------------
function wireGame(g) {
  g.on('shot', ({ type }) => sfx(type));
  g.on('explosion', ({ big }) => sfx(big ? 'explosion_big' : 'explosion'));
  g.on('enemy_killed', ({ enemy }) => sfx(enemy && VEHICLES.has(enemy.type) ? 'kill_vehicle' : 'kill'));
  g.on('base_damaged', () => {
    sfx('base_hit');
    hud.flashHp();
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch { /* ignore */ } }
  });
  g.on('wave_start', ({ wave, early, boss }) => {
    sfx('wave_start');
    music(boss ? 'boss' : 'wave');
    let sub = '';
    if (early) sub = 'Ранний вызов · +10% награды';
    else if (g.mode === 'endless') { try { sub = 'Угроза: ' + endlessTier(wave); } catch { /* */ } }
    else if (wave === g.totalWaves) sub = 'Последняя волна';
    banner(`Волна ${wave}`, sub, 'wave');
  });
  g.on('wave_end', ({ wave, bonus }) => {
    sfx('wave_clear');
    toast(`Волна ${wave} отражена${bonus ? ` +${bonus}₵` : ''}`, 'good');
  });
  g.on('boss_spawn', () => {
    sfx('boss');
    music('boss');
    banner('БОСС!', 'Танк «Мамонт» на подходе', 'boss', 2400);
  });
  g.on('boss_killed', () => {
    toast('Босс уничтожен!', 'good', 2200);
    if (g.phase === 'wave') music('wave');
  });
  g.on('tower_built', () => sfx('build'));
  g.on('tower_upgraded', () => sfx('upgrade'));
  g.on('tower_sold', () => sfx('sell'));
  // 'airstrike' SFX is a fly-by timed to land at impact, so it is played when the strike is called (see tapAt).
  g.on('credits', ({ credits }) => {
    if (credits < lastCredits) hud.pulseCredits(false);
    else if (credits - lastCredits >= 20) hud.pulseCredits(true);
    lastCredits = credits;
  });
  g.on('error', ({ reason }) => {
    errorFlag = true;
    sfx('error');
    toast(ERRORS[reason] || 'Действие недоступно', 'warn');
  });
  g.on('victory', ({ stars, stats }) => onGameOver(true, stars, stats));
  g.on('defeat', ({ stats }) => onGameOver(false, 0, stats));
}

function startLevel(index, mode) {
  const map = MAPS[index];
  if (!map) return;
  finalizeGame();
  clearTimeout(resultTimer);
  closeModal(true);
  hideScreens();
  sheet.close();
  Object.assign(view, { selectedSlot: -1, previewType: null, airstrikeAim: false, pointer: null });

  const save = getSave();
  level = { index, mode };
  finalized = false;
  document.body.classList.add('in-game');
  hud.show(true);
  renderer.resize();
  renderer.setMap(map);
  game = new Game({ map, mode, perks: { ...save.perks }, autoWave: !!save.settings.autoWave });
  game.setSpeed(save.settings.speed || 1);
  lastCredits = game.credits;
  lastPhase = game.phase;
  wireGame(game);
  music('build');
  banner(map.name, mode === 'endless' ? 'Бесконечный режим' : `Операция ${index + 1} из ${MAPS.length}`, 'intro', 2000);
  if (mode === 'campaign' && index === 0 && !(save.progress[map.id] && save.progress[map.id].completed)) {
    setTimeout(() => { if (game && game.wave === 0 && !sheet.isOpen && !game.towers.some(Boolean)) toast('Коснитесь площадки, чтобы построить орудие', 'info', 4500); }, 2100);
  }
  startLoop();
}

/** Persist end-of-game records exactly once per game (win, loss, restart or quit). */
function finalizeGame() {
  if (!game || finalized) return null;
  finalized = true;
  try {
    return recordGameEnd({ mode: game.mode, mapId: game.map.id, wave: game.wave, stats: game.stats });
  } catch (e) { console.warn(e); return null; }
}

function onGameOver(won, stars, stats) {
  const g = game;
  if (!g) return;
  sheet.close();
  view.airstrikeAim = false;
  music(null);
  sfx(won ? 'victory' : 'defeat');
  if (won && g.mode === 'campaign') recordCampaignWin(g.map.id, stars, g.hp);
  const res = finalizeGame() || {};
  const idx = level.index;
  clearTimeout(resultTimer);
  resultTimer = setTimeout(() => {
    if (game !== g) return;
    showResult({
      won, stars, stats: stats || g.stats, mode: g.mode, wave: g.wave, mapName: g.map.name,
      newBest: !!res.newBestWave,
      hasNext: g.mode === 'campaign' && idx + 1 < MAPS.length,
      onNext: () => startLevel(idx + 1, 'campaign'),
      onRetry: () => startLevel(idx, g.mode),
      onMenu: () => exitToMenu(g.mode === 'endless' ? 'endless' : 'campaign'),
    });
  }, won ? 1300 : 1600);
}

function exitToMenu(target = 'main') {
  finalizeGame();
  clearTimeout(resultTimer);
  stopLoop();
  closeModal(true);
  sheet.close();
  game = null;
  hud.show(false);
  document.body.classList.remove('in-game');
  Object.assign(view, { selectedSlot: -1, previewType: null, airstrikeAim: false, pointer: null });
  music('menu');
  if (target === 'campaign') showCampaign();
  else if (target === 'endless') showEndless();
  else showMainMenu();
}

function openPause() {
  if (!inPlay() || isModalOpen()) return;
  sheet.close();
  view.airstrikeAim = false;
  game.setPaused(true);
  const g = game;
  showPause({
    title: `${g.map.name} · ${g.mode === 'endless' ? 'Бесконечный режим' : `Волна ${g.wave}/${g.totalWaves}`}`,
    onResume: () => { if (game === g && inPlay()) game.setPaused(false); },
    onRestart: () => startLevel(level.index, level.mode),
    onExit: () => exitToMenu(),
  });
}

// ---------------- Loop ----------------
function frame(ts) {
  if (!running || !game) return;
  const dt = lastTs ? Math.min(0.1, Math.max(0, (ts - lastTs) / 1000)) : 0;
  lastTs = ts;
  try {
    game.update(dt);
  } catch (e) {
    if (!updateErrorLogged) { updateErrorLogged = true; console.error('game.update failed', e); }
  }
  if (!game) return; // a handler may have exited the level
  try { renderer.render(game, view); } catch (e) {
    if (!updateErrorLogged) { updateErrorLogged = true; console.error('render failed', e); }
  }
  hud.update(game, view, sheet.isOpen && sheet.atBottom);
  sheet.refresh(game);
  if (game.phase !== lastPhase) {
    if (game.phase === 'build' && lastPhase === 'wave') music('build');
    lastPhase = game.phase;
  }
  rafId = requestAnimationFrame(frame);
}
function startLoop() {
  stopLoop();
  running = true;
  lastTs = 0;
  rafId = requestAnimationFrame(frame);
}
function stopLoop() {
  running = false;
  cancelAnimationFrame(rafId);
}

// ---------------- Pointer input on the canvas ----------------
const TAP_TOL = 14; // CSS px
let down = null;

function setPointer(e) {
  if (!game) return;
  try { view.pointer = renderer.screenToWorld(e.clientX, e.clientY); } catch { view.pointer = null; }
}

canvas.addEventListener('pointerdown', (e) => {
  if (!game || (e.pointerType === 'mouse' && e.button !== 0)) return;
  if (down) { down = null; return; } // second finger → cancel tap
  down = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  setPointer(e);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!game) return;
  if (e.pointerType === 'mouse' || (down && down.id === e.pointerId)) setPointer(e);
  if (down && down.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_TOL) down.moved = true;
});
canvas.addEventListener('pointerup', (e) => {
  if (!down || down.id !== e.pointerId) return;
  const d = down;
  down = null;
  // In aim mode a drag aims the reticle and release fires; otherwise only a still tap counts.
  if (view.airstrikeAim || !d.moved) tapAt(e.clientX, e.clientY);
  if (e.pointerType !== 'mouse') view.pointer = null;
});
canvas.addEventListener('pointercancel', () => { down = null; view.pointer = null; });
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') view.pointer = null; });

function tapAt(cx, cy) {
  if (!inPlay()) return;
  let w;
  try { w = renderer.screenToWorld(cx, cy); } catch { return; }
  if (view.airstrikeAim) {
    if (game.useAirstrike(w.x, w.y)) { view.airstrikeAim = false; sfx('airstrike'); }
    else { sfx('error'); toast('Авиаудар недоступен', 'warn'); view.airstrikeAim = false; }
    return;
  }
  const slot = game.slotAt(w.x, w.y);
  if (slot < 0) { sheet.close(); return; }
  if (sheet.isOpen && sheet.slot === slot) { sheet.close(); return; }
  sfx('click');
  if (game.wave === 0) clearToasts(); // drop the "tap a slot" tutorial hint once the player gets it
  if (game.towers[slot]) sheet.openInfo(slot);
  else sheet.openBuild(slot);
}

// ---------------- Keyboard (desktop) ----------------
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  try { audio.unlock(); } catch { /* */ }
  const k = e.key;
  if (k === 'Escape') {
    if (isModalOpen()) { if (isModalDismissible()) closeModal(); return; }
    if (view.airstrikeAim) { view.airstrikeAim = false; return; }
    if (sheet.isOpen) { sheet.close(); return; }
    if (inPlay()) { openPause(); return; }
    if (currentScreen() && currentScreen() !== 'main') showMainMenu();
    return;
  }
  if (!inPlay() || isModalOpen()) return;
  if (k === ' ' || k === 'p' || k === 'P' || k === 'з' || k === 'З') {
    e.preventDefault();
    game.togglePause();
  } else if (/^[1-5]$/.test(k) && sheet.mode === 'build') {
    sheet.preview(TOWER_ORDER[+k - 1]);
    sheet.o.onBuild(sheet.slot, TOWER_ORDER[+k - 1]);
  } else if (k === 'w' || k === 'W' || k === 'ц' || k === 'Ц' || k === 'Enter') {
    callWave();
  } else if (k === 'a' || k === 'A' || k === 'ф' || k === 'Ф') {
    toggleAim();
  } else if ((k === 'u' || k === 'U' || k === 'г' || k === 'Г') && sheet.mode === 'info') {
    sheet.o.onUpgrade(sheet.slot);
  }
});

// ---------------- Global UX guards ----------------
function unlockAudio() { try { audio.unlock(); } catch { /* */ } }
document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button');
  if (b && !b.disabled && !b.hasAttribute('data-silent') && !b.classList.contains('wave-btn')) sfx('click');
}, true);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = Date.now();
  if (now - lastTouchEnd < 300 && e.target === canvas) e.preventDefault(); // iOS double-tap zoom
  lastTouchEnd = now;
}, { passive: false });

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && inPlay() && !isModalOpen()) openPause();
});

// ---------------- Resize ----------------
function syncViewportHeight() {
  const h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
}
let resizeQueued = false;
function onResize() {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    syncViewportHeight();
    try { renderer.resize(); } catch (e) { console.warn(e); }
    updateRotateHint();
    if (game && !running) { try { renderer.render(game, view); } catch { /* */ } }
  });
}
if (window.ResizeObserver) new ResizeObserver(onResize).observe(stage);
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => { onResize(); setTimeout(onResize, 350); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

// ---------------- Boot ----------------
function drawMenuBackground() {
  const bg = $('#menu-bg');
  if (!bg || !MAPS[0]) return;
  try { renderer.drawThumbnail(MAPS[0], bg); bg.classList.add('ready'); } catch (e) { console.warn('menu bg', e); }
}

async function boot() {
  try {
    const v = await import('./version.js');
    const b = String(v.BUILD || '');
    version = (!b || b.startsWith('__')) ? 'dev' : b.slice(0, 7);
  } catch { version = 'dev'; }

  syncViewportHeight();
  renderer.resize();
  applyAudio();
  initScreens({
    maps: MAPS,
    renderer,
    audio: { play: sfx },
    startLevel,
    applyAudio,
    version,
    onScreen: () => {},
  });
  initRotateHint();
  drawMenuBackground();
  hud.show(false);
  showMainMenu();
  music('menu');
  document.body.classList.add('booted');

  try {
    const pwa = await import('./pwa.js');
    pwa.initPWA({
      isInGame: () => inPlay(),
      onUpdateAvailable: (apply) => showUpdateBanner(apply),
    });
  } catch (e) { console.warn('PWA init skipped', e); }
}

boot();

// Debug handle (handy for testing from devtools; harmless in production).
window.__rubezh = { get game() { return game; }, view, renderer, startLevel, exitToMenu, TOWERS };
