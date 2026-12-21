// Geometry kernel. No dependencies: runs the same in a browser and in Node.
// Space: x = distance back from the nose, y = up from the ground, z = towards the driver's side (metres).
// A mesh is {v, i}: v is a flat list with ST numbers per vertex, i is triangle indices.
export const ST = 10; // x y z | nx ny nz | u v | q (section zone) | s (station before warping)
export const mesh = () => ({ v: [], i: [] });
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- curves ----------
// Smooth curve through [x, value] points (natural cubic spline, flat beyond the ends).
export function spline(p) {
  const n = p.length; if (n === 1) return () => p[0][1];
  const h = [], a = p.map(q => q[1]), m = Array(n).fill(0), mu = [0], z = [0];
  for (let i = 0; i < n - 1; i++) h.push(p[i + 1][0] - p[i][0]);
  for (let i = 1; i < n - 1; i++) {
    const al = 3 * ((a[i + 1] - a[i]) / h[i] - (a[i] - a[i - 1]) / h[i - 1]), l = 2 * (p[i + 1][0] - p[i - 1][0]) - h[i - 1] * mu[i - 1];
    mu.push(h[i] / l); z.push((al - h[i - 1] * z[i - 1]) / l);
  }
  for (let i = n - 2; i > 0; i--) m[i] = z[i] - mu[i] * m[i + 1];
  return x => {
    if (x <= p[0][0]) return a[0]; if (x >= p[n - 1][0]) return a[n - 1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const d = x - p[i][0], b = (a[i + 1] - a[i]) / h[i] - h[i] * (m[i + 1] + 2 * m[i]) / 3;
    return a[i] + d * (b + d * (m[i] + d * (m[i + 1] - m[i]) / (3 * h[i])));
  };
}
// Same idea but never overshoots: for lines with tight corners such as a roof profile.
export function pchip(p) {
  const n = p.length; if (n === 1) return () => p[0][1];
  const h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h.push(p[i + 1][0] - p[i][0]); d.push((p[i + 1][1] - p[i][1]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); } }
  return x => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const t = (x - p[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
// Polygon with rounded corners. A corner may carry its own radius as a third number.
export function roundPoly(p, r = 0.02, seg = 5) {
  const o = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], rr = b[2] ?? r;
    const l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const u = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], w = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
    const ang = Math.acos(clamp(u[0] * w[0] + u[1] * w[1], -1, 1));
    const k = Math.min(rr / Math.tan(ang / 2), l1 * .48, l2 * .48);
    if (rr < 1e-5 || ang > 3.05) { o.push([b[0], b[1]]); continue; }
    for (let j = 0; j <= seg; j++) { const t = j / seg, s = 1 - t; o.push([0, 1].map(d => s * s * (b[d] + u[d] * k) + 2 * s * t * b[d] + t * t * (b[d] + w[d] * k))); }
  }
  return o;
}
export const circle = (x, y, r, n = 40, a0 = 0) => [...Array(n)].map((_, i) => [x + r * Math.cos(a0 + i / n * 2 * Math.PI), y + r * Math.sin(a0 + i / n * 2 * Math.PI)]);
// Signed distance to a polygon (negative inside), with a cheap answer when far away.
export function polyField(p) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const n = p.length;
  return (x, y) => {
    const ox = Math.max(x0 - x, x - x1), oy = Math.max(y0 - y, y - y1), far = Math.max(ox, oy); if (far > .12) return far;
    let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const a = p[i], b = p[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = wx - ex * t, dy = wy - ey * t;
      d = Math.min(d, dx * dx + dy * dy);
      const c1 = y >= a[1], c2 = y < b[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}

// ---------- building ----------
// Surface from a grid of points P[row][col] = [x, y, z, q, s]. `creases` lists columns that stay sharp.
export function grid(P, { creases = [], flip = false, closeCols = false } = {}) {
  const m = mesh(), R = P.length, C = P[0].length, cuts = [0, ...creases.filter(c => c > 0 && c < C - 1), C - 1];
  const U = [0]; for (let i = 1; i < R; i++) { const j = C >> 1; U.push(U[i - 1] + Math.hypot(...[0, 1, 2].map(k => P[i][j][k] - P[i - 1][j][k]))); }
  const V = [0]; for (let j = 1; j < C; j++) { const i = R >> 1; V.push(V[j - 1] + Math.hypot(...[0, 1, 2].map(k => P[i][j][k] - P[i][j - 1][k]))); }
  for (let g = 0; g < cuts.length - 1; g++) {
    const a = cuts[g], b = cuts[g + 1], w = b - a + 1, base = m.v.length / ST;
    for (let i = 0; i < R; i++) for (let j = a; j <= b; j++) {
      let n = [0, 0, 0];
      for (const e of [1, 2, 3]) {
        const i0 = Math.max(0, i - e), i1 = Math.min(R - 1, i + e);
        let j0 = Math.max(a, j - e), j1 = Math.min(b, j + e);
        if (closeCols && a === 0 && b === C - 1) { if (j === 0) j0 = C - 1 - e; if (j === C - 1) j1 = e; }
        const A = P[i0][j], B = P[i1][j], D = P[i][j0], E = P[i][j1];
        const ax = B[0] - A[0], ay = B[1] - A[1], az = B[2] - A[2], bx = E[0] - D[0], by = E[1] - D[1], bz = E[2] - D[2];
        n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; const l = Math.hypot(...n); if (l > 1e-10) { n = n.map(c => (flip ? -c : c) / l); break; } n = [0, 1, 0];
      }
      const p = P[i][j]; m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], U[i], V[j], p[3] ?? 0, p[4] ?? p[0]);
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < w - 1; j++) {
      const p = base + i * w + j, q = p + w; if (flip) m.i.push(p, p + 1, q, q, p + 1, q + 1); else m.i.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  return m;
}
export function merge(...ms) { const o = mesh(); for (const m of ms.flat()) { if (!m || !m.i.length) continue; const b = o.v.length / ST; for (const x of m.v) o.v.push(x); for (const k of m.i) o.i.push(k + b); } return o; }
export function map(m, f, nf) { const o = { v: m.v.slice(), i: m.i.slice() }; for (let k = 0; k < o.v.length; k += ST) { const p = f(o.v[k], o.v[k + 1], o.v[k + 2]); o.v[k] = p[0]; o.v[k + 1] = p[1]; o.v[k + 2] = p[2]; if (nf) { const n = nf(o.v[k + 3], o.v[k + 4], o.v[k + 5]), l = Math.hypot(...n) || 1; o.v[k + 3] = n[0] / l; o.v[k + 4] = n[1] / l; o.v[k + 5] = n[2] / l; } } return o; }
export const move = (m, x, y, z) => map(m, (a, b, c) => [a + x, b + y, c + z]);
export const scale = (m, x, y = x, z = x) => { const o = map(m, (a, b, c) => [a * x, b * y, c * z], (a, b, c) => [a / x, b / y, c / z]); if (x * y * z < 0) turn(o); return o; };
export const mirror = m => scale(m, 1, 1, -1);
export function turn(m) { for (let k = 0; k < m.i.length; k += 3) { const t = m.i[k]; m.i[k] = m.i[k + 1]; m.i[k + 1] = t; } return m; }
export function rot(m, axis, a) {
  const c = Math.cos(a), s = Math.sin(a), f = axis === 'x' ? (x, y, z) => [x, c * y - s * z, s * y + c * z] : axis === 'y' ? (x, y, z) => [c * x + s * z, y, -s * x + c * z] : (x, y, z) => [c * x - s * y, s * x + c * y, z];
  return map(m, f, f);
}
export const both = m => merge(m, mirror(m));
export const bounds = m => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < m.v.length; k += ST) for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], m.v[k + j]); b[j + 3] = Math.max(b[j + 3], m.v[k + j]); } return b; };
// Recompute normals, keeping edges sharper than `deg` crisp. Used for hard-surface parts.
export function facet(m, deg = 35) {
  const T = m.i.length / 3, fn = [], at = new Map(), K = k => `${Math.round(m.v[k * ST] * 2e4)},${Math.round(m.v[k * ST + 1] * 2e4)},${Math.round(m.v[k * ST + 2] * 2e4)}`, o = mesh(), lim = Math.cos(deg * Math.PI / 180);
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [0, 1, 2].map(k => m.i[t * 3 + k] * ST), u = [0, 1, 2].map(k => m.v[b + k] - m.v[a + k]), w = [0, 1, 2].map(k => m.v[c + k] - m.v[a + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); fn.push([...n, l]);
    if (l > 1e-14) for (let k = 0; k < 3; k++) { const key = K(m.i[t * 3 + k]); (at.get(key) || at.set(key, []).get(key)).push(t); }
  }
  const seen = new Map();
  for (let t = 0; t < T; t++) {
    const f = fn[t]; if (f[3] <= 1e-14) continue;
    for (let k = 0; k < 3; k++) {
      const vi = m.i[t * 3 + k], n = [0, 0, 0], key = K(vi);
      for (const g of at.get(key)) { const h = fn[g]; if ((f[0] * h[0] + f[1] * h[1] + f[2] * h[2]) / (f[3] * h[3]) > lim) { n[0] += h[0]; n[1] += h[1]; n[2] += h[2]; } }
      const l = Math.hypot(...n) || 1, nn = n.map(c => c / l), id = vi + '|' + nn.map(c => Math.round(c * 200)).join(); let ix = seen.get(id);
      if (ix === undefined) { ix = o.v.length / ST; seen.set(id, ix); const b = vi * ST; o.v.push(m.v[b], m.v[b + 1], m.v[b + 2], nn[0], nn[1], nn[2], m.v[b + 6], m.v[b + 7], m.v[b + 8], m.v[b + 9]); }
      o.i.push(ix);
    }
  }
  return o;
}
// Turn an [axial, radius] outline around the z axis.
// Spin a [z, radius] profile. The solid side faces out when z rises along the profile; pass inward = true when it falls.
export function lathe(pr, seg = 64, creaseDeg = 30, inward = false) {
  if (inward) pr = pr.slice().reverse();
  const P = []; for (let i = 0; i <= seg; i++) { const a = i / seg * 2 * Math.PI; P.push(pr.map(([z, r]) => [Math.cos(a) * r, Math.sin(a) * r, z])); }
  const cr = []; for (let j = 1; j < pr.length - 1; j++) { const a = Math.atan2(pr[j][1] - pr[j - 1][1], pr[j][0] - pr[j - 1][0]), b = Math.atan2(pr[j + 1][1] - pr[j][1], pr[j + 1][0] - pr[j][0]); let d = Math.abs(a - b); if (d > Math.PI) d = 2 * Math.PI - d; if (d > creaseDeg * Math.PI / 180) cr.push(j); }
  // wrap normals across the seam by building one extra row each side
  const Q = [P[seg - 1], ...P, P[1]], g = grid(Q, { creases: cr }), C = pr.length, o = mesh();
  // drop first and last strips
  let base = 0; const cuts = [0, ...cr, C - 1]; o.v = g.v;
  for (let k = 0; k < cuts.length - 1; k++) { const w = cuts[k + 1] - cuts[k] + 1, n = (seg + 2) * (w - 1) * 6, st = (w - 1) * 6; for (let t = st; t < n - st; t++) o.i.push(g.i[base + t]); base += n; }
  return o;
}
// Sweep a closed or open [out, up] outline along a path of [x, y, z, ox, oz] (ox, oz = outward direction in plan).
export function sweep(path, prof, { close = true, caps = true, deg = 35 } = {}) {
  const pr = close ? [...prof, prof[0]] : prof, P = path.map((p, i) => { const k = typeof prof[0][0] === 'function' ? 1 : 1; return pr.map(([o, u]) => [p[0] + p[3] * o * k, p[1] + u, p[2] + p[4] * o * k]); });
  const g = grid(P, {}); let m = g;
  if (caps && close) for (const [e, f] of [[0, 1], [P.length - 1, 0]]) { const b = m.v.length / ST, t = earcut(prof); for (const [o, u] of prof) { const p = path[e]; m.v.push(p[0] + p[3] * o, p[1] + u, p[2] + p[4] * o, 0, 0, 1, o, u, 0, p[0]); } for (let k = 0; k < t.length; k += 3) f ? m.i.push(b + t[k], b + t[k + 1], b + t[k + 2]) : m.i.push(b + t[k], b + t[k + 2], b + t[k + 1]); }
  return facet(orient(m), deg);
}
// Flip a closed-ish mesh so its volume is positive (faces point out).
export function orient(m) { let vol = 0; for (let k = 0; k < m.i.length; k += 3) { const [a, b, c] = [0, 1, 2].map(j => m.i[k + j] * ST), v = m.v; vol += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) - v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]); } if (vol < 0) turn(m); return m; }
export function earcut(p) {
  const n = p.length, A = p.reduce((s, a, i) => { const b = p[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), ix = [...Array(n).keys()]; if (A < 0) ix.reverse(); const o = [];
  const cr = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); let guard = 0;
  while (ix.length > 3 && guard++ < 5000) {
    let done = false;
    for (let i = 0; i < ix.length; i++) { const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length]; if (cr(a, b, c) <= 1e-14) continue; if (ix.some(q => q !== a && q !== b && q !== c && cr(a, b, q) > 0 && cr(b, c, q) > 0 && cr(c, a, q) > 0)) continue; o.push(a, b, c); ix.splice(i, 1); done = true; break; }
    if (!done) { ix.splice(0, 1); }
  }
  o.push(...ix.slice(0, 3)); return o;
}
// Solid slab from a flat outline in (x, y), depth along z, with an optional bevel on the front edge.
export function slab(poly, depth, bevel = 0) {
  const n = poly.length, t = earcut(poly), m = mesh(), A = poly.reduce((s, a, i) => { const b = poly[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), sg = Math.sign(A), inset = d => poly.map((b, i) => { const a = poly[(i + n - 1) % n], c = poly[(i + 1) % n]; let x = -((c[1] - a[1])) * sg, y = (c[0] - a[0]) * sg; const l = Math.hypot(x, y) || 1; return [b[0] + x / l * d, b[1] + y / l * d]; });
  const L = bevel ? [[poly, 0], [poly, depth - bevel], [inset(bevel), depth]] : [[poly, 0], [poly, depth]];
  for (const [q, z] of L) for (const [x, y] of q) m.v.push(x, y, z, 0, 0, 1, x, y, 0, x);
  for (let k = 0; k < L.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; m.i.push(a, b, a + n, b, b + n, a + n); }
  const top = (L.length - 1) * n; for (let k = 0; k < t.length; k += 3) { m.i.push(t[k], t[k + 2], t[k + 1], top + t[k], top + t[k + 1], top + t[k + 2]); }
  return facet(orient(m), 30);
}
// Box with soft edges, centred on the origin. `k` is how square it is (higher = squarer).
export function softBox(w, h, d, k = 5, n = 14) {
  const P = [], sp = (c, s, e) => Math.sign(c) * Math.abs(c) ** (2 / e);
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI, row = []; for (let j = 0; j <= n * 2; j++) { const b = j / (n * 2) * 2 * Math.PI, c = sp(Math.cos(a), 0, k); row.push([w / 2 * c * sp(Math.cos(b), 0, k), h / 2 * sp(Math.sin(a), 0, k), d / 2 * c * sp(Math.sin(b), 0, k)]); } P.push(row); }
  return orient(grid(P, { closeCols: true }));
}
export function tube(path, r = .006, seg = 8, closed = false) {
  const n = path.length, P = [];
  let up = [0, 1, 0];
  for (let i = 0; i < n + (closed ? 1 : 0); i++) {
    const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], c = path[i % n]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; t = t.map(x => x / l);
    let d = up[0] * t[0] + up[1] * t[1] + up[2] * t[2], u = up.map((x, k) => x - t[k] * d); l = Math.hypot(...u); if (l < 1e-3) { u = Math.abs(t[0]) < .9 ? [1, 0, 0] : [0, 0, 1]; d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = u.map((x, k) => x - t[k] * d); l = Math.hypot(...u); } u = u.map(x => x / l); up = u;
    const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], rr = typeof r === 'function' ? r(i / (n - 1)) : r, row = [];
    for (let j = 0; j <= seg; j++) { const g = j / seg * 2 * Math.PI, cs = Math.cos(g) * rr, sn = Math.sin(g) * rr; row.push([c[0] + u[0] * cs + w[0] * sn, c[1] + u[1] * cs + w[1] * sn, c[2] + u[2] * cs + w[2] * sn]); } P.push(row);
  }
  return grid(P, { closeCols: true, flip: true });
}

