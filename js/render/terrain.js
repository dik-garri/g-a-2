// Static map layer: terrain, water/cliffs, road, decor, build pads, spawn marker, HQ.
// Everything is drawn once per (map, scale) into an offscreen canvas.
import { WORLD_W, WORLD_H, PATH_WIDTH, SLOT_RADIUS } from '../config.js';
import { getTheme } from './themes.js';
import {
  TAU, rng, hash, shade, rgba, rr, fillRR, circle, poly, ngon,
  offsetPolyline, strokePolyline, walkPolyline, makeCanvas,
} from './util.js';

// ---------------------------------------------------------------------------------------------
// Public

/** Build the static layer for `map` at `scale` device px per world px. */
export function buildStaticLayer(map, scale) {
  const c = makeCanvas(WORLD_W * scale, WORLD_H * scale);
  const ctx = c.getContext('2d');
  ctx.setTransform(c.width / WORLD_W, 0, 0, c.height / WORLD_H, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const theme = getTheme(map.theme);
  const seed = hash(map.id || 'map', map.theme || '');

  drawGround(ctx, theme, rng(seed));

  const decor = map.decor || [];
  const polys = decor.filter((d) => d.type === 'water' || d.type === 'cliff');
  for (const d of polys) if (d.type === 'water') drawWater(ctx, d, theme, rng(hash(seed, 'w', d.points[0][0], d.points[0][1])));
  for (const d of decor) if (d.type === 'crater') drawCrater(ctx, d, theme, rng(hash(seed, d.x, d.y)));

  if (map.path && map.path.length > 1) drawRoad(ctx, map.path, theme, rng(hash(seed, 'road')));

  // Cliffs drawn after road so they read as raised terrain.
  for (const d of polys) if (d.type === 'cliff') drawCliff(ctx, d, rng(hash(seed, 'c', d.points[0][0], d.points[0][1])));

  if (map.path && map.path.length > 1) drawSpawn(ctx, map.path);
  for (const s of map.slots || []) drawSlot(ctx, s[0], s[1]);

  drawDecorObjects(ctx, decor, theme, seed, scale);

  if (map.path && map.path.length > 1) drawHQ(ctx, map.path, theme);
  return c;
}

/** HQ position and facing (direction the road arrives from). */
export function hqInfo(map) {
  const p = map.path;
  const n = p.length;
  const [x, y] = p[n - 1];
  const [px, py] = p[n - 2] || [x - 1, y];
  return { x, y, a: Math.atan2(y - py, x - px) };
}

// ---------------------------------------------------------------------------------------------
// Ground

function drawGround(ctx, th, R) {
  ctx.fillStyle = th.ground;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // large soft patches (radial falloff so they blend instead of reading as circles)
  for (let i = 0; i < 55; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H;
    const rad = 60 + R() * 170;
    const col = R() < 0.5 ? th.patches[0] : th.patches[1];
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0, rgba(col, 0.32 + R() * 0.2));
    g.addColorStop(1, rgba(col, 0));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(R() * Math.PI);
    ctx.scale(1, 0.5 + R() * 0.5);
    ctx.fillStyle = g;
    ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
    ctx.restore();
  }
  // small blotches
  for (let i = 0; i < 320; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H, r = 3 + R() * 12;
    ctx.globalAlpha = 0.12 + R() * 0.15;
    ctx.fillStyle = R() < 0.5 ? th.patches[0] : th.patches[1];
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + R() * 0.5), R() * Math.PI, 0, TAU);
    ctx.fill();
  }
  // speckles
  for (let i = 0; i < 7000; i++) {
    const x = R() * WORLD_W, y = R() * WORLD_H, s = 1 + R() * 2.2;
    ctx.globalAlpha = 0.25 + R() * 0.45;
    ctx.fillStyle = R() < 0.5 ? th.speck[0] : th.speck[1];
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;

  switch (th.extra) {
    case 'tufts': {
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 650; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H;
        ctx.strokeStyle = R() < 0.5 ? th.foliage[2] : th.foliage[1];
        ctx.globalAlpha = 0.55 + R() * 0.4;
        ctx.beginPath();
        for (let k = -1; k <= 1; k++) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + k * 3 + (R() - 0.5) * 2, y - 4 - R() * 4);
        }
        ctx.stroke();
      }
      break;
    }
    case 'dunes': {
      for (let i = 0; i < 46; i++) {
        const x0 = R() * WORLD_W - 100, y0 = R() * WORLD_H, len = 120 + R() * 260;
        const amp = 4 + R() * 8, f = 0.02 + R() * 0.02;
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? '#9c7a45' : '#efdcae';
          ctx.globalAlpha = pass ? 0.18 : 0.35;
          ctx.lineWidth = pass ? 2 : 3;
          ctx.beginPath();
          for (let t = 0; t <= len; t += 8) {
            const yy = y0 + Math.sin(t * f) * amp + pass * 3;
            if (t === 0) ctx.moveTo(x0 + t, yy); else ctx.lineTo(x0 + t, yy);
          }
          ctx.stroke();
        }
      }
      break;
    }
    case 'pebbles': {
      for (let i = 0; i < 420; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H, r = 1.5 + R() * 3.5;
        ctx.globalAlpha = 0.5 + R() * 0.4;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(x + 1, y + 1.2, r, r * 0.7, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = R() < 0.5 ? '#a19a86' : '#6d675a';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.7, R() * 3, 0, TAU); ctx.fill();
      }
      break;
    }
    case 'slabs': {
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = '#2f302c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 100) { ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); }
      for (let y = 0; y <= WORLD_H; y += 100) { ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); }
      ctx.stroke();
      for (let i = 0; i < 26; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H, r = 10 + R() * 30;
        ctx.globalAlpha = 0.22 + R() * 0.2;
        ctx.fillStyle = '#20211e';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.5 + R() * 0.4), R() * 3, 0, TAU); ctx.fill();
      }
      // painted hazard markings
      for (let i = 0; i < 6; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H;
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#d8b440';
        ctx.fillRect(x, y, 60 + R() * 60, 5);
      }
      break;
    }
    case 'grid': {
      ctx.globalAlpha = 0.12;
      ctx.strokeStyle = '#2c3020';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H); }
      for (let y = 0; y <= WORLD_H; y += 80) { ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y); }
      ctx.stroke();
      for (let i = 0; i < 300; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H;
        ctx.strokeStyle = th.foliage[2];
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 5); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 5); ctx.stroke();
      }
      break;
    }
    case 'trenches': {
      for (let i = 0; i < 5; i++) {
        let x = R() * WORLD_W, y = R() * WORLD_H;
        const pts = [[x, y]];
        let a = R() * TAU;
        for (let k = 0; k < 7; k++) {
          a += (k % 2 ? 1 : -1) * (0.6 + R() * 0.4);
          x += Math.cos(a) * 34; y += Math.sin(a) * 34;
          pts.push([x, y]);
        }
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#8a8662'; ctx.lineWidth = 14; strokePolyline(ctx, pts);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = '#2b2a1c'; ctx.lineWidth = 8; strokePolyline(ctx, pts);
      }
      for (let i = 0; i < 400; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H;
        ctx.strokeStyle = th.foliage[2];
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y - 5); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - 5); ctx.stroke();
      }
      break;
    }
    case 'ash': {
      for (let i = 0; i < 30; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H, r = 15 + R() * 45;
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#1b1715';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, R() * 3, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#0e0c0b';
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.5, r * 0.4, R() * 3, 0, TAU); ctx.fill();
      }
      for (let i = 0; i < 160; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H;
        ctx.globalAlpha = 0.4 + R() * 0.5;
        ctx.fillStyle = R() < 0.6 ? '#e0662a' : '#ffb347';
        ctx.fillRect(x, y, 1.6, 1.6);
      }
      for (let i = 0; i < 200; i++) {
        const x = R() * WORLD_W, y = R() * WORLD_H;
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#9a8f84';
        ctx.fillRect(x, y, 2, 2);
      }
      break;
    }
  }
  ctx.globalAlpha = 1;

  // subtle vignette
  const g = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.45, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}

