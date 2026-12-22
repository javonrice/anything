// Bolt-on parts. Each one asks the body where its surface is, so the same part fits every vehicle.
import { ST, probe, outline, rail, barProfile, edge, wing, bars, merge, mirror, both, sweep, tube, flange, offset, lathe, move, rot, map, softBox, slab, grid, mesh, facet, orient, resample, setUV } from './kit.js';
import { smooth, clamp, lerp } from '../core/geom.js';

export const spoilers = {
  none: { name: 'None' },
  lip: { name: 'Lip', make: c => { const p = c.deck(.045); return [['paint', wing({ x: p.x, y: p.y + .012, half: c.trunkHalf, chord: .075, thick: .014, back: -.02, drop: .02, tilt: .32, tip: .7 })]]; } },
  blade: { name: 'Black blade', make: c => { const p = c.deck(.100), H = c.trunkHalf + .10, w = wing({ x: p.x, y: p.y + .020, half: H, chord: .135, thick: .018, back: -.035, drop: .022, tilt: .10, tip: .8 }), f = both(move(slab([[0, 0], [.08, 0], [.085, .040], [.02, .034]], .030, .004), p.x + .01, c.deckY(p.x + .04, H * .62) - .014, H * .62)), m = move(slab([[0, 0], [.08, 0], [.085, .040], [.02, .034]], .030, .004), p.x + .01, c.deckY(p.x + .04, 0) - .014, 0); return [['blackGloss', w], ['blackGloss', merge(f, m)]]; } },
  ducktail: { name: 'Ducktail', make: c => { const p = c.deck(.10), H = c.trunkHalf + .02, P = []; for (let i = 0; i <= 26; i++) { const z = (-1 + i / 13) * H, a = Math.abs(z / H), y0 = c.deckY(p.x, z), y1 = c.deckY(p.x + .11, z), h = .085 * (1 - a ** 5); P.push([[p.x - .03, y0 - .004, z], [p.x + .03, y0 + h * .42, z], [p.x + .085, y0 + h * .9, z], [p.x + .118, y0 + h, z], [p.x + .122, y0 + h - .012, z], [p.x + .112, y1 - .01, z], [p.x - .03, y0 - .012, z]]); } return [['paint', facet(orient(grid(P)), 35)]]; } },
  pedestal: { name: 'Pedestal', make: c => { const p = c.deck(.17), f = both(move(rot(slab([[0, 0], [.13, 0], [.155, .125], [.05, .125]], .035, .006), 'y', 0), p.x - .03, c.deckY(p.x + .03, c.trunkHalf * .72) - .012, c.trunkHalf * .72)); return [['paint', merge(f, wing({ x: p.x, y: p.y + .125, half: c.trunkHalf + .03, chord: .17, thick: .024, back: .05, drop: .03, tilt: .05 }))]]; } },
  gt: { name: 'GT wing', make: c => { const p = c.deck(.20), H = c.d.body.width[0][1] - .06, up = both(move(slab([[0, 0], [.10, 0], [.15, .27], [.09, .27]], .012, .002), p.x - .02, c.deckY(p.x + .03, .42) - .01, .42)), e = both(move(slab([[-.03, -.09], [.23, -.07], [.24, .06], [-.02, .045]], .010, .002), p.x + .03, p.y + .29, H - .004)); return [['carbon', wing({ x: p.x + .04, y: p.y + .275, half: H, chord: .23, thick: .022, back: 0, drop: 0, tip: 1, tilt: .10 })], ['carbon', e], ['blackGloss', up]]; } },
};

