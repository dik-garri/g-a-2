// Procedural sprites for towers, enemies, projectiles and FX blobs.
// All sprites face +x (angle 0) and are centred on their pivot.
import { TAU, rr, fillRR, circle, poly, ngon, shade } from './util.js';

// Friendly (military green) & enemy (dark red) palettes
const G = { dark: '#25331a', mid: '#4b6530', light: '#6c8a44', hi: '#93b061', steel: '#262923', metal: '#3d423a', metalL: '#666d60' };
const E = { dark: '#4a1410', mid: '#8e2b22', light: '#b44a3b', hi: '#d9705a', metal: '#2a2321', khaki: '#5e4f34' };
const GOLD = '#f2c640';
const ACCENT = { mg: '#8fae5a', artillery: '#c9a65b', missile: '#7fb0d0', emp: '#5ad0f0', sniper: '#c09060' };

export const TOWER_SPRITE = { base: 78, turretW: 108, turretH: 60 };
export const ENEMY_SPRITE = {
  infantry: { w: 32, h: 32, frames: 4 },
  fast: { w: 54, h: 36, frames: 2 },
  heavy: { w: 74, h: 52, frames: 3 },
  heli: { w: 92, h: 52, frames: 1 },
  boss: { w: 116, h: 92, frames: 3 },
};

// ---------------------------------------------------------------------------------------------
// Towers

export function towerBase(cache, type, level) {
  const S = TOWER_SPRITE.base;
  return cache.get(`tb_${type}_${level}`, S, S, (ctx) => drawTowerBase(ctx, type, level));
}

export function towerTurret(cache, type, level) {
  return cache.get(`tt_${type}_${level}`, TOWER_SPRITE.turretW, TOWER_SPRITE.turretH, (ctx) => drawTurret(ctx, type, level));
}

function bolts(ctx, r, n, col, rot = 0) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    circle(ctx, Math.cos(a) * r, Math.sin(a) * r, 1.4, col);
  }
}

