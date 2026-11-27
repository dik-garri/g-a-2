// Core simulation for «Рубеж обороны». No DOM access: runs in the browser and under Node.
// See CONTRACT.md for the public API, events and entity shapes.

import {
  BASE_HP, START_CREDITS, SELL_REFUND, AUTO_WAVE_DELAY, FIRST_WAVE_AUTO_DELAY,
  EARLY_CALL_BONUS, SLOT_HIT_RADIUS, AIRSTRIKE, PERKS,
} from '../config.js';
import { TOWERS } from '../data/towers.js';
import { ENEMIES } from '../data/enemies.js';
import { generateEndlessWave } from '../data/endless.js';
import { Emitter } from './emitter.js';
import { Route, turnToward } from './path.js';

const MAX_STEP = 1 / 60;          // simulation substep (s)
const MAX_FRAME_DT = 0.1;         // clamp of real frame time (s)
const MAX_EFFECTS = 250;
const BARREL_LEN = 24;            // muzzle offset from tower center (world px)
const BARREL_TURN_RATE = 14;      // exponential barrel turn rate (1/s)

const BULLET_SPEED = 1400;
const MISSILE_SPEED = 520;
const MISSILE_TURN_RATE = 9;      // rad/s steering at launch; grows with missile age
const MISSILE_MAX_LIFE = 4;       // s
const MISSILE_TRAIL_LEN = 10;
const MISSILE_TRAIL_EVERY = 0.025; // s between trail samples
const SHELL_FLIGHT = 0.7;         // s
const BOSS_SUMMON_SPACING = 18;   // dist gap between summoned units (behind the boss)

const COLOR_CRIT = '#ff6a3d';
const COLOR_BONUS = '#ffd45a';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

/** Effective damage after armor: effective = dmg * (1 - armor * (1 - pierce)). */
export function effectiveDamage(dmg, armor, pierce) {
  return dmg * (1 - armor * (1 - pierce));
}

export class Game {
  /**
   * @param {{map:object, mode?:'campaign'|'endless', perks?:object, autoWave?:boolean, rng?:() => number}} opts
   *   rng is optional (tests); defaults to Math.random.
   */
  constructor({ map, mode = 'campaign', perks = {}, autoWave = false, rng = Math.random }) {
    this._events = new Emitter();
    this._rng = rng;

    this.map = map;
    this.mode = mode;
    this.perks = {
      startCredits: perks.startCredits | 0,
      baseHp: perks.baseHp | 0,
      reward: perks.reward | 0,
      upgradeDiscount: perks.upgradeDiscount | 0,
    };

    // Routes
    this.groundRoute = new Route(map.path);
    const airPts = map.airPath && map.airPath.length >= 2
      ? map.airPath
      : [map.path[0], map.path[map.path.length - 1]];
    this.airRoute = new Route(airPts);
    this.pathLength = this.groundRoute.length;
    this.basePos = { x: this.groundRoute.end[0], y: this.groundRoute.end[1] };

    // Economy
    const baseCredits = map.startCredits ?? START_CREDITS;
    const creditMult = 1 + PERKS.startCredits.perLevel * this.perks.startCredits;
    this.credits = Math.floor((baseCredits * creditMult) / 5) * 5;
    this.maxHp = BASE_HP + PERKS.baseHp.perLevel * this.perks.baseHp;
    this.hp = this.maxHp;
    this._rewardMult = 1 + PERKS.reward.perLevel * this.perks.reward;
    this._upgradeMult = 1 - PERKS.upgradeDiscount.perLevel * this.perks.upgradeDiscount;

    // Flow
    this.wave = 0;
    this.totalWaves = mode === 'endless' ? Infinity : (map.waves ? map.waves.length : 10);
    this.phase = 'build';
    this.paused = false;
    this.speed = 1;
    this.autoWave = !!autoWave;
    this.autoTimer = this.autoWave ? FIRST_WAVE_AUTO_DELAY : 0;
    this.time = 0;

    // Entities
    this.enemies = [];
    this.towers = new Array(map.slots.length).fill(null);
    this.projectiles = [];
    this.effects = [];
    this.shake = 0;

    this.airstrike = { cooldown: 0, ready: true, maxCooldown: AIRSTRIKE.cooldown };
    this._pendingStrikes = [];

    this.stats = { kills: 0, bossesKilled: 0, creditsEarned: 0, timeSurvived: 0, leaks: 0 };

    this._activeWaves = [];   // { wave, early, groups:[{type,remaining,interval,timer,hpMult}], alive, spawning }
    this._nextId = 1;
    this._ended = false;      // victory/defeat emitted
    this._targets = [];       // scratch array for target selection
    this._pt = { x: 0, y: 0 }; // scratch point
  }

