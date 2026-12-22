// Wheels and tyres. Built around the z axis with the outer face towards +z. One generator, many styles.
import { strokes, lay } from './letters.js';
import { ST, mesh, lathe, slab, merge, rot, move, map, tube, circle, softBox, facet, grid, clamp, cut, flange, lerp, offset, scale } from '../core/geom.js';
const IN = .0254, PI2 = Math.PI * 2;
const ring = (n, f, off = 0) => merge([...Array(n)].map((_, i) => rot(f(i), 'z', (i + off) / n * PI2)));
// a spoke running from r0 to r1: w = half-width curve, z = face height curve, th = thickness
function spoke(r0, r1, w, z, th, lean = 0, round = .35) {
  const P = [], N = 14; for (let i = 0; i <= N; i++) { const t = i / N, r = lerp(r0, r1, t), h = w(t), f = z(t), d = th(t), a = lean * t; const s = [[-h, f - d], [-h, f - h * round], [-h * .72, f], [h * .72, f], [h, f - h * round], [h, f - d], [-h, f - d]]; P.push(s.map(([y, q]) => [r * Math.cos(a) - y * Math.sin(a), r * Math.sin(a) + y * Math.cos(a), q])); }
  return facet(grid(P, {}), 28);
}
// a straight bar on the wheel face, from [radius, angle] to [radius, angle]
function strut([r0, a0], [r1, a1], w0, w1, z0, z1, th, round = .4) {
  const p = [r0 * Math.cos(a0), r0 * Math.sin(a0)], q = [r1 * Math.cos(a1), r1 * Math.sin(a1)], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], P = [], N = 8;
  for (let i = 0; i <= N; i++) { const t = i / N, h = lerp(w0, w1, t), f = lerp(z0, z1, t), b = Math.min(h * round, th * .5), x = lerp(p[0], q[0], t), y = lerp(p[1], q[1], t); P.push([[-h, f - th], [-h, f - b], [-h * .76, f], [h * .76, f], [h, f - b], [h, f - th], [-h, f - th]].map(([k, z]) => [x + n[0] * k, y + n[1] * k, z])); }
  return facet(grid(P, {}), 28);
}
const band = (R, o, w = .030) => lathe([[o - .020, R - w], [o - .002, R - w + .001], [o, R - w + .004], [o, R - .004], [o - .004, R + .004]], 96, 30, true); // flat outer ring that the rivets sit on
const rivets = (R, o, n = 40) => ring(n, () => move(lathe([[0, .0042], [.0022, .0036], [.0032, .0004]], 8, 40), R, 0, o));
const holes = (R, o, prof, n, field) => { const d = lathe(prof, 96, 40, true), f = (v, k) => { const a = Math.atan2(v[k + 1], v[k]), s = PI2 / n, b = a - Math.round(a / s) * s, r = Math.hypot(v[k], v[k + 1]); return field(r * Math.cos(b), r * Math.sin(b)); }, g = cut(d, f, 0, .008)[1]; return merge(g, flange(g, .016, [0, 0, 1])); };
const box2 = (u, v, r) => Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - r; // rounded box
// Any style can be made in any size from 13 to 32 inches. `size` is the range it was drawn for; outside it the face is scaled.
export const RIM = [13, 32];
export const brakes = { stock: { name: 'Factory', note: '11 inch rotors', r: .140 }, b13: { name: '13 inch', note: 'Drilled rotors', r: .165, drilled: true }, b14: { name: '14 inch', note: 'Drilled rotors', r: .178, drilled: true } };
// `set` is the heading it appears under.
export const styles = {
  seven: { name: 'Seven', set: 'modern', note: 'Seven soft spokes', size: [15, 20], face: (R, o) => ring(7, () => spoke(.035, R + .004, t => .021 + .012 * t * t, t => o - .012 + .014 * Math.sin(t * 2.6), () => .035)) },
  five: { name: 'Fivestar', set: 'modern', note: 'Five wide spokes, deep face', dish: .02, size: [15, 24], face: (R, o) => ring(5, () => spoke(.03, R + .004, t => .036 - .010 * t, t => o - .03 * (1 - t) - .004, () => .04, 0, .5)) },
  split: { name: 'Split ten', set: 'modern', note: 'Five pairs of thin spokes', size: [16, 24], face: (R, o) => ring(5, () => merge([-1, 1].map(s => rot(spoke(.04, R + .004, () => .0125, t => o - .016 + .016 * t, () => .032, s * .07), 'z', s * .10)))) },
  mesh: { name: 'Lattice', set: 'modern', note: 'Crossed lattice with a stepped lip', dish: .045, chromeLip: true, size: [15, 20], face: (R, o) => ring(16, i => merge([-1, 1].map(s => spoke(.045, R + .004, () => .0068, t => o - .006 + (s > 0 ? .003 : 0) - .012 * t * t, () => .016, s * .36, .6)))) },
  rally: { name: 'Rally', set: 'classic', note: 'Slotted steel with a trim ring', dish: .035, trim: true, chromeLip: true, chromeCap: true, size: [14, 17], face: (R, o) => { const d = lathe([[o - .01, .02], [o - .004, .06], [o - .012, R * .55], [o + .006, R * .74], [o - .004, R + .004]], 80, 60, true), slots = [...Array(10)].map((_, i) => { const a = (i + .5) / 10 * PI2; return [Math.cos(a) * R * .83, Math.sin(a) * R * .83, a]; }), f = (v, k) => { let m = 1; for (const [x, y, a] of slots) { const dx = v[k] - x, dy = v[k + 1] - y, u = dx * Math.cos(a) + dy * Math.sin(a), w = -dx * Math.sin(a) + dy * Math.cos(a); m = Math.min(m, Math.hypot(Math.max(0, Math.abs(w) - .016), u) - .017); } return m; }; const g = cut(d, f, 0, .008)[1]; return merge(g, flange(g, .008, [0, 0, 1])); } },
  wire: { name: 'Wire', set: 'classic', note: 'Laced chrome spokes, knock-off center', dish: .02, chromeLip: true, chromeCap: true, size: [13, 22], face: (R, o) => merge([[-.03, .05, .15], [.012, .045, -.15], [-.05, .06, .3], [.004, .05, -.3]].map(([z, r, l], k) => ring(18, () => { const a = l, p = [[r, 0, o + z], [Math.cos(a) * R, Math.sin(a) * R, o - .045 + (k % 2) * .025]]; return tube(p, .0024, 5); }, k * .5))) },
  road: { name: 'Road wheel', set: 'classic', note: 'Slim chrome spokes over a black center', dish: .040, chromeLip: true, badge: true, size: [14, 16],
    face: (R, o) => { const r = R * .70; return merge(lathe([[o - .004, r - .004], [o + .004, r], [o + .004, r + .007], [o - .002, r + .012], [o + .014, R * .90], [o + .030, R + .004]], 80, 60, true), ring(5, () => spoke(.03, r + .003, t => .0065 + .004 * Math.max(0, t - .7) / .3, t => o - .002 + .004 * Math.sin(t * 3), () => .014, 0, .5))); },
    pocket: (R, o) => lathe([[o - .012, .02], [o - .016, .05], [o - .034, R * .42], [o - .036, R * .60], [o - .002, R * .70]], 64, 30, true) },
  laced: { name: 'Hundred spoke', note: 'Dead-straight wires in the color you pick', set: 'big', dish: .030, wires: true, size: [22, 30],
    face: (R, o) => merge(band(R, o + .004, .010), ring(50, () => tube([[.046, 0, o + .006], [R - .006, 0, o - .012]], .0021, 6)), ring(50, () => tube([[.052, 0, o - .030], [R - .006, 0, o - .030]], .0021, 6), .5), lathe([[o - .036, .056], [o - .024, .058], [o - .020, .050], [o, .048], [o + .010, .050], [o + .013, .040]], 48, 25)) },
  ymesh: { name: 'Y-mesh', note: 'Eight forked spokes, riveted lip', set: 'big', dish: .030, chromeLip: true, size: [20, 30], rivets: [40, .015],
    face: (R, o) => merge(band(R, o), lathe([[o - .034, .078], [o - .004, .076], [o, .070], [o, .03]], 48, 25), ring(8, () => merge(strut([.060, 0], [R * .56, 0], .021, .0135, o, o, .030), ...[-1, 1].map(s => strut([R * .535, 0], [R - .020, s * PI2 / 8 * .33], .0135, .0125, o - .0005, o - .001, .028))))) },
  blades: { name: 'Twin blade', note: 'Ten pairs, bright faces over black', set: 'big', dish: .060, size: [20, 30], darkLip: true,
    face: (R, o) => ring(10, () => merge(...[-1, 1].map(s => strut([.050, s * .16], [R - .004, .16 + s * .072], .0062, .0100, o, o + .010, .004)))),
    pocket: (R, o) => ring(10, () => merge(...[-1, 1].map(s => strut([.050, s * .16], [R - .002, .16 + s * .072], .0080, .0122, o - .0030, o + .007, .030)))) },
  drops: { name: 'Teardrop', note: 'Chrome-style disc with six drop windows', set: 'big', dish: .022, chromeLip: true, size: [20, 28], rivets: [36, .013],
    face: (R, o) => merge(band(R, o - .002, .026), holes(R, o, [[o - .004, .030], [o + .006, .060], [o + .002, R * .40], [o - .010, R * .70], [o - .006, R * .86], [o - .003, R - .020]], 6, (x, y) => { const c = R * .635, h = R * .215, t = (x - c) / h, w = R * .150 * (1 + .30 * t); return Math.hypot(x - c, y * h / w) - h; }), ring(6, () => strut([.056, 0], [R * .84, 0], .0050, .0028, o + .010, o - .002, .012), .5)) },
  scoop: { name: 'Deep concave', note: 'Ten spokes falling away to the hub', set: 'big', dish: .075, size: [20, 30],
    face: (R, o) => ring(10, () => spoke(.040, R + .003, t => .0145 - .0035 * t, t => o - .002 + .062 * t ** 1.7, () => .026, 0, .4)) },
  double: { name: 'Double five', note: 'Five split spokes with a stepped edge', set: 'big', dish: .024, size: [20, 30], chromeLip: true,
    face: (R, o) => merge(band(R, o, .014), ring(5, () => merge(...[-1, 1].map(s => strut([.045, s * .30], [R - .006, s * .185], .0150, .0215, o - .002, o, .034)), strut([R * .74, -.12], [R * .74, .12], .010, .010, o - .006, o - .006, .024)))) },
  swirl: { name: 'Swirl', note: 'Fourteen blades that lean', set: 'big', dish: .028, size: [20, 30],
    face: (R, o) => ring(14, () => spoke(.044, R + .003, t => .0085 + .0085 * t * t, t => o - .012 * (1 - t) ** 2, () => .026, .62, .5)) },
  spinner: { name: 'Spinner', note: 'Three-blade center that keeps turning', set: 'big', dish: .040, size: [20, 28], chromeLip: true, rivets: [36, .012],
    face: (R, o) => merge(band(R, o - .004, .024), holes(R, o, [[o - .012, .030], [o - .012, .060], [o - .016, R * .50], [o - .008, R * .86], [o - .005, R - .020]], 12, (x, y) => Math.max(Math.abs(y) - .10 * x, Math.abs(x - R * .66) - R * .17))),
    spin: (R, o) => merge(lathe([[o + .008, .070], [o + .018, .066], [o + .023, .045], [o + .024, .0005]], 48, 30), ring(3, () => spoke(.050, R * .90, t => .034 * (1 - t) ** .6 + .010, t => o + .020 - .012 * t, () => .008, .34, .5))) },
  slotmag: { name: 'Slot mag', set: 'classic', note: 'Five rounded slots in a cast face', dish: .030, size: [14, 24],
    face: (R, o) => holes(R, o, [[o - .010, .030], [o + .006, .060], [o + .006, R * .40], [o - .012, R * .84], [o - .002, R - .006], [o - .002, R + .004]], 5, (x, y) => Math.hypot(x - R * .655, Math.max(0, Math.abs(y) - R * .15)) - R * .125) },
  streetfive: { name: 'Street five', set: 'classic', note: 'Five flared chrome-style spokes', dish: .050, chromeLip: true, size: [14, 24],
    face: (R, o) => ring(5, () => spoke(.030, R + .003, t => .023 + .020 * Math.abs(t - .42) ** 1.4, t => o + .012 * Math.sin(t * 3.0), () => .040, 0, .55)), pocket: (R, o) => lathe([[o - .030, .030], [o - .034, R * .30], [o - .034, R * .42]], 48, 30, true) },
  kidney: { name: 'Kidney bean', set: 'classic', note: 'Five curved windows', dish: .034, chromeLip: true, size: [14, 24],
    face: (R, o) => holes(R, o, [[o - .008, .030], [o + .008, .062], [o + .006, R * .42], [o - .010, R * .84], [o - .002, R + .004]], 5, (x, y) => { const r = Math.hypot(x, y), a = Math.abs(Math.atan2(y, x)); return box2(Math.abs(r - R * .655) - R * .055, a * r - R * .22, R * .07); }) },
  smoothie: { name: 'Smoothie', set: 'classic', note: 'Clean dished steel, nothing cut', dish: .055, chromeLip: true, size: [14, 24],
    face: (R, o) => lathe([[o + .004, .030], [o + .006, .070], [o - .004, R * .46], [o + .002, R * .62], [o + .016, R * .84], [o + .040, R + .004]], 80, 60, true) },
  steelie: { name: 'Steelie', set: 'classic', note: 'Stamped steel with small round holes', dish: .040, size: [13, 20],
    face: (R, o) => holes(R, o, [[o - .004, .030], [o + .004, .070], [o - .012, R * .44], [o + .010, R * .56], [o + .010, R * .80], [o - .004, R * .90], [o + .006, R + .004]], 10, (x, y) => Math.hypot(x - R * .68, y) - R * .075) },
  fork: { name: 'Six fork', set: 'modern', note: 'Six spokes that split at the rim', dish: .016, size: [16, 26],
    face: (R, o) => ring(6, () => merge(strut([.040, 0], [R * .60, 0], .024, .017, o - .010, o - .004, .034), ...[-1, 1].map(q => strut([R * .56, q * .015], [R + .002, q * .20], .0150, .0130, o - .004, o, .032)))) },
  star: { name: 'Big star', set: 'modern', note: 'Five solid points', dish: .018, size: [16, 26],
    face: (R, o) => ring(5, () => spoke(.030, R + .003, t => .066 * (1 - t) ** .8 + .017, t => o - .016 * (1 - t), () => .036, 0, .35)) },
  razor: { name: 'Razor', set: 'modern', note: 'Twenty-four thin straight spokes', dish: .020, size: [16, 28],
    face: (R, o) => merge(lathe([[o - .034, .076], [o - .006, .074], [o - .002, .066], [o - .002, .03]], 48, 25), ring(24, () => strut([.066, 0], [R + .002, 0], .0050, .0072, o - .004, o, .026))) },
  vfive: { name: 'Five V', set: 'modern', note: 'Five wide open Vs', dish: .022, size: [16, 28],
    face: (R, o) => ring(5, () => merge(...[-1, 1].map(q => strut([.040, q * .10], [R + .002, q * .34], .0170, .0145, o - .008, o, .034)))) },
  snow: { name: 'Snowflake', set: 'modern', note: 'Ten spokes tied by little arms', dish: .024, chromeLip: true, size: [15, 26],
    face: (R, o) => ring(10, () => merge(strut([.040, 0], [R + .002, 0], .0095, .0080, o - .004, o, .028), ...[-1, 1].map(q => strut([R * .58, 0], [R * .90, q * PI2 / 20], .0060, .0060, o - .004, o - .006, .022)))) },
  tornado: { name: 'Tornado', set: 'modern', note: 'Fourteen thin spokes, all curling one way', dish: .028, chromeLip: true, size: [16, 28],
    face: (R, o) => merge(lathe([[o - .034, .074], [o - .006, .072], [o - .002, .064], [o - .002, .03]], 48, 25), ring(14, () => spoke(.062, R + .003, t => .0062 + .0042 * t, t => o - .012 * (1 - t), () => .028, .62, .45))) },
  bullet: { name: 'Bullet hole', set: 'big', note: 'Two rings of round holes', dish: .026, chromeLip: true, size: [18, 30], rivets: [40, .012],
    face: (R, o) => merge(band(R, o - .002, .024), holes(R, o, [[o + .004, .030], [o + .008, .060], [o + .004, R * .45], [o - .008, R * .84], [o - .003, R - .020]], 10, (x, y) => { const a = Math.PI / 10; return Math.min(Math.hypot(x - R * .69, y) - R * .098, Math.hypot(x - R * .47 * Math.cos(a), Math.abs(y) - R * .47 * Math.sin(a)) - R * .060); })) },
  twist: { name: 'Twist', set: 'big', note: 'Five pairs that curl to the rim', dish: .034, size: [18, 30], chromeLip: true, rivets: [40, .012],
    face: (R, o) => merge(band(R, o, .020), ring(5, () => merge(...[-1, 1].map(q => rot(spoke(.042, R - .004, t => .0125 + .006 * t, t => o - .010 * (1 - t), () => .030, .52, .45), 'z', q * .15))))) },
  trisix: { name: 'Three-piece six', set: 'big', note: 'Six flat spokes bolted into a deep lip', dish: .070, size: [18, 30], chromeLip: true, rivets: [36, .013],
    face: (R, o) => merge(band(R, o, .026), ring(6, () => spoke(.030, R - .010, t => .026 - .006 * Math.sin(t * Math.PI), t => o - .004 * (1 - t), () => .034, 0, .3))) },
  dish: { name: 'Deep dish', set: 'classic', note: 'Five spokes far behind a polished lip', dish: .085, chromeLip: true, size: [15, 28], face: (R, o) => ring(5, () => spoke(.03, R + .004, t => .030 - .004 * t, t => o - .006 * t, () => .03, 0, .5)) },
  turbine: { name: 'Turbine', set: 'classic', note: 'Twenty angled blades', dish: .012, size: [15, 20], face: (R, o) => ring(20, () => spoke(.05, R + .004, t => .0075 + .006 * t, t => o - .01 + .008 * t, () => .024, .22, .9)) },
};
// d: rim diameter (in), w: width (mm), profile: sidewall as % of width
export function wheel({ style = 'seven', own, rim = 17, width = 215, profile = 50, whitewall = 0, text = '', depth = 0, badge, brake = 'stock' }) {
  const S = own ?? styles[style], [na, nb] = S.size ?? RIM, fit = (clamp(rim, na, nb) * IN / 2 - .020), grow = g => Math.abs(fit - rim * IN / 2 + .020) < 1e-6 ? g : scale(g, (rim * IN / 2 - .020) / fit, (rim * IN / 2 - .020) / fit, 1), Rr = rim * IN / 2, W = width / 1000, side = W * profile / 100, Ro = Rr + side, hw = W / 2, rw = hw * .92, lip = .012, zf = rw - .006, face = Math.max(zf - .012 - Math.max(-.012, (S.dish || 0) + depth * IN), .070 - rw), sink = Math.min(0, face + .010 - ((S.dish || 0) > .05 ? 0 : .012)), Ri = Rr - .020, o = {};
  const b = Math.min(.018, side * .3), bulge = .010, sw = (t) => [hw - .004 + bulge * Math.sin(t * Math.PI) - .010 * t * t, lerp(Rr + .004, Ro - b, t)], pr = [[rw - .02, Rr - .006]];
  for (let i = 0; i <= 8; i++) pr.push(sw(i / 8)); const sh = pr[pr.length - 1]; for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pr.push([sh[0] - b * (1 - Math.cos(a)), sh[1] + b * Math.sin(a)]); }
  const zt = pr[pr.length - 1][0], gr = []; for (const g of [.62, .22]) gr.push([zt * g + .005, Ro], [zt * g + .004, Ro - .007], [zt * g - .004, Ro - .007], [zt * g - .005, Ro]); const half = [...pr, ...gr], full = [...half, ...half.slice().reverse().map(([z, r]) => [-z, r])];
  o.tire = lathe(full, 72, 40, true);
  const ringOf = (t0, t1, k = .0012) => lathe([...Array(7)].map((_, i) => { const p = sw(lerp(t0, t1, i / 6)); return [p[0] + k, p[1]]; }), 72, 80, true);
  if (whitewall === 4) { o.whitewall = ringOf(.10, .40); o.goldwall = ringOf(.475, .545, .0018); }
  else if (whitewall === 3 || whitewall === 5) { // raised letters, read clockwise, once over the top and once under
    const S0 = strokes(text || ' '), ra = Rr + .004, rb = Ro - b, mid = lerp(ra, rb, .56), h = Math.min((rb - ra) * .46, mid * 2.35 / Math.max(S0.w, 1)), on = lift => (turnBy) => (x, y) => { const r = mid + (y - .5) * h, a = Math.PI / 2 + turnBy - x * h / mid, t = (r - ra) / (rb - ra), z = sw(t)[0] + lift, dz = (sw(t + .02)[0] - sw(t - .02)[0]) / (.04 * (rb - ra)), l = Math.hypot(1, dz); return [[Math.cos(a) * r, Math.sin(a) * r, z], [-dz * Math.cos(a) / l, -dz * Math.sin(a) / l, 1 / l]]; };
    const set = (w, lift) => merge(lay(S0.lines, w, on(lift)(0), .3), lay(S0.lines, w, on(lift)(Math.PI), .3)); o.letters = set(whitewall === 5 ? .30 : .21, .0014); if (whitewall === 5) o.lettersIn = set(.13, .0024); }
  else if (whitewall) { const t0 = whitewall > 1 ? .12 : .42, t1 = whitewall > 1 ? .72 : .58; o.whitewall = lathe([...Array(7)].map((_, i) => { const p = sw(lerp(t0, t1, i / 6)); return [p[0] + .0012, p[1]]; }), 72, 80, true); }
  const barrel = lathe([[Math.max(zf - .035, face - .018), Rr - .030], [zf - .018, Ri], [zf - .004, Ri + .004], [zf, Rr - .006], [zf, Rr + lip * .5], [zf - .008, Rr + lip], [zf - .02, Rr + .002], [-rw + .02, Rr + .002], [-rw, Rr + lip], [-rw, Rr - .006], [-rw + .02, Ri - .01], [Math.max(face - .06, .012 - rw), Ri - .03], [face - .02, Ri - .006], [Math.max(zf - .035, face - .018), Rr - .030]], 72, 25, true);
  o.lip = barrel; o.rim = grow(S.face(fit, face));
  o.hub = lathe([[face - .05, .062], [face - .008, .060], [face + .003, .052], [face + .004, .036]], 40, 25);
  o.cap = lathe([[face + .004, .037], [face + .010, .033], [face + .014, .02], [face + .015, .0005]], 32, 40);
  o.lugs = S.rivets ? rivets(Ri - S.rivets[1], face, S.rivets[0]) : style === 'wire' || S.wires || S.cover ? mesh() : ring(5, () => move(lathe([[-.004, .010], [.012, .0095], [.015, .006], [.0155, .0004]], 6, 25), .046, 0, face + (S.dish > .04 ? .001 : 0)));
  if (S.pocket) o.pocket = grow(S.pocket(fit, face)); if (S.spin) o.spin = grow(S.spin(fit, face)); if (S.cover) { o.hub = mesh(); o.cap = mesh(); } if (badge && S.badge) Object.assign(o, badge(face + (S.badge === true ? .0145 : S.badge)));
  if (style === 'wire') o.cap = merge(o.cap, ring(3, () => move(softBox(.075, .018, .012, 4, 6), .032, 0, face + .012)));
  const B = brakes[brake] ?? brakes.stock, br = Math.min(Rr - .045, B.r), dp = [[-.02, .06], [-.02, br], [-.034, br], [-.034, .06]]; o.disc = B.drilled ? holes(br, 0, dp, 20, (x, y) => Math.hypot(x, y) < .085 ? 1 : Math.min(Math.hypot(x - (br - .014), y), Math.hypot(x - (br - .038), y - .010)) - .0042) : lathe(dp, 56, 25, true); o.caliper = move(facet(map(softBox(.055, .15, .07, 7, 10), (x, y, z) => { const a = y / .12; return [(br - .028 + x) * Math.cos(a), (br - .028 + x) * Math.sin(a), z - .027]; }), 40), 0, 0, 0); if (sink < 0) for (const k of ['disc', 'caliper']) o[k] = move(o[k], 0, 0, sink);
  return { parts: o, radius: Ro, half: hw, all: S.all, trim: S.trim, chromeLip: S.chromeLip, chromeCap: S.chromeCap, darkLip: S.darkLip };
}
