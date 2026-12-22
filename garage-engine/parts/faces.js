// Front and rear styles. Everything is written in "face units" so any style fits any body:
//   a = 0 at the centre line, 1 at the corner, above 1 wrapping onto the side;  b = 0 at the bottom, 1 at the top edge.
import { bars, lamp, rail, barProfile, edge, setUV, flange, offset, merge, softBox, move, mirror, both, near, tube, slab, rot } from './kit.js';
import { roundPoly, clip, refine, map, bounds, smooth, clamp, lerp, grid, facet, orient, loops, resample } from '../core/geom.js';
const R = (a0, b0, a1, b1, r) => [[a0, b0, r], [a1, b0, r], [a1, b1, r], [a0, b1, r]];
const horiz = (v, k) => v[k + 1], vert = (v, k) => v[k + 2];
const grille = (reg, c, { dir, pitch = .032, duty = .42, depth = .055, frame = 'chrome', fr = .011, mat = 'chrome', set = -.012, back = 'black' } = {}) => {
  const o = [['black', offset(reg, -depth)], [back, flange(reg, depth)]]; if (dir) o.push([mat, bars(offset(reg, set), dir, pitch, duty, .018)]); if (frame) o.push([frame, edge(reg, fr, 8, .002)]); return o;
};
const honey = (reg, { depth = .05, frame, fr = .008, mat = 'meshGrille' } = {}) => [['black', offset(reg, -depth)], ['black', flange(reg, depth)], [mat, setUV(offset(reg, -.014), (x, y, z) => [z / .05, y / .05])], ...(frame ? [[frame, edge(reg, fr, 8, .002)]] : [])];

// A chrome bar bumper that follows the body, with optional uprights.
const barBumper = (ctx, y, kind, { h = .125, d = .085, wrap = .34, strip = true, guards = .34 } = {}) => {
  const c = ctx.corner[kind === 'nose' ? 0 : 1], o = [['chrome', rail(ctx, y, kind, barProfile(d, h, .022), { to: c + wrap, out: .018 })]];
  if (strip) o.push(['rubber', rail(ctx, y, kind, barProfile(.012, .034, .006), { to: c + wrap - .02, out: .018 + d })]);
  if (guards) { const s = ctx.at(kind, guards * c, y); if (s) { const g = softBox(.05, h * 1.45, .055, 6, 8); o.push(['chrome', both(move(g, s[0] + (kind === 'nose' ? -1 : 1) * (d + .02), y + .006, s[2]))]); } }
  return o;
};

