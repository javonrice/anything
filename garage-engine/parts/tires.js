// Tires: a molded sidewall, a grooved tread, and lettering that stands up off the rubber.
// Tread and sidewall relief are plain height functions, so the browser and every game export draw the same rubber.
import { mesh, merge, ST, lerp, clamp, smooth } from '../core/geom.js';
import { forms } from './letterforms.js';

// ---------- relief ----------
const { abs, sin, PI, floor, min, max } = Math, mod = (x, n) => x - n * floor(x / n), tri = x => 1 - 4 * abs(mod(x, 1) - .5), near = (x, n) => mod(x + n / 2, n) - n / 2;
// A groove w wide, d away from its middle (mm). 1 = untouched rubber, 0 = bottom of a full groove.
const g = (d, w, deep = 1) => 1 - deep * (1 - smooth(-.45, .45, abs(d) - w / 2));
const across = (y, list) => { for (let k = 0; k < list.length - 1; k++) if (y >= list[k] && y < list[k + 1]) return [k, (y - list[k]) / (list[k + 1] - list[k])]; return [-1, 0]; };
// Each pattern: L = millimetres around the tire before it repeats, h(x, y) = height, x around, y across (-110 to 110).
export const treads = {
  bias: { name: 'Zigzag ribs', note: 'Late 60s muscle', L: 96, h: (x, y) => { const z = 2.7 * tri(x / 24), Y = [-76, -57, -38, -19, 0, 19, 38, 57, 76]; let h = 1; for (const q of Y) h = min(h, g(y - z - q, 4.4)); const [k, p] = across(y - z, Y); if (k >= 0 && p > .20 && p < .80) { const u = x + 4.2 * sin((p - .2) / .6 * 2 * PI) + (k % 2) * 6; h = min(h, g(near(u, 12), 1.1, .62)); } if (abs(y) > 80 && abs(y) < 90) h = min(h, g(near(x + 3 * tri(y / 10), 12), 1, .5)); if (abs(y) > 94) h = min(h, g(near(x, 6), 1.5, .55)); return h; } },
  radial: { name: 'Block radial', note: '70s and 80s street', L: 120, h: (x, y) => { const G = [-66, -40, -14, 14, 40, 66], st = clamp(1.7 * tri(x / 40), -1, 1), z = k => (k % 2 ? 1 : -1) * 3.6 * st; let h = 1; G.forEach((q, k) => { h = min(h, g(y - q - z(k), k === 0 || k === 5 ? 5.6 : 4.4)); }); for (let k = 0; k < 5; k++) { const a = G[k] + z(k), b = G[k + 1] + z(k + 1); if (y < a || y > b) continue; const p = (y - a) / (b - a), u = x + k * 13 + 4 * clamp(2.4 * tri(p * .5 + .25), -1, 1); h = min(h, g(near(u, 20), 2.5, .85)); if (p > .16 && p < .84) h = min(h, g(near(u + 10, 20), .9, .55)); } const e = abs(y); if (e > 66) { h = min(h, g(near(x + .12 * (e - 66), 20), 2.0, .8)); if (e > 74) h = min(h, g(near(x + .12 * (e - 66) + 10, 20), .9, .5)); } return h; } },
  luxe: { name: 'Swept luxury', note: 'Whitewall show tires', L: 96, h: (x, y) => { const q = abs(y), s = 1.25 * q - .0046 * q * q, lap = q > 27 ? 8 : 0; let h = min(g(q, 2.6), g(q - 27, 4.6), g(q - 66, 5)); if (q > 3) { h = min(h, g(near(x - s + lap, 24), lerp(4.2, 2.4, q / 110), .9)); if (q > 8) h = min(h, g(near(x - s + lap + 12, 24), 1.5, .7)); if (q > 31 && abs(q - 66) > 5) h = min(h, g(near(x - s + lap + 6, 12), .7, .4)); } return h; } },
  arrow: { name: 'Arrow', note: 'Big wheels', L: 90, h: (x, y) => { const q = abs(y), f = q < 46 ? 1.25 * (q - 16) : q < 76 ? 37.5 - .95 * (q - 46) : 9 + .28 * (q - 76); let h = min(g(q - 5, 2.4), g(q - 14, 3.4)); if (q > 16) { const t = q > 76; h = min(h, g(near(x - f, 30), t ? 5 : 5.4)); if (q > 20 && q < 72) h = min(h, g(near(x - f + 15, 30), 2.6, .85)); if (!t && q > 24) h = min(h, g(near(x - f + 7.5, 15), .9, .45)); if (q > 84) h = min(h, g(near(x - f + 15, 30), 1.6, .6)); } return h; } },
  street: { name: 'Four groove', note: 'Modern street', L: 90, h: (x, y) => { const G = [[-66, 7], [-23, 9.5], [23, 9.5], [62, 7]]; let h = 1; for (const [q, w] of G) h = min(h, g(y - q, w)); const slant = x - .55 * y; if (y < -66) h = min(h, g(near(x + .25 * y, 30), 2.6, .85), g(near(x + .25 * y + 15, 30), 1, .5)); else if (y < -23) h = min(h, g(near(slant, 30), 2.4, .85), g(near(slant + 15, 30), .9, .5)); else if (y < 23) { const p = y / 9; h = min(h, g(near(x - 9 * clamp(1.6 * tri(p / 3.4 + .25), -1, 1) - y * .35, 45), 1.6, .7)); if (y > 12 || y < -14) h = min(h, g(near(x + 6, 30), 2.2, .7)); } else if (y < 62) { h = min(h, g(near(slant + 6, 30), 1.1, .55)); if (y > 48 || y < 32) h = min(h, g(near(slant + 6, 30), 3, .8)); } else h = min(h, g(near(x - .2 * y, 30), 2.8, .85), g(near(x - .2 * y + 15, 30), 1, .5)); return h; } },
};
export const TREAD_MM = 220, wallTiles = 24;
// Sidewall: x runs 0-1 around one tile, t runs 0-1 from the bead to the shoulder.
export const wallRelief = (x, t) => { let h = .5; for (const [a, w] of [[.030, .008], [.052, .006], [.800, .0045], [.818, .0045]]) h += .30 * (1 - smooth(w * .5, w * 1.6, abs(t - a))); if (t > .885) h += .32 * smooth(.885, .893, t); if (t > .905) h -= .34 * (1 - smooth(.10, .22, abs(mod(x * 9, 1) - .5))); if (t < .022) h -= .2 * (1 - smooth(.1, .3, abs(mod(x * 12, 1) - .5))); return h; };
// A square of heights, 0-255, ready to become a picture. Rows run from one edge to the other.
export function relief(kind, n = 512) {
  const o = new Uint8ClampedArray(n * n), T = treads[kind]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o[j * n + i] = 255 * (T ? T.h((i + .5) / n * T.L, ((j + .5) / n - .5) * TREAD_MM) : wallRelief((i + .5) / n, (j + .5) / n)); return o;
}
export const treadFor = (id, { rim, profile, whitewall, words }) => treads[id] ? id : whitewall === 4 ? 'luxe' : rim >= 22 || profile <= 35 ? 'arrow' : (whitewall === 3 || whitewall === 5) && words !== 'wide' ? 'bias' : profile >= 55 ? 'radial' : 'street';

