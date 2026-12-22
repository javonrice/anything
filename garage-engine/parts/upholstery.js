// Seats and door panels. Every pad is one smooth surface whose height follows its seams, so pleats, biscuits and diamonds are real shape, not a picture.
// Pads are drawn flat: x to the right, y up, z out of the pad. The seat and door builders put them in the car.
import { ST, mesh, merge, move, rot, map, mirror, both, cut, clip, refine, bounds, tube, lathe, slab, softBox, roundPoly, polyField, pchip, smooth, clamp, lerp, circle, resample, loops } from '../core/geom.js';
import { fix } from './badges.js';
import { edge } from './kit.js';
import { strokes, lay } from './letters.js';

const PI = Math.PI, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export const lin = (a, b, n) => [...Array(n + 1)].map((_, i) => lerp(a, b, i / n));
const tidy = (l, gap) => { const s = [...l].sort((a, b) => a - b), o = [s[0]]; for (const x of s) if (x - o.at(-1) > gap) o.push(x); if (s.at(-1) - o.at(-1) > 1e-9) o[o.length - 1] = s.at(-1); return o; };
// A surface from a formula, with exact shading. Neighboring squares are split in opposite directions so diagonal seams stay straight.
export function sheet(pos, U, V, du = 1e-3, dv = 1e-3, top) { // `top`: seen from above, so patterns lie along x and z
  const m = mesh(), n = U.length, k = (x, L, d) => clamp(x, L[0] + d * 2, L.at(-1) - d * 2);
  for (const v of V) for (const u of U) { const a = k(u, U, du), b = k(v, V, dv), N = unit(cross(sub(pos(a + du, b), pos(a - du, b)), sub(pos(a, b + dv), pos(a, b - dv)))), p = pos(u, v); m.v.push(...p, ...N, p[top === 'x' ? 2 : 0], p[top === true ? 2 : 1], p[0], p[1]); }
  for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; (i + j) % 2 ? m.i.push(a, b, c, b, d, c) : m.i.push(a, b, d, a, d, c); }
  return m;
}
export const box = (x, y, z, w, h, d, k = 6, n = 6) => move(softBox(w, h, d, k, n), x, y, z);
export const rect = (w, h, r = .01, x = 0, y = 0) => roundPoly([[x - w / 2, y - h / 2, r], [x + w / 2, y - h / 2, r], [x + w / 2, y + h / 2, r], [x - w / 2, y + h / 2, r]], r, 4);
export const ring = (poly, r = .002, z = 0, seg = 6) => tube(poly.map(([x, y]) => [x, y, z]), r, seg, true);
export const tile = (poly, z, d, bevel = 0) => move(slab(poly, d, bevel), 0, 0, z);
export const ink = (text, h, x, y, z, w = .15) => { const s = strokes(text); return lay(s.lines.map(l => l.map(([a, b]) => [a * h, b * h])), h * w, (a, b) => [[x + a, y + b - h / 2, z], [0, 0, 1]], 9); };
export const onto = (s, l) => l.map(([mat, m]) => [mat, fix(s, m)]);