const polyField2 = (z0, z1, y, h) => (v, k) => { const z = Math.abs(v[k + 2]), c = (z0 + z1) / 2, r = h * .42; return Math.hypot(Math.max(0, Math.abs(z - c) - (z1 - z0) / 2 + r), Math.max(0, Math.abs(v[k + 1] - y) - h / 2 + r)) - r; };
// A big stepped bumper: chrome shelf, black rub strip, chrome face tucking under. Ends are pulled in so it hugs the sides.
export const stepBumper = (ctx, y, kind, { d = .140, wrap = .20, guards = .47, dip = 0, dipAt = [.17, .24], skin = 'chrome', slots, pocket = 0, strip = true } = {}) => {
  const c = ctx.corner[kind === 'nose' ? 0 : 1], T = c + wrap, fit = m => map(m, (x, h, z) => [x, (pocket && Math.abs(z) < pocket ? Math.min(h, y + .034) : h) - (h > y - .06 ? dip * (1 - smooth(...dipAt, Math.abs(z))) : 0), Math.abs(z) < .6 ? z : Math.sign(z) * (.6 + (Math.abs(z) - .6) * .80)]), at = (o, u) => rail(ctx, y, kind, u, { to: T, out: o });
  const o = [[skin, fit(at(.012, [[0, .058], [d * .45, .070], [d * .80, .066], [d * .94, .052], [d, .030], [d, -.030], [d * .95, -.040], [d * .80, -.112], [d * .62, -.126], [0, -.126]]))], ['rubber', fit(at(.012 + d - .004, barProfile(.010, .040, .004)))], ['chrome', fit(at(.012 + d - .004, barProfile(.0085, .004, .0018, 2).map(([a, b]) => [a, b + .024])))], ['chrome', fit(at(.012 + d - .004, barProfile(.0085, .004, .0018, 2).map(([a, b]) => [a, b - .024])))]];
  if (!strip) o.splice(1);
  for (const q of !slots ? [] : Array.isArray(slots[0]) ? slots : [slots]) { const [z0, z1, u = -.080, h = .026, fill = 'black'] = q, k = e => d * (.95 - .15 * (-.040 - e) / .072), S = polyField2(z0, z1, y + u, h), g = clip(refine(fit(at(.0150, [[k(u + h * .6), u + h * .6], [k(u - h * .6), u - h * .6], [k(u - h * .6) - .004, u - h * .6], [k(u + h * .6) - .004, u + h * .6]])), S, .006), S); o.push([fill, g], [skin === 'chrome' ? 'chromeDim' : skin, edge(g, .003, 6)]); } // air slots in the lower face
  if (guards) { const s = ctx.at(kind, guards, y), n = kind === 'nose' ? -1 : 1; if (s) for (const [m, w, h, t, e, u] of [['chrome', .052, .225, .070, 0, -.022], ['rubber', .034, .150, .020, .034, -.045]]) o.push([m, both(move(softBox(t, h, w, 7, 10), s[0] + n * (d + .012 + e), y + u, s[2]))]); }
  return o;
};
// Straight solid bars laid on a curved opening. Each line is [z0, y0, z1, y1]; it is trimmed to where the opening really is.
export const sticks = (m, lines, w, d, out) => {
  const back = m.v[0] > 1.5 ? 1 : -1, b = bounds(m), n = 26, all = [];
  // a quick height map of the opening, so hundreds of bars stay cheap
  const NZ = 72, NY = 40, H = new Float32Array((NZ + 1) * (NY + 1)).fill(NaN), sz = (b[5] - b[2]) / NZ, sy = (b[4] - b[1]) / NY;
  for (let t = 0; t < m.i.length; t += 3) { const [p, q, r] = [0, 1, 2].map(k => m.i[t + k] * 10), v = m.v, Z = [v[p + 2], v[q + 2], v[r + 2]], Y = [v[p + 1], v[q + 1], v[r + 1]], D = (Y[1] - Y[2]) * (Z[0] - Z[2]) + (Z[2] - Z[1]) * (Y[0] - Y[2]); if (Math.abs(D) < 1e-13) continue;
    for (let a = Math.max(0, Math.floor((Math.min(...Z) - b[2]) / sz)); a <= Math.min(NZ, Math.ceil((Math.max(...Z) - b[2]) / sz)); a++) for (let c = Math.max(0, Math.floor((Math.min(...Y) - b[1]) / sy)); c <= Math.min(NY, Math.ceil((Math.max(...Y) - b[1]) / sy)); c++) { const z = b[2] + a * sz, y = b[1] + c * sy, l = ((Y[1] - Y[2]) * (z - Z[2]) + (Z[2] - Z[1]) * (y - Y[2])) / D, u = ((Y[2] - Y[0]) * (z - Z[2]) + (Z[0] - Z[2]) * (y - Y[2])) / D, k = 1 - l - u; if (l < -1e-3 || u < -1e-3 || k < -1e-3) continue; H[c * (NZ + 1) + a] = l * v[p] + u * v[q] + k * v[r]; } }
  const X = (z, y) => { const a = (z - b[2]) / sz, c = (y - b[1]) / sy; if (a < 0 || c < 0 || a > NZ || c > NY) return NaN; const i = Math.min(NZ - 1, Math.floor(a)), j = Math.min(NY - 1, Math.floor(c)), f = a - i, g = c - j, h = (p, q) => H[q * (NZ + 1) + p]; const s = [[i, j, (1 - f) * (1 - g)], [i + 1, j, f * (1 - g)], [i, j + 1, (1 - f) * g], [i + 1, j + 1, f * g]]; let o = 0, w2 = 0; for (const [p, q, k] of s) { const e = h(p, q); if (k > 1e-9) { if (Number.isNaN(e)) { if (k > .5) return NaN; continue; } o += e * k; w2 += k; } } return w2 ? o / w2 : NaN; };
  for (const [z0, y0, z1, y1] of lines) {
    const at = t => [z0 + (z1 - z0) * t, y0 + (y1 - y0) * t], hit = t => !Number.isNaN(X(...at(t))), T = [...Array(n + 1)].map((_, i) => i / n).filter(hit); if (T.length < 2) continue;
    const trim = (a, e) => { for (let k = 0; k < 10; k++) { const q = (a + e) / 2; hit(q) ? a = q : e = q; } return a; }, t0 = T[0] > 0 ? trim(T[0], T[0] - 1 / n) : 0, t1 = T.at(-1) < 1 ? trim(T.at(-1), T.at(-1) + 1 / n) : 1, L = Math.hypot(z1 - z0, y1 - y0) || 1, nz = -(y1 - y0) / L, ny = (z1 - z0) / L, steps = Math.max(1, Math.round((t1 - t0) * L / .10)), P = []; let was = X(...at(t0));
    for (let i = 0; i <= steps; i++) { const [z, y] = at(t0 + (t1 - t0) * i / steps), here = X(z, y), x = (was = Number.isNaN(here) ? was : here) + back * out; if (!Number.isNaN(x)) P.push([[-w, -d], [-w, -w * .5], [-w * .5, 0], [w * .5, 0], [w, -w * .5], [w, -d], [-w, -d]].map(([k, e]) => [x + back * e, y + ny * k, z + nz * k])); }
    if (P.length > 1) all.push(facet(orient(grid(P, {})), 28));
  }
  return merge(all);
};
// Bars that run up a face and carry on back over the top edge. Each follows the body along one upright slice, at the distances from the centre line in zs.
export const falls = (m, zs, w, d, out) => {
  const back = m.v[0] > 1.5 ? -1 : 1, all = []; // back: which way is into the car
  for (const z of zs) {
    const pts = []; for (let t = 0; t < m.i.length; t += 3) { const q = [0, 1, 2].map(k => m.i[t + k] * 10); for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], za = m.v[a + 2] - z, zb = m.v[b + 2] - z; if (za * zb > 0 || za === zb) continue; const s = za / (za - zb); pts.push([0, 1, 3, 4].map(j => lerp(m.v[a + j], m.v[b + j], s))); } }
    if (pts.length < 2) continue; pts.sort((a, b) => a[1] + back * a[0] - b[1] - back * b[0]); let c = [pts[0]]; for (const p of pts) if (Math.hypot(p[0] - c.at(-1)[0], p[1] - c.at(-1)[1]) > .002) c.push(p); c = resample(c, .012); if (c.length < 2) continue;
    const ends = c.map((p, i) => Math.min(1, .25 + Math.min(i, c.length - 1 - i) * .5)); // both ends turn down into the body
    all.push(facet(orient(grid(c.map(([x, y, nx, ny], i) => { const l = Math.hypot(nx, ny) || 1, X = nx / l, Y = ny / l; return [[-w, -d], [-w, -w * .6], [-w * .55, 0], [w * .55, 0], [w, -w * .6], [w, -d], [-w, -d]].map(([k, e]) => { const o = out * ends[i] + e; return [x + X * o, y + Y * o, z + k]; }); }), {})), 28));
  } return merge(all);
};
// What fills a grille opening: upright bars, level billet bars, an egg-crate or a woven mesh.
export const weave = (m, fill, { pitch = .0205, duty = .30, mat = 'chrome', thick = .010, out = -.007 } = {}) => {
  const b = bounds(m), w = pitch * duty / 2, up = [], lv = [], a = [], c = [], h = b[4] - b[1]; for (let z = b[2] + pitch / 2; z < b[5]; z += pitch) up.push([z, b[1], z, b[4]]); for (let y = b[1] + pitch * .7; y < b[4]; y += pitch) lv.push([b[2], y, b[5], y]);
  const e = pitch * Math.SQRT2; for (let z = Math.floor((b[2] - h) / e) * e; z < b[5]; z += e) { a.push([z, b[1], z + h, b[4]]); c.push([z, b[4], z + h, b[1]]); }
  return [[mat, fill === 'upright' ? sticks(m, up, w, thick, out) : fill === 'level' ? sticks(m, lv, w, thick, out) : fill === 'crate' ? merge(sticks(m, up, w, thick, out), sticks(m, lv, w, thick, out - .0015)) : merge(sticks(m, a, w, thick, out), sticks(m, c, w, thick, out - .0025))]];
};
// Aftermarket inserts. They take the shape of whatever grille opening the car has.
const insert = (fill, o) => r => [['black', offset(r, -.045)], ['black', flange(r, .045)], ...weave(r, fill, { out: -.010, ...o }), [o.frame ?? 'chrome', edge(r, o.fr ?? .009, 8, .002)]];
export const grilles = {
  stock: { name: 'As built' },
  billet: { name: 'Billet', note: 'Polished level bars', make: insert('level', { pitch: .017, duty: .52 }) },
  mesh: { name: 'Chrome mesh', note: 'Woven diamonds', make: insert('mesh', { pitch: .026, duty: .26 }) },
  crate: { name: 'Egg crate', note: 'Square chrome cells', make: insert('crate', { pitch: .034, duty: .24 }) },
  blackout: { name: 'Black mesh', note: 'Gloss black, black frame', make: insert('mesh', { pitch: .026, duty: .26, mat: 'blackGloss', frame: 'blackGloss' }) },
};
// Parking lamp: a shallow bright box behind an upright-ribbed lens.
export const ribbed = r => { const b = bounds(r), l = []; for (let z = b[2] + .006; z < b[5]; z += .0085) l.push([z, b[1], z, b[4]]); return [...lamp(r, { cover: 'parkLens', depth: .02, inner: 'chromeDim' }), ['parkLens', sticks(r, l, .0024, .004, .002)]]; };
// A grille shell that stands forward of the face: bright header, rows of fine upright bars.
export const proud = (reg, { P = .030, head = .165, rows = 3, pitch = .0205, fr = .013, duty = .30, split = true, fill = 'upright', shell = 'chrome', mat = 'chromeDim' } = {}) => {
  const b = bounds(reg), y0 = b[1] + fr, yh = b[4] - (b[4] - b[1]) * head, y1 = yh - .006, zr = b[5] - fr, S = offset(reg, P), rh = (y1 - y0) / rows, F = (v, k) => { const y = v[k + 1], z = Math.abs(v[k + 2]); return Math.max(y0 - y, y - y1, z - zr); }, cross = [...Array(rows - 1)].map((_, i) => [0, y0 + rh * (i + 1), zr, y0 + rh * (i + 1)]);
  const g = refine(S, F, .008, 5), open = clip(g, F), frame = clip(clip(g, F, 0, true), (v, k) => v[k + 1] - yh), top = map(clip(S, (v, k) => yh - v[k + 1]), (x, y, z) => [x + (y - yh) * .55, y, z], (x, y, z) => [x, y + .55, z]);
  return [[shell, merge(frame, flange(frame, .016), top, flange(S, P + .02))], [shell, merge(sticks(open, [...cross, [0, y0 + .004, zr, y0 + .004]], .0055, .016, .001), split ? sticks(open, [[.0045, y0, .0045, y1]], .0045, .016, .001) : [])], ...weave(open, fill, { pitch, duty, mat }), ['black', offset(reg, -.004)]];
};
// Rectangular sealed beam with an upright-ribbed lens.
export const beam = r => { const b = bounds(r), w = b[5] - b[2], h = b[4] - b[1], ribs = []; for (let z = b[2] + .010; z < b[5] - .006; z += .0105) ribs.push([z, b[1] + h * .10, z, b[4] - h * .10]); return [...lamp(r, { depth: .040 }), ['glow', map(softBox(.012, h * .20, w * .30, 4, 10), (x, y, z) => { const c = (b[2] + b[5]) / 2 + z; return [Math.min(b[0], b[3]) + .024 + (b[3] - b[0]) * (c - b[2]) / w + x, (b[1] + b[4]) / 2 - h * .10 + y, c]; })], ['lensClear', sticks(r, ribs, .0022, .004, .002)]]; };