export const hoods = {
  heat: { name: 'Heat extractors', note: 'Center slot, two vents', bump: (x, z, h) => .014 * smooth(h.x0 + .10, h.x0 + .45, x) * (1 - smooth(.24, .33, Math.abs(z))), cuts: h => [[[h.x0 + .205, -.1], [h.x0 + .205, .06, .03], [h.x0 + .245, .205, .03], [h.x0 + .285, .215, .02], [h.x0 + .285, -.1]], [[h.x0 + .375, .455, .02], [h.x0 + .505, .465, .03], [h.x0 + .590, .655, .03], [h.x0 + .455, .660, .04]]] },
  stock: { name: 'Stock' },
  dome: { name: 'Power dome', bump: (x, z, h) => .034 * smooth(h.x0 + .02, h.x0 + .35, x) * (1 - smooth(.20, .33, Math.abs(z))) },
  cowl: { name: 'Cowl scoop', bump: (x, z, h) => .062 * smooth(h.x0 + .25, h.x1 - .10, x) * (1 - smooth(.23, .30, Math.abs(z))) },
  vents: { name: 'Twin vents', cuts: h => [[[h.x0 + .42, .22, .02], [h.x0 + .72, .26, .02], [h.x0 + .72, .44, .03], [h.x0 + .42, .38, .03]]] },
  scoop: { name: 'Ram scoop', add: (c, h) => { const x0 = lerp(h.x0, h.x1, .42), n = 10, P = []; for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + t * .52, w = lerp(.21, .15, t), H = .085 * (1 - t ** 2.2) + .002, y = c.hoodY(x, 0) - .006; P.push([-1, -.97, -.86, -.5, 0, .5, .86, .97, 1].map((u, k) => [x + (t < .01 ? Math.abs(u) * .02 : 0), y + H * (k === 0 || k === 8 ? 0 : k === 1 || k === 7 ? .55 : k === 2 || k === 6 ? .93 : 1), u * w])); } const g = facet(grid(P, { flip: true }), 50), m = mesh(); const b = P[0]; for (const p of b) m.v.push(p[0] + .03, p[1], p[2], -1, 0, 0, 0, 0, 0, 0); for (let k = 1; k < 8; k++) m.i.push(0, k, k + 1); return [['paint', g], ['black', m]]; } },
};

export const kits = {
  none: { name: 'Factory' },
  street: { name: 'Street kit', make: c => c.kit(.030, .055, .020, 'paint') },
  track: { name: 'Track kit', make: c => c.kit(.055, .018, .012, 'carbon', true) },
};
export function kit(c, out, high, r, mat, fins) {
  const o = [], yF = c.yF(0) + high * .4, L = c.d.L; o.push(['bumper_f', mat, rail(c, yF + .008, 'nose', barProfile(out, high, Math.min(r, high * .4)), { to: c.corner[0] + .36, out: -.006 })]);
  o.push(['bumper_r', mat, rail(c, c.yR(0) + high * .5, 'tail', barProfile(out * .7, high, Math.min(r, high * .4)), { to: c.corner[1] + .30, out: -.004 })]);
  const a = c.archBox, sk = rail(c, c.f.botY(L / 2) + .045 + high * .3, 'side', barProfile(out, high + .01, Math.min(r, high * .4)), { from: a[0][1] + .02, to: a[1][0] - .02, out: -.004 }); o.push(['body', mat, both(sk)]);
  if (fins) { const y = c.yR(0) - .01; o.push(['bumper_r', 'black', merge([-.32, -.16, 0, .16, .32].map(z => move(slab([[-.32, .02], [0, -.045], [.0, .09], [-.32, .06]], .008), L - .10 - .1 * z * z, y, z - .004)))]); }
  return o;
}

