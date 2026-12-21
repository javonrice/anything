// Helpers shared by every part. Parts never contain vehicle-specific numbers: they ask the body where its surface is.
import { ST, mesh, merge, mirror, both, sweep, slice, resample, tube, loops, flange, offset, clip, refine, lathe, move, rot, map, softBox, slab, grid, facet, clamp, orient, bounds } from '../core/geom.js';

// Where a straight line hits the surface. axis: 0 = from the front/rear, 1 = from above, 2 = from the driver's side.
export function probe(m, axis, a, b, pick = 'max') {
  const [A, B] = axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1]; let best = null; const v = m.v;
  for (let t = 0; t < m.i.length; t += 3) {
    const p = m.i[t] * ST, q = m.i[t + 1] * ST, r = m.i[t + 2] * ST, x1 = v[p + A], y1 = v[p + B], x2 = v[q + A], y2 = v[q + B], x3 = v[r + A], y3 = v[r + B], d = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3); if (Math.abs(d) < 1e-12) continue;
    const l = ((y2 - y3) * (a - x3) + (x3 - x2) * (b - y3)) / d, u = ((y3 - y1) * (a - x3) + (x1 - x3) * (b - y3)) / d, w = 1 - l - u; if (l < -1e-4 || u < -1e-4 || w < -1e-4) continue;
    const h = l * v[p + axis] + u * v[q + axis] + w * v[r + axis]; if (!best || (pick === 'max' ? h > best.h : h < best.h)) best = { h, n: [3, 4, 5].map(k => l * v[p + k] + u * v[q + k] + w * v[r + k]) };
  }
  return best;
}
// Outline of the body at height h, as a path other parts can follow. kind: nose, tail or side.
export function outline(ctx, h, kind, { from = 0, to = 9, step = .025, out = 0 } = {}) {
  const L = ctx.d.L, pts = []; for (const s of slice(ctx.base.lower, h)) for (const p of s) if (p[4] < 4.02) pts.push([p[0], p[1]]);
  const key = kind === 'nose' ? p => p[1] + p[0] : kind === 'tail' ? p => p[1] + L - p[0] : p => p[0];
  const P = pts.filter(p => kind === 'side' ? p[0] >= from - .05 && p[0] <= to + .05 && p[1] > .4 : key(p) <= to + .05 && (kind === 'nose' ? p[0] < L / 2 : p[0] > L / 2)).sort((a, b) => key(a) - key(b)); const u = []; for (const p of P) if (!u.length || Math.hypot(p[0] - u[u.length - 1][0], p[1] - u[u.length - 1][1]) > .004) u.push(p);
  let c = u.filter(p => key(p) <= to && key(p) >= from); if (c.length < 2) return [];
  if (kind !== 'side') { c = [...c.slice(c[0][1] < .01 ? 1 : 0).reverse().map(([x, z]) => [x, -z]), ...c]; }
  c = resample(c, step); return c.map((p, i) => { const a = c[Math.max(0, i - 2)], b = c[Math.min(c.length - 1, i + 2)]; let ox = -(b[1] - a[1]), oz = b[0] - a[0]; if (kind === 'tail') { ox = -ox; oz = -oz; } const l = Math.hypot(ox, oz) || 1; ox /= l; oz /= l; if (kind === 'side' && oz < 0) { ox = -ox; oz = -oz; } return [p[0] + ox * out, h, p[1] + oz * out, ox, oz]; });
}
export const rail = (ctx, h, kind, prof, o) => { const p = outline(ctx, h, kind, o); return p.length < 2 ? mesh() : sweep(p, prof); };
// rounded bar outline [out, up]
export const barProfile = (depth, height, r = .012, n = 4) => { const o = [], c = [[depth - r, height / 2 - r, 0], [r - .02, height / 2 - r, 1], [r - .02, -height / 2 + r, 2], [depth - r, -height / 2 + r, 3]]; for (const [x, y, k] of c) for (let i = 0; i <= n; i++) { const a = (k + i / n) * Math.PI / 2; o.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return o; };
export const edge = (m, r = .006, seg = 6, lift = 0) => merge(loops(m).map(l => { const p = resample(l.map(q => q.map((c, k) => k < 3 ? c + q[k + 3] * lift : c)), .02, l.closed); return tube(p, r, seg, l.closed); }));
export const setUV = (m, f) => { const o = { v: m.v.slice(), i: m.i }; for (let k = 0; k < o.v.length; k += ST) { const [a, b] = f(o.v[k], o.v[k + 1], o.v[k + 2], k); o.v[k + 6] = a; o.v[k + 7] = b; } return o; };
// Slice a region into parallel bars. coord picks the direction to repeat along.
export function bars(m, coord, pitch, duty = .5, thick = .012, fine = .012) {
  const f = (v, k) => { const c = coord(v, k) / pitch, t = Math.abs(c - Math.floor(c) - .5) * 2; return (t - duty) * pitch / 2; }, g = clip(refine(m, f, pitch * .5, 4, 0), f); return merge(g, flange(g, thick));
}
// Lamp housing: clear or coloured cover, dark bowl behind it, and round units inside.
export function lamp(region, { cover = 'lensClear', depth = .055, units = [], inner = 'lampBowl', unitMat = 'chrome', bezel, dir = -1 }) {
  const o = [[cover, offset(region, .001)], [inner, offset(region, -depth)], [inner, flange(region, depth)]]; if (bezel) o.push([bezel, edge(region, .007)]);
  for (const u of units) { const p = near(region, u.w, u.y, dir); if (!p) continue; const r = u.r, b = lathe([[-.030, .002], [-.028, r * .45], [-.012, r * .85], [0, r], [.003, r * 1.02], [.003, r * 1.10], [-.02, r * 1.10]], 28, 30, true), bulb = lathe([[.004, .0005], [.002, r * .3], [-.008, r * .46], [-.02, r * .5]], 20), pl = x => { let g = rot(x, 'y', dir < 0 ? -Math.PI / 2 : Math.PI / 2); return move(g, p[0] - dir * (u.in ?? .028), p[1], p[2]); }; o.push([unitMat, pl(b)], [u.glow || 'glow', pl(bulb)]); }
  return o;
}
// Point on a region closest to (distance around the corner, height).
export function near(m, w, y, dir) { let b = null, bd = 1e9, x0 = dir < 0 ? 1e9 : -1e9; for (let k = 0; k < m.v.length; k += ST) x0 = dir < 0 ? Math.min(x0, m.v[k]) : Math.max(x0, m.v[k]); const X = m.x0 ?? x0; for (let k = 0; k < m.v.length; k += ST) { const ww = m.v[k + 2] + Math.max(0, dir < 0 ? m.v[k] - X : X - m.v[k]), d = Math.hypot(ww - w, m.v[k + 1] - y); if (d < bd) { bd = d; b = [m.v[k], m.v[k + 1], m.v[k + 2]]; } } return b; }
// Wing section lofted across the car.
export function wing({ x, y, half, chord, thick = .018, back = .05, drop = 0, tip = .8, tilt = .08, n = 24 }) {
  const P = []; for (let i = 0; i <= n; i++) { const t = -1 + 2 * i / n, a = Math.abs(t), z = t * half, c = chord * (1 - (1 - tip) * a ** 3), xx = x + back * a * a, yy = y - drop * a ** 4, row = []; for (let k = 0; k <= 20; k++) { const g = k / 20 * 2 * Math.PI, u = (1 - Math.cos(g)) / 2, th = Math.sin(g) * thick * (1.3 * Math.sqrt(u + .002) * (1 - u) * 1.6 + .12); row.push([xx + u * c, yy + th + u * c * tilt + (u > .85 ? (u - .85) * .12 * c * 6 : 0), z]); } P.push(row); }
  const g = grid(P, { closeCols: true }), cap = e => { const r = P[e], m = mesh(), c = r.reduce((s, p) => s.map((q, k) => q + p[k] / r.length), [0, 0, 0]); for (const p of [c, ...r]) m.v.push(...p, 0, 0, e ? 1 : -1, 0, 0, 0, 0); for (let k = 1; k < r.length; k++) e ? m.i.push(0, k + 1, k) : m.i.push(0, k, k + 1); return m; };
  return facet(orient(merge(g, cap(0), cap(n))), 50);
}
export { ST, merge, mirror, both, sweep, tube, loops, flange, offset, lathe, move, rot, map, softBox, slab, grid, resample, clamp, mesh, facet, orient, bounds };
