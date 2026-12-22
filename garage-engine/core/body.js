// Three-box body generator: turns a vehicle recipe (lines and numbers) into two clean surfaces,
// the lower body and the cabin. Only the driver's half is built; everything else is mirrored.
import { ST, grid, spline, pchip, lerp, clamp, smooth, polyField, circle, roundPoly } from './geom.js';

const bez = (a, b, c, t) => { const s = 1 - t; return s * s * a + 2 * s * t * b + t * t * c; };
const fn = (p, tight) => typeof p === 'number' ? () => p : (tight ? pchip : spline)(p);

export function wheelArch(d, axle) { // outline of a wheel opening in side view
  const a = d.arch, w = axle ? a.rear || a : a, cx = axle ? d.FO + d.WB : d.FO, cy = w.y ?? a.y, r = w.r, o = [];
  const k = w.square ?? 2, top = w.top ?? 1, r2 = w.r2 ?? r, kick = w.kick ?? 0; // squarer, flatter or lopsided openings for older shapes; kick sweeps the trailing edge back at the bottom
  for (let i = 0; i <= 44; i++) { const t = i / 44 * Math.PI, c = Math.cos(t), s = Math.sin(t); const h = r * top * Math.abs(s) ** (2 / k); o.push([cx + (c > 0 ? r2 : r) * Math.sign(c) * Math.abs(c) ** (2 / k) + (c > 0 ? kick * Math.max(0, 1 - h / .2) ** 2 : 0), cy + h, 0]); }
  o.push([cx - r, -.2, 0], [cx + r2 + kick, -.2, 0]); return o;
}