  // ───────────────────────────── events ─────────────────────────────

  on(event, cb) { return this._events.on(event, cb); }
  off(event, cb) { this._events.off(event, cb); }
  _emit(event, payload) { this._events.emit(event, payload); }

  // ───────────────────────────── derived state ─────────────────────────────

  get canCallWave() {
    if (this.phase === 'won' || this.phase === 'lost') return false;
    if (this.wave >= this.totalWaves) return false;
    if (this.phase === 'build') return true;
    for (const w of this._activeWaves) if (w.spawning) return false;
    return true;
  }

  get earlyBonusAvailable() {
    return this.wave > 0 && this.canCallWave && (this.enemies.length > 0 || this.autoTimer > 0);
  }

  stars() {
    if (this.hp <= 0) return 0;
    if (this.hp >= this.maxHp) return 3;
    if (this.hp >= this.maxHp * 0.5) return 2;
    return 1;
  }

  // ───────────────────────────── controls ─────────────────────────────

  setSpeed(s) {
    this.speed = s === 2 || s === 3 ? s : 1;
  }

  setPaused(p) {
    this.paused = !!p;
  }

  togglePause() {
    this.paused = !this.paused;
  }

  setAutoWave(on) {
    this.autoWave = !!on;
    if (!this.autoWave) {
      this.autoTimer = 0;
    } else if (this.phase === 'build' && this.autoTimer <= 0 && this.wave < this.totalWaves) {
      this.autoTimer = this.wave === 0 ? FIRST_WAVE_AUTO_DELAY : AUTO_WAVE_DELAY;
    }
  }

  /** Starts the next wave (manual call, early call or auto). Returns false if not allowed. */
  startNextWave() {
    if (!this.canCallWave) return false;
    const early = this.earlyBonusAvailable;
    this.wave += 1;
    const def = this._waveDef(this.wave);
    const groups = (def && def.groups ? def.groups : []).filter((g) => ENEMIES[g.type] && g.count > 0)
      .map((g) => ({
        type: g.type,
        remaining: g.count,
        interval: Math.max(0.05, g.interval ?? 1),
        timer: Math.max(0, g.delay ?? 0),
        hpMult: g.hpMult ?? 1,
      }));
    const rec = { wave: this.wave, early, groups, alive: 0, spawning: groups.length > 0 };
    this._activeWaves.push(rec);
    this.phase = 'wave';
    this.autoTimer = 0;
    const boss = groups.some((g) => ENEMIES[g.type].boss);
    this._emit('wave_start', { wave: this.wave, early, boss });
    return true;
  }

  _waveDef(n) {
    if (this.mode === 'endless') return generateEndlessWave(n);
    return this.map.waves ? this.map.waves[n - 1] : null;
  }

  // ───────────────────────────── economy ─────────────────────────────

  canAfford(cost) {
    return cost != null && this.credits >= cost;
  }

  _addCredits(amount, earned) {
    if (!amount) return;
    this.credits += amount;
    if (earned) this.stats.creditsEarned += amount;
    this._emit('credits', { credits: this.credits });
  }

  _spend(cost) {
    if (!this.canAfford(cost)) {
      this._emit('error', { reason: 'no_credits' });
      return false;
    }
    this.credits -= cost;
    this._emit('credits', { credits: this.credits });
    return true;
  }

