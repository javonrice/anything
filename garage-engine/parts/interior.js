// The whole inside of a car: puts seats, dash, console, doors, floor and trunk into the body it is given.
// A car asks for this with `inside` in its recipe; cars without it keep the simple cabin in addons.js.
import { ST, polyField, clip, merge, move, rot, map, both, mirror, tube, lathe, slab, grid, roundPoly, smooth, clamp, lerp, circle } from '../core/geom.js';
import { seatStyles, doorStyles, frontSeats, rearSeat, sidePanel, speaker, sheet, lin, box, rect, ring, tile, onto, pad } from './upholstery.js';
import { dash, column, console_, gaugeStyles, steering, radios, consoles } from './dash.js';
import { trunk as boot, hinges, trunks } from './trunk.js';
export const glassCtl = { crank: { name: 'Hand crank', note: 'Factory standard' }, power: { name: 'Power windows', note: 'Factory option' } };
export const shelves = { plain: { name: 'Plain' }, speakers: { name: '6x9 speakers', note: 'Cut into the shelf' } };
export const backSeats = { match: { name: 'Same as the front' }, ...Object.fromEntries(Object.entries(seatStyles).map(([k, s]) => [k, { name: { velour: 'Pleated velour', cord: 'Corduroy, two places', biscuit: 'Tufted vinyl', diamond: 'Diamond stitch', tufted: 'Button tufted' }[k], note: null }])) };
export const inLists = { seats: seatStyles, backSeat: backSeats, doorTrim: doorStyles, windows: glassCtl, gauges: gaugeStyles, steer: steering, radio: radios, console: consoles, shelf: shelves, trunk: trunks };
export const inDefaults = { seats: 'velour', backSeat: 'match', doorTrim: 'smooth', windows: 'power', gauges: 'stock', steer: 'stock', radio: 'stock', console: 'stock', shelf: 'plain', trunk: 'stock', insertMat: 'stock', insertCol: 'match', pipeCol: 'match', dashCol: 'match', wood: 'walnut', dialLight: 'stock', rugCol: 'match', glowIn: 'off' };
export const isBucket = cfg => seatStyles[cfg.seats].kind === 'bucket';