export function body(d) {
  const B = d.body, L = d.L, W = fn(B.width), f = Object.fromEntries(['top', 'shY', 'shIn', 'charY', 'lowY', 'lowIn', 'botY', 'botIn', 'crown'].map(k => [k, fn(B[k])]));
  const archs = [0, 1].map(k => polyField(wheelArch(d, k))), flare = B.flare || 0;
  const nose = B.nose, tail = B.tail, TOP = 16, SH = 6, UP = 9, LO = B.rows ?? 11, RK = 5, FL = 5;
  // one cross-section at station s, pulled in by (dz, dy) to round the ends
  function section(s, dz, dy, pinch = 0) {
    const w = W(s), top = f.top(s), sy = f.shY(s), sz = w - f.shIn(s), cy = f.charY(s), ly = f.lowY(s), lz = w - f.lowIn(s), by = f.botY(s), bz = w - f.botIn(s), rs = B.shR ?? .05, cr = f.crown(s);
    const yt = z => top + (sy - top) * Math.pow(clamp(z / sz, 0, 1), cr), row = [], put = (z, y, q) => row.push([z, y, q]);
    const za = sz - rs * 1.1; for (let j = 0; j <= TOP; j++) { const t = j / TOP, z = za * t; put(z, yt(z), t); }
    const k = rs / Math.max(.05, sy - cy), bzz = lerp(sz, w, k), byy = lerp(sy, cy, k);
    for (let j = 1; j <= SH; j++) { const t = j / SH; put(bez(za, sz, bzz, t), bez(yt(za), sy + .002, byy, t), 1 + t); }
    for (let j = 1; j <= UP; j++) { const t = j / UP; put(lerp(bzz, w, t) + (B.upBow ?? .012) * 4 * t * (1 - t), lerp(byy, cy, t), 2 + t * .5); }
    for (let j = 1; j <= LO; j++) { const t = j / LO; put(lerp(w, lz, t) + (B.lowBow ?? .012) * 4 * t * (1 - t), lerp(cy, ly, t), 2.5 + t * .5); }
    for (let j = 1; j <= RK; j++) { const t = j / RK; put(bez(lz, bz + .01, bz - .05, t), bez(ly, by, by, t), 3 + t); }
    for (let j = 1; j <= FL; j++) { const t = j / FL; put((bz - .05) * (1 - t), by, 4 + t); }
    const mid = (sy + by) / 2, hh = (Math.max(top, sy) - by) / 2;
    return row.map(([z, y, q]) => { const z2 = z * (1 - dz / w) * (1 - pinch), y2 = mid + (y - mid) * (1 - dy / hh) * (1 - pinch); return [z2, y2, q]; });
  }
  const back = (r, s) => s >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - s) ** 2));
  const prof = [fn(nose.prof || 0, true), fn(tail.prof || 0, true)];
  // bend the plain box ends into a nose and a tail. peak: [depth, half-width] of a pointed middle
  function warp(s, y, z) {
    let x = s; const w = W(s);
    for (const [e, k] of [[nose, 0], [tail, 1]]) { const dist = k ? L - s : s; if (dist > e.reach) continue; const g = 1 - smooth(0, 1, dist / e.reach), pt = e.peak ? e.peak[0] * Math.min(1, Math.abs(z) / e.peak[1]) : 0, m = (pt + e.bow * Math.pow(Math.abs(z) / w, e.pow ?? 2.4) + prof[k](y)) * g;  x += k ? -m : m; }
    return x;
  }
  const P = [], S = [], put = (s, dz, dy, pinch) => P.push(section(s, dz, dy, pinch).map(([z, y, q]) => {
    let zz = z; if (q > 1.2 && q < 3.9) { const a = Math.max(0, Math.min(archs[0](s, y), archs[1](s, y))); zz += flare * Math.exp(-((a / (B.flareW ?? .09)) ** (B.flareP ?? 2))) * smooth(1.2, 2.2, q) * (z > .3 ? 1 : 0) * (B.flareFade ? smooth(B.flareFade[0], B.flareFade[1], y) : 1); if (B.sculpt && z > .3) zz += B.sculpt(s, y) * smooth(1.05, 1.9, q); }
    return [warp(s, y, z), y, zz, q, s];
  }));
  const RN = B.rings ?? 12; const r0 = Math.max(nose.rz, nose.ry), r1 = Math.max(tail.rz, tail.ry);
  for (let i = RN; i >= 1; i--) put(0, nose.rz, nose.ry, Math.min(.9999, 1 - Math.pow(1 - i / RN, .9)));
  for (let i = 0; i <= 9; i++) { const s = r0 * (1 - Math.cos(i / 9 * Math.PI / 2)); put(s, back(nose.rz, s), back(nose.ry, s), 0); }
  const n = Math.round((L - r0 - r1) / (B.step ?? .04)); for (let i = 1; i < n; i++) put(r0 + (L - r0 - r1) * i / n, 0, 0, 0);
  for (let i = 9; i >= 0; i--) { const s = r1 * (1 - Math.cos(i / 9 * Math.PI / 2)); put(L - s, back(tail.rz, s), back(tail.ry, s), 0); }
  for (let i = 1; i <= RN; i++) put(L, tail.rz, tail.ry, Math.min(.9999, 1 - Math.pow(1 - i / RN, .9)));
  const cChar = TOP + SH + UP, lower = grid(P, { flip: true, creases: B.crease === false ? [] : [cChar] });

  // ---------- cabin ----------
  const C = d.cabin, roof = fn(C.roof, true), by = fn(C.baseY), bz = fn(C.baseZ), s0 = C.roof[0][0], s1 = C.roof[C.roof.length - 1][0];
  const side = (s, y) => { const h = Math.max(0, y - by(s)); return bz(s) - C.tumble * h - (C.curve ?? .1) * h * h + (C.foot ?? 0) * Math.exp(-h / .022); };
  const st = [s0]; { const N = 900, a = [0]; let px = s0, py = roof(s0); for (let i = 1; i <= N; i++) { const x = s0 + (s1 - s0) * i / N, y = roof(x); a.push(a[i - 1] + Math.hypot(x - px, y - py)); px = x; py = y; } const M = Math.round(a[N] / .032); let j = 0; for (let i = 1; i <= M; i++) { const t = a[N] * i / M; while (j < N - 1 && a[j + 1] < t) j++; st.push(s0 + (s1 - s0) * (j + (t - a[j]) / (a[j + 1] - a[j])) / N); } }
  const edgeR = fn(C.edgeR, true), cw = C.crown ?? .04;
  const cwarp = (s, z) => { const u = (z / bz(s)) ** 2; return s + (C.wsBow ?? .14) * u * (1 - smooth(s0, s0 + (C.wsReach ?? 1.3), s)) - (C.rwBow ?? .1) * u * smooth(s1 - (C.rwReach ?? 1.3), s1, s); };
  const Q = st.map(s => {
    const yr = roof(s), h = Math.max(.002, yr - by(s)), drop = Math.min(cw, h * .3), ye = yr - drop, ze = side(s, ye), r = Math.min(edgeR(s), h * .45), row = [], put = (z, y, q) => row.push([cwarp(s, z), y, z, q, s]);
    const za = ze - r, yt = z => yr - drop * Math.pow(z / ze, 2.2), yb = ye - r; for (let j = 0; j <= 16; j++) { const t = j / 16; put(za * t, yt(za * t), t); }
    for (let j = 1; j <= 7; j++) { const t = j / 7; put(bez(za, ze, side(s, yb), t), bez(yt(za), ye, yb, t), 1 + t); }
    for (let j = 1; j <= 14; j++) { const t = j / 14, y = lerp(yb, by(s), Math.pow(t, .85)); put(side(s, y), y, 2 + t); } return row;
  });
  const cabin = grid(Q, { flip: true });
  return { lower, cabin, W, f, roof, by, bz, side, warp, cwarp, edgeR, s0, s1 };
}

