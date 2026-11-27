// Renderer — draws the game world onto a canvas. Read-only view of engine state.
// API (see CONTRACT.md): constructor(canvas), resize(), setMap(map), render(game, view),
//                        screenToWorld(cx, cy), worldToScreen(x, y), drawThumbnail(map, canvas)
import { WORLD_W, WORLD_H, SLOT_RADIUS, AIRSTRIKE } from '../config.js';
import { TOWERS } from '../data/towers.js';
import { ENEMIES } from '../data/enemies.js';
import { SpriteCache } from './sprites.js';
import { buildStaticLayer, hqInfo } from './terrain.js';
import { getTheme } from './themes.js';
import { TAU, clamp, lerp, makeCanvas } from './util.js';
import {
  towerBase, towerTurret, enemySprite, glowSprite, smokeSprite, missileSprite, ENEMY_SPRITE,
} from './units.js';
import { drawEffects, sparkle, crosshair } from './effects.js';

const MAX_DPR = 2;
const MAX_PIXELS = 2560 * 1440; // cap backing store for big screens
const RECOIL = { mg: 3, artillery: 8, missile: 4, emp: 0, sniper: 5 };
// display upscale per enemy type — keeps small units readable on phones
const VIS = { infantry: 1.35, fast: 1.15, heavy: 1.1, heli: 1.1, boss: 1.05 };
const HB_GOOD = '#6fd04a', HB_MID = '#f0c030', HB_LOW = '#e8402a';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    this.sprites = new SpriteCache();
    this.map = null;
    this.staticLayer = null;
    this.staticScale = 0;
    this.scale = 1;   // device px per world px
    this.ox = 0; this.oy = 0;   // world origin in device px
    this.bx = 0; this.by = 0;   // origin incl. shake
    this.dpr = 1;
    this.letterbox = '#1d2415';
    this.pattern = null;
    this.vignette = null;
    this._air = [];
    this._ground = [];
    this.resize();
  }

  // -------------------------------------------------------------------------------------------
  // Layout

  resize() {
    const c = this.canvas;
    const cw = c.clientWidth || c.width || WORLD_W;
    const ch = c.clientHeight || c.height || WORLD_H;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    if (cw * ch * dpr * dpr > MAX_PIXELS) dpr = Math.max(1, Math.sqrt(MAX_PIXELS / (cw * ch)));
    this.dpr = dpr;
    const W = Math.max(1, Math.round(cw * dpr));
    const H = Math.max(1, Math.round(ch * dpr));
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    const s = Math.min(W / WORLD_W, H / WORLD_H);
    this.scale = s;
    this.ox = Math.round((W - WORLD_W * s) / 2);
    this.oy = Math.round((H - WORLD_H * s) / 2);
    this.sprites.setScale(s);
    this.vignette = null;
    if (this.map && Math.abs(this.staticScale - s) > 1e-4) this._buildStatic();
  }

  setMap(map) {
    this.map = map || null;
    if (!map) { this.staticLayer = null; return; }
    const th = getTheme(map.theme);
    this.letterbox = th.letterbox || '#1d2415';
    this.pattern = makeLetterboxPattern(this.ctx, this.letterbox);
    this._buildStatic();
  }

  _buildStatic() {
    this.staticLayer = buildStaticLayer(this.map, this.scale);
    this.staticScale = this.scale;
    this.hq = this.map.path && this.map.path.length > 1 ? hqInfo(this.map) : null;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const kx = this.canvas.width / (rect.width || 1), ky = this.canvas.height / (rect.height || 1);
    return {
      x: ((clientX - rect.left) * kx - this.ox) / this.scale,
      y: ((clientY - rect.top) * ky - this.oy) / this.scale,
    };
  }

  worldToScreen(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    const kx = (rect.width || 1) / this.canvas.width, ky = (rect.height || 1) / this.canvas.height;
    return {
      x: rect.left + (this.ox + x * this.scale) * kx,
      y: rect.top + (this.oy + y * this.scale) * ky,
    };
  }

  drawThumbnail(map, canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const s = Math.min(w / WORLD_W, h / WORLD_H);
    const layer = buildStaticLayer(map, s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = getTheme(map.theme).letterbox || '#1d2415';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(layer, Math.round((w - layer.width) / 2), Math.round((h - layer.height) / 2));
  }

  // -------------------------------------------------------------------------------------------
  // Transform helpers (used by effects.js too)

  /** World transform (with shake). */
  world() {
    const s = this.scale;
    this.ctx.setTransform(s, 0, 0, s, this.bx, this.by);
  }

  /** Draw sprite centred at world (x,y), rotated by a, uniformly scaled by k. */
  img(sp, x, y, a, k = 1) {
    const s = this.scale;
    const c = a ? Math.cos(a) * s : s, sn = a ? Math.sin(a) * s : 0;
    this.ctx.setTransform(c, sn, -sn, c, this.bx + x * s, this.by + y * s);
    const w = sp.w * k, h = sp.h * k;
    this.ctx.drawImage(sp.c, -w / 2, -h / 2, w, h);
  }

  // -------------------------------------------------------------------------------------------
  // Frame

  render(game, view) {
    const ctx = this.ctx;
    view = view || {};
    if (game && game.map && game.map !== this.map) this.setMap(game.map);
    const now = performance.now() / 1000;
    const t = game ? game.time || 0 : now;

    // shake
    const sh = game && game.shake > 0.05 ? Math.min(game.shake, 30) : 0;
    const sx = sh ? (Math.random() * 2 - 1) * sh * this.scale : 0;
    const sy = sh ? (Math.random() * 2 - 1) * sh * this.scale : 0;
    this.bx = this.ox + sx;
    this.by = this.oy + sy;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = this.pattern || this.letterbox;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.staticLayer) ctx.drawImage(this.staticLayer, Math.round(this.bx), Math.round(this.by));
    if (!game) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const effects = game.effects || [];
    let baseHit = 0;
    for (let i = 0; i < effects.length; i++) {
      const e = effects[i];
      if (e && e.kind === 'baseHit') baseHit = Math.max(baseHit, 1 - clamp(e.t / (e.life || 0.5), 0, 1));
    }

    this._drawHQOverlay(game, t, now, baseHit);
    drawEffects(this, effects, 'ground');
    this._drawSelection(game, view, now);

    // split enemies
    const air = this._air, ground = this._ground;
    air.length = 0; ground.length = 0;
    const enemies = game.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.dead) continue;
      (e.air ? air : ground).push(e);
    }
    for (let i = 0; i < air.length; i++) this._drawHeliShadow(air[i]);
    for (let i = 0; i < ground.length; i++) this._drawEnemy(ground[i], t);

    const towers = game.towers || [];
    for (let i = 0; i < towers.length; i++) if (towers[i]) this._drawTower(towers[i], t);

    for (let i = 0; i < air.length; i++) this._drawEnemy(air[i], t);

    this._drawHealthBars(ground, air);
    this._drawProjectiles(game.projectiles || []);
    drawEffects(this, effects, 'top');
    this._drawRanges(game, view, now);
    this._drawAirstrikeAim(view, now);

    if (baseHit > 0) this._drawVignette(baseHit);
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------------------------
  // HQ

  _drawHQOverlay(game, t, now, hit) {
    const hq = this.hq;
    if (!hq) return;
    const ctx = this.ctx;
    // waving flag
    this.world();
    const fx = hq.x - 30, fy = hq.y - 30;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(fx + 3, fy + 4, 3, 0, TAU); ctx.fill();
    const L = 26, H = 14;
    ctx.beginPath();
    ctx.moveTo(fx, fy - H / 2);
    for (let i = 1; i <= 4; i++) {
      const u = i / 4;
      ctx.lineTo(fx + L * u, fy - H / 2 + Math.sin(now * 6 - u * 4) * 3 * u);
    }
    for (let i = 4; i >= 0; i--) {
      const u = i / 4;
      ctx.lineTo(fx + L * u, fy + H / 2 + Math.sin(now * 6 - u * 4) * 3 * u);
    }
    ctx.closePath();
    ctx.fillStyle = '#4d6b2e'; ctx.fill();
    ctx.strokeStyle = '#1b2512'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#f2c640';
    ctx.beginPath(); ctx.arc(fx + 12, fy + Math.sin(now * 6 - 2) * 1.5, 3.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, TAU); ctx.fillStyle = '#d8d6cc'; ctx.fill();
    ctx.strokeStyle = '#2a2a24'; ctx.lineWidth = 1.2; ctx.stroke();

    // damage smoke when HQ is hurt
    const hpk = game.maxHp ? game.hp / game.maxHp : 1;
    if (hpk < 0.6 && game.phase !== 'won') {
      const sp = smokeSprite(this.sprites, true);
      const n = hpk < 0.3 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const ph = (now * 0.5 + i / n) % 1;
        ctx.globalAlpha = 0.55 * (1 - ph);
        this.img(sp, hq.x + 14 - i * 9 + ph * 16, hq.y - 6 - ph * 50, 0, (12 + ph * 26) / 32);
      }
      ctx.globalAlpha = 1;
    }
    if (hit > 0) {
      ctx.globalAlpha = hit * 0.55;
      this.img(glowSprite(this.sprites, 'red', 'rgba(255,40,30,A)'), hq.x, hq.y, 0, 200 / 64);
      ctx.globalAlpha = 1;
    }
  }

  _drawVignette(k) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    if (!this.vignette) {
      const v = makeCanvas(256, 256);
      const vc = v.getContext('2d');
      const g = vc.createRadialGradient(128, 128, 70, 128, 128, 182);
      g.addColorStop(0, 'rgba(220,20,10,0)');
      g.addColorStop(1, 'rgba(220,20,10,0.85)');
      vc.fillStyle = g;
      vc.fillRect(0, 0, 256, 256);
      this.vignette = v;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.55 * k;
    ctx.drawImage(this.vignette, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------------------------
  // Selection / ranges / aim

  _slotPos(game, i) {
    const s = game.map && game.map.slots && game.map.slots[i];
    return s ? { x: s[0], y: s[1] } : null;
  }

  _drawSelection(game, view, now) {
    if (view.selectedSlot == null || view.selectedSlot < 0) return;
    const p = this._slotPos(game, view.selectedSlot);
    if (!p) return;
    const ctx = this.ctx;
    this.world();
    const pulse = 0.5 + 0.5 * Math.sin(now * 6);
    const r = SLOT_RADIUS + 5 + pulse * 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 3, 0, TAU);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.strokeStyle = `rgba(255,216,74,${0.75 + 0.25 * pulse})`; ctx.lineWidth = 3.5; ctx.stroke();
    // rotating ticks
    ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = now * 1.5 + (i * TAU) / 4;
      ctx.moveTo(p.x + Math.cos(a) * (r + 4), p.y + Math.sin(a) * (r + 4));
      ctx.lineTo(p.x + Math.cos(a) * (r + 11), p.y + Math.sin(a) * (r + 11));
    }
    ctx.stroke();
  }

  _rangeCircle(x, y, R, now, color) {
    const ctx = this.ctx;
    this.world();
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
    ctx.fillStyle = color === 'ghost' ? 'rgba(255,230,140,0.10)' : 'rgba(110,200,240,0.12)';
    ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -now * 24;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = color === 'ghost' ? 'rgba(255,226,120,0.95)' : 'rgba(170,225,255,0.95)';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }

  _drawRanges(game, view, now) {
    const i = view.selectedSlot;
    if (i == null || i < 0) return;
    const p = this._slotPos(game, i);
    if (!p) return;
    const tower = game.towers && game.towers[i];
    if (view.previewType && TOWERS[view.previewType]) {
      const def = TOWERS[view.previewType];
      // preview: if the slot already holds this tower type → show next level's range (upgrade preview)
      let level = 1;
      if (tower && tower.type === view.previewType) level = Math.min(def.levels.length, tower.level + 1);
      const R = def.levels[level - 1].range;
      this._rangeCircle(p.x, p.y, R, now, 'ghost');
      if (!tower) {
        this.ctx.globalAlpha = 0.6;
        this.img(towerBase(this.sprites, def.id, 1), p.x, p.y, 0);
        this.img(towerTurret(this.sprites, def.id, 1), p.x, p.y, def.id === 'emp' ? now : -Math.PI / 2);
        this.ctx.globalAlpha = 1;
      }
    } else if (tower && TOWERS[tower.type]) {
      const lv = TOWERS[tower.type].levels[clamp((tower.level || 1) - 1, 0, 2)];
      this._rangeCircle(tower.x != null ? tower.x : p.x, tower.y != null ? tower.y : p.y, lv.range, now, 'range');
    }
  }

  _drawAirstrikeAim(view, now) {
    if (!view.airstrikeAim || !view.pointer) return;
    const ctx = this.ctx;
    const { x, y } = view.pointer;
    const R = AIRSTRIKE.radius;
    this.world();
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
    ctx.fillStyle = 'rgba(230,50,40,0.14)'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -now * 40;
    ctx.lineWidth = 3; ctx.strokeStyle = '#ff4a3a'; ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    crosshair(ctx, x, y, R * 0.4, '#ff4a3a');
    ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = '#ff4a3a'; ctx.fill();
  }

  // -------------------------------------------------------------------------------------------
  // Towers

  _drawTower(tw, t) {
    const type = TOWERS[tw.type] ? tw.type : 'mg';
    const level = clamp(tw.level || 1, 1, 3);
    const x = tw.x, y = tw.y;
    const ctx = this.ctx;
    this.img(towerBase(this.sprites, type, level), x, y, 0);

    if (type === 'emp') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4 + x);
      ctx.globalAlpha = 0.25 + 0.3 * pulse + (tw.recoil || 0) * 0.4;
      this.img(glowSprite(this.sprites, 'blue', 'rgba(90,208,240,A)'), x, y, 0, (44 + level * 6 + pulse * 6) / 64);
      ctx.globalAlpha = 1;
    }

    const a = type === 'emp' ? t * (0.8 + level * 0.3) : tw.angle || 0;
    const back = (tw.recoil || 0) * (RECOIL[type] || 0);
    this.img(towerTurret(this.sprites, type, level), x - Math.cos(a) * back, y - Math.sin(a) * back, a);

    if (level >= 3) {
      // little rotating radar on the base corner
      const rx = x + 19, ry = y - 19;
      this.world();
      ctx.beginPath(); ctx.arc(rx + 1, ry + 1.5, 5.5, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      ctx.beginPath(); ctx.arc(rx, ry, 5, 0, TAU); ctx.fillStyle = '#2a2f28'; ctx.fill();
      ctx.strokeStyle = '#f2c640'; ctx.lineWidth = 1.2; ctx.stroke();
      const ra = t * 3 + x;
      ctx.save();
      ctx.translate(rx, ry); ctx.rotate(ra);
      ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 6, 0, 0, TAU);
      ctx.fillStyle = '#d8d8cc'; ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.arc(rx, ry, 1.3, 0, TAU); ctx.fillStyle = '#7fe0ff'; ctx.fill();
    }
  }

  // -------------------------------------------------------------------------------------------
  // Enemies

  _enemyScale(e) {
    const def = ENEMIES[e.type];
    const v = VIS[e.type] || 1;
    return def && e.radius ? v * clamp(e.radius / def.radius, 0.5, 2.5) : v;
  }

  _drawHeliShadow(e) {
    const type = ENEMY_SPRITE[e.type] ? e.type : 'heli';
    const k = this._enemyScale(e);
    const sp = enemySprite(this.sprites, type, 0);
    const ctx = this.ctx;
    ctx.globalAlpha = 0.28;
    this.img(this.sprites.tint(sp, '#000'), e.x + 18, e.y + 30, e.angle || 0, 0.85 * k);
    this.world();
    ctx.beginPath(); ctx.arc(e.x + 18, e.y + 30, 26 * k, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fill();
    ctx.globalAlpha = 1;
  }

  _drawEnemy(e, t) {
    const type = ENEMY_SPRITE[e.type] ? e.type : 'infantry';
    const d = ENEMY_SPRITE[type];
    const ctx = this.ctx;
    const anim = e.anim || 0;
    const stunned = e.stunTimer > 0;
    const slowed = e.slowTimer > 0 && e.slowFactor < 1;
    const speedK = stunned ? 0 : slowed ? e.slowFactor : 1;
    let frame = 0;
    if (!stunned) {
      if (type === 'infantry') frame = Math.floor(anim * 7 * speedK) % d.frames;
      else if (type === 'fast') frame = Math.floor(anim * 14 * speedK) % d.frames;
      else if (type === 'heavy' || type === 'boss') frame = Math.floor(anim * 9 * speedK) % d.frames;
    }
    let k = this._enemyScale(e);
    const a = e.angle || 0;
    let x = e.x, y = e.y;
    if (type === 'infantry' && !stunned) k *= 1 + 0.05 * Math.abs(Math.sin(anim * 11 * speedK));
    if (type === 'heli') { k *= 1 + 0.025 * Math.sin(anim * 3); y -= 2 * Math.sin(anim * 2); }
    if ((type === 'heavy' || type === 'boss') && !stunned) { x += Math.sin(anim * 40) * 0.3; }
    const sp = enemySprite(this.sprites, type, frame);

    // boss phase 2 glow
    if (e.boss && e.phase === 2) {
      ctx.globalAlpha = 0.45 + 0.25 * Math.sin(t * 8);
      this.img(glowSprite(this.sprites, 'red', 'rgba(255,40,30,A)'), x, y, 0, 150 / 64);
      ctx.globalAlpha = 1;
    }
    // ground shadow
    if (type !== 'heli') {
      ctx.globalAlpha = 0.35;
      this.img(this.sprites.tint(sp, '#000'), x + 3, y + 4, a, k);
      ctx.globalAlpha = 1;
    }
    this.img(sp, x, y, a, k);

    if (e.boss && e.phase === 2) {
      ctx.globalAlpha = 0.18 + 0.14 * Math.sin(t * 8);
      this.img(this.sprites.tint(sp, '#ff2010'), x, y, a, k);
      ctx.globalAlpha = 1;
    }
    if (slowed) {
      ctx.globalAlpha = 0.32;
      this.img(this.sprites.tint(sp, '#4ab8ff'), x, y, a, k);
      ctx.globalAlpha = 1;
    }
    if (e.hitFlash > 0) {
      ctx.globalAlpha = Math.min(1, e.hitFlash) * 0.85;
      this.img(this.sprites.tint(sp, '#ffffff'), x, y, a, k);
      ctx.globalAlpha = 1;
    }

    if (type === 'heli') this._drawRotor(x, y, a, k, anim);

    const r = (e.radius || 12) * (type === 'heli' ? 1 : 1);
    if (slowed) {
      // blue sparks
      this.world();
      ctx.strokeStyle = '#9fe6ff'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const ph = Math.floor(t * 12 + i * 3 + (e.id || 0));
        const ang = (ph * 2.39996) % TAU;
        const px = x + Math.cos(ang) * r * 0.9, py = y + Math.sin(ang) * r * 0.9;
        ctx.moveTo(px, py); ctx.lineTo(px + 3, py - 4); ctx.lineTo(px - 1, py - 5); ctx.lineTo(px + 2, py - 9);
      }
      ctx.stroke();
    }
    if (stunned) {
      this.world();
      const cy = y - r - 6;
      for (let i = 0; i < 3; i++) {
        const ang = t * 5 + (i * TAU) / 3;
        const px = x + Math.cos(ang) * r * 0.7, py = cy + Math.sin(ang) * r * 0.25;
        sparkle(ctx, px, py, 4, '#ffe14a');
      }
    }
  }

  _drawRotor(x, y, a, k, anim) {
    const ctx = this.ctx;
    this.world();
    const R = 31 * k;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
    ctx.fillStyle = 'rgba(30,30,30,0.16)'; ctx.fill();
    ctx.strokeStyle = 'rgba(20,20,20,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    const ra = anim * 28;
    for (let pass = 0; pass < 2; pass++) {
      const off = pass ? -0.22 : 0;
      ctx.strokeStyle = pass ? 'rgba(20,20,20,0.3)' : 'rgba(15,15,15,0.85)';
      ctx.lineWidth = pass ? 4 : 2.6;
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const b = ra + off + (i * Math.PI) / 2;
        ctx.moveTo(x - Math.cos(b) * R, y - Math.sin(b) * R);
        ctx.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R);
      }
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(x, y, 3.5 * k, 0, TAU); ctx.fillStyle = '#1a1a1a'; ctx.fill();
  }

  _drawHealthBars(ground, air) {
    const ctx = this.ctx;
    this.world();
    const bar = (e) => {
      const max = e.maxHp || 1;
      const hp = Math.max(0, e.hp);
      if (!e.boss && hp >= max) return;
      const pct = clamp(hp / max, 0, 1);
      const r = e.radius || 12;
      let w, h, y;
      if (e.boss) { w = 96; h = 8; y = e.y - r - 26; }
      else { w = Math.max(26, r * 2.2); h = 5; y = e.y - r - (e.air ? 22 : 11); }
      const x = e.x - w / 2;
      ctx.fillStyle = 'rgba(10,10,8,0.8)';
      ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
      ctx.fillStyle = e.boss ? (e.phase === 2 ? '#ff5a2a' : '#e8402a') : pct > 0.6 ? HB_GOOD : pct > 0.3 ? HB_MID : HB_LOW;
      ctx.fillRect(x, y, w * pct, h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x, y, w * pct, h * 0.4);
      if (e.boss) {
        ctx.strokeStyle = '#f2c640'; ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 2.5, y - 2.5, w + 5, h + 5);
        // skull-ish marker
        ctx.fillStyle = '#f2c640';
        ctx.beginPath(); ctx.moveTo(x - 12, y + h / 2); ctx.lineTo(x - 6, y - 2); ctx.lineTo(x - 6, y + h + 2); ctx.closePath(); ctx.fill();
      }
    };
    for (let i = 0; i < ground.length; i++) bar(ground[i]);
    for (let i = 0; i < air.length; i++) bar(air[i]);
  }

  // -------------------------------------------------------------------------------------------
  // Projectiles

  _drawProjectiles(list) {
    if (!list.length) return;
    const ctx = this.ctx;
    // bullets: batched tracers
    this.world();
    let any = false;
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.kind !== 'bullet') continue;
      any = true;
      const a = p.angle || 0;
      ctx.moveTo(p.x - Math.cos(a) * 13, p.y - Math.sin(a) * 13);
      ctx.lineTo(p.x, p.y);
    }
    if (any) {
      ctx.strokeStyle = 'rgba(255,200,80,0.35)'; ctx.lineWidth = 4.5; ctx.stroke();
      ctx.strokeStyle = '#fff1a8'; ctx.lineWidth = 2; ctx.stroke();
    }

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.kind === 'shell') this._drawShell(p);
      else if (p.kind === 'missile') this._drawMissile(p);
    }
  }

  _drawShell(p) {
    const ctx = this.ctx;
    const t = clamp(p.t || 0, 0, 1);
    const gx = p.sx != null && p.tx != null ? lerp(p.sx, p.tx, t) : p.x;
    const gy = p.sy != null && p.ty != null ? lerp(p.sy, p.ty, t) : p.y;
    const h = Math.sin(Math.PI * t) * 80;
    this.world();
    const ss = 1 - h / 160;
    ctx.beginPath(); ctx.ellipse(gx, gy, 5.5 * ss, 3.5 * ss, 0, 0, TAU);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
    const r = 4.2 + h / 40;
    const y = gy - h;
    ctx.beginPath(); ctx.arc(gx, y, r + 1.5, 0, TAU); ctx.fillStyle = 'rgba(255,190,90,0.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(gx, y, r, 0, TAU); ctx.fillStyle = '#2e2b24'; ctx.fill();
    ctx.strokeStyle = '#0d0c0a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(gx - r * 0.35, y - r * 0.35, r * 0.35, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
  }

  _drawMissile(p) {
    const ctx = this.ctx;
    const tr = p.trail;
    if (tr && tr.length) {
      const sp = smokeSprite(this.sprites, false);
      const n = tr.length;
      for (let i = 0; i < n; i++) {
        const age = (n - i) / n; // 1 = oldest (assuming trail ordered oldest → newest)
        ctx.globalAlpha = 0.5 * (1 - age) + 0.08;
        this.img(sp, tr[i][0], tr[i][1], 0, (5 + age * 9) / 32);
      }
      ctx.globalAlpha = 1;
    }
    const a = p.angle || 0;
    ctx.globalAlpha = 0.85;
    this.img(glowSprite(this.sprites, 'flame', 'rgba(255,170,60,A)'), p.x - Math.cos(a) * 10, p.y - Math.sin(a) * 10, 0, 16 / 64);
    ctx.globalAlpha = 1;
    this.img(missileSprite(this.sprites), p.x, p.y, a);
  }
}

function makeLetterboxPattern(ctx, color) {
  const c = makeCanvas(24, 24);
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 24, 24);
  g.strokeStyle = 'rgba(255,255,255,0.035)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-6, 30); g.lineTo(30, -6);
  g.moveTo(-18, 18); g.lineTo(18, -18);
  g.moveTo(6, 42); g.lineTo(42, 6);
  g.stroke();
  try { return ctx.createPattern(c, 'repeat'); } catch { return null; }
}
