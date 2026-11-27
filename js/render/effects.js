// Effect drawing. Effects are engine-owned { kind, x, y, t, life, ...extra }; we only read them.
// Two passes: 'ground' (decals under units) and 'top' (everything else).
import { AIRSTRIKE } from '../config.js';
import { TAU, clamp, easeOut, hash, rng } from './util.js';
import {
  fireballSprite, smokeSprite, scorchSprite, muzzleSprite, glowSprite, jetSprite,
} from './units.js';

const MUZZLE_SIZE = { mg: 0.75, artillery: 1.6, missile: 1.15, sniper: 1.2, emp: 0 };
const DEATH_SIZE = { infantry: 26, fast: 50, heavy: 66, heli: 60, boss: 120 };

/** Draw effects belonging to `pass` ('ground' | 'top'). r = Renderer. */
export function drawEffects(r, effects, pass) {
  if (!effects || !effects.length) return;
  for (let i = 0; i < effects.length; i++) {
    const e = effects[i];
    if (!e) continue;
    const life = e.life > 0 ? e.life : 0.5;
    const p = clamp((e.t || 0) / life, 0, 1);
    const fn = pass === 'ground' ? GROUND[e.kind] : TOP[e.kind];
    if (fn) fn(r, e, p, life);
  }
  r.ctx.globalAlpha = 1;
}

const fadeTail = (p, from = 0.6) => (p < from ? 1 : (1 - p) / (1 - from));

const GROUND = {
  death(r, e, p) {
    const ctx = r.ctx;
    const type = e.enemyType || 'infantry';
    const size = DEATH_SIZE[type] || 30;
    const a = fadeTail(p, 0.65);
    ctx.globalAlpha = a * (type === 'infantry' ? 0.6 : 0.9);
    r.img(scorchSprite(r.sprites, type !== 'infantry'), e.x, e.y, e.angle || 0, size / 64);
    if (type !== 'infantry') {
      const R = rng(hash(e.x, e.y, type));
      ctx.globalAlpha = a;
      r.world();
      ctx.fillStyle = '#1a1512';
      const n = type === 'boss' ? 12 : 6;
      for (let i = 0; i < n; i++) {
        const ang = R() * TAU, d = size * 0.15 + R() * size * 0.45 * Math.min(1, p * 6);
        const s = 2 + R() * (type === 'boss' ? 6 : 4);
        ctx.fillRect(e.x + Math.cos(ang) * d - s / 2, e.y + Math.sin(ang) * d - s / 2, s, s * 0.7);
      }
      // smouldering embers first half
      if (p < 0.5) {
        ctx.fillStyle = '#ff8a3a';
        for (let i = 0; i < 3; i++) {
          const ang = R() * TAU, d = R() * size * 0.25;
          ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin((e.t || 0) * 20 + i * 2));
          ctx.fillRect(e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d, 2.2, 2.2);
        }
      }
    } else {
      // dropped helmet
      ctx.globalAlpha = a;
      r.world();
      ctx.beginPath(); ctx.arc(e.x + 4, e.y - 2, 3.2, 0, TAU); ctx.fillStyle = '#3a120e'; ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  airstrike(r, e, p, life) {
    const ctx = r.ctx;
    const delay = e.delay != null ? e.delay : Math.max(0.1, life - 0.6);
    const t = e.t || 0;
    if (t >= delay) {
      // big scorch after impact
      ctx.globalAlpha = 0.7;
      r.img(scorchSprite(r.sprites, true), e.x, e.y, 0, ((e.radius || AIRSTRIKE.radius) * 1.6) / 64);
      ctx.globalAlpha = 1;
      return;
    }
    const R = e.radius || AIRSTRIKE.radius;
    const k = t / delay;
    r.world();
    const blink = 0.5 + 0.5 * Math.sin(t * 18);
    ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU);
    ctx.fillStyle = `rgba(220,40,30,${0.1 + 0.12 * blink})`;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,70,50,0.95)';
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -t * 60;
    ctx.stroke();
    ctx.setLineDash([]);
    // closing inner ring = countdown
    ctx.beginPath(); ctx.arc(e.x, e.y, R * (1 - k) + 4, 0, TAU);
    ctx.strokeStyle = 'rgba(255,200,80,0.9)'; ctx.lineWidth = 2; ctx.stroke();
    crosshair(ctx, e.x, e.y, R * 0.35, 'rgba(255,70,50,0.95)');
  },
};

function crosshair(ctx, x, y, s, col) {
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.3, y); ctx.moveTo(x + s * 0.3, y); ctx.lineTo(x + s, y);
  ctx.moveTo(x, y - s); ctx.lineTo(x, y - s * 0.3); ctx.moveTo(x, y + s * 0.3); ctx.lineTo(x, y + s);
  ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 2;
  ctx.stroke();
}

