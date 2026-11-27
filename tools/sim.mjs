#!/usr/bin/env node
// Headless balance / smoke simulation.  Usage: node tools/sim.mjs [--verbose]
// Runs a greedy bot on every campaign map, a do-nothing bot on map 1 (must lose),
// and a greedy bot in endless mode. Exits with code 1 on exceptions or failed checks.

import { Game, effectiveDamage } from '../js/engine/game.js';
import { TOWERS } from '../js/data/towers.js';
import { generateEndlessWave, endlessTier } from '../js/data/endless.js';

const DT = 1 / 30;
const SPEED = 3;
const MAX_GAME_TIME = 60 * 60; // safety cap (game seconds)
const VERBOSE = process.argv.includes('--verbose');

// ─────────────── maps: real ones if present, else a temporary test map ───────────────

const TEST_MAP = {
  id: 'sim_test',
  name: 'Тестовая карта',
  subtitle: 'sim',
  theme: 'grass',
  path: [[-40, 450], [300, 450], [300, 200], [700, 200], [700, 700], [1100, 700], [1100, 350], [1450, 350]],
  slots: [[200, 360], [400, 300], [600, 300], [400, 120], [800, 450], [600, 600], [900, 620], [1000, 450],
    [1200, 500], [1200, 260], [1350, 450], [200, 540]],
  decor: [],
  startCredits: 300,
  waves: Array.from({ length: 10 }, (_, i) => {
    const n = i + 1;
    const groups = [{ type: 'infantry', count: 6 + n * 2, interval: 1.2, delay: 0 }];
    if (n >= 2) groups.push({ type: 'fast', count: 1 + n, interval: 1.5, delay: 5 });
    if (n >= 4) groups.push({ type: 'heli', count: n - 2, interval: 2.5, delay: 8 });
    if (n >= 6) groups.push({ type: 'heavy', count: n - 4, interval: 4, delay: 10 });
    if (n === 10) groups.push({ type: 'boss', count: 1, interval: 1, delay: 12 });
    return { groups };
  }),
};

async function loadMaps() {
  try {
    const mod = await import('../js/data/maps.js');
    if (Array.isArray(mod.MAPS) && mod.MAPS.length) return { maps: mod.MAPS, real: true };
  } catch (err) {
    if (err.code !== 'ERR_MODULE_NOT_FOUND') console.warn('maps.js failed to load:', err.message);
  }
  return { maps: [TEST_MAP], real: false };
}

// ─────────────── bots ───────────────

const BUILD_ORDER = ['mg', 'artillery', 'mg', 'emp', 'missile', 'sniper', 'artillery', 'mg', 'missile', 'sniper', 'emp', 'artillery'];

/** Points sampled every 20px along a route. */
function sampleRoute(route) {
  const out = [];
  const pt = { x: 0, y: 0 };
  for (let d = 0; d <= route.length; d += 20) {
    route.sample(d, pt);
    out.push([pt.x, pt.y]);
  }
  return out;
}

/**
 * Slot ranking: for ground-only towers by ground-path coverage within ~170px;
 * for anti-air capable towers the air route counts double (helis fly their own shortcut).
 */
function rankSlots(game, antiAir) {
  const ground = sampleRoute(game.groundRoute);
  const air = sampleRoute(game.airRoute);
  const R2 = 170 * 170;
  const near = (pts, x, y) => pts.filter(([sx, sy]) => (sx - x) ** 2 + (sy - y) ** 2 <= R2).length;
  return game.map.slots
    .map(([x, y], i) => ({ i, score: near(ground, x, y) + (antiAir ? 2 * near(air, x, y) : 0) }))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.i);
}

function makeGreedyBot(game) {
  const order = rankSlots(game, false);
  const orderAA = rankSlots(game, true);
  let buildIdx = 0;
  let thinkTimer = 0;
  return (dt) => {
    thinkTimer -= dt;
    if (thinkTimer > 0) return;
    thinkTimer = 0.5;

    // Build until there are a few more towers than the wave number, then mix in upgrades.
    const built = game.towers.filter(Boolean).length;
    const nextType = BUILD_ORDER[buildIdx % BUILD_ORDER.length];
    const preferred = TOWERS[nextType].targetsAir ? orderAA : order;
    const freeSlot = preferred.find((i) => !game.towers[i]);
    const wantTowers = Math.min(order.length, 3 + game.wave);
    if (freeSlot !== undefined && built < wantTowers && game.canAfford(TOWERS[nextType].cost)) {
      if (game.buildTower(freeSlot, nextType)) buildIdx++;
    } else {
      // Cheapest available upgrade.
      let best = -1;
      let bestCost = Infinity;
      game.towers.forEach((t, i) => {
        const c = game.upgradeCost(i);
        if (t && c != null && c < bestCost) { bestCost = c; best = i; }
      });
      const reserve = freeSlot !== undefined && built < wantTowers ? TOWERS[nextType].cost : 0;
      if (best >= 0 && game.credits >= bestCost + reserve) game.upgradeTower(best);
    }

    // Airstrike on the most advanced cluster when ready.
    if (game.airstrike.ready && game.enemies.length >= 6) {
      const lead = game.enemies.filter((e) => !e.air).sort((a, b) => b.dist - a.dist)[0];
      if (lead) game.useAirstrike(lead.x, lead.y);
    }

    if (game.phase === 'build' && game.canCallWave) game.startNextWave();
  };
}