// ---------------------------------------------------------------------------------------------
// Water & cliffs

function tracePoly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function polyBounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1 };
}

function drawWater(ctx, d, th, R) {
  const pts = d.points;
  if (!pts || pts.length < 3) return;
  ctx.save();
  // beach / shore band
  tracePoly(ctx, pts);
  ctx.strokeStyle = th.extra === 'ash' ? '#3a332c' : '#d9c896';
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.strokeStyle = th.extra === 'ash' ? '#2a2520' : '#b9a46e';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.globalAlpha = 1;
  // deep water
  const b = polyBounds(pts);
  const g = ctx.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
  g.addColorStop(0, '#2f7590');
  g.addColorStop(1, '#1f5671');
  ctx.fillStyle = g;
  tracePoly(ctx, pts);
  ctx.fill();
  ctx.clip();
  // shallow band along the edge
  tracePoly(ctx, pts);
  ctx.strokeStyle = 'rgba(92,170,190,0.55)';
  ctx.lineWidth = 46;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130,200,214,0.6)';
  ctx.lineWidth = 16;
  ctx.stroke();
  // wave lines
  ctx.strokeStyle = 'rgba(200,236,244,0.45)';
  ctx.lineWidth = 2;
  const area = (b.x1 - b.x0) * (b.y1 - b.y0);
  const n = Math.min(160, Math.max(8, area / 2600));
  for (let i = 0; i < n; i++) {
    const x = b.x0 + R() * (b.x1 - b.x0), y = b.y0 + R() * (b.y1 - b.y0);
    const w = 8 + R() * 14;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w / 2, y - 4, x, y);
    ctx.quadraticCurveTo(x + w / 2, y + 4, x + w, y);
    ctx.stroke();
  }
  ctx.restore();
  // foam line
  tracePoly(ctx, pts);
  ctx.strokeStyle = 'rgba(240,250,250,0.6)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 8, 4, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCliff(ctx, d, R) {
  const pts = d.points;
  if (!pts || pts.length < 3) return;
  // cast shadow
  ctx.save();
  ctx.translate(10, 12);
  tracePoly(ctx, pts);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.restore();

  ctx.save();
  tracePoly(ctx, pts);
  ctx.fillStyle = '#4c473e';
  ctx.fill();
  ctx.clip();
  const b = polyBounds(pts);
  // rocky facets
  const area = (b.x1 - b.x0) * (b.y1 - b.y0);
  const n = Math.min(260, Math.max(12, area / 900));
  for (let i = 0; i < n; i++) {
    const x = b.x0 + R() * (b.x1 - b.x0), y = b.y0 + R() * (b.y1 - b.y0);
    const r = 8 + R() * 22;
    const facet = ngon(5 + ((R() * 3) | 0), r, R() * TAU, x, y).map(([px, py]) => [px + (R() - 0.5) * r * 0.5, py + (R() - 0.5) * r * 0.5]);
    const v = R();
    poly(ctx, facet, v < 0.33 ? '#5d574c' : v < 0.66 ? '#423d35' : '#6b6456');
    // lit top-left edge
    ctx.strokeStyle = 'rgba(160,150,130,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(facet[facet.length - 1][0], facet[facet.length - 1][1]);
    ctx.lineTo(facet[0][0], facet[0][1]);
    ctx.lineTo(facet[1][0], facet[1][1]);
    ctx.stroke();
  }
  // cracks
  ctx.strokeStyle = 'rgba(20,18,15,0.6)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < n / 4; i++) {
    let x = b.x0 + R() * (b.x1 - b.x0), y = b.y0 + R() * (b.y1 - b.y0);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 3; k++) { x += (R() - 0.5) * 24; y += (R() - 0.5) * 24; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();
  tracePoly(ctx, pts);
  ctx.strokeStyle = '#8a8270';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#25221d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawCrater(ctx, d, th, R) {
  const s = d.s || 1;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(s, s);
  // ejecta ring
  for (let i = 0; i < 14; i++) {
    const a = R() * TAU, r = 26 + R() * 10;
    ctx.fillStyle = rgba(th.patches[1], 0.5);
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 5 + R() * 6, 3 + R() * 4, a, 0, TAU); ctx.fill();
  }
  circle(ctx, 0, 0, 30, 'rgba(0,0,0,0.12)');
  circle(ctx, 0, 0, 25, shade(th.ground, -0.15));
  circle(ctx, 0, 0, 25, null, rgba('#ffffff', 0.12), 3);
  circle(ctx, 1, 2, 18, shade(th.ground, -0.4));
  circle(ctx, 3, 4, 10, shade(th.ground, -0.55));
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Road