// ---------- headlight swaps ----------
// They fill whatever lamp opening the car has. Each gets the opening and the car's own lamp.
const inset = (r, d) => { const P = loops(r).flatMap(l => resample(l, .010, l.closed)), D = (v, k) => { let b = 1; for (const p of P) b = Math.min(b, (v[k] - p[0]) ** 2 + (v[k + 1] - p[1]) ** 2 + (v[k + 2] - p[2]) ** 2); return d - Math.sqrt(b); }; return clip(refine(r, D, .012, 2), D); };
const eyes = (r, size = .40, o = {}) => { const b = bounds(r), y = (b[1] + b[4]) / 2, h = b[4] - b[1]; let w0 = 9, w1 = -9; for (let k = 0; k < r.v.length; k += 10) if (Math.abs(r.v[k + 1] - y) < h * .2 && r.v[k + 3] < -.62) { const w = r.v[k + 2] + Math.max(0, r.v[k] - r.x0); w0 = Math.min(w0, w); w1 = Math.max(w1, w); } const n = clamp(Math.round((w1 - w0) / h * .62), 1, 3), s = (w1 - w0) / n; return [...Array(n)].map((_, i) => ({ w: w0 + s * (i + .5), y, r: Math.min(h, s) * size, in: .020, ...o })); };
const strip = (r, t, w = .0028) => { const b = bounds(r), g = (b[5] - b[2]) * .10, y = b[1] + (b[4] - b[1]) * t; return sticks(r, [[b[2] + g, y, b[5] - g, y]], w, .004, -.006); };
export const lamps = {
  stock: { name: 'Factory' },
  led: { name: 'LED projector', note: 'Black housing, light bar', make: r => [...lamp(r, { depth: .045, inner: 'blackGloss', units: eyes(r, .33), bezel: 'blackGloss' }), ['glow', strip(r, .13)]] },
  halo: { name: 'Halo', note: 'Glowing ring, pick its color', make: r => [...lamp(r, { depth: .045, inner: 'blackGloss', units: eyes(r, .30) }), ['halo', edge(inset(r, .012), .0042, 8, -.008)]] },
  crystal: { name: 'Crystal', note: 'Clear lens, chrome bowl', make: r => lamp(r, { depth: .045, inner: 'chrome', units: eyes(r, .40) }) },
  smoked: { name: 'Smoked', note: 'Dark cover over the factory lamp', make: (r, own) => [...own(r), ['lensSmoke', offset(r, .006)]] },
  yellow: { name: 'Yellow', note: 'French-style yellow glass', make: (r, own) => [...own(r), ['lensYellow', offset(r, .006)]] },
};