// Fender flares follow the wheel opening and take their depth from the wheel.
export const flares = { none: { name: 'None' }, lip: { name: 'Rolled lip', w: .035, out: .014, mat: 'paint' }, bolt: { name: 'Bolt-on', w: .085, out: .042, mat: 'plastic', bolts: true }, wide: { name: 'Wide body', w: .13, out: .068, mat: 'paint' }, opened: { name: 'Opened fenders', note: 'Arches cut bigger for tall wheels', open: .050 } };
export function flare(c, id) {
  const F = flares[id]; if (!F?.w) return []; const o = [];
  for (const k of [0, 1]) {
    const arc = c.archLine(k), P = [], bolts = [], mid = c.archMid(k);
    for (const [x, y] of arc) { const dx = x - mid[0], dy = Math.max(.02, y - mid[1] + .06), l = Math.hypot(dx, dy), n = [dx / l, dy / l], row = []; let zs = null; for (const [t, q] of [[-.004, -.9], [-.003, .55], [.05, .93], [.25, 1], [.6, .72], [.88, .3], [1, .02], [1, -.25]]) { const px = x + n[0] * F.w * t, py = y + n[1] * F.w * t, h = c.sideZ(px, Math.max(py, c.f.botY(px) + .05)); zs = h ?? zs; if (zs == null) zs = c.W(px); row.push([px, py, zs + F.out * q]); } P.push(row); if (F.bolts) bolts.push([row[5][0], row[5][1], row[5][2]]); }
    o.push([F.mat, both(facet(grid(P, { flip: true }), 40))]);
    if (F.bolts) o.push(['chrome', both(merge(bolts.filter((_, i) => i % 5 === 3).map(p => move(lathe([[0, .009], [.006, .008], [.008, .0004]], 8), p[0], p[1], p[2] + .004))))]);
  }
  return o;
}

export const mirrors = {
  aero: { name: 'Aero', make: (c, p) => { const h = map(softBox(.10, .125, .20, 3.4, 12), (x, y, z) => [x + .10 * (z / .2 + .5) * .25 + (y > 0 ? y * .2 : 0), y, z]); return [['paint', move(h, p[0] + .01, p[1] + .085, p[2] + .145)], ['black', move(softBox(.07, .035, .10, 5, 6), p[0] + .01, p[1] + .025, p[2] + .025)], ['mirror', move(softBox(.012, .098, .165, 5, 8), p[0] + .062, p[1] + .087, p[2] + .150)]]; } },
  bullet: { name: 'Chrome bullet', make: (c, p) => { const h = rot(lathe([[-.10, .0005], [-.092, .022], [-.06, .044], [-.01, .058], [.035, .060], [.04, .054]], 36, 60), 'y', Math.PI / 2); return [['chrome', move(h, p[0] + .03, p[1] + .085, p[2] + .095)], ['mirror', move(rot(lathe([[.036, .0005], [.036, .054]], 36), 'y', Math.PI / 2), p[0] + .03, p[1] + .085, p[2] + .095)], ['chrome', tube([[p[0] + .02, p[1] - .005, p[2] + .01], [p[0] + .02, p[1] + .03, p[2] + .06], [p[0] + .02, p[1] + .05, p[2] + .09]], .009)]]; } },
  sport: { name: 'Painted bullet', make: (c, p) => mirrors.bullet.make(c, p).map(([m, g]) => [m === 'chrome' ? 'paint' : m, g]) },
  slim: { name: 'Slim race', make: (c, p) => [['carbon', move(softBox(.075, .075, .17, 4, 10), p[0], p[1] + .10, p[2] + .15)], ['mirror', move(softBox(.01, .058, .145, 5, 8), p[0] + .036, p[1] + .10, p[2] + .15)], ['blackGloss', tube([[p[0] + .01, p[1], p[2] - .005], [p[0], p[1] + .07, p[2] + .08]], .007)]] },
};