function drawRoad(ctx, path, th, R) {
  const W = PATH_WIDTH;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // soft shoulder
  ctx.strokeStyle = th.roadEdge;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = W + 24;
  strokePolyline(ctx, path);
  ctx.globalAlpha = 1;
  ctx.lineWidth = W + 8;
  strokePolyline(ctx, path);
  ctx.strokeStyle = th.road;
  ctx.lineWidth = W;
  strokePolyline(ctx, path);
  // slightly lighter crown
  ctx.strokeStyle = shade(th.road, 0.08);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = W * 0.55;
  strokePolyline(ctx, path);
  ctx.globalAlpha = 1;

  // surface speckles
  const light = shade(th.road, 0.25), dark = shade(th.road, -0.3);
  walkPolyline(path, 3, (x, y, a) => {
    const nx = -Math.sin(a), ny = Math.cos(a);
    for (let k = 0; k < 3; k++) {
      const o = (R() - 0.5) * (W - 6);
      ctx.globalAlpha = 0.25 + R() * 0.35;
      ctx.fillStyle = R() < 0.5 ? light : dark;
      const s = 1 + R() * 2;
      ctx.fillRect(x + nx * o + (R() - 0.5) * 3, y + ny * o + (R() - 0.5) * 3, s, s);
    }
  });
  ctx.globalAlpha = 1;

  switch (th.roadDetail) {
    case 'tracks': {
      ctx.strokeStyle = shade(th.road, -0.35);
      ctx.lineWidth = 4;
      for (const off of [-15, -9, 9, 15]) {
        ctx.globalAlpha = Math.abs(off) > 10 ? 0.28 : 0.2;
        strokePolyline(ctx, offsetPolyline(path, off));
      }
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = shade(th.road, 0.2);
      ctx.lineWidth = 2;
      strokePolyline(ctx, offsetPolyline(path, 0));
      break;
    }
    case 'dashed': {
      ctx.strokeStyle = th.center || '#e0d8b0';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 3;
      ctx.setLineDash([22, 18]);
      strokePolyline(ctx, path);
      ctx.setLineDash([]);
      // edge lines
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#d8d4c4';
      ctx.lineWidth = 2;
      strokePolyline(ctx, offsetPolyline(path, W / 2 - 5));
      strokePolyline(ctx, offsetPolyline(path, -(W / 2 - 5)));
      break;
    }
    case 'gravel': {
      walkPolyline(path, 5, (x, y, a) => {
        const nx = -Math.sin(a), ny = Math.cos(a);
        const o = (R() - 0.5) * (W - 8);
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = R() < 0.5 ? '#b3ab98' : '#5a5448';
        ctx.beginPath(); ctx.ellipse(x + nx * o, y + ny * o, 1.5 + R() * 2, 1.2 + R() * 1.5, R() * 3, 0, TAU); ctx.fill();
      });
      ctx.strokeStyle = shade(th.road, -0.3);
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.2;
      for (const off of [-12, 12]) strokePolyline(ctx, offsetPolyline(path, off));
      break;
    }
    case 'cracks': {
      ctx.strokeStyle = '#151311';
      ctx.lineWidth = 1.4;
      walkPolyline(path, 26, (x, y, a) => {
        const nx = -Math.sin(a), ny = Math.cos(a);
        let px = x + nx * (R() - 0.5) * (W - 14), py = y + ny * (R() - 0.5) * (W - 14);
        ctx.globalAlpha = 0.6;
        ctx.beginPath(); ctx.moveTo(px, py);
        for (let k = 0; k < 3; k++) { px += (R() - 0.5) * 16; py += (R() - 0.5) * 16; ctx.lineTo(px, py); }
        ctx.stroke();
        if (R() < 0.35) {
          ctx.globalAlpha = 0.7;
          ctx.fillStyle = '#e0662a';
          ctx.fillRect(px, py, 1.8, 1.8);
        }
      });
      ctx.strokeStyle = '#4a433c';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.3;
      for (const off of [-13, 13]) strokePolyline(ctx, offsetPolyline(path, off));
      break;
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Spawn marker

function drawSpawn(ctx, path) {
  const inset = 26;
  let entry = null;
  const samples = [];
  walkPolyline(path, 3, (x, y, a, d) => samples.push([x, y, a, d]));
  for (const s of samples) {
    if (s[0] >= inset && s[0] <= WORLD_W - inset && s[1] >= inset && s[1] <= WORLD_H - inset) { entry = s; break; }
  }
  if (!entry) entry = samples[0] || [path[0][0], path[0][1], 0, 0];
  const at = (dist) => {
    for (const s of samples) if (s[3] >= dist) return s;
    return samples[samples.length - 1];
  };
  const W = PATH_WIDTH;
  const [ex, ey, ea] = entry;
  // hazard stripe bar across the road
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(ea);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-4, -W / 2 - 8, 14, W + 16);
  ctx.beginPath();
  ctx.rect(-6, -W / 2 - 10, 12, W + 20);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#f0c030';
  ctx.fillRect(-6, -W / 2 - 10, 12, W + 20);
  ctx.fillStyle = '#1c1c1c';
  for (let y = -W / 2 - 30; y < W / 2 + 20; y += 14) {
    ctx.beginPath();
    ctx.moveTo(-6, y); ctx.lineTo(6, y + 7); ctx.lineTo(6, y + 14); ctx.lineTo(-6, y + 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 1.5;
  ctx.strokeRect(-6, -W / 2 - 10, 12, W + 20);
  ctx.restore();

  // red chevrons pointing along the road
  for (let i = 0; i < 3; i++) {
    const s = at(entry[3] + 30 + i * 26);
    if (!s) break;
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(s[2]);
    ctx.globalAlpha = 0.95 - i * 0.22;
    ctx.beginPath();
    ctx.moveTo(-8, -15); ctx.lineTo(6, 0); ctx.lineTo(-8, 15);
    ctx.lineTo(-15, 15); ctx.lineTo(-1, 0); ctx.lineTo(-15, -15);
    ctx.closePath();
    ctx.fillStyle = '#d0342a';
    ctx.fill();
    ctx.strokeStyle = '#3a0d09';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------------------------
// Build slot pad

export function drawSlot(ctx, x, y) {
  const R = SLOT_RADIUS;
  ctx.save();
  ctx.translate(x, y);
  const oct = ngon(8, R, Math.PI / 8);
  ctx.save(); ctx.translate(3, 4); poly(ctx, oct, 'rgba(0,0,0,0.3)'); ctx.restore();
  poly(ctx, oct, '#8f8d80', '#45443b', 3);
  poly(ctx, ngon(8, R - 7, Math.PI / 8), '#a3a193', 'rgba(60,60,50,0.55)', 1.5);
  // concrete texture seams
  ctx.strokeStyle = 'rgba(60,58,50,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-R + 8, 0); ctx.lineTo(R - 8, 0); ctx.moveTo(0, -R + 8); ctx.lineTo(0, R - 8); ctx.stroke();
  // corner brackets
  ctx.strokeStyle = '#f0c440';
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  const k = R * 0.55, L = 8;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(sx * k, sy * (k - L));
    ctx.lineTo(sx * k, sy * k);
    ctx.lineTo(sx * (k - L), sy * k);
    ctx.stroke();
  }
  // centre plus
  ctx.strokeStyle = 'rgba(50,50,40,0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.moveTo(0, -6); ctx.lineTo(0, 6); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// HQ

function drawHQ(ctx, path, th) {
  const { x, y, a } = hqInfo({ path });
  ctx.save();
  ctx.translate(x, y);

  // apron
  circle(ctx, 0, 0, 74, 'rgba(0,0,0,0.18)');
  circle(ctx, 0, 0, 68, '#7c7b6e', '#4a493f', 3);
  circle(ctx, 0, 0, 58, null, 'rgba(240,196,64,0.7)', 3);

  // sandbag ring with gap facing the road
  const gapA = a + Math.PI;
  const bags = 26;
  for (let i = 0; i < bags; i++) {
    const t = (i / bags) * TAU;
    let da = Math.atan2(Math.sin(t - gapA), Math.cos(t - gapA));
    if (Math.abs(da) < 0.42) continue;
    const bx = Math.cos(t) * 76, by = Math.sin(t) * 76;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(t + Math.PI / 2);
    fillRR(ctx, -8 + 2, -5 + 3, 16, 10, 4, 'rgba(0,0,0,0.3)');
    fillRR(ctx, -8, -5, 16, 10, 4, '#b8a473', '#6e5f3c', 1.5);
    ctx.strokeStyle = 'rgba(110,95,60,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(-3, 4); ctx.stroke();
    ctx.restore();
  }

  // bunker
  ctx.save();
  ctx.rotate(a);
  fillRR(ctx, -40 + 6, -34 + 7, 80, 68, 12, 'rgba(0,0,0,0.38)');
  fillRR(ctx, -40, -34, 80, 68, 12, '#5d6e3a', '#26301a', 3);
  fillRR(ctx, -32, -26, 64, 52, 8, '#6f8446', 'rgba(30,40,20,0.6)', 1.5);
  // gun slits facing the road
  ctx.fillStyle = '#1b2012';
  ctx.fillRect(-42, -14, 5, 28);
  // vents
  for (const vy of [-18, 18]) fillRR(ctx, 14, vy - 4, 12, 8, 2, '#3b4a26', '#1e2614', 1);
  ctx.restore();
  // emblem
  circle(ctx, 0, 0, 17, '#e9e3cc', '#26301a', 2);
  drawStar(ctx, 0, 0, 12, 5, '#c9302a');
  // antenna
  ctx.strokeStyle = '#2a2a24'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(24, 22); ctx.lineTo(34, 34); ctx.stroke();
  circle(ctx, 24, 22, 3, '#3a3a32');
  ctx.restore();
}

export function drawStar(ctx, x, y, r, n, fill) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 ? r * 0.42 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------------------------------------------------------------------------------------------
// Decor objects

const SHADOW_OFF = {
  rock: 4, tree: 10, pine: 11, bush: 4, palm: 12, building: 12, hangar: 14, crate: 4, barrel: 3,
  tent: 6, sandbags: 3, wreck: 4, container: 6, radar: 9, fence: 3, tank_trap: 5, fuel_tank: 10,
};

function drawDecorObjects(ctx, decor, theme, seed, scale) {
  const items = decor.filter((d) => DECOR[d.type]);
  if (!items.length) return;
  // shadows: solid black on a separate canvas, composited once (no alpha stacking)
  const sc = makeCanvas(WORLD_W * scale, WORLD_H * scale);
  const sctx = sc.getContext('2d');
  sctx.setTransform(sc.width / WORLD_W, 0, 0, sc.height / WORLD_H, 0, 0);
  sctx.lineJoin = 'round'; sctx.lineCap = 'round';
  for (const d of items) {
    const off = SHADOW_OFF[d.type] || 4;
    const s = d.type === 'fence' ? 1 : d.s || 1;
    sctx.save();
    sctx.translate(d.x + off * 0.7 * s, d.y + off * s);
    sctx.rotate(d.r || 0);
    if (d.type !== 'fence') sctx.scale(s, s);
    DECOR[d.type](sctx, rng(hash(seed, d.type, d.x, d.y)), true, theme, d);
    sctx.restore();
  }
  ctx.globalAlpha = 0.32;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sc, 0, 0);
  ctx.restore();
  ctx.globalAlpha = 1;

  for (const d of items) {
    const s = d.type === 'fence' ? 1 : d.s || 1;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.r || 0);
    if (d.type !== 'fence') ctx.scale(s, s);
    DECOR[d.type](ctx, rng(hash(seed, d.type, d.x, d.y)), false, theme, d);
    ctx.restore();
  }
}

// Each decor function: (ctx, R, sh /*silhouette pass*/, theme, d). Origin = object centre.
const K = (sh, col) => (sh ? '#000' : col);

const DECOR = {
  rock(ctx, R, sh) {
    const n = 7, r = 14;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.4;
      const rad = r * (0.7 + R() * 0.4);
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad * 0.8]);
    }
    poly(ctx, pts, K(sh, '#7b766a'), sh ? null : '#3d3a33', 2);
    if (sh) return;
    poly(ctx, pts.slice(0, 4).map(([x, y]) => [x * 0.6 - 3, y * 0.6 - 3]).concat([[-2, -2]]), '#9a9483');
    ctx.strokeStyle = 'rgba(40,38,33,0.6)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(3, -1); ctx.lineTo(6, 4); ctx.stroke();
  },

  tree(ctx, R, sh, th) {
    const f = th.foliage;
    const blobs = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + R() * 0.5;
      blobs.push([Math.cos(a) * 11, Math.sin(a) * 11, 10 + R() * 4]);
    }
    for (const [x, y, r] of blobs) circle(ctx, x, y, r, K(sh, f[0]));
    circle(ctx, 0, 0, 14, K(sh, f[0]));
    if (sh) return;
    for (const [x, y, r] of blobs) circle(ctx, x - 2, y - 2, r * 0.75, f[1]);
    circle(ctx, -3, -3, 11, f[1]);
    for (let i = 0; i < 5; i++) circle(ctx, -6 + R() * 8 - 2, -6 + R() * 8 - 2, 3 + R() * 3, f[2]);
  },

  pine(ctx, R, sh, th) {
    const f = th.foliage;
    const star = (r, n, rot) => {
      const p = [];
      for (let i = 0; i < n * 2; i++) {
        const rad = i % 2 ? r * 0.62 : r;
        const a = rot + (i * Math.PI) / n;
        p.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      }
      return p;
    };
    const rot = R() * TAU;
    poly(ctx, star(19, 9, rot), K(sh, shade(f[0], -0.2)));
    if (sh) return;
    poly(ctx, star(14, 8, rot + 0.3), f[0]);
    poly(ctx, star(9, 7, rot + 0.6), f[1]);
    circle(ctx, -1, -1, 3.5, f[2]);
  },

  bush(ctx, R, sh, th) {
    const f = th.foliage;
    const pts = [[0, 0, 7], [-6, 2, 6], [6, 1, 6], [1, -5, 5.5], [-2, 5, 5]];
    for (const [x, y, r] of pts) circle(ctx, x, y, r, K(sh, f[0]));
    if (sh) return;
    for (const [x, y, r] of pts) circle(ctx, x - 1, y - 1.5, r * 0.65, f[1]);
    circle(ctx, -2, -3, 2.5, f[2]);
  },

  palm(ctx, R, sh, th) {
    const n = 8;
    const rot = R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU + (R() - 0.5) * 0.3;
      const L = 22 + R() * 6;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(L * 0.5, -6, L, 1);
      ctx.quadraticCurveTo(L * 0.5, 4, 0, 0);
      ctx.fillStyle = K(sh, i % 2 ? '#3f6b26' : '#4f7f2e');
      ctx.fill();
      if (!sh) {
        ctx.strokeStyle = '#2a4a18'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(L * 0.5, -1.5, L - 1, 1); ctx.stroke();
      }
      ctx.restore();
    }
    circle(ctx, 0, 0, 4.5, K(sh, '#6b4f2c'));
    if (!sh) for (const [x, y] of [[-2, -1], [2, 1], [0, 2.5]]) circle(ctx, x, y, 1.8, '#4a3418');
  },

  building(ctx, R, sh) {
    const w = 84, h = 58;
    const palette = [['#8a7f68', '#a39880'], ['#7b7f6c', '#959a84'], ['#8c7058', '#a6876c']];
    const [c0, c1] = palette[(R() * palette.length) | 0];
    fillRR(ctx, -w / 2, -h / 2, w, h, 3, K(sh, c0), sh ? null : '#3e392f', 2.5);
    if (sh) return;
    // flat roof with parapet
    fillRR(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 2, c1, 'rgba(60,55,45,0.5)', 1);
    // AC units, hatch
    fillRR(ctx, -w / 2 + 12, -h / 2 + 12, 16, 12, 2, '#6a6a66', '#3a3a36', 1);
    circle(ctx, -w / 2 + 20, -h / 2 + 18, 4, '#4a4a46');
    fillRR(ctx, 14, 6, 14, 14, 2, '#5c5c56', '#33332f', 1);
    ctx.strokeStyle = 'rgba(70,64,52,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-w / 2 + 5, 4); ctx.lineTo(w / 2 - 5, 4); ctx.stroke();
    // damage
    if (R() < 0.5) {
      circle(ctx, 18 - R() * 30, -8 + R() * 10, 7, 'rgba(30,25,20,0.55)');
    }
  },

  hangar(ctx, R, sh) {
    const w = 124, h = 84;
    fillRR(ctx, -w / 2, -h / 2, w, h, 6, K(sh, '#6b7258'), sh ? null : '#2e3226', 3);
    if (sh) return;
    // curved roof shading (light at top, dark at bottom)
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, '#a3aa8c'); g.addColorStop(0.45, '#7b8266'); g.addColorStop(1, '#4b5140');
    fillRR(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 4, g);
    ctx.strokeStyle = 'rgba(40,44,32,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = -w / 2 + 16; x < w / 2 - 4; x += 14) { ctx.moveTo(x, -h / 2 + 4); ctx.lineTo(x, h / 2 - 4); }
    ctx.stroke();
    // doors
    ctx.fillStyle = '#3a3e30';
    ctx.fillRect(w / 2 - 6, -h / 2 + 14, 6, h - 28);
  },

  crate(ctx, R, sh) {
    fillRR(ctx, -10, -10, 20, 20, 2, K(sh, '#8a6a3a'), sh ? null : '#3f2d16', 2);
    if (sh) return;
    ctx.strokeStyle = '#5c4422'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(7, 7); ctx.moveTo(7, -7); ctx.lineTo(-7, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,170,110,0.4)'; ctx.lineWidth = 1;
    ctx.strokeRect(-7, -7, 14, 14);
  },

  barrel(ctx, R, sh) {
    const cols = ['#5a6b34', '#8a2a22', '#3f5a6e', '#6b6a62'];
    const col = cols[(R() * cols.length) | 0];
    circle(ctx, 0, 0, 8, K(sh, col), sh ? null : '#1f1f1a', 2);
    if (sh) return;
    circle(ctx, 0, 0, 5.5, null, 'rgba(0,0,0,0.35)', 1.2);
    circle(ctx, -2.5, -2.5, 1.8, 'rgba(255,255,255,0.35)');
    circle(ctx, 2.5, 1.5, 1.4, '#222');
  },

  tent(ctx, R, sh) {
    const w = 48, h = 38;
    fillRR(ctx, -w / 2, -h / 2, w, h, 4, K(sh, '#5a6338'), sh ? null : '#2a2f18', 2);
    if (sh) return;
    ctx.fillStyle = '#6d7745';
    ctx.beginPath(); ctx.moveTo(-w / 2 + 2, -h / 2 + 2); ctx.lineTo(w / 2 - 2, -h / 2 + 2); ctx.lineTo(w / 2 - 2, 0); ctx.lineTo(-w / 2 + 2, 0); ctx.fill();
    ctx.strokeStyle = '#2f3519'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,45,25,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const x of [-12, 0, 12]) { ctx.moveTo(x, -h / 2 + 2); ctx.lineTo(x, h / 2 - 2); }
    ctx.stroke();
    // guy ropes
    ctx.strokeStyle = 'rgba(200,190,150,0.5)';
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2 - 8, 0); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2 + 8, 0); ctx.stroke();
  },

  sandbags(ctx, R, sh) {
    // gently curved two-row wall, ~56px long
    const rows = [[7, 0, 15], [6, 0.5, 7]];
    for (let ri = 0; ri < rows.length; ri++) {
      const [n, shift, yOff] = rows[ri];
      for (let i = 0; i < n; i++) {
        const u = (i + shift) / 6 - 0.5; // -0.5..0.5
        const x = u * 58, y = yOff - 8 + u * u * 26;
        ctx.save(); ctx.translate(x, y); ctx.rotate(u * 0.9);
        fillRR(ctx, -5.5, -4.5, 11, 9, 2, K(sh, ri ? '#bba672' : '#9e8a5a'), sh ? null : '#4e4128', 1.6);
        ctx.restore();
      }
    }
  },

  wreck(ctx, R, sh) {
    const w = 56, h = 34;
    if (!sh) {
      circle(ctx, 4, 2, 30, 'rgba(15,12,10,0.25)');
    }
    // treads
    fillRR(ctx, -w / 2, -h / 2, w, 9, 2, K(sh, '#2a2724'));
    fillRR(ctx, -w / 2 + 4, h / 2 - 9, w - 6, 9, 2, K(sh, '#2a2724'));
    fillRR(ctx, -w / 2 + 3, -h / 2 + 6, w - 8, h - 12, 3, K(sh, '#4a3a2e'), sh ? null : '#1c1612', 2);
    if (sh) return;
    circle(ctx, -2, 0, 9, '#3a2e25', '#1c1612', 1.5);
    ctx.strokeStyle = '#2a221c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(22, 8); ctx.stroke();
    // rust & soot
    for (let i = 0; i < 6; i++) circle(ctx, (R() - 0.5) * 36, (R() - 0.5) * 16, 2 + R() * 3, R() < 0.5 ? 'rgba(140,70,30,0.6)' : 'rgba(10,8,6,0.6)');
  },

  container(ctx, R, sh) {
    const w = 66, h = 26;
    const cols = ['#2f5f8a', '#b0522a', '#6e3a2a', '#4c6a34', '#8a7a2a'];
    const col = cols[(R() * cols.length) | 0];
    fillRR(ctx, -w / 2, -h / 2, w, h, 1.5, K(sh, col), sh ? null : '#1a1a1a', 2);
    if (sh) return;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = -w / 2 + 5; x < w / 2; x += 4.5) { ctx.moveTo(x, -h / 2 + 2); ctx.lineTo(x, h / 2 - 2); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.moveTo(-w / 2 + 2, -h / 2 + 2); ctx.lineTo(w / 2 - 2, -h / 2 + 2); ctx.stroke();
  },

  radar(ctx, R, sh) {
    fillRR(ctx, -20, -20, 40, 40, 4, K(sh, '#6a6c62'), sh ? null : '#2c2d28', 2);
    if (!sh) {
      ctx.fillStyle = '#585a50';
      ctx.fillRect(-14, -14, 28, 28);
    }
    ctx.save();
    ctx.rotate(-0.6);
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 22, 0, 0, TAU);
    ctx.fillStyle = K(sh, '#d6d6cc'); ctx.fill();
    if (!sh) {
      ctx.strokeStyle = '#5a5a52'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-2, 0, 5, 16, 0, 0, TAU); ctx.strokeStyle = 'rgba(90,90,80,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#3a3a34'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, 0); ctx.stroke();
      circle(ctx, 12, 0, 2.5, '#c0362a');
    }
    ctx.restore();
  },

  fence(ctx, R, sh, th, d) {
    const raw = d.s || 1;
    const L = raw > 8 ? raw : raw * 100;
    // posts every 16px, wire between
    ctx.strokeStyle = K(sh, '#8a8a80');
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const o of [-2, 2]) { ctx.moveTo(-L / 2, o); ctx.lineTo(L / 2, o); }
    ctx.stroke();
    if (!sh) {
      ctx.strokeStyle = 'rgba(160,160,150,0.5)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.lineTo(L / 2, 0); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (let x = -L / 2; x <= L / 2 + 0.1; x += 16) {
      ctx.fillStyle = K(sh, '#4a4740');
      ctx.fillRect(x - 2, -2.5, 4, 5);
    }
  },

  tank_trap(ctx, R, sh) {
    ctx.lineCap = 'butt';
    const beam = (a, len, w) => {
      ctx.save(); ctx.rotate(a);
      ctx.fillStyle = K(sh, '#4a4945');
      ctx.fillRect(-len / 2, -w / 2, len, w);
      if (!sh) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-len / 2, -w / 2, len, w / 3); }
      ctx.restore();
    };
    beam(Math.PI / 4, 26, 5);
    beam(-Math.PI / 4, 26, 5);
    beam(0, 18, 5);
    if (!sh) circle(ctx, 0, 0, 3, '#2a2926');
  },

  fuel_tank(ctx, R, sh) {
    circle(ctx, 0, 0, 30, K(sh, '#c9c7bd'), sh ? null : '#4a4942', 2.5);
    if (sh) return;
    const g = ctx.createRadialGradient(-10, -10, 2, 0, 0, 30);
    g.addColorStop(0, '#f0efe8'); g.addColorStop(1, '#a5a398');
    circle(ctx, 0, 0, 28, g);
    for (const r of [20, 12]) circle(ctx, 0, 0, r, null, 'rgba(70,70,60,0.35)', 1.5);
    circle(ctx, 0, 0, 4, '#6a6960');
    // ladder & band
    ctx.strokeStyle = '#5a5950'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, 28); ctx.stroke();
    ctx.fillStyle = '#c0362a';
    ctx.fillRect(-28, -3, 6, 6);
  },
};