function makeIdleBot(game) {
  return () => {
    if (game.phase === 'build' && game.canCallWave) game.startNextWave();
  };
}

// ─────────────── runner ───────────────

function runGame({ map, mode = 'campaign', bot, maxWave = Infinity, label }) {
  const game = new Game({ map, mode, perks: {}, autoWave: false });
  game.setSpeed(SPEED);
  const counts = {};
  const track = (ev) => game.on(ev, () => { counts[ev] = (counts[ev] || 0) + 1; });
  ['wave_start', 'wave_end', 'enemy_killed', 'base_damaged', 'boss_spawn', 'boss_killed', 'victory', 'defeat',
    'shot', 'explosion', 'error', 'tower_built', 'tower_upgraded'].forEach(track);
  // Leaks per enemy type: wrap the internal leak handler (sim-only instrumentation).
  const leakTypes = {};
  const origLeak = game._leak.bind(game);
  game._leak = (e) => { const k = `w${game.wave}:${e.type}`; leakTypes[k] = (leakTypes[k] || 0) + 1; origLeak(e); };
  let maxEnemies = 0;
  let maxEffects = 0;
  let creditEventsOk = true;
  game.on('credits', ({ credits }) => { if (credits !== game.credits || credits < 0) creditEventsOk = false; });
  if (VERBOSE) game.on('wave_end', ({ wave }) => console.log(`  [${label}] wave ${wave} cleared hp=${game.hp} cr=${game.credits}`));

  const think = bot(game);
  let realTime = 0;
  while (game.phase !== 'won' && game.phase !== 'lost' && game.time < MAX_GAME_TIME) {
    if (mode === 'endless' && game.wave >= maxWave && game.phase === 'build') break;
    think(DT * SPEED);
    game.update(DT);
    realTime += DT;
    maxEnemies = Math.max(maxEnemies, game.enemies.length);
    maxEffects = Math.max(maxEffects, game.effects.length);
  }
  return {
    game, counts, leakTypes, maxEnemies, maxEffects, creditEventsOk,
    result: game.phase === 'won' ? 'WON' : game.phase === 'lost' ? 'LOST' : `STOP(${game.phase})`,
  };
}

function fmt(label, r) {
  const g = r.game;
  const towers = g.towers.filter(Boolean).map((t) => `${t.type}${t.level}`).join(',');
  return `${label.padEnd(28)} ${r.result.padEnd(6)} hp=${String(g.hp).padStart(2)}/${g.maxHp} wave=${String(g.wave).padStart(2)}/${g.totalWaves}`
    + ` credits=${String(g.credits).padStart(5)} kills=${String(g.stats.kills).padStart(4)} leaks=${String(g.stats.leaks).padStart(3)}`
    + ` stars=${g.phase === 'won' ? g.stars() : '-'} time=${g.stats.timeSurvived.toFixed(0)}s maxEnemies=${r.maxEnemies} maxFx=${r.maxEffects}`
    + `\n${''.padEnd(29)}towers=[${towers}]`
    + (Object.keys(r.leakTypes).length ? `\n${''.padEnd(29)}leaks=${JSON.stringify(r.leakTypes)}` : '');
}

// ─────────────── unit-ish checks ───────────────