// ---------- cutting ----------
// Exact number for a position (0.05 mm steps): equal only for points in the same place.
const weld = (v, a) => { const b = a * ST; return ((Math.round(v[b] * 2e4) + 20000) * 65536 + Math.round(v[b + 1] * 2e4) + 20000) * 131072 + Math.round(v[b + 2] * 2e4) + 65536; };
// Split triangles near the zero line of field f, but only where the line actually bends (straight cuts stay cheap).
export function refine(m, f, edge = .012, passes = 3, tol = .0006) {
  let { v, i } = m; v = v.slice(); const F = [], tmp = new Array(ST); for (let k = 0; k < v.length; k += ST) F.push(f(v, k));
  const ids = new Map(), key = [], pk = a => { let r = key[a]; if (r === undefined) { const w = weld(v, a); r = ids.get(w); if (r === undefined) { r = ids.size; ids.set(w, r); } key[a] = r; } return r; };
  const EP = (a, b) => { const p = pk(a), q = pk(b); return p < q ? p * 1e7 + q : q * 1e7 + p; }, E = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a;
  for (let pass = 0; pass < passes; pass++) {
    const mid = new Map(), need = new Set(), L = (a, b) => { const x = v[a * ST] - v[b * ST], y = v[a * ST + 1] - v[b * ST + 1], z = v[a * ST + 2] - v[b * ST + 2]; return Math.sqrt(x * x + y * y + z * z); };
    for (let t = 0; t < i.length; t += 3) {
      const a = i[t], b = i[t + 1], c = i[t + 2], lo = Math.min(Math.abs(F[a]), Math.abs(F[b]), Math.abs(F[c])); if (lo > .12) continue;
      const l0 = L(a, b), l1 = L(b, c), l2 = L(c, a), mx = Math.max(l0, l1, l2); if (mx <= edge || lo > mx) continue;
      let bent = tol <= 0; if (!bent) for (const [p, q, l] of [[a, b, l0], [b, c, l1], [c, a, l2]]) { if (l < edge * .5) continue; for (let j = 0; j < ST; j++) tmp[j] = (v[p * ST + j] + v[q * ST + j]) / 2; if (Math.abs(f(tmp, 0) - (F[p] + F[q]) / 2) > tol) { bent = true; break; } }
      if (!bent) continue; const lim = Math.max(edge, mx * .6); if (l0 > lim) need.add(EP(a, b)); if (l1 > lim) need.add(EP(b, c)); if (l2 > lim) need.add(EP(c, a));
    }
    if (!need.size) break; const o = [];
    const M = (a, b) => { const k = E(a, b); let r = mid.get(k); if (r === undefined) { if (!before(v, a, b)) { const t = a; a = b; b = t; } r = v.length / ST; for (let j = 0; j < ST; j++) v.push((v[a * ST + j] + v[b * ST + j]) / 2); nrm(v, r); F.push(f(v, r * ST)); mid.set(k, r); } return r; };
    for (let t = 0; t < i.length; t += 3) {
      const a = i[t], b = i[t + 1], c = i[t + 2], ab = need.has(EP(a, b)), bc = need.has(EP(b, c)), ca = need.has(EP(c, a)), n = ab + bc + ca;
      if (!n) o.push(a, b, c);
      else if (n === 3) { const x = M(a, b), y = M(b, c), z = M(c, a); o.push(a, x, z, x, b, y, z, y, c, x, y, z); }
      else if (n === 1) { const [p, q, r] = ab ? [a, b, c] : bc ? [b, c, a] : [c, a, b], x = M(p, q); o.push(p, x, r, x, q, r); }
      else { const [p, q, r] = !ab ? [a, b, c] : !bc ? [b, c, a] : [c, a, b], x = M(q, r), y = M(r, p); o.push(p, q, x, p, x, y, y, x, r); }
    }
    i = o;
  }
  return { v, i };
}
const before = (v, a, b) => { for (let j = 0; j < 3; j++) { const d = v[a * ST + j] - v[b * ST + j]; if (d) return d < 0; } return a < b; };
const nrm = (v, r) => { const k = r * ST + 3, l = Math.hypot(v[k], v[k + 1], v[k + 2]) || 1; v[k] /= l; v[k + 1] /= l; v[k + 2] /= l; };
// Keep the part of the mesh where f < iso (or f > iso when `above`).
export function clip(m, f, iso = 0, above = false) {
  const { v, i } = m, o = mesh(), id = new Map(), F = [], sg = above ? -1 : 1; for (let k = 0; k < v.length; k += ST) { let d = (f(v, k) - iso) * sg; if (Math.abs(d) < 1e-6) d = 1e-6; F.push(d); }
  const V = a => { let r = id.get(a); if (r === undefined) { r = o.v.length / ST; id.set(a, r); for (let j = 0; j < ST; j++) o.v.push(v[a * ST + j]); } return r; }, X = new Map();
  const less = (a, b) => { for (let j = 0; j < 3; j++) { const d = v[a * ST + j] - v[b * ST + j]; if (d) return d < 0; } return a < b; };
  const cut = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let r = X.get(k); if (r === undefined) { if (!less(a, b)) { const t = a; a = b; b = t; } const t = F[a] / (F[a] - F[b]); r = o.v.length / ST; for (let j = 0; j < ST; j++) o.v.push(v[a * ST + j] + (v[b * ST + j] - v[a * ST + j]) * t); nrm(o.v, r); X.set(k, r); } return r; };
  for (let t = 0; t < i.length; t += 3) {
    const T = [i[t], i[t + 1], i[t + 2]], s = T.map(a => F[a] < 0), n = s[0] + s[1] + s[2]; if (!n) continue;
    if (n === 3) { o.i.push(V(T[0]), V(T[1]), V(T[2])); continue; }
    const k = n === 1 ? s.indexOf(true) : s.indexOf(false), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3], x = cut(a, b), y = cut(a, c);
    if (n === 1) o.i.push(V(a), x, y); else o.i.push(x, V(b), V(c), x, V(c), y);
  }
  return o;
}
// Cut a region out of a surface, leaving a gap. Returns [inside, outside].
export function cut(m, f, gap = 0, edge = .014) { const r = refine(m, f, edge); return [clip(r, f, -gap / 2), clip(r, f, gap / 2, true)]; }
export function boundary(m, skipMid = true) {
  const id = new Map(), key = []; for (let a = 0; a < m.v.length / ST; a++) { const k = weld(m.v, a); let r = id.get(k); if (r === undefined) { r = id.size; id.set(k, r); } key.push(r); }
  const E = new Map(); for (let t = 0; t < m.i.length; t += 3) for (let e = 0; e < 3; e++) { const a = m.i[t + e], b = m.i[t + (e + 1) % 3], p = key[a], q = key[b]; if (p === q) continue; const k = p < q ? p * 1e7 + q : q * 1e7 + p; const r = E.get(k); if (r) r.n++; else E.set(k, { n: 1, a, b, p, q }); }
  return [...E.values()].filter(e => e.n === 1 && !(skipMid && Math.abs(m.v[e.a * ST + 2]) < 2e-4 && Math.abs(m.v[e.b * ST + 2]) < 2e-4));
}
// Give open edges some depth: extrude them back into the car.
export function flange(m, depth = .018, dir) {
  const o = mesh(), avg = new Map(), B = boundary(m), N = (k, a) => { const c = avg.get(k) || [0, 0, 0]; for (let j = 0; j < 3; j++) c[j] += m.v[a * ST + 3 + j]; avg.set(k, c); }; for (const e of B) { N(e.p, e.a); N(e.q, e.b); }
  for (const e of B) {
    const A = e.a * ST, D = e.b * ST, na = dir || avg.get(e.p), nb = dir || avg.get(e.q), la = Math.hypot(...na) || 1, lb = Math.hypot(...nb) || 1, p = [0, 1, 2].map(j => m.v[A + j]), q = [0, 1, 2].map(j => m.v[D + j]), p2 = p.map((c, j) => c - na[j] / la * depth), q2 = q.map((c, j) => c - nb[j] / lb * depth), u = q.map((c, j) => c - p[j]), w = p2.map((c, j) => c - p[j]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(c => -c / l); const b = o.v.length / ST; for (const r of [p, q, p2, q2]) o.v.push(...r, ...n, 0, 0, 9, r[0]); o.i.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  return o;
}
// Shift a surface along its own normals.
export function offset(m, d) { const o = { v: m.v.slice(), i: m.i.slice() }; for (let k = 0; k < o.v.length; k += ST) for (let j = 0; j < 3; j++) o.v[k + j] += o.v[k + 3 + j] * d; return o; }
// A raised or sunken skin with thickness.
export const plate = (m, d, depth = Math.abs(d) + .004) => { const t = offset(m, d); return merge(t, flange(t, depth)); };
// Join open edges into ordered loops of points.
export function loops(m, skipMid = true) {
  const B = boundary(m, skipMid), next = new Map(); for (const e of B) { (next.get(e.p) || next.set(e.p, []).get(e.p)).push([e.q, e.b, e]); (next.get(e.q) || next.set(e.q, []).get(e.q)).push([e.p, e.a, e]); }
  const used = new Set(), out = [], P = a => [0, 1, 2, 3, 4, 5].map(j => m.v[a * ST + j]);
  const ends = [...next].filter(([, l]) => l.length === 1).map(([k]) => k);
  for (const st of [...ends, ...next.keys()]) { const first = next.get(st).find(([, , e]) => !used.has(e)); if (!first) continue; let cur = st; const pts = [P(first[2].p === st ? first[2].a : first[2].b)]; for (;;) { const n = next.get(cur).find(([, , e]) => !used.has(e)); if (!n) break; used.add(n[2]); pts.push(P(n[1])); cur = n[0]; if (cur === st) break; } if (pts.length > 2) out.push(Object.assign(pts, { closed: cur === st })); }
  return out;
}
// Even spacing along a path, so tubes and sweeps come out clean.
export function resample(p, step = .02, closed = false) {
  const q = closed ? [...p, p[0]] : p, d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(...[0, 1, 2].map(k => (q[i][k] ?? 0) - (q[i - 1][k] ?? 0)))); const L = d[d.length - 1], n = Math.max(2, Math.round(L / step)), o = []; let j = 0;
  for (let i = 0; i < n + (closed ? 0 : 1); i++) { const t = L * i / n; while (j < d.length - 2 && d[j + 1] < t) j++; const f = (t - d[j]) / (d[j + 1] - d[j] || 1); o.push(q[j].map((c, k) => c + (q[j + 1][k] - c) * f)); } return o;
}
// Where a surface crosses the height y = h: one path of [x, h, z, ox, oz], nose centre to tail centre, driver's side.
export function slice(m, h) {
  const S = []; for (let t = 0; t < m.i.length; t += 3) { const c = []; for (let e = 0; e < 3; e++) { const a = m.i[t + e] * ST, b = m.i[t + (e + 1) % 3] * ST, p = m.v[a + 1] - h, q = m.v[b + 1] - h; if ((p < 0) === (q < 0)) continue; const f = p / (p - q); c.push([0, 2, 3, 5, 8].map(j => lerp(m.v[a + j], m.v[b + j], f))); } if (c.length === 2) S.push(c); }
  return S;
}
export const tris = m => m.i.length / 3;