// ---------- seams ----------
// Each pattern gives the extra height at a spot (x and y in metres) and where the surface needs points.
const edgeStops = [0, .05, .16, .34, .62, 1];
export const seams = {
  plain: () => ({ z: () => 0, xs: w => lin(-w, w, 10), ys: h => lin(0, h, 12) }),
  pleats: ({ n = 8, a = .2, deep = .010, breaks = [], y1 = 9 } = {}) => ({
    z: (x, y) => { const t = (x + a) / (2 * a); if (t <= 0 || t >= 1 || y > y1) return 0; const f = Math.abs(((t * n) % 1) * 2 - 1); return deep * Math.sqrt(Math.max(0, 1 - f ** 2.6)) * breaks.reduce((k, b) => k * (1 - .85 * Math.exp(-(((y - b) / .010) ** 2))), 1) * smooth(y1, y1 - .02, y); },
    xs: () => [...Array(n)].flatMap((_, i) => [0, .07, .22, .5, .78, .93].map(f => -a + 2 * a * (i + f) / n)).concat(a), ys: h => tidy([...lin(0, h, 11), ...breaks.flatMap(b => [b - .02, b - .008, b, b + .008, b + .02]), ...(y1 < h ? [y1 - .02, y1] : [])], .004) }),
  biscuits: ({ p = .105, q = .105, deep = .016, a = .27 } = {}) => { const n = Math.round(2 * a / p), P = 2 * a / n; return { z: (x, y) => { if (Math.abs(x) > a) return 0; const g = s => Math.sqrt(Math.max(0, 1 - Math.abs((((s % 1) + 1) % 1) * 2 - 1) ** 3)), r = (x + a) / P; return deep * g(r) * g(y / q) - .0022 * (1 - g(r * 3)); }, xs: () => [...Array(n * 3)].flatMap((_, i) => [0, .1, .3, .5, .7, .9].map(f => -a + 2 * a * (i + f) / (n * 3))).concat(a), ys: h => { const o = []; for (let y = 0; y < h; y += q) for (const f of [0, .04, .12, .28, .5, .72, .88, .96]) if (y + f * q < h) o.push(y + f * q); return [...o, h]; } }; },
  diamonds: ({ p = .075, deep = .009, k = 6, pow = 3, buttons } = {}) => { const g = s => 1 - Math.abs(((s % 1) + 1) % 1 * 2 - 1) ** pow, st = p / k, steps = (a, b) => { const o = [a]; for (let i = Math.ceil(a / st + .2); i * st < b - st * .2; i++) o.push(i * st); return [...o, b]; }; return { p, buttons, z: (x, y) => deep * g((x + y) / p) * g((x - y) / p), xs: w => steps(-w, w), ys: h => steps(0, h) }; },
};

// One upholstered pad. `W(y)` is its half width, `form` the slow shape of the seat, `seam` the stitching. `inset` marks the part covered in the second material.
export function pad({ h, t = .1, r = .05, c = .05, W, form = () => 0, seam = seams.plain(), inset, skin = 'hide', fill = 'insert', piping = .0032, thread, rib = 0 }) {
  const wide = Math.max(...lin(0, h, 24).map(W)), hw = y => { const e = Math.min(y, h - y); return W(y) - (e < c ? c - Math.sqrt(Math.max(0, c * c - (c - e) ** 2)) : 0); }, R = s => { const k = 1 - clamp(s / r, 0, 1); return Math.sqrt(Math.max(0, 1 - k * k)); };
  const field = inset ? polyField(roundPoly(inset, .03, 6)) : null, pos = (u, y) => { const w = hw(y), e = R((1 - Math.abs(u)) * w) * R(Math.min(y, h - y)), s = u * wide, on = field && !seam.all ? smooth(.004, -.016, field(u * w, y)) : 1; return [u * w, y, t * e + (form(u, y) + seam.z(s, y) * on) * e]; };
  const U = tidy([...seam.xs(wide).map(x => clamp(x / wide, -1, 1)), ...[-1, 1].flatMap(s => edgeStops.map(k => s * (1 - k * r / wide)))], .0035), V = tidy([...seam.ys(h), ...edgeStops.flatMap(k => [k * r, h - k * r])], .0025);
  const m = sheet(pos, U, V, .0008 / wide, .0008), o = []; let a = m, b = null; if (field) { [b, a] = cut(m, (v, k) => field(v[k + 8], v[k + 9]), 0, .012); }
  o.push([skin, a]); if (b?.i.length) { o.push([fill, b]); if (piping) o.push(['pipe', edge(b, piping, 6, .0005)]); }
  const inside = (x, y) => y > .015 && y < h - .015 && (field ? field(x, y) < -.006 : Math.abs(x) < W(y) - r * .7), at = (x, y) => { const w = hw(clamp(y, .001, h - .001)), u = clamp(x / wide, -.995, .995), d = .0008; const N = unit(cross(sub(pos(u + d, y), pos(u - d, y)), sub(pos(u, y + d), pos(u, y - d)))), p = pos(u, y); return [p.map((q, k) => q + N[k] * .0011), N]; };
  if (seam.p && (thread || seam.buttons)) { const p = seam.p, L = [], B = [], reach = wide + h; // thread runs along every seam; buttons sit where seams cross
    if (thread) for (const s of [1, -1]) for (let k = -Math.ceil(reach / p); k <= Math.ceil(reach / p); k++) for (let y = .01; y < h - .01; y += .0088) { const x = s * (k * p - y), x2 = s * (k * p - y - .0052), w = hw(y) / wide; if (Math.abs(x) < wide && inside(x * w, y) && inside(x2 * w, y + .0052)) L.push([[x, y], [x2, y + .0052]]); }
    if (L.length) o.push([thread === true ? 'pipe' : thread, lay(L, .0016, at, 9)]);
    if (seam.buttons) { for (let i = -20; i <= 20; i++) for (let j = 0; j <= 30; j++) { const x = i * p / 2, y = j * p / 2; if ((i + j) % 2 || Math.abs(x) >= wide || !inside(x * hw(clamp(y, 0, h)) / wide, y)) continue; const [q] = at(x, y); B.push(move(lathe([[-.002, .0085], [.0025, .0078], [.0045, .0045], [.0052, .0004]], 10, 60), ...q)); } if (B.length) o.push([seam.buttons, merge(...B)]); }
  }
  return o;
}

