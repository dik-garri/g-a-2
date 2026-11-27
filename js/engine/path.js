// Polyline route sampled by distance travelled. Used for ground path and air path.

export class Route {
  /** @param {Array<[number, number]>} points */
  constructor(points) {
    this.points = points.map((p) => [p[0], p[1]]);
    const n = this.points.length;
    this.segLen = new Float64Array(Math.max(0, n - 1));
    this.segAngle = new Float64Array(Math.max(0, n - 1));
    this.cum = new Float64Array(n); // cumulative distance at each waypoint
    let total = 0;
    for (let i = 0; i < n - 1; i++) {
      const [x0, y0] = this.points[i];
      const [x1, y1] = this.points[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0);
      this.segLen[i] = len;
      this.segAngle[i] = Math.atan2(y1 - y0, x1 - x0);
      total += len;
      this.cum[i + 1] = total;
    }
    this.length = total;
    this.end = this.points[n - 1];
  }

  /** Index of the segment containing distance d (binary search over cumulative lengths). */
  segmentAt(d) {
    const n = this.segLen.length;
    if (n === 0) return -1;
    if (d <= 0) return 0;
    if (d >= this.length) return n - 1;
    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.cum[mid] <= d) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /**
   * Writes position at distance d into `out.x`, `out.y` and returns the segment heading (rad).
   * Avoids allocations: pass any object with x/y fields.
   */
  sample(d, out) {
    const i = this.segmentAt(d);
    if (i < 0) {
      out.x = this.points[0][0];
      out.y = this.points[0][1];
      return 0;
    }
    const len = this.segLen[i];
    const t = len > 0 ? Math.min(1, Math.max(0, (d - this.cum[i]) / len)) : 0;
    const [x0, y0] = this.points[i];
    const [x1, y1] = this.points[i + 1];
    out.x = x0 + (x1 - x0) * t;
    out.y = y0 + (y1 - y0) * t;
    return this.segAngle[i];
  }
}

/** Shortest signed angular difference b - a in (-PI, PI]. */
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Frame-rate independent approach of angle a toward b with exponential rate k (1/s). */
export function turnToward(a, b, k, dt) {
  return a + angleDiff(a, b) * (1 - Math.exp(-k * dt));
}
