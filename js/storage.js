// Persistent save (localStorage), robust to corrupted / partial data.
import { PERKS } from './config.js';

const KEY = 'rubezh_save_v1';

function defaults() {
  return {
    progress: {},
    endless: {},
    records: { maxWave: 0, totalKills: 0, maxSurvival: 0, bossesKilled: 0 },
    settings: { music: 0.5, sfx: 0.8, musicOn: true, sfxOn: true, autoWave: false, speed: 1 },
    perks: { startCredits: 0, baseHp: 0, reward: 0, upgradeDiscount: 0 },
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, d, min = -Infinity, max = Infinity) =>
  (typeof v === 'number' && Number.isFinite(v)) ? Math.min(max, Math.max(min, v)) : d;
const bool = (v, d) => (typeof v === 'boolean' ? v : d);

function sanitize(raw) {
  const d = defaults();
  if (!isObj(raw)) return d;

  if (isObj(raw.progress)) {
    for (const [id, p] of Object.entries(raw.progress)) {
      if (!isObj(p)) continue;
      d.progress[id] = {
        completed: bool(p.completed, false),
        stars: Math.round(num(p.stars, 0, 0, 3)),
        bestHp: num(p.bestHp, 0, 0),
      };
    }
  }
  if (isObj(raw.endless)) {
    for (const [id, e] of Object.entries(raw.endless)) {
      if (!isObj(e)) continue;
      d.endless[id] = { bestWave: Math.round(num(e.bestWave, 0, 0)), bestTime: num(e.bestTime, 0, 0) };
    }
  }
  if (isObj(raw.records)) {
    for (const k of Object.keys(d.records)) d.records[k] = num(raw.records[k], 0, 0);
  }
  if (isObj(raw.settings)) {
    const s = raw.settings;
    d.settings.music = num(s.music, d.settings.music, 0, 1);
    d.settings.sfx = num(s.sfx, d.settings.sfx, 0, 1);
    d.settings.musicOn = bool(s.musicOn, true);
    d.settings.sfxOn = bool(s.sfxOn, true);
    d.settings.autoWave = bool(s.autoWave, false);
    d.settings.speed = [1, 2, 3].includes(s.speed) ? s.speed : 1;
  }
  if (isObj(raw.perks)) {
    for (const k of Object.keys(d.perks)) {
      const max = PERKS[k] ? PERKS[k].cost.length : 3;
      d.perks[k] = Math.round(num(raw.perks[k], 0, 0, max));
    }
  }
  return d;
}

let data = load();

function load() {
  try {
    const txt = localStorage.getItem(KEY);
    if (!txt) return defaults();
    return sanitize(JSON.parse(txt));
  } catch {
    return defaults();
  }
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* quota / private mode */ }
}

export function getSave() { return data; }

export function resetProgress() {
  const settings = data.settings;
  data = defaults();
  data.settings = settings; // keep audio/gameplay preferences
  save();
}

// ---- derived helpers ----

export function totalStars() {
  return Object.values(data.progress).reduce((s, p) => s + (p.stars || 0), 0);
}

export function spentStars() {
  let s = 0;
  for (const [k, lvl] of Object.entries(data.perks)) {
    const costs = PERKS[k] ? PERKS[k].cost : [];
    for (let i = 0; i < lvl && i < costs.length; i++) s += costs[i];
  }
  return s;
}

export function availableStars() { return Math.max(0, totalStars() - spentStars()); }

export function isMapUnlocked(maps, i) {
  if (i <= 0) return true;
  const prev = maps[i - 1];
  return !!(prev && data.progress[prev.id] && data.progress[prev.id].completed);
}

export function isEndlessAvailable(maps, i) {
  if (i === 0) return true;
  const m = maps[i];
  return !!(m && data.progress[m.id] && data.progress[m.id].completed);
}

export function recordCampaignWin(mapId, stars, hp) {
  const p = data.progress[mapId] || { completed: false, stars: 0, bestHp: 0 };
  p.completed = true;
  p.stars = Math.max(p.stars || 0, stars | 0);
  p.bestHp = Math.max(p.bestHp || 0, hp | 0);
  data.progress[mapId] = p;
  save();
}

/** Called once per finished/abandoned game. Returns { newBestWave, newBestTime } for endless. */
export function recordGameEnd({ mode, mapId, wave, stats }) {
  const r = data.records;
  const st = stats || {};
  r.totalKills += st.kills | 0;
  r.bossesKilled += st.bossesKilled | 0;
  const res = { newBestWave: false, newBestTime: false };
  if (mode === 'endless') {
    const e = data.endless[mapId] || { bestWave: 0, bestTime: 0 };
    if (wave > e.bestWave) { e.bestWave = wave; res.newBestWave = true; }
    const t = st.timeSurvived || 0;
    if (t > e.bestTime) { e.bestTime = t; res.newBestTime = true; }
    data.endless[mapId] = e;
    r.maxWave = Math.max(r.maxWave, wave | 0);
    r.maxSurvival = Math.max(r.maxSurvival, t);
  }
  save();
  return res;
}

export function buyPerk(key) {
  const perk = PERKS[key];
  if (!perk) return false;
  const lvl = data.perks[key] || 0;
  if (lvl >= perk.cost.length) return false;
  if (availableStars() < perk.cost[lvl]) return false;
  data.perks[key] = lvl + 1;
  save();
  return true;
}

export function resetPerks() {
  for (const k of Object.keys(data.perks)) data.perks[k] = 0;
  save();
}

export function updateSettings(patch) {
  Object.assign(data.settings, patch);
  save();
}