// ---------- seat styles ----------
// bucket: two separate seats. bench: split front bench. `door` is the pattern that goes with it on the doors.
export const seatStyles = {
  velour: { name: '60/40 velour bench', note: 'Factory. Pleated, with a fold-down armrest', kind: 'bench', cloth: 'velour', seam: w => seams.pleats({ n: 9, a: w * .93, deep: .010, breaks: [.27] }) },
  cord: { name: 'Corduroy buckets', note: 'Factory. High backs and a floor console', kind: 'bucket', cloth: 'cord', seam: () => seams.pleats({ n: 6, a: .150, deep: .010, breaks: [.13, .27, .41] }) },
  biscuit: { name: 'Tufted vinyl bench', note: 'Factory style. Square biscuits', kind: 'bench', cloth: 'leather', plain: true, seam: w => seams.biscuits({ a: w * .93 }) },
  diamond: { name: 'Diamond-stitch buckets', note: 'Custom. Contrast thread, deep bolsters', kind: 'bucket', cloth: 'leather', thread: true, deep: 1.35, seam: () => seams.diamonds({ p: .075, deep: .0085 }) },
  tufted: { name: 'Button-tufted bench', note: 'Custom. Crushed velvet and chrome buttons', kind: 'bench', cloth: 'velvet', seam: () => seams.diamonds({ p: .140, deep: .026, k: 8, pow: 2.2, buttons: 'chrome' }) },
};
// Seats face forward. These two frames carry the flat pads into the car.
export const lying = (x, y, z, a) => ({ p: [x, y, z], r: [0, 0, -1], u: [-Math.cos(a), Math.sin(a), 0], n: [Math.sin(a), Math.cos(a), 0] });
export const standing = (x, y, z, b) => ({ p: [x, y, z], r: [0, 0, 1], u: [Math.sin(b), Math.cos(b), 0], n: [-Math.cos(b), Math.sin(b), 0] });
const behind = s => ({ p: s.p, r: s.r.map(x => -x), u: s.u, n: s.n.map(x => -x) });