function drawTowerBase(ctx, type, L) {
  const acc = ACCENT[type] || G.light;
  // L3 glow halo
  if (L >= 3) {
    const g = ctx.createRadialGradient(0, 0, 18, 0, 0, 37);
    g.addColorStop(0, 'rgba(242,198,64,0.0)');
    g.addColorStop(0.6, 'rgba(242,198,64,0.35)');
    g.addColorStop(1, 'rgba(242,198,64,0)');
    circle(ctx, 0, 0, 37, g);
  }
  // drop shadow
  ctx.save(); ctx.translate(3, 4);
  if (type === 'artillery' || type === 'missile') fillRR(ctx, -26, -26, 52, 52, 9, 'rgba(0,0,0,0.4)');
  else circle(ctx, 0, 0, 27, 'rgba(0,0,0,0.4)');
  ctx.restore();

  switch (type) {
    case 'mg': {
      poly(ctx, ngon(8, 26, Math.PI / 8), G.dark, '#141c0d', 2);
      poly(ctx, ngon(8, 21, Math.PI / 8), G.mid);
      if (L >= 2) {
        // armour ring
        poly(ctx, ngon(8, 26, Math.PI / 8), null, G.metalL, 3);
        bolts(ctx, 23.5, 8, '#9aa08f', 0);
      }
      break;
    }
    case 'artillery': {
      fillRR(ctx, -26, -26, 52, 52, 9, '#5a5a48', '#1f1f17', 2);
      fillRR(ctx, -21, -21, 42, 42, 6, G.dark);
      circle(ctx, 0, 0, 19, G.mid, '#1b2512', 1.5);
      // sandbag corners
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        fillRR(ctx, sx * 22 - 6, sy * 22 - 4, 12, 8, 3, '#b5a06c', '#6b5c38', 1.2);
      }
      if (L >= 2) { circle(ctx, 0, 0, 19, null, G.metalL, 2.5); bolts(ctx, 16.5, 10, '#9aa08f'); }
      break;
    }
    case 'missile': {
      fillRR(ctx, -26, -26, 52, 52, 7, '#3e4438', '#15180f', 2);
      // hazard stripes on two edges
      ctx.save();
      ctx.beginPath(); rr(ctx, -26, -26, 52, 52, 7); ctx.clip();
      for (const yy of [-26, 20]) {
        ctx.fillStyle = '#e0b030'; ctx.fillRect(-26, yy, 52, 6);
        ctx.fillStyle = '#1a1a1a';
        for (let x = -30; x < 30; x += 8) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 4, yy); ctx.lineTo(x + 8, yy + 6); ctx.lineTo(x + 4, yy + 6); ctx.fill(); }
      }
      ctx.restore();
      fillRR(ctx, -20, -18, 40, 36, 5, G.dark);
      circle(ctx, 0, 0, 16, G.mid, '#1b2512', 1.5);
      if (L >= 2) { fillRR(ctx, -26, -26, 52, 52, 7, null, G.metalL, 2.5); }
      break;
    }
    case 'emp': {
      circle(ctx, 0, 0, 26, '#2b3a3f', '#0f1517', 2);
      circle(ctx, 0, 0, 21, '#3a4d52');
      // tech segments
      ctx.strokeStyle = 'rgba(90,208,240,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        ctx.beginPath(); ctx.arc(0, 0, 23.5, a + 0.12, a + TAU / 6 - 0.12); ctx.stroke();
      }
      circle(ctx, 0, 0, 13, G.dark, '#0f1517', 1.5);
      if (L >= 2) { circle(ctx, 0, 0, 26, null, G.metalL, 2.5); bolts(ctx, 18, 6, '#9aa08f', Math.PI / 6); }
      break;
    }
    case 'sniper': {
      circle(ctx, 0, 0, 22, '#6b5a3c');
      circle(ctx, 0, 0, 16, '#57492f');
      const n = 12;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        ctx.save(); ctx.translate(Math.cos(a) * 22, Math.sin(a) * 22); ctx.rotate(a + Math.PI / 2);
        fillRR(ctx, -7, -5, 14, 10, 4, i % 2 ? '#c2ad78' : '#b19c68', '#5e4f30', 1.3);
        ctx.restore();
      }
      if (L >= 2) {
        // camo net
        ctx.strokeStyle = 'rgba(60,80,40,0.8)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = -14; k <= 14; k += 7) { ctx.moveTo(k, -14); ctx.lineTo(k, 14); ctx.moveTo(-14, k); ctx.lineTo(14, k); }
        ctx.stroke();
      }
      break;
    }
  }
  // accent pip (tower colour) so types read at a glance
  circle(ctx, -19, 19, 4, acc, '#111', 1.2);

  // L3 gold rim
  if (L >= 3) {
    if (type === 'artillery' || type === 'missile') fillRR(ctx, -27, -27, 54, 54, 9, null, GOLD, 2);
    else circle(ctx, 0, 0, 27.5, null, GOLD, 2);
  }
  // rank chevrons (L2: 2 silver, L3: 3 gold)
  if (L >= 2) {
    const n = L;
    const col = L >= 3 ? GOLD : '#d8dccf';
    const by = 30;
    fillRR(ctx, -11, by - 7 - (n - 1) * 2.5, 22, 10 + (n - 1) * 5, 3, 'rgba(15,18,10,0.85)');
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const y = by - 3 - (n - 1) * 2.5 + i * 5;
      ctx.beginPath(); ctx.moveTo(-6, y + 2); ctx.lineTo(0, y - 2); ctx.lineTo(6, y + 2); ctx.stroke();
    }
  }
}

function barrel(ctx, x0, x1, y, w, col = G.steel) {
  fillRR(ctx, x0, y - w / 2, x1 - x0, w, Math.min(1.5, w / 2), col, '#0c0d0a', 1);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x0 + 1, y - w / 2 + 0.6, x1 - x0 - 2, Math.max(0.8, w * 0.25));
}