export const exhausts = {
  single: { name: 'Single', tips: [[-.50, .024]] }, dual: { name: 'Twin', tips: [[-.47, .030], [.47, .030]] }, quad: { name: 'Quad', tips: [[-.53, .032], [-.44, .032], [.44, .032], [.53, .032]] }, cannon: { name: 'Cannon', tips: [[-.46, .056]] }, side: { name: 'Side pipes', side: true }, oval: { name: 'Twin oval', tips: [[-.50, .036], [.50, .036]], wide: 1.9 },
};
// Everything from the tip forward is really there: tip, tailpipe, muffler, a pipe up over the axle, and the run under the floor.
export function exhaust(c, id) {
  const E = exhausts[id], o = []; if (!E) return o; const { L } = c.d, box = c.archBox, axle = c.archMid(1), floor = c.f.botY, xt = L - .055 - c.d.body.tail.bow * .35, yt = c.yR(0) + .004, wide = E.wide ?? 1;
  const bend = P => { const q = []; for (let i = 0; i < P.length - 1; i++) { const [a, b, e, f] = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let k = 0; k < 6; k++) { const t = k / 6; q.push([0, 1, 2].map(j => .5 * (2 * b[j] + (e[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * e[j] - f[j]) * t * t + (3 * b[j] - a[j] - 3 * e[j] + f[j]) * t ** 3))); } } q.push(P.at(-1)); return q; };
  const front = box[0][1] + .30, run = (x, s) => { // from the front of the muffler to the engine bay
    const z = s * .215, y = q => floor(q) - .020; return [[x, y(x), s * .36], [x - .07, y(x) + .02, s * .27], [axle[0] + .14, axle[1] + .085, z], [axle[0], axle[1] + .105, z], [axle[0] - .14, axle[1] + .085, z], [axle[0] - .42, y(axle[0] - .42), z], [lerp(front, axle[0], .5), y(lerp(front, axle[0], .5)), z], [front, y(front), s * .15], [front - .20, floor(front - .20) + .05, s * .12]]; };
  if (E.side) { // under the doors, fed by an elbow from the engine bay and kicked out ahead of the back wheel
    const y = floor(L / 2) - .016, z = c.W(L / 2) - .072, x0 = box[0][1] + .10, x1 = box[1][0] - .10, p = bend([[x0 - .02, y + .055, .16], [x0 + .03, y + .012, z - .20], [x0 + .16, y, z - .02], [x0 + .30, y, z], [lerp(x0, x1, .5), y, z], [x1 - .12, y, z], [x1, y - .004, z + .035]]), e = p.at(-1), f = p.at(-3), a = Math.atan2(e[2] - f[2], e[0] - f[0]);
    return [['chrome', both(tube(p, .036, 18))], ['chrome', both(move(rot(rot(lathe([[-.02, .036], [0, .0375], [.004, .036], [.002, .031]], 28, 25), 'y', Math.PI / 2), 'y', -a), ...e))], ['black', both(move(rot(rot(lathe([[.002, .031], [-.08, .030], [-.08, .0005]], 28, 25), 'y', Math.PI / 2), 'y', -a), ...e))], ['chromeDim', both(merge(...[.22, .78].map(t => move(softBox(.030, .012, .10, 5, 6), lerp(x0, x1, t), y + .036, z - .03))))]]; }
  const x0 = box[1][1] + .07, len = Math.min(.46, Math.max(.22, xt - .30 - x0)), x1 = x0 + len;
  for (const s of new Set(E.tips.map(t => Math.sign(t[0])))) {
    const T = E.tips.filter(t => Math.sign(t[0]) === s), zm = s * Math.min(.44, Math.max(.36, T.reduce((q, t) => q + Math.abs(t[0]), 0) / T.length - .02)), low = floor((x0 + x1) / 2) - .022, ym = Math.max(low, low * .45 + (yt - .03) * .55);
    o.push(['chromeDim', move(map(rot(lathe([[-len / 2, .001], [-len / 2, .058], [-len / 2 + .008, .064], [-len / 2 + .020, .062], [len / 2 - .020, .062], [len / 2 - .008, .064], [len / 2, .058], [len / 2, .001]], 40, 25), 'y', Math.PI / 2), (x, y, z) => [x, y, z * 1.55], (x, y, z) => [x, y, z / 1.55]), (x0 + x1) / 2, ym, zm)]);
    const R = run(x0 + .02, s); R[0][1] = ym; R[0][2] = zm - s * .02; o.push(['chromeDim', tube(bend(R), .027, 14)]);
    for (const [z, r] of T) {
      const y = yt - r * .95, tip = (m, l) => { let g = rot(l, 'y', Math.PI / 2); if (wide !== 1) g = map(g, (a, b, q) => [a, b, q * wide]); o.push([m, move(g, xt, y, z)]); }; tip('chrome', lathe([[-.20, r * .82], [-.17, r], [0, r], [.006, r * 1.08], [.004, r * .92], [-.012, r * .90]], 36, 25)); tip('black', lathe([[-.012, r * .90], [-.10, r * .86], [-.10, .0005]], 36, 25));
      const zo = zm + (z - zm) * .75; o.push(['chromeDim', tube(bend([[x1 - .02, ym, zo], [x1 + .03, ym, zo], [lerp(x1, xt - .19, .6), lerp(ym, y, .85), lerp(zo, z, .85)], [xt - .21, y, z], [xt - .15, y, z]]), r * .80, 16)]);
    }
    const h = xt - .24; o.push(['black', move(softBox(.022, Math.max(.03, floor(h) - yt + .03), .012, 5, 5), h, (floor(h) + yt) / 2, T[0][0])], ['black', merge(...[.2, .8].map(t => move(softBox(.026, .134, .205, 3, 14), lerp(x0, x1, t), ym, zm)))]);
  }
  return o;
}