export const fronts = {
  executive: {
    name: 'Executive', note: 'Wraparound lamps, chrome bar grille', cover: true,
    regions: [
      { id: 'lampF', poly: [[.42, .655, .03], [.93, .60, .05], [1.30, .735, .02], [1.36, .935, .02], [.98, .955, .06], [.47, .925, .03]], make: r => lamp(r, { units: [{ w: .53, b: .795, r: .058 }, { w: .71, b: .800, r: .058 }, { w: .90, b: .800, r: .034, glow: 'amberGlow' }].map(u => r.unit(u)) }) },
      { id: 'grille', poly: R(-.5, .665, .335, .945, .03).map(([a, b, r], i) => [a + (i === 1 ? -.045 : 0), b, r]), make: r => grille(r, 0, { dir: horiz, pitch: .034, duty: .34, fr: .013 }) },
      { id: 'intake', poly: [[-.5, .07], [.50, .07, .03], [.56, .30, .04], [-.5, .30]], make: r => grille(r, 0, { dir: horiz, pitch: .045, duty: .22, frame: null, mat: 'black' }) },
      { id: 'fog', poly: R(.67, .12, .86, .29, .03), make: r => lamp(r, { depth: .04, inner: 'black', units: [r.unit({ w: .765, b: .205, r: .036 })] }) },
    ],
  },
  sport: {
    name: 'Street sport', note: 'Open mouth, mesh, smoked lamps', cover: true,
    regions: [
      { id: 'lampF', poly: [[.40, .700, .02], [.90, .625, .05], [1.24, .745, .02], [1.30, .915, .02], [.95, .935, .05], [.46, .885, .02]], make: r => lamp(r, { cover: 'lensSmoke', inner: 'black', units: [{ w: .55, b: .785, r: .046 }, { w: .73, b: .79, r: .046 }].map(u => r.unit(u)) }) },
      { id: 'grille', poly: [[-.5, .725], [.29, .725, .02], [.325, .895, .02], [-.5, .915]], make: r => honey(r, { frame: 'blackGloss', fr: .008 }) },
      { id: 'intake', poly: [[-.5, .045], [.44, .045, .04], [.60, .48, .05], [-.5, .54]], make: r => honey(r, { depth: .08, frame: 'blackGloss' }) },
      { id: 'duct', poly: [[.63, .08, .03], [.93, .11, .04], [.90, .38, .05], [.72, .42, .04]], make: r => honey(r, { depth: .06 }) },
    ],
    extra: ctx => [['blackGloss', rail(ctx, ctx.yF(.02), 'nose', barProfile(.05, .012, .004), { to: ctx.corner[0] + .42, out: .004 })]],
  },
  formal: {
    name: 'Formal', note: 'Upright chrome grille, four square lamps', cover: false,
    regions: [
      { id: 'grille', poly: R(-.5, .47, .275, .985, .012), make: r => grille(r, 0, { dir: vert, pitch: .030, duty: .46, depth: .05, fr: .019, set: -.004 }) },
      { id: 'lampF', poly: R(.385, .635, .655, .905, .010), make: r => lamp(r, { depth: .035, inner: 'chromeDim', bezel: 'chrome', units: [r.unit({ w: .52, b: .77, r: .064, in: .022 })] }) },
      { id: 'lampF2', poly: R(.695, .635, .965, .905, .010), make: r => lamp(r, { depth: .035, inner: 'chromeDim', bezel: 'chrome', units: [r.unit({ w: .83, b: .77, r: .064, in: .022 })] }) },
      { id: 'signal', poly: R(1.13, .66, 1.27, .88, .012), make: r => lamp(r, { cover: 'amber', depth: .02, bezel: 'chrome' }) },
      { id: 'park', poly: R(.42, .075, .72, .215, .015), make: r => lamp(r, { cover: 'amber', depth: .03, bezel: 'chrome' }) },
    ],
    extra: ctx => barBumper(ctx, ctx.bumperF, 'nose', { h: .135 }),
  },
  boulevard: {
    name: 'Boulevard', note: 'Proud grille, square lamps over parking lamps', cover: false, plateOn: { b: .405, out: .172, drop: .024 },
    regions: [
      { id: 'grille', poly: R(-.5, .525, .54, .992, .008), make: r => proud(r) },
      { id: 'lampF', poly: R(.612, .735, .782, .898, .008), make: r => beam(r) },
      { id: 'lampF2', poly: R(.800, .735, .972, .898, .008), make: r => beam(r) },
      { id: 'lampFp', poly: R(.612, .612, .782, .706, .005), make: r => ribbed(r) },
      { id: 'lampFp2', poly: R(.800, .612, .972, .706, .005), make: r => ribbed(r) },
      { id: 'lampFs', poly: R(1.024, .618, 1.056, .885, .004), make: r => lamp(r, { cover: 'amber', depth: .015, bezel: 'blackGloss' }) },
      { id: 'lampFb', poly: R(.578, .572, 1.082, .932, .010), make: r => [['blackGloss', offset(r, -.006)], ['black', flange(r, .008)], ['chrome', edge(r, .0065, 8, .002)]] },
    ],
    extra: ctx => stepBumper(ctx, ctx.yF(.405), 'nose'),
  },
  fullwidth: {
    name: 'Full width', note: 'Hidden lamps behind one dark grille', cover: false,
    regions: [
      { id: 'lampF', poly: R(.70, .665, .985, .775, .012), make: r => lamp(r, { cover: 'lensSmoke', inner: 'black', depth: .04, units: [.755, .842, .93].map(w => r.unit({ w, b: .72, r: .027 })) }) },
      { id: 'grille', poly: [[-.5, .60], [1.00, .60, .03], [1.04, .925, .03], [-.5, .925]], make: r => grille(r, 0, { dir: horiz, pitch: .024, duty: .30, mat: 'blackGloss', frame: 'chrome', fr: .010 }) },
      { id: 'signal', poly: R(1.12, .67, 1.32, .75, .010), make: r => lamp(r, { cover: 'amber', depth: .02 }) },
    ],
    extra: ctx => barBumper(ctx, ctx.bumperF, 'nose', { h: .11, d: .06, strip: false, guards: 0 }),
  },
  quad: {
    name: 'Quad round', note: 'Four round lamps in one dark mouth', cover: true, mouth: true,
    regions: [
      ...[.650, .890].map((w, i) => ({ id: 'lampF' + i, ring: [w, .832, .073], make: r => [...lamp(r, { depth: .05, inner: 'blackGloss', units: [r.unit({ w, b: .832, r: .036, in: .024 })] }), ['chrome', edge(r, .0065, 8, .004)], ['glow', edge(r.scaled(.80), .0045, 8, -.012)]] })),
      { id: 'grille', poly: [[-.5, .690], [.955, .690, .05], [1.025, .82, .06], [.965, .972, .04], [-.5, .985]], make: r => honey(r, { depth: .06, frame: 'blackGloss', fr: .009 }) },
      { id: 'intake', poly: [[-.5, .075], [.72, .075, .05], [.95, .27, .04], [.965, .395, .03], [-.5, .405]], make: r => honey(r, { depth: .07, frame: 'blackGloss' }) },
      { id: 'signal', poly: R(1.36, .765, 1.50, .81, .008), make: r => lamp(r, { cover: 'amber', depth: .012 }) },
    ],
    extra: ctx => [['blackGloss', rail(ctx, ctx.yF(.015), 'nose', barProfile(.045, .014, .005), { to: ctx.corner[0] + .22, out: .002 })]],
  },
};