function position(S, { x, y, z, w = .56, deep = .52, back = .56, lean, rear, xb, yb }) { // one place to sit
  const o = [], C = lying(x, y, z, rear ? .11 : .10), B = standing(xb, yb, z, lean), k = S.deep ?? 1, th = S.thread;
  if (S.kind === 'bucket') {
    const f = rear ? .92 : 1, hs = rear ? .60 : .80, W = pchip([[0, w * .42], [deep * .5, w * .49], [deep, w * .475]]), side = (u, a) => a * k * smooth(.52, .84, Math.abs(u));
    o.push(...onto(C, pad({ h: deep, t: .15, r: .06, c: .085, W, form: (u, q) => side(u, .026) + .018 * smooth(deep * .55, deep * .85, q), seam: S.seam(w / 2), inset: [[-.150, -.2, 0], [-.150, deep * .56, .09], [-.092, deep * .80, .07], [.092, deep * .80, .07], [.150, deep * .56, .09], [.150, -.2, 0]], thread: th })));
    const WB = rear ? pchip([[0, w * .43], [.20, w * .47], [.40, w * .46], [.52, w * .42], [.60, w * .38]]) : pchip([[0, .225], [.20, .262], [.42, .246], [.53, .196], [.61, .160], [.73, .142], [.80, .118]]), top = rear ? .45 : .53;
    o.push(...onto(B, pad({ h: hs, t: .095, r: .055, c: rear ? .05 : .06, W: WB, form: (u, q) => side(u, .034) * (1 - smooth(top - .06, top + .06, q)) + .030 * smooth(top, top + .07, q) - .010 * Math.exp(-(((q - top) / .012) ** 2)) + .012 * Math.exp(-(((q - .16) / .10) ** 2)), seam: S.seam(w / 2), inset: [[-.140, -.2, 0], [-.146, .25, .1], [-.112, top - .035, .04], [.112, top - .035, .04], [.146, .25, .1], [.140, -.2, 0]], thread: th })));
    if (!rear) { // hard shell, map pocket and hinge covers
      o.push(...onto(behind(B), [...pad({ h: hs, t: .045, r: .04, c: .06, W: WB, skin: 'pad' }), ...onto({ p: [0, .13, .034], r: [1, 0, 0], u: [0, 1, 0], n: [0, 0, 1] }, pad({ h: .20, t: .020, r: .02, c: .02, W: () => .165, skin: 'hide' })), ['pipe', tube([[-.165, .33, .052], [0, .322, .060], [.165, .33, .052]], .0032, 6)]]));
      o.push(['pipe', edgeOf(B, WB, hs)]);
    }
  } else {
    const hw = w / 2, W = () => hw, ins = S.plain ? null : [[-hw + .022, -.2, 0], [-hw + .022, deep - .030, .05], [hw - .022, deep - .030, .05], [hw - .022, -.2, 0]], one = S.plain ? { skin: 'hide' } : {};
    o.push(...onto(C, pad({ h: deep, t: .15, r: .055, c: .045, W, form: (u, q) => .014 * smooth(deep * .5, deep * .85, q) - .010 * Math.exp(-(((q - .10) / .12) ** 2)) * (1 - u * u), seam: S.seam(hw), inset: ins, ...one })));
    o.push(...onto(B, pad({ h: back, t: .11, r: .05, c: .05, W, form: (u, q) => .016 * Math.exp(-(((q - .17) / .12) ** 2)), seam: S.seam(hw), inset: S.plain ? null : [[-hw + .022, -.2, 0], [-hw + .022, back - .026, .05], [hw - .022, back - .026, .05], [hw - .022, -.2, 0]], ...one })));
    if (S.plain) for (const [F, h] of [[C, deep], [B, back]]) o.push(['pipe', edgeOf(F, W, h)]);
    if (!rear) {
      o.push(...onto(behind(B), [...pad({ h: back, t: .045, r: .035, c: .05, W, skin: 'pad' })])); const H = standing(xb + Math.sin(lean) * (back + .004), yb + Math.cos(lean) * (back + .004), z, lean);
      const roll = s => pad({ h: .125, t: .055, r: .05, c: .045, W: () => .150, skin: S.plain ? 'hide' : 'insert', seam: S.plain ? seams.plain() : seams.pleats({ n: 6, a: .115, deep: .004 }) }); o.push(...onto(move3(H, -.018), roll()), ...onto(behind(move3(H, -.018)), roll()), ['chrome', fix(H, merge(...[-.07, .07].map(q => tube([[q, -.03, .018], [q, .02, .018]], .005, 8))))]);
    }
  }
  if (!rear) { // frame, side covers, tracks, release handle and buckles
    const bw = S.kind === 'bucket' ? w * .88 : w * .96; o.push(['pad', box(x - deep * .5, y - .012, z, deep * .90, .10, bw, 8, 8)], ['black', box(x - deep * .5, y - .070, z, deep * .74, .060, bw * .86, 8, 6)], ['chromeDim', merge(...[-1, 1].map(s => box(x - deep * .48, y - .080, z + s * bw * .36, deep * .92, .016, .030, 10, 4)))]);
    const out = z > 0 ? 1 : -1; o.push(['pad', move(rot(merge(rotX(lathe([[-.012, .0005], [-.012, .052], [.010, .050], [.016, .038], [.017, .0004]], 24, 40), out)), 'z', 0), xb - .035, yb + .035, z + out * (bw / 2 + .012))], ['chrome', box(x - .06, y + .005, z + out * (bw / 2 + .020), .075, .014, .010, 5, 5)]);
  }
  return o;
}
const rotX = (m, s) => s > 0 ? m : rot(m, 'x', PI), move3 = (F, d) => ({ ...F, p: F.p.map((c, k) => c + F.n[k] * d) });
const edgeOf = (F, W, h) => { const P = [...lin(.05, h - .05, 14).map(y => [W(y) - .001, y]), ...lin(.7, -.7, 6).map(u => [u * W(h - .02), h - .001]), ...lin(h - .05, .05, 14).map(y => [-W(y) + .001, y])]; return fix(F, tube(P.map(([a, b]) => [a, b, .003]), .0036, 6)); };
const buckle = (x, y, z, a = 0) => [['black', move(rot(box(0, .045, 0, .030, .13, .018, 8, 5), 'z', a), x, y, z)], ['chromeDim', move(rot(box(0, .105, 0, .034, .050, .022, 6, 6), 'z', a), x, y, z)], ['redPart', move(rot(box(-.001, .118, 0, .037, .013, .013, 6, 5), 'z', a), x, y, z)]];