const up = m => { if (m.v[4] < 0) { for (let k = 0; k < m.v.length; k += ST) for (let j = 3; j < 6; j++) m.v[k + j] *= -1; for (let k = 0; k < m.i.length; k += 3) { const t = m.i[k]; m.i[k] = m.i[k + 1]; m.i[k + 1] = t; } } return m; };
const wallZ = c => x => c.base.bz(x) - .032; // inside face of doors and side trim
// Floor, sills, side trim and the bits on the roof. None of it changes with the options except the door trim behind the doors.
export function shell(c, I) {
  const { d } = c, o = [], fl = .318, zP = wallZ(c), D = d.cuts.doors[0];
  const h = (x, z) => { const a = Math.abs(z); return fl + .105 * smooth(.215, .105, a) * smooth(3.55, 2.9, x) + Math.max(0, 2.02 - x) * .82 * smooth(2.06, 1.96, x) + .10 * smooth(3.10, 3.24, x) + .02 * smooth(.76, .82, a); };
  o.push(['carpet', up(sheet((z, x) => [x, h(x, z), z], [...lin(-.825, -.24, 6), ...lin(-.215, .215, 14), ...lin(.24, .825, 6)], [1.60, 1.70, 1.80, 1.90, 1.96, 2.00, 2.04, 2.10, 2.3, 2.6, 2.9, 3.08, 3.13, 3.18, 3.24, 3.4, 3.7], 1e-3, 1e-3, true))]);
  o.push(['paint', both(box(2.40, .306, .852, 1.52, .034, .100, 24, 6))], ['chromeDim', both(merge(tile3(1.73, 3.08, .806, .892, .3245), ...lin(-4, 4, 8).map(i => box(2.405, .3265, .849 + i * .0082, 1.33, .003, .0034, 30, 4))))]);
  // painted lining of the door opening, with its rubber seal
  const p = roundPoly(D.poly, .02), F = p.map(([x, y]) => { const cx = 2.40, cy = .62; return [x + Math.sign(x - cx) * .005, y + Math.sign(y - cy) * .005]; }).filter(q => q[1] < .955), k = F.findIndex((q, i) => i && Math.hypot(q[0] - F[i - 1][0], q[1] - F[i - 1][1]) > .5 && q[1] > .8 && F[i - 1][1] > .8), L = k > 0 ? [...F.slice(k), ...F.slice(0, k)] : F;
  const den = []; for (let i = 0; i < L.length - 1; i++) { const n = Math.max(1, Math.ceil(Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]) / .08)); for (let j = 0; j < n; j++) den.push([lerp(L[i][0], L[i + 1][0], j / n), lerp(L[i][1], L[i + 1][1], j / n)]); } den.push(L.at(-1));
  o.push(['paint', both(grid(den.map(([x, y]) => [.012, .05, .100, .150].map(q => [x, y, Math.max(.79, (c.sideZ(clamp(x, 1.62, 3.14), clamp(y, .33, .93)) ?? .93) - q)]))))], ['rubber', both(tube(den.map(([x, y]) => [x + Math.sign(2.4 - x) * .004, Math.max(y, .334), zP(clamp(x, 1.66, 3.2)) + .030]), .0075, 7))]);
  o.push(['pad', both(sheet((x, y) => [x, y, zP(1.70) + .012], lin(1.595, 1.72, 3), lin(.33, .895, 4)))]);
  // rear quarter: wheel housing cover with an armrest, and the trim above it
  const [wx, wy] = c.archMid(1), rim = c.archs[1].slice(0, -2).map(([x, y]) => [wx + (x - wx) * 1.07, wy + (y - wy) * 1.07 + .006]), hump = x => { let h = .640; for (let i = 1; i < rim.length; i++) { const [a, b] = [rim[i - 1], rim[i]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) h = Math.max(h, lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])) + .012); } return h; }, X = [3.175, 3.185, 3.21, ...lin(3.26, 3.86, 9)], z0 = c.wellIn - .012;
  o.push(['pad', both(grid(X.map((x, i) => { const t = hump(x) - [.05, .02, .004][i] || hump(x), e = i < 3 ? [.03, .012, .003][i] : 0; return [[x, .34, z0 + e], [x, t - .05, z0 + e], [x, t - .018, z0 + .008 + e], [x, t, z0 + .032], [x, t + .002, .72], [x, t, .885]]; })))], ['pad', both(sheet((z, y) => [3.175, y, z], lin(z0 + .03, .885, 4), lin(.34, hump(3.175) - .05, 3), 1e-3, 1e-3, 'x'))]);
  return o;
}
function belts() { const o = [];
  for (const s of [1, -1]) { const A = [3.215, 1.150, s * .800], B = [3.075, .43, s * .735], n = 8; o.push(['belt', sheet((u, t) => [lerp(A[0], B[0], t) + u * .023, lerp(A[1], B[1], t), lerp(A[2], B[2], t) - s * .012 * Math.sin(t * Math.PI)], [-1, 1], lin(0, 1, n))], ['chromeDim', box(...A, .060, .030, .012, 6, 5)], ['black', box(...B, .055, .09, .03, 6, 6)]); }
  return o;
}
// Keeps trim and lining out of the space the rear wheels turn in.
export const offWheel = c => { const [wx, wy] = c.archMid(1), f = polyField(c.archs[1].slice(0, -2).map(([x, y]) => [wx + (x - wx) * 1.065, y > .36 ? wy + (y - wy) * 1.065 + .006 : -.2])); return m => clip(m, (v, k) => -f(v[k], v[k + 1])); };
const tile3 = (x0, x1, z0, z1, y) => up(sheet((x, z) => [x, y, z], [x0, x1], [z0, z1]));
// On the roof lining: visors, mirror, dome lamp. They go away with the roof.
export function above(c) {
  const y = x => c.base.roof(x), o = []; for (const s of [1, -1]) o.push(['headliner', move(rot(box(0, 0, 0, .165, .016, .385, 7, 8), 'z', .30), 2.170, y(2.170) - .046, s * .345)], ['chromeDim', tube([[2.085, y(2.10) - .050, s * .54], [2.10, y(2.10) - .046, s * .15]], .0045, 7)]);
  o.push(...belts());
  o.push(['black', merge(box(2.060, 1.215, 0, .022, .062, .235, 8, 8), tube([[2.05, 1.22, 0], [2.035, 1.262, 0]], .008, 8))], ['mirror', box(2.0725, 1.215, 0, .003, .052, .222, 10, 6)], ['chromeDim', box(2.78, y(2.78) - .026, 0, .105, .012, .075, 7, 6)], ['lampLens', box(2.78, y(2.78) - .033, 0, .085, .010, .058, 7, 6)]); return o;
}
// One door, seen from inside. Returned for the driver's side; words are added per side so they read the right way round.
export function doors(c, I, cfg) {
  const zP = wallZ(c), S = doorStyles[cfg.doorTrim], D = c.d.cuts.doors[0], out = [], panel = (a, xc, y0, y1, rear) => s => { const P = (x, y, q) => [x, y - (rear ? 0 : .034 * smooth(1.84, 1.71, x) * smooth(.80, .95, y)), s * (zP(x) - q)]; let l; if (s > 0) l = sidePanel(S, { a, xc, y0, y1, P, rear, power: cfg.windows === 'power' }); else l = null; return l; };
  const F = panel(.712, 2.418, .350, .957, false)(1), off = offWheel(c), R = panel(.328, 3.523, .600, .957, true)(1).map(([mat, m]) => [mat, m.i.length ? off(m) : m]);
  // the door itself: painted edge between the outer skin and the trim
  const p = roundPoly(D.poly.map(([x, y, r]) => [x + (x < 2.4 ? .014 : -.014), clamp(y, .338, .950), r]).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .02), .02), core = map(slab(p.filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > .001), 1), (x, y, t) => [x, y, lerp(zP(clamp(x, 1.7, 3.15)) + .026, Math.max(zP(clamp(x, 1.7, 3.15)) + .034, (c.sideZ(clamp(x, 1.64, 3.13), clamp(y, .34, .92)) ?? .93) - .040), t)]);
  F.push(['paint', core], ['rubber', tube(lin(1.76, 3.09, 14).map(x => [x, .957 - .036 * smooth(1.86, 1.76, x), zP(x) + .002]), .0075, 7)], ['chromeDim', box(3.150, .62, .888, .012, .085, .030, 6, 6)]);
  F.push(['glowIn', tube(lin(1.74, 3.10, 20).map(x => [x, .7745, zP(x) - .016]), .0030, 6)]); R.push(['glowIn', off(tube(lin(3.21, 3.78, 8).map(x => [x, .7745, zP(x) - .016]), .0030, 6))]);
  for (const [mat, m] of F) { if (!m.i.length) continue; out.push(['door_fl', mat, m], ['door_fr', mat, mirror(m)]); } for (const [mat, m] of R) if (m.i.length) out.push(['interior', mat, both(m)]);
  if (I.words?.door) for (const s of [1, -1]) { const w = I.words.door(.0135), xm = 1.90; out.push([s > 0 ? 'door_fl' : 'door_fr', 'chrome', map(w, (a, b, q) => [xm - s * a, .800 + b, s * (zP(xm) - .0225 - (S.proud ?? 0) - q)], (a, b, q) => [-s * a, b, -s * q])]); }
  return out;
}
export function shelf(c, cfg) { if (cfg.shelf !== 'speakers') return []; const o = []; for (const s of [1, -1]) { const x = 3.862, z = s * .43, y = c.deckY(3.80, .43) + .002; o.push(...speaker(.080).map(([m, g]) => [m, move(map(rot(g, 'x', -Math.PI / 2), (a, b, q) => [a * .92, b, q * 1.36]), x, y, z)])); } return o; }
// Everything in the cabin that follows the driver's choices.
export function cockpit(c, I, cfg) {
  const floor = isBucket(cfg) && cfg.console !== 'none', o = [...dash(c, I, cfg), ...column(c, I, cfg, floor)]; if (floor) o.push(...console_(I, cfg.console));
  o.push(['glowIn', merge(tube(lin(-.70, .70, 12).map(z => [1.965, z > 0 ? .668 : .700, z]), .0032, 6), both(tube([[2.30, .345, .735], [3.02, .345, .735]], .0032, 6)))]); return o;
}
export const seats = (I, cfg) => frontSeats(seatStyles[cfg.seats], I), rear = (I, cfg) => rearSeat(seatStyles[cfg.backSeat === 'match' ? cfg.seats : cfg.backSeat], I);
export const trunk = (c, I, cfg) => boot(c, I, cfg, offWheel(c));
export { hinges };