function floatText(r, e, p, text, color, size) {
  const ctx = r.ctx;
  r.world();
  const y = e.y - 8 - 34 * easeOut(p);
  const pop = p < 0.12 ? 0.7 + (p / 0.12) * 0.3 : 1;
  ctx.globalAlpha = fadeTail(p, 0.55);
  ctx.font = `800 ${Math.round(size * pop)}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10,12,6,0.9)';
  ctx.strokeText(text, e.x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, e.x, y);
  ctx.globalAlpha = 1;
}

const TOP = {
  muzzle(r, e, p) {
    const tt = typeof e.tower === 'string' ? e.tower : (e.tower && e.tower.type) || 'mg';
    const k = MUZZLE_SIZE[tt] != null ? MUZZLE_SIZE[tt] : 1;
    if (!k) return;
    const a = e.angle || 0;
    r.ctx.globalAlpha = 1 - p;
    r.img(muzzleSprite(r.sprites), e.x + Math.cos(a) * 6 * k, e.y + Math.sin(a) * 6 * k, a, k * (1 + 0.4 * p));
    if (tt === 'artillery' && p < 0.6) {
      r.ctx.globalAlpha = (1 - p) * 0.5;
      r.img(smokeSprite(r.sprites, false), e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14, 0, 0.5 + p);
    }
    r.ctx.globalAlpha = 1;
  },

  explosion(r, e, p) {
    const ctx = r.ctx;
    const R = e.radius || 40;
    const q = easeOut(p);
    // smoke puffs (behind fireball)
    const Rn = rng(hash(e.x, e.y, R));
    ctx.globalAlpha = (1 - p) * 0.55;
    for (let i = 0; i < 4; i++) {
      const ang = Rn() * TAU, d = R * 0.35 * q;
      r.img(smokeSprite(r.sprites, true), e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d - 10 * p, 0, (R * (0.6 + 0.9 * q)) / 32 * 0.55);
    }
    // fireball
    ctx.globalAlpha = fadeTail(p, 0.35);
    r.img(fireballSprite(r.sprites), e.x, e.y, 0, (R * 2 * (0.35 + 0.8 * q)) / 64);
    // shock ring
    r.world();
    ctx.globalAlpha = (1 - p) * 0.7;
    ctx.beginPath(); ctx.arc(e.x, e.y, R * (0.5 + 0.8 * q), 0, TAU);
    ctx.strokeStyle = 'rgba(255,230,180,0.9)';
    ctx.lineWidth = Math.max(1, R * 0.12 * (1 - p));
    ctx.stroke();
    // debris sparks
    if (p < 0.5) {
      ctx.globalAlpha = 1 - p * 2;
      ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const ang = Rn() * TAU, d0 = R * (0.3 + q), d1 = d0 + 6 + Rn() * 8;
        ctx.moveTo(e.x + Math.cos(ang) * d0, e.y + Math.sin(ang) * d0);
        ctx.lineTo(e.x + Math.cos(ang) * d1, e.y + Math.sin(ang) * d1);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },

  hit(r, e, p) {
    const ctx = r.ctx;
    r.world();
    const Rn = rng(hash(e.x, e.y));
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = Rn() * TAU, d0 = 2 + 6 * p, d1 = d0 + 4 + Rn() * 5 * (1 - p);
      ctx.moveTo(e.x + Math.cos(a) * d0, e.y + Math.sin(a) * d0);
      ctx.lineTo(e.x + Math.cos(a) * d1, e.y + Math.sin(a) * d1);
    }
    ctx.stroke();
    if (p < 0.4) {
      ctx.globalAlpha = 1 - p / 0.4;
      ctx.beginPath(); ctx.arc(e.x, e.y, 3.5, 0, TAU); ctx.fillStyle = '#fff6d0'; ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  text(r, e, p) {
    floatText(r, e, p, String(e.text != null ? e.text : ''), e.color || '#ffffff', 17);
  },

  coin(r, e, p) {
    floatText(r, e, p, `+${e.amount != null ? e.amount : ''}`, '#ffd34d', 15);
  },

  pulse(r, e, p) {
    const ctx = r.ctx;
    const R = e.radius || 140;
    const q = easeOut(p);
    r.world();
    ctx.beginPath(); ctx.arc(e.x, e.y, R * q, 0, TAU);
    ctx.fillStyle = `rgba(90,208,240,${0.16 * (1 - p)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(150,235,255,${0.9 * (1 - p)})`;
    ctx.lineWidth = 2 + 6 * (1 - p);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(e.x, e.y, R * q * 0.7, 0, TAU);
    ctx.strokeStyle = `rgba(90,208,240,${0.5 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  },

  beam(r, e, p) {
    const ctx = r.ctx;
    r.world();
    const x2 = e.x2 != null ? e.x2 : e.x, y2 = e.y2 != null ? e.y2 : e.y;
    ctx.lineCap = 'round';
    ctx.globalAlpha = (1 - p) * 0.45;
    ctx.strokeStyle = '#ffd88a';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#fffbe8';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x2, y2, 5 * (1 - p) + 2, 0, TAU); ctx.fillStyle = '#fff1c0'; ctx.fill();
    ctx.globalAlpha = 1;
  },

  smoke(r, e, p) {
    r.ctx.globalAlpha = 0.55 * (1 - p);
    r.img(smokeSprite(r.sprites, false), e.x, e.y - 14 * p, 0, (14 + 26 * p) / 32);
    r.ctx.globalAlpha = 1;
  },

  airstrike(r, e, p, life) {
    const ctx = r.ctx;
    const delay = e.delay != null ? e.delay : Math.max(0.1, life - 0.6);
    const t = e.t || 0;
    const R = e.radius || AIRSTRIKE.radius;
    // jet pass: crosses target slightly before impact
    const speed = 1500;
    const dx = 0.94, dy = -0.34;
    const s = (t - delay * 0.85) * speed;
    if (Math.abs(s) < 1100) {
      const jx = e.x + dx * s, jy = e.y + dy * s;
      const ang = Math.atan2(dy, dx);
      const jet = jetSprite(r.sprites);
      ctx.globalAlpha = 0.35;
      r.img(r.sprites.tint(jet, '#000'), jx + 40, jy + 70, ang, 1.7);
      ctx.globalAlpha = 1;
      r.img(jet, jx, jy, ang, 1.25);
    }
    if (t < delay) return;
    const q = clamp((t - delay) / Math.max(0.1, life - delay), 0, 1);
    ctx.globalAlpha = (1 - q) * 0.8;
    r.img(glowSprite(r.sprites, 'white', 'rgba(255,250,220,A)'), e.x, e.y, 0, (R * 2.6 * (0.6 + 0.6 * q)) / 64);
    const Rn = rng(hash(e.x, e.y, 'as'));
    for (let i = 0; i < 6; i++) {
      const ang = Rn() * TAU, d = Rn() * R * 0.75;
      const stagger = i * 0.07;
      const qq = clamp((q - stagger) / (1 - stagger), 0, 1);
      if (qq <= 0) continue;
      ctx.globalAlpha = fadeTail(qq, 0.4);
      r.img(fireballSprite(r.sprites), e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d, 0, (R * 0.9 * (0.4 + 0.8 * easeOut(qq))) / 64);
    }
    ctx.globalAlpha = 1;
  },

  build(r, e, p) {
    const ctx = r.ctx;
    const q = easeOut(p);
    ctx.globalAlpha = 0.6 * (1 - p);
    const sp = smokeSprite(r.sprites, false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.3;
      const d = 16 + 26 * q;
      r.img(sp, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0, (10 + 12 * q) / 32);
    }
    r.world();
    ctx.globalAlpha = 1 - p;
    ctx.beginPath(); ctx.arc(e.x, e.y, 20 + 30 * q, 0, TAU);
    ctx.strokeStyle = '#e8d8a8'; ctx.lineWidth = 3 * (1 - p) + 0.5; ctx.stroke();
    ctx.globalAlpha = 1;
  },

  upgrade(r, e, p) {
    const ctx = r.ctx;
    r.world();
    const Rn = rng(hash(e.x, e.y, 'up'));
    // sparkles
    for (let i = 0; i < 8; i++) {
      const a = Rn() * TAU, d = 10 + Rn() * 26 + 10 * p;
      const x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d - 26 * p;
      const tw = 0.5 + 0.5 * Math.sin((e.t || 0) * 22 + i * 1.7);
      ctx.globalAlpha = (1 - p) * tw;
      sparkle(ctx, x, y, 3 + Rn() * 3, '#ffe27a');
    }
    // rising chevrons
    ctx.globalAlpha = fadeTail(p, 0.5);
    ctx.strokeStyle = 'rgba(10,12,6,0.9)'; ctx.lineWidth = 6;
    const y0 = e.y - 18 - 30 * easeOut(p);
    const draw = () => {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const y = y0 + i * 6;
        ctx.moveTo(e.x - 9, y + 4); ctx.lineTo(e.x, y - 3); ctx.lineTo(e.x + 9, y + 4);
      }
      ctx.stroke();
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    draw();
    ctx.strokeStyle = '#f2c640'; ctx.lineWidth = 3;
    draw();
    ctx.globalAlpha = 1;
  },

  baseHit(r, e, p) {
    const ctx = r.ctx;
    r.world();
    ctx.globalAlpha = 1 - p;
    ctx.beginPath(); ctx.arc(e.x, e.y, 40 + 60 * easeOut(p), 0, TAU);
    ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 5 * (1 - p) + 1; ctx.stroke();
    ctx.globalAlpha = 1;
  },
};

function sparkle(ctx, x, y, s, col) {
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.3, y - s * 0.3); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.3, y + s * 0.3);
  ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.3, y + s * 0.3); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.3, y - s * 0.3);
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
}

export { sparkle, crosshair };