// Front seats, driver's and passenger's side.
export function frontSeats(S, I) {
  const o = [], b = S.kind === 'bucket', z = b ? .385 : .425, q = { x: I.front, y: .405, w: b ? .56 : .585, deep: .52, back: .56, lean: b ? .33 : .32, xb: I.front + .045, yb: .47 };
  for (const s of [1, -1]) o.push(...position(S, { ...q, z: s * z }));
  if (!b) { // center section and the wide fold-down armrest
    const W = () => .128, C = lying(q.x, q.y, 0, .10), B = standing(q.xb, q.yb, 0, q.lean); o.push(...onto(C, pad({ h: .52, t: .138, r: .05, c: .04, W, form: (u, y) => .012 * smooth(.26, .45, y) })), ...onto(B, pad({ h: .55, t: .080, r: .03, c: .03, W })), ...onto(behind(B), pad({ h: .55, t: .040, r: .03, c: .04, W, skin: 'pad' })), ['pad', box(q.x - .26, .39, 0, .46, .09, .25, 8, 6)]);
    const A = lying(q.x - .035, .600, 0, .02), arm = pad({ h: .37, t: .085, r: .045, c: .06, W: y => .112 }), low = pad({ h: .37, t: .030, r: .03, c: .06, W: y => .112 }); o.push(...onto(A, arm), ...onto(behind({ ...A }), low.map(([m, g]) => [m, g])), ['pipe', fix(A, ring(roundPoly([[-.112, 0, .05], [.112, 0, .05], [.112, .37, .05], [-.112, .37, .05]], .05, 5), .0034))]);
  }
  for (const s of [1, -1]) o.push(...buckle(q.x - .02, .50, s * (b ? .085 : .150), -.35));
  return o;
}
// Rear seat: two shaped places with a smooth center, between the wheel housings.
const rot2 = (m, a, x, y) => move(rot(m, 'z', -a), x, y, 0);
export function rearSeat(S, I) {
  const o = [], b = S.kind === 'bucket', q = { x: I.back, y: .400, w: b ? .50 : .485, deep: .44, back: .49, lean: .26, xb: I.back + .075, yb: .455, rear: true };
  for (const s of [1, -1]) o.push(...position(S, { ...q, z: s * (b ? .305 : .312) }));
  const W = () => .075, C = lying(q.x, q.y, 0, .11), B = standing(q.xb, q.yb, 0, q.lean); o.push(...onto(C, pad({ h: .43, t: .135, r: .035, c: .03, W })), ...onto(B, pad({ h: .485, t: .085, r: .03, c: .03, W })));
  o.push(['pad', box(q.x - .21, .37, 0, .40, .13, 1.10, 14, 6)], ['pad', rot2(box(0, .245, 0, .05, .47, 1.12, 12, 5), q.lean, q.x + .105, q.yb - .02)]);
  for (const s of [1, -1]) o.push(...buckle(q.x - .10, .47, s * .10, -.5));
  return o;
}