  _canBuildNow() {
    return this.phase !== 'won' && this.phase !== 'lost';
  }

  buildTower(slot, typeId) {
    const def = TOWERS[typeId];
    if (!def || !this._validSlot(slot) || this.towers[slot] || !this._canBuildNow()) return false;
    if (!this._spend(def.cost)) return false;
    const [x, y] = this.map.slots[slot];
    const tower = {
      slot, type: typeId, level: 1, x, y,
      angle: -Math.PI / 2, recoil: 0, cooldown: 0, totalSpent: def.cost, kills: 0,
      def, stats: def.levels[0],
    };
    this.towers[slot] = tower;
    this._addEffect('build', x, y, 0.6);
    this._emit('tower_built', { slot, type: typeId });
    return true;
  }

  upgradeCost(slot) {
    const t = this._validSlot(slot) ? this.towers[slot] : null;
    if (!t || t.level >= t.def.levels.length) return null;
    return Math.round(t.def.levels[t.level].upgradeCost * this._upgradeMult);
  }

  upgradeTower(slot) {
    const cost = this.upgradeCost(slot);
    if (cost == null || !this._canBuildNow()) return false;
    if (!this._spend(cost)) return false;
    const t = this.towers[slot];
    t.level += 1;
    t.stats = t.def.levels[t.level - 1];
    t.totalSpent += cost;
    this._addEffect('upgrade', t.x, t.y, 0.8);
    this._emit('tower_upgraded', { slot, type: t.type, level: t.level });
    return true;
  }

  sellValue(slot) {
    const t = this._validSlot(slot) ? this.towers[slot] : null;
    return t ? Math.floor(t.totalSpent * SELL_REFUND) : 0;
  }

  sellTower(slot) {
    const t = this._validSlot(slot) ? this.towers[slot] : null;
    if (!t || !this._canBuildNow()) return 0;
    const refund = this.sellValue(slot);
    this.towers[slot] = null;
    this._addCredits(refund, false);
    this._addEffect('smoke', t.x, t.y, 0.9);
    this._emit('tower_sold', { slot, type: t.type, refund });
    return refund;
  }

  towerStats(slot) {
    const t = this._validSlot(slot) ? this.towers[slot] : null;
    if (!t) return null;
    const s = t.stats;
    const out = { def: t.def, level: t.level, dmg: s.dmg, rate: s.rate, range: s.range, pierce: s.pierce };
    for (const k of ['splash', 'slow', 'multi', 'crit', 'stun']) if (s[k] != null) out[k] = s[k];
    return out;
  }

  _validSlot(slot) {
    return Number.isInteger(slot) && slot >= 0 && slot < this.towers.length;
  }

