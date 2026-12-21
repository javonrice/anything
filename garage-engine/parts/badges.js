// Helpers for raised badges: wire scripts, block letters and small crests, fixed flat onto any body panel.
import { ST, merge, map, slab, tube, resample, flange, probe } from './kit.js';
import { spline } from '../core/geom.js';
// Where a badge sits: a point on the car, which way is right for someone reading it, up, and out.
export function seat(m, axis, a, b, { flip = 1, pick, lean } = {}) { // axis 2: car's side, flip -1 for the far side; axis 0: front or rear
  const h = probe(m, axis, a, b, pick ?? 'max'); if (!h) return null; let n = h.n.slice(), p = axis === 2 ? [a, b, h.h] : [h.h, a, b]; if (lean) n = lean;
  if (flip < 0) { p[2] = -p[2]; n[2] = -n[2]; } const L = Math.hypot(...n); n = n.map(x => x / L); let r = [n[2], 0, -n[0]]; const l = Math.hypot(...r); r = r.map(x => x / l); const u = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]]; return { p, r, u, n };
}
// Badges are drawn flat: x to the right, y up, z out of the panel. This puts them on the car.
export const fix = (s, m, out = 0) => { const f = (x, y, z) => [0, 1, 2].map(k => s.r[k] * x + s.u[k] * y + s.n[k] * z); return map(m, (x, y, z) => f(x, y, z + out).map((v, k) => v + s.p[k]), f); };
export const place = (s, parts, out) => s ? parts.map(([mat, m]) => [mat, fix(s, m, out)]) : [];
// Handwriting as bent wire. Strokes are lists of points; size maps drawing units to metres.
export function wire(strokes, size, r) { return merge(strokes.map(p => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const X = spline(c.map((t, i) => [t, p[i][0]])), Y = spline(c.map((t, i) => [t, p[i][1]])), n = Math.ceil(c.at(-1) * 2.2), q = []; for (let i = 0; i <= n; i++) { const t = c.at(-1) * i / n; q.push([X(t) * size, Y(t) * size, r * .55]); } return tube(q, t => r * (t < .06 ? .45 + t * 9.2 : t > .94 ? .45 + (1 - t) * 9.2 : 1), 7); })); }
export const block = (polys, size, depth) => merge(polys.map(p => slab(p.map(([x, y]) => [x * size, y * size]), depth, depth * .3)));
export { slab, merge, map };