// Cabin furniture, stretched to fit whichever body it goes in.
export function interior(c) {
  const b = c.d.cabinBox, W = b.halfW, fl = b.floor, o = [], seat = (x, z, w, bench) => { const s = [], T = (m, a) => rot(m, 'z', a); s.push(['seat', move(softBox(.52, .16, w, 4, 12), x, fl + .20, z)], ['seat', move(T(softBox(.15, .60, w * .96, 4, 12), -.28), x + .33, fl + .52, z)]); if (!bench) s.push(['seat', move(T(softBox(.09, .17, .25, 3, 8), -.24), x + .43, fl + .87, z)], ['seatTrim', move(softBox(.50, .20, .06, 4, 8), x, fl + .215, z - w / 2 + .02)], ['seatTrim', move(softBox(.50, .20, .06, 4, 8), x, fl + .215, z + w / 2 - .02)]); return s; };
  for (const z of [-.37, .37]) o.push(...seat(b.rowF, z, .50)); o.push(...seat(b.rowR, 0, W * 1.72, true));
  const dy = c.by(b.dash) - .035; o.push(['trim', move(softBox(.40, .22, W * 2.02, 5, 14), b.dash + .02, dy - .09, 0)], ['trim', move(softBox(.18, .09, .40, 4, 10), b.dash + .13, dy + .035, .37)], ['trim', move(softBox(.9, .28, .22, 5, 10), b.dash + .55, fl + .12, 0)]);
  o.push(['chrome', move(softBox(.012, .03, W * 1.8, 6, 6), b.dash + .222, dy - .07, 0)]);
  const wheel = merge(tube([...Array(36)].map((_, i) => [0, Math.sin(i / 36 * 6.283) * .185, Math.cos(i / 36 * 6.283) * .185]), .014, 10, true), softBox(.05, .12, .12, 3, 8), move(softBox(.02, .03, .34, 5, 6), 0, 0, 0)); o.push(['trim', move(rot(wheel, 'z', .42), b.dash + .30, dy + .015, .37)], ['trim', tube([[b.dash + .1, dy - .07, .37], [b.dash + .30, dy + .012, .37]], .022, 10)]);
  o.push(['carpet', move(softBox(b.rowR - b.dash + .75, .05, W * 2 + .06, 9, 8), (b.rowR + b.dash) / 2 + .15, fl - .01, 0)]);
  return o;
}