// ---------- lettering ----------
// room: extra space between letters, tall: share of the sidewall, arc: longest word (radians)
export const letterStyles = { wide: { name: 'Wide slant', note: '70s radial', room: 5, tall: .345, arc: 1.60 }, tall: { name: 'Spaced block', note: '60s bias-ply', room: 46, tall: .31, arc: 1.85, caps: true }, show: { name: 'Showcard', note: '60s wide tire', room: 30, tall: .345, arc: 1.85 } };
export const spellTire = s => String(s ?? '').replace(/[^A-Za-z0-9/.&'+ -]/g, '').slice(0, 18);
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), inside = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), hit = (a, b, c, d) => X(a, b, c) * X(a, b, d) < -1e-9 && X(c, d, a) * X(c, d, b) < -1e-9;
// Join holes to their outline with a slit, then clip ears. Returns triangles over the listed points.
function fill(out, holes, P) {
  let ring = out.slice(); for (const h of holes.slice().sort((a, b) => max(...b.map(i => P[i][0])) - max(...a.map(i => P[i][0])))) {
    let best = null; const all = [ring, ...holes]; for (const [m, a] of h.entries()) for (const [n, b] of ring.entries()) { const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (best && d >= best[0]) continue; if (all.some(r => r.some((q, k) => { const e = r[(k + 1) % r.length]; return q !== a && q !== b && e !== a && e !== b && hit(P[a], P[b], P[q], P[e]); }))) continue; best = [d, m, n]; }
    if (!best) continue; const [, m, n] = best; ring = [...ring.slice(0, n + 1), ...h.slice(m), ...h.slice(0, m + 1), ...ring.slice(n)];
  }
  const o = [], ix = ring.slice(); let stuck = 0; while (ix.length > 3 && stuck < ix.length) { let best = -1, q = -1; for (let i = 0; i < ix.length; i++) { const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length], A = P[a], B = P[b], C = P[c], s = X(A, B, C); if (s <= 1e-9) continue; if (ix.some(k => { const p = P[k]; return k !== a && k !== b && k !== c && !(p[0] === A[0] && p[1] === A[1]) && !(p[0] === B[0] && p[1] === B[1]) && !(p[0] === C[0] && p[1] === C[1]) && X(A, B, p) >= -1e-9 && X(B, C, p) >= -1e-9 && X(C, A, p) >= -1e-9; })) continue; const fat = s / max(Math.hypot(A[0] - B[0], A[1] - B[1]), Math.hypot(B[0] - C[0], B[1] - C[1]), Math.hypot(A[0] - C[0], A[1] - C[1])) ** 2; if (fat > q) { q = fat; best = i; } } if (best < 0) { let f = ix.findIndex((b, i) => abs(X(P[ix[(i + ix.length - 1) % ix.length]], P[b], P[ix[(i + 1) % ix.length]])) < 1e-9); ix.splice(max(0, f), 1); stuck++; continue; } o.push([ix[(best + ix.length - 1) % ix.length], ix[best], ix[(best + 1) % ix.length]]); ix.splice(best, 1); }
  if (ix.length === 3) o.push(ix); return o;
}
const cache = new Map(), LIM = 30;
// One letter: points, its outlines (ink on the left), and a face fine enough to follow a curved sidewall.
function letter(style, ch, own) {
  const key = style + ch; if (cache.has(key)) return cache.get(key); const F = forms[style], R = own ?? F[ch] ?? F[ch.toUpperCase()] ?? F[' '], raw = R.slice(1).map(s => { const n = s.split(' ').map(Number), p = []; for (let k = 0; k < n.length; k += 2) p.push([n[k], n[k + 1]]); return p; });
  const deep = raw.map((p, i) => raw.filter((q, j) => j !== i && inside(q, p[0])).length), P = [], rings = raw.map((p, i) => { if (area(p) > 0 !== (deep[i] % 2 === 0)) p = p.slice().reverse(); const o = []; p.forEach((a, k) => { const b = p[(k + 1) % p.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / LIM); for (let s = 0; s < n; s++) { P.push([lerp(a[0], b[0], s / n), lerp(a[1], b[1], s / n)]); o.push(P.length - 1); } }); return o; });
  let T = rings.flatMap((r, i) => deep[i] % 2 ? [] : fill(r, rings.filter((q, j) => deep[j] === deep[i] + 1 && inside(raw[i], raw[j][0])), P));
  for (let pass = 0; pass < 3; pass++) { const mids = new Map(), M = (a, b) => { if (Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) <= LIM * 1.02) return -1; const k = min(a, b) * 65536 + max(a, b); if (!mids.has(k)) { P.push([(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]); mids.set(k, P.length - 1); } return mids.get(k); }; T = T.flatMap(([a, b, c]) => { const e = [M(a, b), M(b, c), M(c, a)], n = e.filter(x => x >= 0).length; if (!n) return [[a, b, c]]; if (n === 3) return [[a, e[0], e[2]], [e[0], b, e[1]], [e[2], e[1], c], e]; if (n === 1) { const k = e.findIndex(x => x >= 0), [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][k]; return [[p, e[k], r], [e[k], q, r]]; } const k = e.findIndex(x => x < 0), [p, q, r] = [[a, b, c], [b, c, a], [c, a, b]][k], m1 = e[(k + 1) % 3], m2 = e[(k + 2) % 3]; return [[p, q, m1], [p, m1, m2], [m2, m1, r]]; }); if (!mids.size) break; }
  const out = {}; for (const r of rings) r.forEach((b, k) => { const a = P[r[(k + r.length - 1) % r.length]], c = P[r[(k + 1) % r.length]], p = P[b], u = [p[0] - a[0], p[1] - a[1]], v = [c[0] - p[0], c[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1; let x = u[1] / lu + v[1] / lv, y = -u[0] / lu - v[0] / lv; const l = Math.hypot(x, y) || 1; x /= l; y /= l; const k2 = min(1.7, 1 / max(.3, x * u[1] / lu - y * u[0] / lu)); out[b] = [x, y, k2]; });
  const val = { w: R[0], P, rings, T, out }; cache.set(key, val); return val;
}
export function lineUp(text, style, room = letterStyles[style].room) { if (letterStyles[style].caps) text = text.toUpperCase(); const o = []; let x = 0; for (const ch of text) { const L = letter(style, ch); o.push([L, x]); x += L.w + room * (ch === ' ' ? .4 : 1); } return { w: max(1, x - room), run: o.map(([L, q]) => [L, q - (x - room) / 2]) }; }
// at(x, y, up, lean) places a point: x, y on the rubber, up off it, lean = which way it faces.
// Returns the face, and the black shoulder of rubber around it that gives the letter its height.
function raise(line, at, { up, lip = 0, skirt, ring = 0, k }) {
  const face = mesh(), edge = mesh(), put = (m, p, n) => { m.v.push(...p, ...n, p[0] * 9, p[1] * 9, 0, 0); return m.v.length / ST - 1; };
  for (const [L, x0] of line.run) {
    const top = (m, lift) => { const b = m.v.length / ST; for (const p of L.P) put(m, ...at((p[0] + x0) * k, p[1] * k, lift)); for (const [a, c, e] of L.T) m.i.push(b + a, b + c, b + e); };
    if (ring) top(edge, up * .62); else top(face, up);
    for (const r of L.rings) { const n = r.length, row = (m, off, lift, lean) => { const b = m.v.length / ST; for (const q of r) { const p = L.P[q], [ox, oy, t] = L.out[q]; put(m, ...at((p[0] + x0) * k + ox * off * t, p[1] * k + oy * off * t, lift, lean ? [ox * lean, oy * lean] : null)); } return b; }, join = (m, a, b) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.i.push(a + i, b + i, a + j, a + j, b + i, b + j); } };
      if (ring) { join(face, row(face, -ring, up), row(face, 0, up)); join(edge, row(edge, -ring - .0002, up * .6, -.6), row(edge, -ring, up, -1.2)); }
      if (lip) join(edge, row(edge, 0, up - .00004), row(edge, lip, up - .00012)); join(edge, row(edge, lip, up - .00012, .9), row(edge, lip + skirt, -.0004, 2.2)); }
  }
  return [face, edge];
}