  slotAt(wx, wy) {
    let best = -1;
    let bestD = SLOT_HIT_RADIUS * SLOT_HIT_RADIUS;
    const slots = this.map.slots;
    for (let i = 0; i < slots.length; i++) {
      const d = dist2(wx, wy, slots[i][0], slots[i][1]);
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // ───────────────────────────── airstrike ─────────────────────────────

  useAirstrike(wx, wy) {
    if (!this.airstrike.ready || !this._canBuildNow()) return false;
    this.airstrike.ready = false;
    this.airstrike.cooldown = this.airstrike.maxCooldown;
    this._pendingStrikes.push({ x: wx, y: wy, t: AIRSTRIKE.delay });
    this._addEffect('airstrike', wx, wy, AIRSTRIKE.delay + 0.6, { radius: AIRSTRIKE.radius });
    return true;
  }

  _updateAirstrike(dt) {
    const a = this.airstrike;
    if (!a.ready) {
      a.cooldown = Math.max(0, a.cooldown - dt);
      if (a.cooldown <= 0) a.ready = true;
    }
    for (let i = this._pendingStrikes.length - 1; i >= 0; i--) {
      const s = this._pendingStrikes[i];
      s.t -= dt;
      if (s.t > 0) continue;
      this._pendingStrikes.splice(i, 1);
      const r2 = AIRSTRIKE.radius * AIRSTRIKE.radius;
      for (const e of this.enemies) {
        if (e.dead || (e.air && !AIRSTRIKE.hitsAir)) continue;
        if (dist2(e.x, e.y, s.x, s.y) <= r2) this._damage(e, AIRSTRIKE.damage, 0.5, null);
      }
      this._addEffect('explosion', s.x, s.y, 0.9, { radius: AIRSTRIKE.radius });
      this._addEffect('smoke', s.x, s.y, 2.0);
      this._addShake(16);
      this._emit('explosion', { x: s.x, y: s.y, big: true });
      this._emit('airstrike', { x: s.x, y: s.y });
    }
  }

  // ───────────────────────────── main loop ─────────────────────────────

  update(realDt) {
    let dt = Number(realDt);
    if (!(dt > 0)) return;
    if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT;

    if (this.paused || this.phase === 'won' || this.phase === 'lost') {
      // No simulation, but let visual effects finish.
      this._ageEffects(dt);
      return;
    }

    const total = dt * this.speed;
    const steps = Math.max(1, Math.ceil(total / MAX_STEP - 1e-9));
    const h = total / steps;
    for (let i = 0; i < steps; i++) {
      this._step(h);
      if (this.phase === 'won' || this.phase === 'lost') break;
    }
  }

  _step(dt) {
    this.time += dt;
    if (this.wave > 0 && (this.phase === 'wave' || this.phase === 'build')) this.stats.timeSurvived += dt;

    this._updateAutoTimer(dt);
    this._updateSpawns(dt);
    this._updateEnemies(dt);
    if (this.phase === 'lost') return;
    this._updateAirstrike(dt);
    this._updateTowers(dt);
    this._updateProjectiles(dt);
    this._ageEffects(dt);
    this._removeDeadEnemies();
    this._updateWaves();
  }

  _updateAutoTimer(dt) {
    if (!this.autoWave || this.phase !== 'build' || this.autoTimer <= 0) return;
    this.autoTimer -= dt;
    if (this.autoTimer <= 0) {
      this.autoTimer = 0;
      this.startNextWave();
    }
  }

  // ───────────────────────────── waves & spawning ─────────────────────────────

  _updateSpawns(dt) {
    for (const w of this._activeWaves) {
      if (!w.spawning) continue;
      let pending = false;
      for (const g of w.groups) {
        if (g.remaining <= 0) continue;
        g.timer -= dt;
        while (g.remaining > 0 && g.timer <= 0) {
          this._spawnEnemy(g.type, w, g.hpMult, 0);
          g.remaining -= 1;
          g.timer += g.interval;
        }
        if (g.remaining > 0) pending = true;
      }
      w.spawning = pending;
    }
  }

  _spawnEnemy(type, waveRec, hpMult, startDist) {
    const def = ENEMIES[type];
    const route = def.air ? this.airRoute : this.groundRoute;
    const maxHp = Math.max(1, Math.round(def.hp * hpMult));
    const e = {
      id: this._nextId++,
      type,
      x: 0, y: 0, angle: 0,
      hp: maxHp, maxHp,
      dist: clamp(startDist, 0, route.length),
      air: !!def.air,
      radius: def.radius,
      slowTimer: 0, slowFactor: 1, stunTimer: 0,
      hitFlash: 0, anim: 0,
      boss: !!def.boss,
      phase: 1,
      dead: false,
      // internal
      def, route, hpMult,
      progress: 0,
      wave: waveRec,
      early: waveRec ? waveRec.early : false,
      summonTimer: def.boss ? def.summonEvery : 0,
      leaked: false,
    };
    e.angle = route.sample(e.dist, e);
    e.progress = route.length > 0 ? e.dist / route.length : 1;
    this.enemies.push(e);
    if (waveRec) waveRec.alive += 1;
    this._emit('enemy_spawn', { enemy: e });
    if (e.boss) this._emit('boss_spawn', { enemy: e });
    return e;
  }

  /** Finishes waves whose spawns are done and whose units are all gone; updates phase. */
  _updateWaves() {
    if (this.phase !== 'wave') return;
    for (let i = 0; i < this._activeWaves.length; i++) {
      const w = this._activeWaves[i];
      if (w.spawning || w.alive > 0) continue;
      this._activeWaves.splice(i--, 1);
      const bonus = 20 + 5 * w.wave;
      this._addCredits(bonus, true);
      this._addEffect('text', this.basePos.x, this.basePos.y - 40, 1.6, { text: `+${bonus}`, color: COLOR_BONUS });
      this._emit('wave_end', { wave: w.wave, bonus });
    }
    if (this._activeWaves.length > 0) return;

    if (this.wave >= this.totalWaves && this.enemies.length === 0 && this.hp > 0) {
      this.phase = 'won';
      if (!this._ended) {
        this._ended = true;
        this._emit('victory', { stars: this.stars(), stats: { ...this.stats } });
      }
      return;
    }
    this.phase = 'build';
    if (this.autoWave && this.wave < this.totalWaves) this.autoTimer = AUTO_WAVE_DELAY;
  }

  // ───────────────────────────── enemies ─────────────────────────────

  _enemySpeed(e) {
    if (e.stunTimer > 0) return 0;
    const phaseMult = e.phase === 2 ? e.def.phase2Speed || 1 : 1;
    return e.def.speed * phaseMult * e.slowFactor;
  }

  _updateEnemies(dt) {
    const enemies = this.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;
      e.anim += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowTimer = 0;
          e.slowFactor = 1;
        }
      }

      e.dist += this._enemySpeed(e) * dt;
      if (e.dist >= e.route.length) {
        this._leak(e);
        if (this.phase === 'lost') return;
        continue;
      }
      const heading = e.route.sample(e.dist, e);
      e.angle = turnToward(e.angle, heading, 10, dt);
      e.progress = e.dist / e.route.length;

      if (e.boss) this._updateBoss(e, dt);
    }
  }

  _updateBoss(e, dt) {
    const def = e.def;
    if (e.phase === 1 && e.hp < e.maxHp * (def.phase2At ?? 0.5)) {
      e.phase = 2;
      this._addEffect('text', e.x, e.y - 40, 1.4, { text: 'ЯРОСТЬ!', color: COLOR_CRIT });
      this._addShake(6);
    }
    if (def.summonEvery > 0 && def.summonType && ENEMIES[def.summonType]) {
      e.summonTimer -= dt;
      if (e.summonTimer <= 0) {
        e.summonTimer += def.summonEvery;
        for (let k = 0; k < (def.summonCount || 0); k++) {
          const d = e.dist - BOSS_SUMMON_SPACING * (k + 1);
          // Summoned units always walk the ground route, starting right behind the boss.
          this._spawnEnemy(def.summonType, e.wave, e.hpMult, Math.max(0, d));
        }
        this._addEffect('smoke', e.x, e.y, 0.8);
      }
    }
  }

  _leak(e) {
    e.dead = true;
    e.leaked = true;
    const dmg = e.def.baseDamage || 1;
    this.hp = Math.max(0, this.hp - dmg);
    this.stats.leaks += 1;
    this._addEffect('baseHit', this.basePos.x, this.basePos.y, 0.7);
    this._addShake(e.boss ? 18 : 8);
    this._emit('base_damaged', { damage: dmg, hp: this.hp });
    this._emit('hp', { hp: this.hp, maxHp: this.maxHp });
    if (this.hp <= 0 && this.phase !== 'lost') {
      this.phase = 'lost';
      this.autoTimer = 0;
      if (!this._ended) {
        this._ended = true;
        this._emit('defeat', { stats: { ...this.stats } });
      }
    }
  }

  _removeDeadEnemies() {
    const arr = this.enemies;
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const e = arr[i];
      if (e.dead) {
        if (e.wave) e.wave.alive -= 1;
      } else {
        arr[j++] = e;
      }
    }
    arr.length = j;
  }

  // ───────────────────────────── damage ─────────────────────────────

  /**
   * Applies a hit to an enemy. opts: { slow, stun, crit } (tower level stats subset).
   * Returns true if the enemy died from this hit.
   */
  _damage(e, dmg, pierce, tower, opts) {
    if (e.dead) return false;
    let amount = dmg;
    if (opts && opts.crit && this._rng() < opts.crit.chance) {
      amount *= opts.crit.mult;
      this._addEffect('text', e.x, e.y - e.radius - 10, 0.9, { text: 'КРИТ!', color: COLOR_CRIT });
    }
    amount = effectiveDamage(amount, e.def.armor || 0, pierce);
    e.hp -= amount;
    e.hitFlash = 1;

    if (opts && opts.slow) this._applySlow(e, opts.slow.factor, opts.slow.duration);
    if (opts && opts.stun && this._rng() < opts.stun.chance) {
      e.stunTimer = Math.max(e.stunTimer, opts.stun.duration);
    }

    if (e.hp <= 0) {
      this._kill(e, tower);
      return true;
    }
    return false;
  }

  /** Strongest slow wins; timer is refreshed to the longer of remaining/new duration. */
  _applySlow(e, factor, duration) {
    if (e.slowTimer <= 0) {
      e.slowFactor = factor;
      e.slowTimer = duration;
    } else {
      e.slowFactor = Math.min(e.slowFactor, factor);
      e.slowTimer = Math.max(e.slowTimer, duration);
    }
  }

  _kill(e, tower) {
    e.hp = 0;
    e.dead = true;
    const reward = Math.round(e.def.reward * this._rewardMult * (e.early ? 1 + EARLY_CALL_BONUS : 1));
    this.stats.kills += 1;
    if (tower) tower.kills += 1;
    this._addCredits(reward, true);
    this._addEffect('death', e.x, e.y, e.air || e.def.armor >= 0.4 ? 1.2 : 0.8, { enemyType: e.type, angle: e.angle });
    this._addEffect('coin', e.x, e.y - e.radius, 0.9, { amount: reward });
    this._emit('enemy_killed', { enemy: e, reward });
    if (e.boss) {
      this.stats.bossesKilled += 1;
      this._addEffect('explosion', e.x, e.y, 1.0, { radius: 90 });
      this._addShake(14);
      this._emit('explosion', { x: e.x, y: e.y, big: true });
      this._emit('boss_killed', { enemy: e });
    }
  }

  /** Ground-only splash with linear falloff from 100% at center to 50% at the edge. */
  _splash(x, y, radius, dmg, pierce, tower, opts) {
    const r2 = radius * radius;
    for (const e of this.enemies) {
      if (e.dead || e.air) continue;
      const d2 = dist2(e.x, e.y, x, y);
      if (d2 > r2) continue;
      const falloff = 1 - 0.5 * (Math.sqrt(d2) / radius);
      this._damage(e, dmg * falloff, pierce, tower, opts);
    }
  }

  // ───────────────────────────── towers ─────────────────────────────

  _canTarget(tower, e) {
    if (e.dead) return false;
    return e.air ? tower.def.targetsAir : tower.def.targetsGround;
  }

  /**
   * Fills this._targets with up to n targets for the tower, best first.
   * 'first' → furthest along its route; 'strongest' → max hp (tie → first); 'area' → all in range.
   */
  _selectTargets(tower, n) {
    const out = this._targets;
    out.length = 0;
    const r2 = tower.stats.range * tower.stats.range;
    for (const e of this.enemies) {
      if (!this._canTarget(tower, e)) continue;
      if (dist2(e.x, e.y, tower.x, tower.y) > r2) continue;
      out.push(e);
    }
    const mode = tower.def.targeting;
    if (mode === 'area') return out;
    if (out.length > 1) {
      if (mode === 'strongest') out.sort((a, b) => (b.hp - a.hp) || (b.progress - a.progress));
      else out.sort((a, b) => b.progress - a.progress);
    }
    if (out.length > n) out.length = n;
    return out;
  }

  _updateTowers(dt) {
    for (const t of this.towers) {
      if (!t) continue;
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 6);
      t.cooldown -= dt;

      const multi = t.def.targeting === 'area' ? Infinity : t.stats.multi || 1;
      const targets = this._selectTargets(t, multi);
      const primary = targets[0];

      if (primary && t.def.targeting !== 'area') {
        const want = Math.atan2(primary.y - t.y, primary.x - t.x);
        t.angle = turnToward(t.angle, want, BARREL_TURN_RATE, dt);
      }

      if (t.cooldown > 0) continue;
      if (!primary) {
        t.cooldown = 0; // idle towers don't bank shots
        continue;
      }
      t.cooldown += 1 / t.stats.rate;
      if (t.cooldown < 0) t.cooldown = 0;
      this._fire(t, targets);
    }
  }

  _fire(t, targets) {
    t.recoil = 1;
    const s = t.stats;
    const attack = t.def.attack;
    this._emit('shot', { type: t.type });

    if (attack === 'pulse') {
      this._addEffect('pulse', t.x, t.y, 0.5, { radius: s.range });
      for (const e of targets) this._damage(e, s.dmg, s.pierce, t, s);
      return;
    }

    for (const e of targets) {
      const aim = Math.atan2(e.y - t.y, e.x - t.x);
      const mx = t.x + Math.cos(aim) * BARREL_LEN;
      const my = t.y + Math.sin(aim) * BARREL_LEN;
      this._addEffect('muzzle', mx, my, attack === 'bullet' ? 0.07 : 0.14, { angle: aim, tower: t.type });

      if (attack === 'bullet') {
        this.projectiles.push({ kind: 'bullet', x: mx, y: my, angle: aim, target: e, tower: t, dmg: s.dmg, pierce: s.pierce, opts: s });
      } else if (attack === 'missile') {
        this.projectiles.push({
          kind: 'missile', x: mx, y: my, angle: aim, target: e, tower: t, dmg: s.dmg, pierce: s.pierce, opts: s,
          age: 0, trailTimer: 0, trail: [[mx, my]],
        });
      } else if (attack === 'shell') {
        const p = this._predictPosition(e, SHELL_FLIGHT);
        this.projectiles.push({
          kind: 'shell', x: mx, y: my, angle: Math.atan2(p.y - my, p.x - mx),
          sx: mx, sy: my, tx: p.x, ty: p.y, t: 0, tower: t, dmg: s.dmg, pierce: s.pierce, splash: s.splash || 0, opts: s,
        });
      } else if (attack === 'instant') {
        this._addEffect('beam', mx, my, 0.18, { x2: e.x, y2: e.y });
        this._addEffect('hit', e.x, e.y, 0.25);
        this._damage(e, s.dmg, s.pierce, t, s);
      }
    }
  }

  /** Where the enemy will be in `time` seconds if it keeps its current speed (along its route). */
  _predictPosition(e, time) {
    const d = Math.min(e.route.length, e.dist + this._enemySpeed(e) * time);
    const pt = { x: 0, y: 0 };
    e.route.sample(d, pt);
    return pt;
  }

  // ───────────────────────────── projectiles ─────────────────────────────

  _updateProjectiles(dt) {
    const arr = this.projectiles;
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      let alive;
      if (p.kind === 'bullet') alive = this._stepBullet(p, dt);
      else if (p.kind === 'missile') alive = this._stepMissile(p, dt);
      else alive = this._stepShell(p, dt);
      if (alive) arr[j++] = p;
    }
    arr.length = j;
  }

  /** Bullets fly straight at the target's current position; vanish if it dies. */
  _stepBullet(p, dt) {
    const e = p.target;
    if (!e || e.dead) return false;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    const step = BULLET_SPEED * dt;
    if (d <= step + e.radius * 0.5) {
      this._addEffect('hit', e.x, e.y, 0.18);
      this._damage(e, p.dmg, p.pierce, p.tower, p.opts);
      return false;
    }
    p.angle = Math.atan2(dy, dx);
    p.x += (dx / d) * step;
    p.y += (dy / d) * step;
    return true;
  }

  /** Ballistic shell: lerp from (sx,sy) to (tx,ty) over SHELL_FLIGHT, splash on landing. */
  _stepShell(p, dt) {
    p.t += dt / SHELL_FLIGHT;
    if (p.t >= 1) {
      p.t = 1;
      p.x = p.tx;
      p.y = p.ty;
      this._splash(p.tx, p.ty, p.splash, p.dmg, p.pierce, p.tower, p.opts);
      this._addEffect('explosion', p.tx, p.ty, 0.6, { radius: p.splash });
      this._addEffect('smoke', p.tx, p.ty, 1.2);
      this._addShake(2.5);
      this._emit('explosion', { x: p.tx, y: p.ty, big: false });
      return false;
    }
    p.x = p.sx + (p.tx - p.sx) * p.t;
    p.y = p.sy + (p.ty - p.sy) * p.t;
    return true;
  }

  /** Homing missile with limited turn rate; retargets nearest valid enemy if its target dies. */
  _stepMissile(p, dt) {
    p.age += dt;
    if (!p.target || p.target.dead) p.target = this._nearestTarget(p.tower, p.x, p.y);
    const e = p.target;

    if (e) {
      const want = Math.atan2(e.y - p.y, e.x - p.x);
      // Turn rate ramps up with age so missiles never orbit a target.
      const turn = MISSILE_TURN_RATE * (1 + p.age * 4) * dt;
      let diff = want - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += clamp(diff, -turn, turn);
    }

    const step = MISSILE_SPEED * dt;
    p.x += Math.cos(p.angle) * step;
    p.y += Math.sin(p.angle) * step;

    p.trailTimer += dt;
    if (p.trailTimer >= MISSILE_TRAIL_EVERY) {
      p.trailTimer = 0;
      if (p.trail.length >= MISSILE_TRAIL_LEN) {
        const pt = p.trail.shift(); // recycle the oldest point
        pt[0] = p.x;
        pt[1] = p.y;
        p.trail.push(pt);
      } else {
        p.trail.push([p.x, p.y]);
      }
    }

    if (e && dist2(p.x, p.y, e.x, e.y) <= (e.radius + 6) * (e.radius + 6)) {
      this._damage(e, p.dmg, p.pierce, p.tower, p.opts);
      this._missileBlast(p);
      return false;
    }
    if (p.age >= MISSILE_MAX_LIFE || (!e && p.age > 1.2)) {
      this._missileBlast(p);
      return false;
    }
    return true;
  }

  _missileBlast(p) {
    this._addEffect('explosion', p.x, p.y, 0.45, { radius: 26 });
    this._emit('explosion', { x: p.x, y: p.y, big: false });
  }

  _nearestTarget(tower, x, y) {
    let best = null;
    let bestD = Infinity;
    const maxR = tower.stats.range * 1.5;
    const maxR2 = maxR * maxR;
    for (const e of this.enemies) {
      if (!this._canTarget(tower, e)) continue;
      if (dist2(e.x, e.y, tower.x, tower.y) > maxR2) continue;
      const d = dist2(e.x, e.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // ───────────────────────────── effects ─────────────────────────────

  _addEffect(kind, x, y, life, extra) {
    if (this.effects.length >= MAX_EFFECTS) this.effects.shift();
    const fx = { kind, x, y, t: 0, life };
    if (extra) Object.assign(fx, extra);
    this.effects.push(fx);
    return fx;
  }

  _addShake(amount) {
    this.shake = Math.min(24, this.shake + amount);
  }

  _ageEffects(dt) {
    const arr = this.effects;
    let j = 0;
    for (let i = 0; i < arr.length; i++) {
      const fx = arr[i];
      fx.t += dt;
      if (fx.t < fx.life) arr[j++] = fx;
    }
    arr.length = j;
    if (this.shake > 0) {
      this.shake *= Math.exp(-dt * 8);
      if (this.shake < 0.05) this.shake = 0;
    }
  }
}