// Where the wheels really sit. Some cars share a cabin but have a longer nose: `stretch` metres are let in between the front wheel and the door.
export const axles = d => [d.FO - (d.stretch ?? 0), d.FO + d.WB];
const ZONE = [1.460, 1.585], BAY = [1.205, 1.300], done = new WeakMap();
export const stretchX = (d, x, [a, b] = ZONE) => x - (d.stretch ?? 0) * clamp((b - x) / (b - a), 0, 1), unstretchX = (d, x) => { const s = d.stretch ?? 0, [a, b] = ZONE; return x >= b ? x : x <= a - s ? x + s : b - (b - x) * (b - a) / (b - a + s); };
export function stretched(d, m, engine) { let r = done.get(m); if (r) return r; const z = engine ? BAY : ZONE, k = (z[1] - z[0]) / (z[1] - z[0] + d.stretch), v = m.v.slice(); for (let i = 0; i < v.length; i += ST) { const x = v[i]; if (x >= z[1]) continue; v[i] = stretchX(d, x, z); if (x > z[0]) { const n = v[i + 3] * k, l = Math.hypot(n, v[i + 4], v[i + 5]) || 1; v[i + 3] = n / l; v[i + 4] /= l; v[i + 5] /= l; } } done.set(m, r = { ...m, v }); return r; }

// ---------- flat views used for drawing cut lines ----------
// Each returns a distance field over the surface, from an outline drawn in that view.
const zone = (d, v) => Math.max(d, v);
export const views = {
  side: (p, q0 = 1.02, q1 = 9) => { const f = polyField(p); return (v, k) => zone(f(v[k + 9], v[k + 1]), Math.max(q0 - v[k + 8], v[k + 8] - q1) * .12); },
  sideX: (p, q0 = 1.02) => { const f = polyField(p); return (v, k) => zone(f(v[k], v[k + 1]), (q0 - v[k + 8]) * .12); },
  top: (p, q1 = 1.6) => { const f = polyField(p); return (v, k) => zone(f(v[k + 9], v[k + 2]), (v[k + 8] - q1) * .08); },
  topX: (p, q1 = 1.6) => { const f = polyField(p); return (v, k) => zone(f(v[k], v[k + 2]), (v[k + 8] - q1) * .08); },
  // front and rear use distance measured around the corner, so lamps can wrap onto the side
  front: (p, x0) => { const f = polyField(p); return (v, k) => v[k] > x0 + 1.1 ? 1 : f(Math.abs(v[k + 2]) + Math.max(0, v[k] - x0), v[k + 1]); },
  rear: (p, x1) => { const f = polyField(p); return (v, k) => v[k] < x1 - 1.1 ? 1 : f(Math.abs(v[k + 2]) + Math.max(0, x1 - v[k]), v[k + 1]); },
};
export { roundPoly, circle };