// A word cut from solid metal: flat on its back, centered, h tall, with beveled edges. outline is [advance, 'x y x y ...', ...] with capitals 100 high.
export function solid(key, outline, h, depth, bevel = depth * .35) {
  const L = letter('solid:', key, outline), k = h / 100, [f, e] = raise({ run: [[L, -L.w / 2]] }, (x, y, z, lean) => { const n = lean ? [lean[0], lean[1], .8] : [0, 0, 1], l = Math.hypot(...n); return [[x, y - h / 2, z], n.map(q => q / l)]; }, { up: depth, skirt: bevel, k }); return merge(f, e);
}

// ---------- the tire ----------
// Spin [z, radius, v, sharp] points around the axle. Points run from the bead out over the tread.
function spin(pr, seg, tiles) {
  const m = mesh(), n = pr.length, dir = i => { const a = pr[i], b = pr[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }, rows = [];
  for (let i = 0; i < n; i++) { const a = i ? dir(i - 1) : dir(0), b = i < n - 1 ? dir(i) : a; if (pr[i][3] && i && i < n - 1) rows.push([i, a, 1], [i, b, 0]); else { const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s) || 1; rows.push([i, [s[0] / l, s[1] / l], 0]); } }
  for (let j = 0; j <= seg; j++) { const a = j / seg * 2 * PI, c = Math.cos(a), s = sin(a); for (const [i, N] of rows) m.v.push(c * pr[i][1], s * pr[i][1], pr[i][0], c * N[1], s * N[1], N[0], j / seg * tiles, pr[i][2] ?? 0, 0, 0); }
  const w = rows.length; for (let i = 0; i < w - 1; i++) if (!rows[i][2]) for (let j = 0; j < seg; j++) { const p = j * w + i, q = p + w; m.i.push(p, p + 1, q, q, p + 1, q + 1); } return m;
}
// Rr: rim radius, side: sidewall height, hw: half width, bead: [z, r] where the rubber meets the rim
export function tire({ Rr, side, hw, bead, width, rim, profile, whitewall = 0, text = '', text2 = text, letters = 'wide', tread = 'auto' }) {
  const Ro = Rr + side, b = min(.018, side * .3), ra = Rr + .004, rb = Ro - b, L = rb - ra, style = letterStyles[letters] ? letters : 'wide', S = letterStyles[style], id = treadFor(tread, { rim, profile, whitewall, words: style }), o = {};
  const sw = t => [hw - .004 + .010 * sin(t * PI) - .010 * t * t, lerp(ra, rb, t)], bump = t => side * (.020 * (1 - smooth(.0, .045, abs(t - .022))) + .006 * smooth(.885, .900, t)), wall = [[...bead, 0]];
  for (let i = 0; i <= 30; i++) { const t = i < 6 ? i / 5 * .075 : i < 23 ? lerp(.075, .87, (i - 5) / 17) : lerp(.87, 1, (i - 22) / 8), p = sw(t); wall.push([p[0] + bump(t), p[1], t]); }
  const e = wall.at(-1), drop = min(.0035, b * .3), run = [[e[0], e[1]]]; for (let i = 1; i <= 6; i++) { const a = i / 6 * PI / 2; run.push([e[0] - b * (1 - Math.cos(a)), e[1] + (b - drop) * sin(a)]); } const zt = run.at(-1)[0]; for (let i = 1; i <= 5; i++) { const z = zt * (1 - i / 5); run.push([z, Ro - drop * (z / zt) ** 2]); }
  const all = [...run, ...run.slice(0, -1).reverse().map(([z, r]) => [-z, r])], len = [0]; for (let i = 1; i < all.length; i++) len.push(len[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
  o.tire = merge(spin(wall, 96, wallTiles), spin(wall.slice().reverse().map(([z, r, v]) => [-z, r, v]), 96, wallTiles));
  const wide = len.at(-1), around = treads[id].L * wide / TREAD_MM; o['tread_' + id] = spin(all.map(([z, r], i) => [z, r, len[i] / wide]), 96, max(8, Math.round(2 * PI * Ro / around)));
  // stripes are their own layer of rubber, with a rounded edge
  const band = (t0, t1, h = .0011) => { const E = min(.0016 / L, (t1 - t0) * .25), at = (t, u) => { const p = sw(t); return [p[0] + bump(t) + u, p[1]]; }; return spin([at(t0, -.0005), at(t0 + E * .3, h * .7), at(t0 + E, h), ...[...Array(7)].map((_, i) => at(lerp(t0 + E, t1 - E, (i + 1) / 8), h)), at(t1 - E, h), at(t1 - E * .3, h * .7), at(t1, -.0005)], 96, 1); };
  if (whitewall === 1) o.whitewall = band(.40, .56); if (whitewall === 2) o.whitewall = band(.09, .70); if (whitewall === 4) { o.whitewall = band(.09, .40); o.goldwall = band(.475, .555, .0015); } if (whitewall === 6) o.goldwall = band(.40, .50);
  // words on the rubber: x follows the curve of the tire, read clockwise
  const place = (mid, turn) => (x, y, up, lean) => { const r = mid + y, a = PI / 2 + turn - x / mid, t = (r - ra) / L, d = (sw(t + .02)[0] - sw(t - .02)[0]) / (.04 * L), c = Math.cos(a), s = sin(a), N = [-d, 1]; let nr = N[0], na = 0, nz = 1; if (lean) { nr += lean[1]; na -= lean[0]; } const l = Math.hypot(nr, na, nz); return [[c * r, s * r, sw(t)[0] + up], [(c * nr - s * na) / l, (s * nr + c * na) / l, nz / l]]; };
  const F = [], E = [], M = [], say = (words, turn, opt) => { const line = lineUp(words, opt.style ?? style, opt.room); let h = opt.h, mid = lerp(ra, rb, opt.t); h = min(h, opt.arc * mid / line.w * 100); const at = place(mid, turn), k = h / 100; return raise(line, (x, y, u, l) => at(x, y - h / 2, u, l), { ...opt, k }); };
  const tall = L * lerp(.56, S.tall, smooth(.045, .12, L)), up = clamp(tall * .072, .0015, .0030), w1 = spellTire(text).trim(), w2 = spellTire(text2).trim(), big = whitewall === 3 || whitewall === 5, plain = whitewall === 0;
  if (big || plain) for (const [w, turn] of [[w1, 0], [w2, PI]]) if (w) { const [f, q] = say(w, turn, { h: plain ? tall * .74 : tall, t: .455, arc: S.arc * (plain ? .8 : 1), up: plain ? up * .7 : up, lip: plain ? 0 : clamp(tall * .024, .0005, .0010), skirt: clamp(tall * .040, .0008, .0016), ring: whitewall === 5 ? tall * .075 : 0 }); if (plain) M.push(f, q); else { F.push(f); E.push(q); } }
  const tiny = clamp(L * .062, .0042, .0075), fine = { style: 'tall', room: 16, h: tiny, up: .0006, skirt: .0005, arc: 1.2 }, low = whitewall === 2 || whitewall === 4 ? .80 : whitewall === 1 || whitewall === 6 ? .27 : .20;
  for (const [w, turn, t] of [[`P${width}/${profile}R${rim}`, PI * .5, low], ['TUBELESS RADIAL', -PI * .5, low], ...(L > .07 && !plain ? [['MAX PRESSURE 35 PSI', PI * .5, .70], ['STEEL BELTED', -PI * .5, .70]].filter(() => big) : [])]) M.push(...say(w, turn, { ...fine, t }));
  if (F.length) o.letters = merge(...F); if (E.length) o.lettersEdge = merge(...E); o.lettersMold = merge(...M);
  return { parts: o, tread: id };
}
// Ready-made sidewalls. A car's own file can offer others.
export const tireLooks = [
  ['Wide radial letters', { whitewall: 3, tireText: 'Street Radial', tireText2: 'Super S/R', letterStyle: 'wide', tread: 'radial' }, '70s and 80s muscle'],
  ['Spaced block letters', { whitewall: 3, tireText: 'SUPER SPORT', tireText2: 'FIBERBELT GT', letterStyle: 'tall', tread: 'bias' }, 'Late 60s muscle'],
  ['Showcard letters', { whitewall: 3, tireText: 'Hot Street', tireText2: 'BIG OVAL', letterStyle: 'show', tread: 'bias' }, '60s wide tire'],
  ['Outlined letters', { whitewall: 5, tireText: 'Street Radial', tireText2: 'Super S/R', letterStyle: 'wide', tread: 'radial' }, 'White edge, black middle'],
  ['White and gold', { whitewall: 4, stripe: 'gold', tread: 'luxe' }, 'Show car classic'],
  ['White and red', { whitewall: 4, stripe: 'red', tread: 'luxe' }, 'Big wheels'],
  ['Red line', { whitewall: 6, stripe: 'red', tread: 'bias' }, '60s factory muscle'],
  ['Big wheel black', { whitewall: 0, tireText: 'THIRTY SERIES', tireText2: 'BOULEVARD', letterStyle: 'wide', tread: 'arrow' }, 'Raised black name'],
];