// ---------- doors and side panels ----------
export const doorStyles = {
  smooth: { name: 'Cloth and wood', note: 'Factory. Smooth roll over a cloth panel', field: 'insert', seam: () => ({ ...seams.plain() }) },
  pleated: { name: 'Pleated vinyl', note: 'Factory. Upright pleats, from the bucket-seat cars', field: 'hide', seam: a => seams.pleats({ n: Math.round(a / .030), a, deep: .009 }) },
  diamond: { name: 'Diamond stitch', note: 'Custom. Contrast thread and speakers', field: 'insert', thread: true, speaker: true, seam: () => seams.diamonds({ p: .075, deep: .0080 }) },
  tufted: { name: 'Button tufted', proud: .014, note: 'Custom. Velvet with chrome buttons', field: 'insert', seam: () => seams.diamonds({ p: .115, deep: .018, k: 8, pow: 2.2, buttons: 'chrome' }) },
};
export const speaker = (r, cone = 'black', rim = 'chrome') => [['black', lathe([[-.010, r * 1.02], [.004, r * 1.02]], 36, 20)], [rim, lathe([[0, r * 1.06], [.006, r * 1.04], [.007, r * .96], [.002, r * .92]], 40, 60)], ['rubber', lathe([[.002, r * .93], [.008, r * .87], [.002, r * .80]], 40, 70)], [cone, lathe([[-.028, r * .26], [.002, r * .81]], 40, 60)], [rim, lathe([[-.030, r * .30], [-.014, r * .26], [-.006, r * .14], [-.004, .0005]], 28, 60)]];
// `P(x, y, out)` puts a point on the inside of the door, `out` metres into the cabin.
export function sidePanel(S, { a, y0, y1, xc, P, rear, power, word }) {
  const dice = m => { const b = bounds(m); return b[3] - b[0] > .25 && m.i.length < 900 ? refine(m, () => 0, .10, 5, 0) : m; }; // long flat pieces need points along the way to follow the door
  const o = [], on = l => l.map(([mat, m]) => [mat, map(dice(m), (x, y, z) => P(xc - x, y, z), (x, y, z) => [-x, y, -z])]), F = (y, l) => l.map(([mat, m]) => [mat, move(m, 0, y, 0)]), top = y1, mid = .668, wood = .800, add = (...l) => o.push(...on(l));
  add(['pad', tile(rect(2 * a, y1 - y0 - .035, .02, 0, (y0 + y1 - .035) / 2), -.030, .032, .004)]);
  add(...F(top - .060, pad({ h: .064, t: .026, r: .026, c: .012, W: () => a, skin: 'pad' })), ['pipe', tube(lin(-a + .02, a - .02, 12).map(x => [x, top - .062, .008]), .0022, 5)]); // padded top roll
  const up = S.proud ?? 0, fh = top - .066 - mid; add(...F(mid, pad({ h: fh, t: .012, r: .012, c: .012, W: () => a - .012, skin: S.field, seam: S.seam(a - .022), thread: S.thread })));
  // woodgrain strip between two bright mouldings
  add(['wood', tile(rect(2 * a - .03, .034, .003, 0, wood), .010, .012 + up)], ['chrome', merge(...[-1, 1].map(s => box(0, wood + s * .0195, .020 + up / 2, 2 * a - .028, .0055, .010 + up, 12, 6)))]);
  if (word) add(['chrome', ink(word, .013, a - .16, wood, .0232 + up, .20)]);
  if (!rear) { // pull strap with chrome end blocks
    const x0 = -.44, x1 = .02, st = lin(0, 1, 14).map(t => [lerp(x0, x1, t), .030 + .022 * Math.sin(t * PI)]); add(['hide', sheet((u, v) => { const t = clamp((u - x0) / (x1 - x0), 0, 1); return [u, wood + v * .016, .026 + up + .020 * Math.sin(t * PI) + .006 * Math.sqrt(Math.max(0, 1 - v * v))]; }, lin(x0, x1, 18), lin(-1, 1, 8))], ['chrome', merge(...[x0, x1].map(x => box(x, wood, .030 + up, .050, .040, .022, 7, 7)))], ['black', merge(...[x0, x1].map(x => box(x, wood, .0412 + up, .030, .022, .002, 7, 5)))]);
  }
  // lower moulding: recessed panel, armrest, and a carpeted strip along the bottom
  const lo = y0 + .070; add(...F(lo, pad({ h: mid - lo - .012, t: .014, r: .018, c: .03, W: () => a - .010, skin: 'pad' })), ['carpet', tile(rect(2 * a - .02, .066, .006, 0, y0 + .036), .002, .006)]);
  if (!rear) {
    add(...F(.560, pad({ h: .074, t: .078, r: .040, c: .034, W: () => .270, skin: 'hide' })).map(([m, g]) => [m, move(g, -.315, 0, .010)])); // armrest
    add(['black', box(.050, .600, .016, .130, .050, .010, 6, 6)], ['chrome', merge(ring(rect(.134, .054, .012, .050, .600), .0024, .019), box(.036, .601, .027, .080, .013, .008, 5, 8))]);
    if (power) add(['black', box(-.085, .640, .070, .12, .016, .040, 6, 6)], ['chrome', merge(...[-.115, -.085, -.055].map(x => box(x, .650, .070, .018, .008, .024, 5, 5)), ring(rect(.050, .040, .006, .33, .585), .002, .018))], ['black', box(.33, .585, .017, .046, .036, .006, 6, 5)], ['chrome', box(.33, .585, .022, .012, .024, .008, 5, 5)]);
    else { const g = merge(lathe([[.012, .022], [.024, .020], [.030, .010], [.030, .0005]], 24, 30), move(rot(box(0, .055, .028, .017, .125, .008, 5, 7), 'z', 2.3), 0, 0, 0), move(lathe([[0, .0085], [.018, .0105], [.024, .008], [.025, .0005]], 16, 30), -.082, -.074, .030)); add(['chrome', move(g, .33, .565, 0)]); }
    if (S.speaker) add(...speaker(.078).map(([m, g]) => [m, move(g, .50, .535, .022)]));
    add(['chrome', merge(move(rot(lathe([[0, .0045], [.030, .0035], [.040, .0055], [.044, .0004]], 12, 30), 'x', -PI / 2), -a + .13, top - .004, .012))]);
  }
  return o;
}
export { edgeOf };
