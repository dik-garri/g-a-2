// Sprite cache: procedurally drawn images rendered once per (key, scale) into offscreen canvases.
// Sprites are authored in world units centred on (0,0); drawn back at world size so they stay
// pixel-crisp under the world transform.
import { makeCanvas } from './util.js';

export class SpriteCache {
  constructor() {
    this.scale = 1;
    this.map = new Map();
  }

  setScale(s) {
    if (Math.abs(s - this.scale) > 1e-4) {
      this.scale = s;
      this.map.clear();
    }
  }

  /**
   * Get (or build) a sprite.
   * @param {string} key
   * @param {number} w world width  (sprite is centred, spans -w/2..w/2)
   * @param {number} h world height
   * @param {(ctx:CanvasRenderingContext2D)=>void} draw  draws in world units around (0,0)
   */
  get(key, w, h, draw) {
    let sp = this.map.get(key);
    if (sp) return sp;
    const s = this.scale;
    const c = makeCanvas(w * s, h * s);
    const ctx = c.getContext('2d');
    ctx.setTransform(c.width / w, 0, 0, c.height / h, c.width / 2, c.height / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    draw(ctx);
    sp = { c, w, h, tints: null };
    this.map.set(key, sp);
    return sp;
  }

  /** Solid-colour silhouette of a sprite (for hit flash / slow tint / shadows). */
  tint(sp, color) {
    if (!sp.tints) sp.tints = {};
    let t = sp.tints[color];
    if (t) return t;
    const c = makeCanvas(sp.c.width, sp.c.height);
    const ctx = c.getContext('2d');
    ctx.drawImage(sp.c, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    t = { c, w: sp.w, h: sp.h };
    sp.tints[color] = t;
    return t;
  }
}