function drawTurret(ctx, type, L) {
  switch (type) {
    case 'mg': {
      const len = L === 1 ? 28 : L === 2 ? 32 : 35;
      const ys = L === 3 ? [-5.5, 0, 5.5] : [-3.8, 3.8];
      for (const y of ys) {
        barrel(ctx, 4, len, y, 3.2);
        fillRR(ctx, len - 4, y - 2.2, 5, 4.4, 1, '#111');
      }
      if (L >= 2) fillRR(ctx, -18, -7, 7, 14, 2, '#5a5a3a', '#1a1a10', 1); // ammo box
      fillRR(ctx, -13, -11, 24, 22, 6, G.mid, '#121a0b', 2);
      fillRR(ctx, -10, -8, 15, 16, 4, G.light);
      if (L >= 2) {
        for (const s of [-1, 1]) fillRR(ctx, -11, s > 0 ? 10 : -14, 22, 4, 1.5, G.metalL, '#1a1d17', 1);
      }
      circle(ctx, -3, 0, 4.2, G.dark, '#0c1207', 1);
      if (L >= 3) {
        fillRR(ctx, 2, -13, 8, 5, 1.5, '#2a2f28');
        circle(ctx, 8.5, -10.5, 1.8, '#7fe0ff');
      }
      break;
    }
    case 'artillery': {
      const len = L === 1 ? 38 : L === 2 ? 42 : 46;
      const w = L === 1 ? 6 : L === 2 ? 7 : 8;
      barrel(ctx, 4, len, 0, w);
      if (L >= 3) fillRR(ctx, 18, -w / 2 - 1.5, 7, w + 3, 2, G.metal, '#0c0d0a', 1); // fume extractor
      fillRR(ctx, len - 3, -w / 2 - 2.5, 6, w + 5, 1.5, '#1e201b', '#000', 1);
      if (L >= 3) fillRR(ctx, len - 10, -w / 2 - 2, 4, w + 4, 1, '#1e201b');
      const r = L === 1 ? 13 : L === 2 ? 15 : 16;
      circle(ctx, -3, 0, r, G.mid, '#121a0b', 2);
      circle(ctx, -5, -2, r * 0.6, G.light);
      if (L >= 2) {
        ctx.strokeStyle = G.metalL; ctx.lineWidth = 3;
        for (const [a0, a1] of [[0.9, 1.9], [-1.9, -0.9]]) { ctx.beginPath(); ctx.arc(-3, 0, r - 1.5, a0, a1); ctx.stroke(); }
      }
      circle(ctx, -8, 4, 3.5, G.dark, '#0c1207', 1);
      fillRR(ctx, -3 - r - 3, -5, 6, 10, 2, G.dark, '#0c1207', 1);
      break;
    }
    case 'missile': {
      const rows = L === 1 ? 2 : L === 2 ? 3 : 4;
      const rowH = 6.2;
      const h = rows * rowH + 5;
      fillRR(ctx, -16, -h / 2, 30, h, 3, G.mid, '#121a0b', 2);
      if (L >= 2) for (const s of [-1, 1]) fillRR(ctx, -14, s > 0 ? h / 2 - 1 : -h / 2 - 3, 24, 4, 1.5, G.metalL, '#1a1d17', 1);
      for (let i = 0; i < rows; i++) {
        const y = -h / 2 + 2.5 + rowH * (i + 0.5);
        fillRR(ctx, -12, y - 2.4, 26, 4.8, 2, '#d8d6cc', '#3a3a34', 0.8);
        ctx.beginPath(); ctx.moveTo(14, y - 2.4); ctx.lineTo(19, y); ctx.lineTo(14, y + 2.4); ctx.closePath();
        ctx.fillStyle = '#c0362a'; ctx.fill();
      }
      // pivot cap
      circle(ctx, -18, 0, 5, G.dark, '#0c1207', 1);
      if (L >= 3) circle(ctx, -18, 0, 2, '#7fe0ff');
      break;
    }
    case 'emp': {
      const prongs = L === 1 ? 3 : L === 2 ? 4 : 6;
      const R = L === 1 ? 16 : L === 2 ? 18 : 20;
      for (let i = 0; i < prongs; i++) {
        const a = (i / prongs) * TAU;
        ctx.strokeStyle = '#1c2a2e'; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke();
        ctx.strokeStyle = '#6e8a90'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke();
        circle(ctx, Math.cos(a) * R, Math.sin(a) * R, 3.6, '#bff2ff', '#1a6f8a', 1.5);
      }
      circle(ctx, 0, 0, 10, '#2c4a52', '#0e1a1d', 1.5);
      for (const r of [8, 5.5]) circle(ctx, 0, 0, r, null, '#c87a2a', 1.6); // copper coil
      circle(ctx, 0, 0, 3.4, '#e6fbff', '#5ad0f0', 1.5);
      break;
    }
    case 'sniper': {
      const len = L === 1 ? 40 : L === 2 ? 44 : 50;
      // legs
      for (const s of [-1, 1]) fillRR(ctx, -26, s * 4 - 2.5, 16, 5, 2.5, '#4f5a33', '#1c2112', 1);
      // body
      ctx.beginPath(); ctx.ellipse(-6, 0, 10, 7.5, 0, 0, TAU); ctx.fillStyle = '#5f6b3a'; ctx.fill();
      ctx.strokeStyle = '#1c2112'; ctx.lineWidth = 1.5; ctx.stroke();
      // camo blotches / ghillie
      for (const [x, y, r] of [[-9, -3, 2.6], [-4, 3, 2.2], [-12, 3, 2]]) circle(ctx, x, y, r, '#3e4824');
      if (L >= 2) for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        ctx.strokeStyle = '#6f7d43'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-6 + Math.cos(a) * 8, Math.sin(a) * 6); ctx.lineTo(-6 + Math.cos(a) * 12, Math.sin(a) * 9); ctx.stroke();
      }
      // arms forward to rifle
      for (const s of [-1, 1]) {
        ctx.strokeStyle = '#4f5a33'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(-2, s * 5); ctx.lineTo(9, 1.5 + s * 1); ctx.stroke();
      }
      // rifle
      const rw = L === 3 ? 3.6 : 2.8;
      barrel(ctx, -2, len, 1.5, rw, '#1d1e1a');
      fillRR(ctx, 4, -2.5, 12, 3.2, 1.2, '#111', null); // scope
      if (L >= 3) fillRR(ctx, len - 4, 1.5 - rw / 2 - 1.5, 6, rw + 3, 1, '#0b0b0a');
      // bipod
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(len - 12, 1.5); ctx.lineTo(len - 9, -4); ctx.moveTo(len - 12, 1.5); ctx.lineTo(len - 9, 7); ctx.stroke();
      // helmet
      circle(ctx, 4, 0, 5.2, '#4a5530', '#1c2112', 1.5);
      circle(ctx, 3, -1.5, 2, '#66744a');
      if (L >= 3) circle(ctx, 16, -1, 1.4, '#ff4a3a');
      break;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Enemies

export function enemySprite(cache, type, frame) {
  const d = ENEMY_SPRITE[type] || ENEMY_SPRITE.infantry;
  const f = frame % d.frames;
  return cache.get(`en_${type}_${f}`, d.w, d.h, (ctx) => drawEnemy(ctx, type, f, d.frames));
}

function treads(ctx, x0, x1, y0, y1, frame, frames) {
  fillRR(ctx, x0, y0, x1 - x0, y1 - y0, 3, '#1e1a18', '#0a0807', 1.2);
  ctx.strokeStyle = '#3c3632'; ctx.lineWidth = 1.6;
  const step = 5;
  const off = (frame / frames) * step;
  ctx.beginPath();
  for (let x = x0 + 2 + off; x < x1 - 1; x += step) { ctx.moveTo(x, y0 + 1.5); ctx.lineTo(x, y1 - 1.5); }
  ctx.stroke();
}

function drawEnemy(ctx, type, f, frames) {
  switch (type) {
    case 'infantry': {
      const ph = (f / frames) * TAU;
      const sw = Math.sin(ph) * 4;
      // boots
      circle(ctx, 1 + sw, -4, 2.8, '#1a1210');
      circle(ctx, 1 - sw, 4, 2.8, '#1a1210');
      // backpack
      fillRR(ctx, -10, -5.5, 6, 11, 2, E.khaki, '#1e180e', 1.2);
      // torso / shoulders
      ctx.beginPath(); ctx.ellipse(-1, 0, 6, 9, 0, 0, TAU);
      ctx.fillStyle = E.mid; ctx.fill(); ctx.strokeStyle = '#2a0b08'; ctx.lineWidth = 1.6; ctx.stroke();
      // rifle
      ctx.strokeStyle = '#141414'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-1, 5); ctx.lineTo(15, 3.5); ctx.stroke();
      // arms
      ctx.strokeStyle = E.light; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(1, 7); ctx.lineTo(8, 4.5); ctx.moveTo(1, -7); ctx.lineTo(7, 2); ctx.stroke();
      // helmet
      circle(ctx, 1.5, 0, 5.2, E.dark, '#1a0604', 1.4);
      circle(ctx, 0.5, -1.6, 2, E.light);
      break;
    }
    case 'fast': {
      // wheels
      for (const [x, y] of [[-13, -11.5], [13, -11.5], [-13, 11.5], [13, 11.5]]) {
        fillRR(ctx, x - 5.5, y - 3, 11, 6, 2, '#141210', '#000', 1);
        ctx.strokeStyle = '#3a3532'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = -3; k <= 3; k += 3) { ctx.moveTo(x + k + (f ? 1.5 : 0), y - 2.5); ctx.lineTo(x + k + (f ? 1.5 : 0), y + 2.5); }
        ctx.stroke();
      }
      fillRR(ctx, -22, -10.5, 44, 21, 5, E.mid, '#2a0b08', 2);
      // hood
      fillRR(ctx, 7, -9, 14, 18, 4, E.light);
      ctx.strokeStyle = 'rgba(40,10,8,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(9, -5); ctx.lineTo(19, -5); ctx.moveTo(9, 0); ctx.lineTo(19, 0); ctx.moveTo(9, 5); ctx.lineTo(19, 5); ctx.stroke();
      // windshield
      fillRR(ctx, 2, -9, 4.5, 18, 1.5, '#2b3a44', '#0e1418', 1);
      ctx.fillStyle = 'rgba(180,220,240,0.35)'; ctx.fillRect(3, -8, 1.5, 7);
      // rear bed + gun
      fillRR(ctx, -20, -8.5, 20, 17, 3, E.dark);
      circle(ctx, -10, 0, 5, '#2b2422', '#000', 1);
      ctx.strokeStyle = '#121212'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(8, 0); ctx.stroke();
      // headlights & spare
      circle(ctx, 21, -7, 1.8, '#ffe08a'); circle(ctx, 21, 7, 1.8, '#ffe08a');
      circle(ctx, -23, 0, 4, '#141210', '#000', 1);
      break;
    }
    case 'heavy': {
      treads(ctx, -28, 28, -22, -12, f, frames);
      treads(ctx, -28, 28, 12, 22, f, frames);
      fillRR(ctx, -25, -14, 50, 28, 4, E.mid, '#2a0b08', 2);
      fillRR(ctx, -24, -10, 10, 20, 2, E.dark); // engine deck
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); for (let y = -8; y <= 8; y += 3) { ctx.moveTo(-23, y); ctx.lineTo(-15, y); } ctx.stroke();
      fillRR(ctx, 16, -12, 8, 24, 2, E.light); // glacis
      // turret
      barrel(ctx, 6, 36, 0, 4.6, '#2a2220');
      fillRR(ctx, 33, -3.5, 5, 7, 1, '#141010');
      circle(ctx, -1, 0, 11.5, E.light, '#2a0b08', 2);
      circle(ctx, -3, -2, 6, E.hi);
      circle(ctx, -5, 4, 3, E.dark, '#1a0604', 1);
      break;
    }
    case 'heli': {
      // tail boom
      ctx.beginPath(); ctx.moveTo(-8, -3.5); ctx.lineTo(-40, -1.6); ctx.lineTo(-40, 1.6); ctx.lineTo(-8, 3.5); ctx.closePath();
      ctx.fillStyle = E.mid; ctx.fill(); ctx.strokeStyle = '#2a0b08'; ctx.lineWidth = 1.4; ctx.stroke();
      fillRR(ctx, -42, -8, 6, 16, 2, E.dark, '#1a0604', 1); // stabilizer
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-38, -9); ctx.lineTo(-38, 9); ctx.stroke(); // tail rotor
      // stub wings + pods
      fillRR(ctx, -6, -19, 7, 38, 2, E.dark, '#1a0604', 1.2);
      for (const s of [-1, 1]) {
        fillRR(ctx, -9, s * 17 - 3, 14, 6, 3, '#2b2826', '#000', 1);
        circle(ctx, 5, s * 17, 1.6, '#c0362a');
      }
      // fuselage
      ctx.beginPath(); ctx.ellipse(1, 0, 18, 9.5, 0, 0, TAU);
      ctx.fillStyle = E.mid; ctx.fill(); ctx.strokeStyle = '#2a0b08'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-2, -2.5, 11, 4.5, 0, 0, TAU); ctx.fillStyle = E.light; ctx.fill();
      // cockpit
      ctx.beginPath(); ctx.ellipse(12, 0, 7, 6, 0, 0, TAU);
      ctx.fillStyle = '#25343c'; ctx.fill(); ctx.strokeStyle = '#0e1418'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(13, -2, 3, 1.8, 0, 0, TAU); ctx.fillStyle = 'rgba(190,230,250,0.55)'; ctx.fill();
      // nose gun
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(17, 3); ctx.lineTo(25, 3); ctx.stroke();
      circle(ctx, 0, 0, 3, '#1a1a1a');
      break;
    }
    case 'boss': {
      treads(ctx, -50, 50, -40, -26, f, frames);
      treads(ctx, -50, 50, 26, 40, f, frames);
      // side skirts
      for (const s of [-1, 1]) fillRR(ctx, -44, s > 0 ? 24 : -30, 88, 6, 2, '#3a100c', '#150403', 1);
      fillRR(ctx, -46, -27, 92, 54, 7, E.dark, '#150403', 2.5);
      fillRR(ctx, -40, -22, 80, 44, 5, E.mid);
      // plate lines
      ctx.strokeStyle = 'rgba(20,4,3,0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.moveTo(-20, -22); ctx.lineTo(-20, 22); ctx.moveTo(20, -22); ctx.lineTo(20, 22); ctx.stroke();
      // engine deck vents
      fillRR(ctx, -44, -16, 14, 32, 3, '#2a0b08');
      ctx.strokeStyle = '#5a1c14'; ctx.lineWidth = 1.5;
      ctx.beginPath(); for (let y = -13; y <= 13; y += 4) { ctx.moveTo(-42, y); ctx.lineTo(-32, y); } ctx.stroke();
      // hazard chevrons front
      ctx.save(); ctx.beginPath(); rr(ctx, 34, -22, 8, 44, 2); ctx.clip();
      ctx.fillStyle = '#e0b030'; ctx.fillRect(34, -22, 8, 44);
      ctx.fillStyle = '#1a1a1a';
      for (let y = -26; y < 24; y += 8) { ctx.beginPath(); ctx.moveTo(34, y); ctx.lineTo(42, y + 4); ctx.lineTo(42, y + 8); ctx.lineTo(34, y + 4); ctx.fill(); }
      ctx.restore();
      // twin turrets
      for (const s of [-1, 1]) {
        barrel(ctx, 6, 48, s * 12, 5.6, '#221a18');
        fillRR(ctx, 45, s * 12 - 4, 6, 8, 1.5, '#0e0b0a');
        circle(ctx, 0, s * 12, 12, E.light, '#2a0b08', 2);
        circle(ctx, -2, s * 12 - 2, 6.5, E.hi);
        circle(ctx, -4, s * 12 + 4, 2.6, E.dark);
      }
      // command cupola
      circle(ctx, -24, 0, 7.5, E.light, '#2a0b08', 1.8);
      circle(ctx, -24, 0, 3, '#1a0604');
      break;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Misc sprites

export function glowSprite(cache, key, color) {
  return cache.get(`glow_${key}`, 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, color.replace('A', '0.9'));
    g.addColorStop(0.45, color.replace('A', '0.45'));
    g.addColorStop(1, color.replace('A', '0'));
    circle(ctx, 0, 0, 32, g);
  });
}