export const rears = {
  wraparound: {
    name: 'Wraparound', note: 'Wide two-tone lamps', cover: true,
    regions: [
      { id: 'lampR', poly: [[.43, .665, .02], [.95, .64, .05], [1.30, .72, .02], [1.36, .925, .02], [.96, .945, .05], [.47, .905, .02]], make: r => lamp(r, { cover: 'red', depth: .045, inner: 'lampRed', units: [{ w: .60, b: .785, r: .055, glow: 'redGlow' }, { w: .80, b: .79, r: .055, glow: 'redGlow' }].map(u => r.unit(u)), dir: 1 }) },
      { id: 'insert', poly: [[-.5, .055], [.50, .055, .02], [.60, .20, .03], [-.5, .215]], make: r => [['plastic', offset(r, -.012)], ['plastic', flange(r, .012)]] },
      { id: 'reflect', poly: R(.72, .20, .98, .245, .008), make: r => [['red', offset(r, .001)]] },
      { id: 'reverse', poly: R(.335, .69, .405, .875, .012), make: r => lamp(r, { cover: 'lensClear', depth: .03 }) },
    ],
    extra: ctx => [['chrome', rail(ctx, ctx.yR(.945), 'tail', barProfile(.012, .018, .005), { to: ctx.corner[1] * .33, out: .002 })]],
  },
  lightbar: {
    name: 'Light bar', note: 'One lamp across the whole tail', cover: true,
    regions: [{ id: 'lampR', poly: [[-.5, .735], [1.02, .735, .03], [1.24, .775, .02], [1.24, .865, .02], [1.02, .88, .03], [-.5, .88]], make: r => [['redGlow', offset(r, -.02)], ['black', flange(r, .03)], ['red', offset(r, .001)], ['blackGloss', edge(r, .006)]] }],
  },
  opera: {
    name: 'Opera', note: 'Tall corner lamps, chrome bumper', cover: false,
    regions: [
      { id: 'lampR', poly: R(.79, .455, .985, .93, .012), make: r => [...lamp(r, { cover: 'red', depth: .035, inner: 'lampRed', bezel: 'chrome' }), ['chrome', bars(offset(r, .003), horiz, .062, .10, .008)]] },
      { id: 'panel', poly: R(-.5, .50, .70, .60, .01), make: r => [['chromeDim', offset(r, .001)], ['chrome', edge(r, .005)]] },
      { id: 'side', poly: R(1.20, .60, 1.33, .72, .01), make: r => lamp(r, { cover: 'red', depth: .02, bezel: 'chrome' }) },
    ],
    extra: ctx => barBumper(ctx, ctx.bumperR, 'tail', { h: .135 }),
  },
  racetrack: {
    name: 'Racetrack', note: 'Wide lamps in a black panel', cover: true, plate: .40,
    regions: [
      { id: 'lampR', poly: [[.205, .752, .02], [.825, .752, .035], [.862, .81, .03], [.825, .882, .04], [.205, .882, .02]], make: r => [['red', offset(r, .001)], ['lampRed', offset(r, -.035)], ['lampRed', flange(r, .036)], ['redGlow', edge(r, .005, 8, .002)]] },
      { id: 'panel', poly: [[-.5, .700], [.865, .700, .045], [.925, .81, .05], [.875, .945, .05], [-.5, .945]], make: r => [['blackGloss', offset(r, -.010)], ['black', flange(r, .012)]] },
      { id: 'insert', poly: [[-.5, .02], [.66, .02, .02], [.76, .19, .04], [-.5, .20]], make: r => [['plastic', offset(r, -.012)], ['plastic', flange(r, .012)]] },
      { id: 'marker', poly: R(1.24, .40, 1.38, .445, .008), make: r => lamp(r, { cover: 'red', depth: .012 }) },
    ],
  },
  strip: {
    name: 'Deck strip', note: 'Slim lamps under the lid, upright corners', cover: false, plate: .60,
    regions: [
      { id: 'lampRr', local: true, poly: R(.212, .617, .335, .690, .003), make: r => [...lamp(r, { cover: 'lensClear', depth: .02 }), ['chrome', edge(r, .002, 6, .002)]] },
      { id: 'lampR', local: true, poly: R(.195, .593, .765, .714, .006), make: r => { const b = bounds(r), g = .014, [z0, y0, z1, y1] = [b[2] + g, b[1] + g, b[5] - g, b[4] - g]; return [['red', offset(r, .001)], ['lampRed', offset(r, -.028)], ['lampRed', flange(r, .029)], ['chrome', edge(r, .0065, 8, .002)], ['chrome', sticks(r, [[z0, y0, z1, y0], [z0, y1, z1, y1], [z0, y0, z0, y1], [z1, y0, z1, y1]], .0015, .004, .003)], ['redGlow', offset(clip(r, (v, k) => Math.max(b[2] + .20 - v[k + 2], v[k + 2] - b[5] + .10, b[1] + .018 - v[k + 1], v[k + 1] - b[4] + .018)), -.012)]]; } },
      { id: 'lampRc', local: true, poly: R(.940, .588, 1.050, .960, .006), make: r => [...lamp(r, { cover: 'red', depth: .025, inner: 'lampRed' }), ['chrome', edge(r, .0055, 8, .002)]] },
      { id: 'pocket', local: true, poly: R(-.5, .50, .182, .714, .006), make: r => [['black', offset(r, -.030)], ['black', flange(r, .030)]] },
    ],
    extra: ctx => stepBumper(ctx, ctx.yR(.41), 'tail', { guards: .52, dip: .030 }),
  },
  rounds: {
    name: 'Twin rounds', note: 'Two round lamps each side', cover: true,
    regions: [.50, .77].map((w, i) => ({ id: 'lampR' + i, ring: [w, .785, i ? .066 : .078], make: r => [...lamp(r, { cover: 'red', depth: .03, inner: 'lampRed', bezel: 'chrome' }), ['redGlow', offset(r.scaled(.42), .002)]] })),
  },
};
export { barBumper, roundPoly };