function selfChecks(map) {
  const fails = [];
  const check = (cond, msg) => { if (!cond) fails.push(msg); };

  // Economy & perks
  const g = new Game({ map, perks: { startCredits: 3, baseHp: 2, reward: 0, upgradeDiscount: 3 } });
  const base = map.startCredits ?? 300;
  check(g.credits === Math.floor((base * 1.15) / 5) * 5, `start credits with perk: ${g.credits}`);
  check(g.maxHp === 22 && g.hp === 22, 'maxHp with perk');
  check(g.buildTower(0, 'mg'), 'build mg');
  check(!g.buildTower(0, 'mg'), 'cannot build on occupied slot');
  check(g.upgradeCost(0) === Math.round(70 * 0.85), `upgrade discount: ${g.upgradeCost(0)}`);
  const before = g.credits;
  g.upgradeTower(0);
  check(g.towers[0].level === 2 && g.towers[0].totalSpent === 80 + 60, 'upgrade spent');
  check(g.sellValue(0) === Math.floor(140 * 0.7), 'sell value');
  check(g.sellTower(0) === 98 && g.credits === before - 60 + 98, 'sell refund');
  let err = null;
  g.on('error', (e) => { err = e.reason; });
  g.credits = 10;
  check(!g.buildTower(1, 'sniper') && err === 'no_credits', 'no_credits error');
  check(g.slotAt(map.slots[2][0] + 10, map.slots[2][1] - 10) === 2, 'slotAt');
  check(g.slotAt(-500, -500) === -1, 'slotAt miss');

  // Wave flow, early call and auto
  const a = new Game({ map, autoWave: true });
  check(a.autoTimer === 15 && a.canCallWave && a.earlyBonusAvailable, 'auto first-wave timer');
  let early = null;
  a.on('wave_start', (e) => { early = e.early; });
  for (let i = 0; i < 16 * 30; i++) a.update(1 / 30);
  check(a.wave === 1 && early === false && a.phase === 'wave', `auto start wave 1 (wave=${a.wave})`);
  a.setAutoWave(false);
  check(a.autoTimer === 0, 'auto off clears timer');

  const b = new Game({ map });
  check(!b.earlyBonusAvailable, 'no early bonus at very start (manual)');
  b.startNextWave();
  check(!b.canCallWave, 'cannot call while spawning');
  // Fast-forward until wave 1 finished spawning, then call wave 2 early.
  let t = 0;
  while (!b.canCallWave && t < 300) { b.update(0.1); t += 0.1; }
  if (b.enemies.length > 0) {
    check(b.earlyBonusAvailable, 'early bonus while enemies alive');
    b.on('wave_start', (e) => { early = e.early; });
    b.startNextWave();
    check(early === true && b.wave === 2, 'early call');
  }

  // Damage formula: 100 dmg vs armor 0.5 with pierce 0.4 → 100 * (1 - 0.5*0.6) = 70
  check(Math.abs(effectiveDamage(100, 0.5, 0.4) - 70) < 1e-9, 'effectiveDamage');
  return fails;
}

// ─────────────── main ───────────────

const { maps, real } = await loadMaps();
console.log(real ? `Using real MAPS (${maps.length})` : 'js/data/maps.js not found → using TEMPORARY test map');
console.log(`dt=${DT.toFixed(4)} speed=x${SPEED}\n`);

let failed = false;
try {
  const fails = selfChecks(maps[0]);
  if (fails.length) {
    failed = true;
    console.log('SELF-CHECK FAILURES:\n  ' + fails.join('\n  '));
  } else {
    console.log('Self-checks: OK\n');
  }

  console.log('── Greedy bot, campaign ──');
  maps.forEach((map, i) => {
    const r = runGame({ map, bot: makeGreedyBot, label: `${i + 1}. ${map.id}` });
    console.log(fmt(`${i + 1}. ${map.id}`, r));
    if (!r.creditEventsOk) { failed = true; console.log('   !! credits event mismatch'); }
    if (r.result.startsWith('STOP')) { failed = true; console.log('   !! game did not finish'); }
  });

  console.log('\n── Do-nothing bot, map 1 (must LOSE) ──');
  const idle = runGame({ map: maps[0], bot: makeIdleBot, label: 'idle' });
  console.log(fmt(`idle ${maps[0].id}`, idle));
  if (idle.result !== 'LOST') { failed = true; console.log('   !! idle bot did not lose'); }

  console.log('\n── Greedy bot, endless (map 1) ──');
  const endless = runGame({ map: maps[0], mode: 'endless', bot: makeGreedyBot, label: 'endless' });
  console.log(fmt(`endless ${maps[0].id}`, endless) + `  tier=${endlessTier(endless.game.wave)}`);

  console.log('\nEndless wave samples:');
  for (const n of [1, 5, 10, 20, 30]) {
    const w = generateEndlessWave(n);
    console.log(`  #${n} ${endlessTier(n)}: ` + w.groups.map((g) => `${g.type}x${g.count}@${g.interval}s+${g.delay}`).join(' ') + ` hp x${w.groups[0].hpMult}`);
  }
} catch (err) {
  failed = true;
  console.error('EXCEPTION:', err);
}

process.exit(failed ? 1 : 0);