export function fireballSprite(cache) {
  return cache.get('fireball', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, 'rgba(255,255,230,1)');
    g.addColorStop(0.25, 'rgba(255,220,110,1)');
    g.addColorStop(0.55, 'rgba(250,130,40,0.95)');
    g.addColorStop(0.8, 'rgba(190,60,20,0.55)');
    g.addColorStop(1, 'rgba(120,30,10,0)');
    circle(ctx, 0, 0, 32, g);
  });
}

export function smokeSprite(cache, dark) {
  return cache.get(dark ? 'smoke_d' : 'smoke', 64, 64, (ctx) => {
    const c = dark ? '40,36,32' : '150,145,135';
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, `rgba(${c},0.85)`);
    g.addColorStop(0.6, `rgba(${c},0.5)`);
    g.addColorStop(1, `rgba(${c},0)`);
    circle(ctx, 0, 0, 32, g);
  });
}

export function scorchSprite(cache, big) {
  return cache.get(big ? 'scorch_b' : 'scorch', 64, 64, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
    g.addColorStop(0, 'rgba(10,8,6,0.75)');
    g.addColorStop(0.5, 'rgba(20,15,10,0.5)');
    g.addColorStop(1, 'rgba(20,15,10,0)');
    circle(ctx, 0, 0, 32, g);
    if (big) {
      // irregular soot blotches instead of radial streaks
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + (i % 3) * 0.4;
        const d = 12 + (i * 7) % 13;
        circle(ctx, Math.cos(a) * d, Math.sin(a) * d, 4 + (i * 5) % 6, 'rgba(15,12,9,0.35)');
      }
    }
  });
}

export function muzzleSprite(cache) {
  return cache.get('muzzle', 40, 24, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, -7); ctx.lineTo(8, -2.5); ctx.lineTo(19, 0); ctx.lineTo(8, 2.5); ctx.lineTo(4, 7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,170,50,0.95)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2, 0); ctx.lineTo(4, -3.5); ctx.lineTo(13, 0); ctx.lineTo(4, 3.5); ctx.closePath();
    ctx.fillStyle = '#fff6c8'; ctx.fill();
  });
}

export function missileSprite(cache) {
  return cache.get('missile', 24, 10, (ctx) => {
    // fins
    ctx.fillStyle = '#3a3a34';
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-11, -4.5); ctx.lineTo(-6, -1.5); ctx.lineTo(-6, 1.5); ctx.lineTo(-11, 4.5); ctx.closePath(); ctx.fill();
    fillRR(ctx, -9, -2, 16, 4, 1.8, '#e4e2d8', '#2a2a24', 0.8);
    ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(11, 0); ctx.lineTo(7, 2); ctx.closePath(); ctx.fillStyle = '#c0362a'; ctx.fill();
    circle(ctx, -10, 0, 1.8, '#ffd27a');
  });
}

export function jetSprite(cache) {
  return cache.get('jet', 70, 56, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(18, -4); ctx.lineTo(2, -5); ctx.lineTo(-10, -26); ctx.lineTo(-18, -26); ctx.lineTo(-12, -5);
    ctx.lineTo(-26, -5); ctx.lineTo(-32, -13); ctx.lineTo(-35, -13); ctx.lineTo(-32, 0);
    ctx.lineTo(-35, 13); ctx.lineTo(-32, 13); ctx.lineTo(-26, 5); ctx.lineTo(-12, 5);
    ctx.lineTo(-18, 26); ctx.lineTo(-10, 26); ctx.lineTo(2, 5); ctx.lineTo(18, 4);
    ctx.closePath();
    ctx.fillStyle = '#5d6660'; ctx.fill();
    ctx.strokeStyle = '#20241f'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(16, 0, 6, 2.4, 0, 0, TAU); ctx.fillStyle = '#2b3d48'; ctx.fill();
    circle(ctx, -6, 18, 2, '#c0362a'); circle(ctx, -6, -18, 2, '#c0362a');
  });
}

export const COLORS = { G, E, GOLD, ACCENT };
export { shade };
