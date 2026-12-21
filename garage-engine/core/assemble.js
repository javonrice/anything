// Builds a finished car from a vehicle recipe plus a list of choices.
// Output: components [{id, part, mat, m}] where `part` is a neutral rig name any exporter can translate.
import { ST, merge, mirror, both, cut, clip, refine, flange, offset, tris, move, map, roundPoly, polyField, smooth, clamp, circle, lerp, grid, tube, loops, resample, softBox, facet, slab, lathe } from './geom.js';
import { body, views, wheelArch } from './body.js';
import { fronts, rears, grilles } from '../parts/faces.js';
import { probe, rail, barProfile, edge, outline, near, setUV, bars } from '../parts/kit.js';
import { spoilers, hoods, kits, kit, flares, flare, mirrors, exhausts, exhaust, interior } from '../parts/addons.js';
import { wheel, styles } from '../parts/wheels.js';

export const roofs = {
  painted: { name: 'Painted' }, black: { name: 'Gloss black' }, landau: { name: 'Landau vinyl', vinyl: 'rear' }, full: { name: 'Full vinyl', vinyl: 'all' }, halo: { name: 'Halo vinyl', vinyl: 'halo' }, glass: { name: 'Glass panel', open: 'sun' }, twin: { name: 'Twin glass tops', open: 'twin' },
};
export const schemes = { solid: { name: 'Solid' }, twotone: { name: 'Two-tone' }, rally: { name: 'Twin stripes' }, offset: { name: 'Offset stripe' }, hoodtop: { name: 'Contrast top' } };
export const badges = { on: { name: 'On' }, off: { name: 'Shaved' } };
export const trims = { chrome: { name: 'Chrome' }, blackGloss: { name: 'Blackout' }, paint: { name: 'Body color' } };

export const lips = { auto: { name: 'As made' }, chrome: { name: 'Polished' }, match: { name: 'Match face' }, paint: { name: 'Body color' }, black: { name: 'Gloss black' } };

// ---------- which parts fit which car ----------
// A recipe names the shared parts that really fit it (`fits`) and brings its own (`parts`). Nothing else is offered for that car.
const SHARED = { front: fronts, grille: grilles, rear: rears, hood: hoods, kit: kits, flare: flares, spoiler: spoilers, mirrors, exhaust: exhausts, roof: roofs, wheel: styles };
export const SLOTS = Object.keys(SHARED), known = new WeakMap();
export function partsFor(d, slot) {
  let m = known.get(d); if (!m) known.set(d, m = {}); if (m[slot]) return m[slot];
  const own = d.parts?.[slot] ?? {}, all = SHARED[slot], [a, b] = d.rims ?? [14, 20], ok = o => slot !== 'wheel' || !o.size || (o.size[0] <= b && o.size[1] >= a);
  return m[slot] = { ...own, ...Object.fromEntries((d.fits?.[slot] ?? Object.keys(all)).filter(k => all[k] && !own[k] && ok(all[k])).map(k => [k, all[k]])) };
}
export const rimRange = (d, wheel) => { const [a, b] = d.rims ?? [14, 20], [p, q] = partsFor(d, 'wheel')[wheel]?.size ?? [a, b]; return [Math.max(a, p), Math.min(b, q)]; };
// Make a list of choices possible: every part must fit this car, and the rim size must exist for that wheel.
export function settle(d, cfg) {
  const s = defaults(d), o = { ...s, ...cfg, car: d.id }; for (const k of SLOTS) if (!partsFor(d, k)[o[k]]) o[k] = s[k];
  const [a, b] = rimRange(d, o.wheel); o.rim = Math.min(b, Math.max(a, o.rim)); return o;
}
export const wheelFor = (d, wheel, rim) => { const W = partsFor(d, 'wheel'), ok = k => { const [a, b] = rimRange(d, k); return rim >= a && rim <= b; }; return ok(wheel) ? wheel : Object.keys(W).find(ok) ?? wheel; };

const memo = (S, k, f) => { if (S[k.slot]?.key === k.key) return S[k.slot].val; const val = f(); S[k.slot] = { key: k.key, val }; return val; };
export function garage() { const store = {}; return { build: (d, c) => assemble(d, c, store[d.id] ??= {}) }; }

export function defaults(d) {
  const s = { grille: 'stock', lip: 'auto', paint2: 'graphite', finish: 'metallic', scheme: 'solid', hood: 'stock', kit: 'none', flare: 'none', spoiler: 'none', vinyl: 'bone', caliper: 'steel', whitewall: 0, interior: 'stone', plate: d.name.toUpperCase(), wheelFinish: 'silver', profile: 45, ...d.stock };
  return { car: d.id, paint: s.paint, paint2: s.paint2, finish: s.finish, scheme: s.scheme, front: s.front, grille: s.grille, rear: s.rear, hood: s.hood, kit: s.kit, flare: s.flare, spoiler: s.spoiler, mirrors: s.mirrors, exhaust: s.exhaust, roof: s.roof, vinyl: s.vinyl, trim: s.trim, tint: 25, wheel: s.wheel, wheelFinish: s.wheelFinish, lip: s.lip, caliper: s.caliper, rim: s.rim, tireW: s.tireW, profile: s.profile, whitewall: s.whitewall, heightF: 0, heightR: 0, camber: 0, poke: 0, interior: s.interior, plate: s.plate, badges: 'on' };
}

function context(d) {
  const base = body(d), sN = d.slot.nose, sT = d.slot.tail, L = d.L, c = { d, base, W: base.W, f: base.f, by: base.by };
  c.corner = [base.W(0) + d.body.nose.bow, base.W(L) + d.body.tail.bow]; c.yF = b => sN.y0 + b * (sN.y1 - sN.y0); c.yR = b => sT.y0 + b * (sT.y1 - sT.y0); c.bumperF = c.yF(.385); c.bumperR = c.yR(.36);
  c.local = kind => { const x0 = kind === 'nose' ? 0 : L; return (v, k) => Math.abs(v[k + 2]) + Math.abs(v[k] - base.warp(x0, v[k + 1], 0)); }; // distance around the corner, measured from the face at that height
  c.archs = [wheelArch(d, 0), wheelArch(d, 1)]; c.archLine = k => c.archs[k].slice(0, -2).filter(p => p[1] > c.f.botY(p[0]) - .0).map(p => [p[0], p[1]]); c.archMid = k => [k ? d.FO + d.WB : d.FO, (k ? d.arch.rear : d.arch).y]; c.archBox = [0, 1].map(k => { const x = c.archs[k].map(p => p[0]); return [Math.min(...x), Math.max(...x)]; });
  const side = clip(base.lower, (v, k) => 1.2 - v[k + 8]), top = clip(base.lower, (v, k) => v[k + 8] - 1.6);
  c.sideZ = (x, y) => probe(side, 2, x, y)?.h ?? null; c.sideHit = (x, y) => probe(side, 2, x, y); c.deckY = (x, z) => probe(top, 1, x, Math.abs(z))?.h ?? c.f.top(x) - .02; c.hoodY = c.deckY;
  c.trunkHalf = d.cuts.trunk[1][1] - .02; c.deck = back => { const x = L - d.body.tail.prof[d.body.tail.prof.length - 1][1] - back - .03; return { x, y: c.deckY(x, 0) }; };
  c.at = (kind, w, y) => { const p = outline(c, y, kind, { to: c.corner[kind === 'nose' ? 0 : 1] + .3, step: .02 }); let b = null, bd = 9; for (const q of p) { const e = Math.abs(q[2] - Math.min(w, 9)); if (q[2] > 0 && e < bd) { bd = e; b = q; } } return b; };
  c.kit = (...a) => kit(c, ...a); c.cabEdge = s => { const yr = base.roof(s), h = Math.max(.002, yr - base.by(s)); return base.side(s, yr - Math.min(d.cabin.crown ?? .04, h * .3)); };
  return c;
}

// Opened fenders change the shape of the body itself, so they get their own copy of the recipe.
const opened = (d, g) => { const A = d.arch, B = { ...A, ...A.rear }, w = a => ({ ...a, r: a.r + g, r2: (a.r2 ?? a.r) + g, top: (a.top ?? 1) * a.r / (a.r + g) + g / (a.r + g) }); return { ...d, arch: { ...w(A), rear: w(B) }, mouldingSpan: d.mouldingSpan && [d.mouldingSpan[0] + g, d.mouldingSpan[1] - g] }; };
function assemble(d, cfg, S) {
  const G = partsFor(d, 'flare')[cfg.flare]?.open; if (G) { S = S.opened ??= {}; d = S.recipe ??= opened(d, G); }
  const t0 = performance.now(), c = memo(S, { slot: 'ctx', key: '1' }, () => context(d)), out = [];
  const t1 = performance.now(), K = (...k) => k.map(x => cfg[x]).join('|');
  const cutKey = K('front', 'grille', 'rear', 'hood'), raw = memo(S, { slot: 'cut', key: cutKey }, () => lower(c, cfg));
  out.push(...memo(S, { slot: 'lower', key: cutKey + '|' + K('scheme', 'trim') }, () => raw.flatMap(x => x.panel ? PAINTED(x.id, x.part, x.m, cfg, c) : [{ ...x, mat: x.mat === '~trim' ? cfg.trim : x.mat[0] === '~' && cfg.trim !== 'chrome' ? cfg.trim : x.mat.replace('~', '') }]).filter(x => x.m.i.length)));
  out.push(...memo(S, { slot: 'cabin', key: K('roof', 'trim', 'scheme') }, () => cabin(c, cfg)));
  out.push(...memo(S, { slot: 'inside', key: '1' }, () => [...interior(c).map(([mat, m], i) => ({ id: 'inside' + i, part: 'interior', mat, m })), ...under(c)]));
  out.push(...memo(S, { slot: 'bolt', key: K('kit', 'flare', 'spoiler', 'mirrors', 'exhaust', 'trim') }, () => bolt(c, cfg)));
  const E = cfg.badges !== 'off' && d.emblems; if (E) out.push(...memo(S, { slot: 'badge', key: K('front', 'grille', 'rear', 'roof') }, () => E.body(c, cfg)));
  const w = memo(S, { slot: 'wheel', key: K('wheel', 'rim', 'tireW', 'profile', 'whitewall', 'badges') }, () => wheel({ badge: E && E.wheel, style: cfg.wheel, own: partsFor(c.d, 'wheel')[cfg.wheel], rim: cfg.rim, width: cfg.tireW, profile: cfg.profile, whitewall: cfg.whitewall }));
  return { comps: out, wheel: w, ctx: c, rig: rig(c), ms: { base: t1 - t0, parts: performance.now() - t1 } };
}

// Hinge and pivot points in neutral terms.
function rig(c) {
  const d = c.d, r = { hood: { p: [d.cuts.hood[3][0], c.hoodY(d.cuts.hood[3][0] - .03, 0), 0], axis: 'z', open: .95 }, trunk: { p: [d.cuts.trunk[0][0], c.deckY(d.cuts.trunk[0][0] + .03, 0), 0], axis: 'z', open: 1.0 } };
  d.cuts.doors.forEach((D, i) => { for (const s of [1, -1]) r['door_' + 'fr'[i] + (s > 0 ? 'l' : 'r')] = { p: [D.hinge, .6, s * (c.sideZ(D.hinge + .02, .6) - .03)], axis: 'y', open: s * -1.05 }; }); return r;
}

const PAINTED = (id, part, m, cfg, c, extraDepth = .02) => { // panel, split for two-colour schemes, with folded edges
  const o = [], fl = flange(m, extraDepth); let a = m, b = null; const s = cfg.scheme;
  const f = s === 'twotone' ? (v, k) => (2.5 - v[k + 8]) * .1 : s === 'rally' ? (v, k) => v[k + 8] > 1.4 ? 1 : Math.abs(Math.abs(v[k + 2]) - .165) - .085 : s === 'offset' ? (v, k) => v[k + 8] > 1.4 ? 1 : Math.abs(v[k + 2] - .34) - .10 : s === 'hoodtop' ? (v, k) => (v[k + 8] - 1.0) * .1 : null;
  if (f) { const r = s === 'twotone' || s === 'hoodtop' ? m : refine(m, f, .03); b = clip(r, f, 0); a = clip(r, f, 0, true); }
  if (a.i.length) o.push({ id, part, mat: 'paint', m: merge(a, fl) }); if (b?.i.length) o.push({ id: id + '_2', part, mat: 'paint2', m: b }); return o;
};

function regions(c, m, style, kind, comps, trimMat, swap) {
  const nose = kind === 'nose', n = nose ? 0 : 1, C = c.corner[n], Y = nose ? c.yF : c.yR, x0 = nose ? 0 : c.d.L, end = nose ? 'f' : 'r', T = x => x === 'chrome' ? '~chrome' : x;
  for (const r of style.regions) {
    let f; if (r.ring) { const [a, b, rad] = r.ring; f = (v, k) => Math.abs(v[k] - x0) > .9 ? 1 : Math.hypot(Math.abs(v[k + 2]) + Math.abs(v[k] - x0) - a * C, v[k + 1] - Y(b)) - rad; }
    else if (r.local) { const p = polyField(roundPoly(r.poly.map(([a, b, q]) => [a * C, Y(b), q ?? .004]))), w = c.local(kind); f = (v, k) => Math.abs(v[k] - x0) > .6 ? 1 : p(w(v, k), v[k + 1]); }
    else f = views[nose ? 'front' : 'rear'](roundPoly(r.poly.map(([a, b, q]) => [a * C, Y(b), q ?? .004])), x0);
    const [inn, rest] = cut(m, f, .005, .010); m = rest; if (!inn.i.length) continue;
    const mid = !r.ring && r.poly.some(p => p[0] < 0), reg = Object.assign(inn, { x0, unit: u => ({ ...u, w: u.w * C, y: Y(u.b) }), scaled: k => { const [a, b, rad] = r.ring; return clip(inn, (v, j) => Math.hypot(v[j + 2] + Math.abs(v[j] - x0) - a * C, v[j + 1] - Y(b)) - rad * k); } });
    (r.id === 'grille' && swap || r.make)(reg).forEach(([mat, g], i) => { if (!g.i.length) return; if (mid && !r.id.startsWith('lamp')) comps.push({ id: `${r.id}_${i}`, part: 'bumper_' + end, mat: T(mat), m: both(g) }); else for (const [s, h] of [['l', g], ['r', mirror(g)]]) comps.push({ id: `${r.id}_${i}_${s}`, part: `lamp_${end}${s}`, mat: T(mat), m: h }); });
  }
  if (style.extra) style.extra(c).forEach(([mat, g], i) => comps.push({ id: `bar_${end}_${i}`, part: 'bumper_' + end, mat: T(mat), m: g })); return m;
}

function lower(c, cfg) {
  const { d, base } = c, o = [], L = d.L, F = partsFor(d, 'front')[cfg.front], Q = partsFor(d, 'rear')[cfg.rear], H = partsFor(d, 'hood')[cfg.hood], P = (id, part, m) => o.push({ id, part, m, panel: true }); let m = base.lower, a;
  for (const k of [0, 1]) m = cut(m, views.sideX(c.archs[k], 1.7), 0, .010)[1];
  [a, m] = cut(m, (v, k) => Math.max((3.75 - v[k + 8]) * .1, .10 - v[k + 9], v[k + 9] - L + .10), 0, .1); o.push({ id: 'floor', part: 'body', mat: 'black', m: both(a) });
  // opening for the cabin
  const s0 = d.cabin.roof[0][0], s1 = d.cabin.roof.at(-1)[0], foot = []; const e0 = s0 + .06, e1 = s1 - .07, fb = d.cabin.wsBow ?? .14, rb = d.cabin.rwBow ?? .1; for (let i = 0; i <= 60; i++) { const s = lerp(e0, e1, i / 60), k = Math.min(1, Math.sqrt(Math.max(0, (s - e0) / fb)), Math.sqrt(Math.max(0, (e1 - s) / rb))); foot.push([s, k * (base.bz(s) - .035), .004]); } foot.push([e1, -.2, 0], [e0, -.2, 0]); // both ends follow the bow of the glass
  [a, m] = cut(m, views.top(roundPoly(foot, .03), 1.5), 0, .03); a = clip(a, (v, k) => -(Math.max(d.cabinBox.dash - .12 - v[k], v[k] - (d.cabinBox.rowR + .46)))); o.push({ id: 'shelf', part: 'body', mat: 'trim', m: both(a) });
  m = regions(c, m, F, 'nose', o, cfg.trim, partsFor(d, 'grille')[cfg.grille]?.make); m = regions(c, m, Q, 'tail', o, cfg.trim);
  // hood
  const hp = d.cuts.hood, hx = { x0: hp[0][0], x1: hp[3][0] }; [a, m] = cut(m, views.top(roundPoly(hp, .02)), .006); const bump = H.bump || (d.hoodForm && ((x, z, h) => d.hoodForm(x, z, h))); if (bump) { a = refine(a, () => 0, .05, 1, 0); const g = map(a, (x, y, z) => [x, y + bump(x, z, hx), z]); const e = .01, u = g.v; for (let k = 0; k < u.length; k += ST) { const x = a.v[k], z = a.v[k + 2], dx = (bump(x + e, z, hx) - bump(x - e, z, hx)) / (2 * e), dz = (bump(x, z + e, hx) - bump(x, z - e, hx)) / (2 * e); let n = [u[k + 3] - dx * u[k + 4], u[k + 4], u[k + 5] - dz * u[k + 4]]; const l = Math.hypot(...n); for (let j = 0; j < 3; j++) u[k + 3 + j] = n[j] / l; } a = g; }
  if (H.cuts) for (const p of H.cuts(hx)) { const [i, r] = cut(a, views.topX(roundPoly(p)), 0, .01); a = r; o.push({ id: 'vent', part: 'hood', mat: 'black', m: both(merge(offset(i, -.03), flange(i, .03))) }, { id: 'ventbars', part: 'hood', mat: 'blackGloss', m: both(bars(offset(i, -.004), (v, k) => v[k], .045, .38, .014)) }); }
  P('hood', 'hood', both(a)); if (H.add) H.add(c, hx).forEach(([mat, g], i) => o.push({ id: 'hoodadd' + i, part: 'hood', mat, m: g })); if (cfg.hood === 'cowl') { }
  o.push({ id: 'hoodinner', part: 'hood', mat: 'black', m: both(offset(a, -.022)) });
  // trunk lid wraps over the edge and down the tail
  const tf = views.top(roundPoly([...d.cuts.trunk.slice(0, 3), [L - .02, d.cuts.trunk[3][1], .02], [L - .02, -.1]], .02)), ff = views.rear(roundPoly([[-.3, d.cuts.trunkFace.y0], [d.cuts.trunkFace.w, d.cuts.trunkFace.y0, .04], [d.cuts.trunkFace.w + .02, 2], [-.3, 2]], .02), L), fl = d.cuts.trunkFace.local && polyField(roundPoly([[-.3, d.cuts.trunkFace.y0], [d.cuts.trunkFace.w, d.cuts.trunkFace.y0, .02], [d.cuts.trunkFace.w + .01, 2], [-.3, 2]], .02)), lw = c.local('tail'), tk = (v, k) => Math.min(tf(v, k), v[k] > L - .5 ? (fl ? fl(lw(v, k), v[k + 1]) : ff(v, k)) : 1);
  [a, m] = cut(m, tk, .006); P('trunk', 'trunk', both(a)); o.push({ id: 'trunkinner', part: 'trunk', mat: 'black', m: both(offset(a, -.022)) });
  // bumper skins
  if (F.cover) { const y = d.slot.nose.bumper, C = c.corner[0]; [a, m] = cut(m, views.front(F.mouth ? [[-.5, -.5], [2, -.5], [2, y], [-.5, y]] : [[-.5, -.5], [2, -.5], [2, y], [.41 * C, y], [.40 * C, 2], [-.5, 2]], 0), .005); P('cover_f', 'bumper_f', both(a)); }
  if (Q.cover) { const y = d.slot.tail.bumper, C = c.corner[1]; [a, m] = cut(m, views.rear([[-.5, -.5], [2, -.5], [2, y], [-.5, y]], L), .005); P('cover_r', 'bumper_r', both(a)); }
  d.cuts.doors.forEach((D, i) => { [a, m] = cut(m, views.side(roundPoly(D.poly), 1.02), .006); const side = 'fr'[i]; for (const [s, g] of [['l', a], ['r', mirror(a)]]) { P(`door_${side}${s}`, `door_${side}${s}`, g); o.push({ id: `doorcard_${side}${s}`, part: `door_${side}${s}`, mat: 'trim', m: offset(clip(g, (v, k) => 1.9 - v[k + 8]), -.035) }); }
    const h = c.sideHit(...D.handle); if (h) { const sl = '~trim', g = merge(move(map(softBox(.17, .026, .028, 4, 10), (x, y, z) => [x, y, z - x * x * 1.6]), D.handle[0], D.handle[1], h.h + .017)); for (const [s, q] of [['l', g], ['r', mirror(g)]]) o.push({ id: `handle_${side}${s}`, part: `door_${side}${s}`, mat: sl, m: q }); } });
  if (d.cuts.fuel) { const [x, y, r] = d.cuts.fuel;[a, m] = cut(m, views.side(circle(x, y, r, 36)), .004); P('fuel', 'body', mirror(a)); P('fuel_blank', 'body', a); }
  P('shell', 'body', both(m)); // folded lips around the wheel openings come with the shell edge
  // number plates sit on whatever face is there
  for (const [k, b, x, s] of [['f', F.cover ? .40 : .15, 0, -1], ['r', Q.plate ?? .80, L, 1]]) { const y = k === 'f' && F.plateOn ? c.yF(F.plateOn.b) - F.plateOn.drop : (k === 'f' ? c.yF : c.yR)(b), w = .305 / 2, h = .152 / 2, on = k === 'f' && F.plateOn, g = probe(base.lower, 0, on ? c.yF(on.b) : y, .02, s > 0 ? 'max' : 'min'); const px = (g ? g.h : x) + s * (on ? on.out : .014), q = { v: [], i: s > 0 ? [0, 2, 1, 2, 3, 1] : [0, 1, 2, 2, 1, 3] }; for (const [dy, dz, u, vv] of [[-h, -w, 0, 0], [-h, w, 1, 0], [h, -w, 0, 1], [h, w, 1, 1]]) { const tl = k === 'r' ? (g ? -g.n[1] / Math.max(.3, Math.abs(g.n[0])) : 0) * dy : 0; q.v.push(px + tl, y + dy, dz, s, 0, 0, s > 0 ? 1 - u : u, vv, 0, 0); } o.push({ id: 'plate_' + k, part: k === 'f' ? 'bumper_f' : y > d.cuts.trunkFace.y0 ? 'trunk' : 'bumper_r', mat: 'plate', m: q }); }
  return o.filter(x => x.m.i.length);
}

function cabin(c, cfg) {
  const { d, base } = c, o = [], C = d.cuts, T = cfg.trim === 'chrome' ? 'chrome' : 'blackGloss'; let m = base.cabin, a, g;
  const pane = (id, part, reg, trimR = .006, band = .022) => { const f = 1, [glass, rim] = (() => { const L = loops(reg), pts = L.flatMap(l => resample(l, .015, l.closed)).map(p => [p[0], p[1], p[2]]), D = (v, k) => { let b = 1; for (const p of pts) b = Math.min(b, (v[k] - p[0]) ** 2 + (v[k + 1] - p[1]) ** 2 + (v[k + 2] - p[2]) ** 2); return band - Math.sqrt(b); }; const r = refine(reg, D, .02, 1); return [clip(r, D), clip(r, D, 0, true)]; })(); const put = (sfx, w) => { o.push({ id: id + sfx, part: part + (sfx ? sfx.slice(1) : ''), mat: 'glass', m: w(offset(glass, -.004)) }, { id: id + '_band' + sfx, part: part + (sfx ? sfx.slice(1) : ''), mat: 'black', m: w(merge(offset(rim, -.003), flange(reg, .010))) }, { id: id + '_trim' + sfx, part: sfx ? part.replace('window', 'door') + sfx.slice(1) : 'body', mat: T, m: w(edge(reg, trimR, 6, .001)) }); }; return put; };
  // windscreens
  for (const [id, k] of [['windscreen_f', 'front'], ['windscreen_r', 'rear']]) { const [sa, sb, pl, r] = C.screen[k], p = []; for (let i = 0; i <= 16; i++) { const s = lerp(sa, sb, i / 16); p.push([s, c.cabEdge(s) - pl, i % 16 ? 0 : r]); } p.push([sb, -.2, 0], [sa, -.2, 0]); [a, m] = cut(m, views.top(roundPoly(p, r), 1.05), .004, .016); pane(id, id, a, .007, .030)('', both); }
  // doors: frame and glass
  const extra = []; C.doors.forEach((D, i) => { [a, m] = cut(m, views.side(roundPoly(D.poly), 1.0), .006); const k = 'fr'[i]; [g, a] = cut(a, views.side(roundPoly(D.glass), 1.0), .002, .010); const put = pane('window_' + k, 'window_' + k, g, .006, .010); put('_l', x => x); put('_r', mirror); for (const [s, w] of [['l', a], ['r', mirror(a)]]) { const sub = 'door_' + k + s; const blk = cfg.roof === 'black'; o.push({ id: 'frame_' + k + s, part: sub, mat: blk ? 'blackGloss' : 'paint', m: merge(w, flange(w, .025)) }); } });
  if (C.quarterGlass) { [g, m] = cut(m, views.side(roundPoly(C.quarterGlass), 1.0), .002, .008); pane('quarter', 'body', g, .006, .010)('', both); }
  // roof treatments
  const R = roofs[cfg.roof], top = d.cabin.roof, rA = C.screen.front[1] + .035, rB = C.screen.rear[0] - .03;
  if (R.open === 'sun') { const [x0, x1, w] = C.sun; [g, m] = cut(m, views.top(roundPoly([[x0, -.2], [x0, w, .05], [x1, w, .05], [x1, -.2]], .05), 1.1), .006); o.push({ id: 'sunroof', part: 'body', mat: 'glassRoof', m: both(g) }, { id: 'sunroof_trim', part: 'body', mat: 'black', m: both(merge(edge(g, .006), flange(g, .02))) }); }
  if (R.open === 'twin') { const [x0, x1] = C.sun; [g, m] = cut(m, views.top(roundPoly([[x0 - .10, .055, .02], [x0 - .06, .60, .05], [x1 + .04, .62, .05], [x1 + .04, .055, .02]], .03), 1.25), .006); o.push({ id: 'tops', part: 'body', mat: 'glassRoof', m: both(g) }, { id: 'tops_trim', part: 'body', mat: T, m: both(merge(edge(g, .006), flange(g, .02))) }); }
  if (R.vinyl) {
    const mid = C.vinyl?.[0] ?? C.sun[1] + .16, lean = C.vinyl?.[1] ?? .06, f = R.vinyl === 'all' ? (v, k) => .006 - (v[k + 1] - base.by(v[k + 9]) - .035) : R.vinyl === 'rear' ? (v, k) => Math.max(mid + (v[k + 1] - 1.2) * lean - v[k], .035 - (v[k + 1] - base.by(v[k + 9]))) : (v, k) => Math.max(rA + .06 - v[k + 9], v[k + 9] - rB + .05, (v[k + 8] - .86) * .3);
    [g, m] = cut(m, f, 0, .014); const gg = offset(g, .0035); o.push({ id: 'vinyl', part: 'body', mat: 'vinyl', m: both(merge(gg, flange(gg, .008))) }, { id: 'vinyl_trim', part: 'body', mat: T, m: both(edge(gg, .0065, 6, 0)) });
  }
  const blackTop = cfg.roof === 'black'; if (blackTop) o.push({ id: 'roof', part: 'body', mat: 'blackGloss', m: both(merge(m, flange(m, .02))) }); else if (cfg.scheme === 'hoodtop') o.push({ id: 'roof', part: 'body', mat: 'paint2', m: both(merge(m, flange(m, .02))) }); else o.push(...PAINTED('roof', 'body', both(m), cfg.scheme === 'twotone' ? { ...cfg, scheme: 'solid' } : cfg, c));
  o.push({ id: 'headliner', part: 'body', mat: 'headliner', m: both(offset(clip(base.cabin, (v, k) => Math.max(v[k + 8] - 1.6, rA - v[k + 9], v[k + 9] - rB) ), -.02)) });
  return o.filter(x => x.m.i.length);
}

function under(c) { // wheel wells and a flat floor so you never see through the car
  const { d } = c, o = []; for (const k of [0, 1]) { const arc = c.archs[k].slice(0, -2), lo = p => [p[0], c.f.botY(p[0]) - .004], line = [lo(arc[0]), ...arc, lo(arc.at(-1))], cx = c.archMid(k), P = line.map(([x, y]) => [.33, .42, .60, .74].map((z, j) => [cx[0] + (x - cx[0]) * 1.03, y > .36 ? cx[1] + (y - cx[1]) * 1.03 + .004 : y, j === 3 ? Math.max(.7, (c.sideZ(x, y + .03) ?? c.W(x) - .10) - .014) : z])); const w = grid(P, { flip: true }), wall = { v: [], i: [] }, r0 = P.map(p => p[0]); wall.v.push(cx[0], .15, .33, 0, 0, 1, 0, 0, 0, 0); for (const p of r0) wall.v.push(...p, 0, 0, 1, 0, 0, 0, 0); for (let i = 1; i < r0.length; i++) wall.i.push(0, i, i + 1); o.push({ id: 'well' + k, part: 'body', mat: 'black', m: both(merge(w, wall)) }); }
  const a = c.archBox; o.push({ id: 'axles', part: 'body', mat: 'black', m: merge(...[0, 1].map(k => move(softBox(.10, .09, 1.30, 5, 8), c.archMid(k)[0], .30, 0))) }); return o;
}

function bolt(c, cfg) {
  const { d } = c, o = [], T = cfg.trim === 'chrome' ? 'chrome' : cfg.trim, add = (id, part, list) => (list || []).forEach(([mat, m], i) => m.i.length && o.push({ id: id + i, part, mat, m }));
  add('spoiler', 'trunk', spoilers[cfg.spoiler].make?.(c)); (kits[cfg.kit].make?.(c) || []).forEach(([part, mat, m], i) => m.i.length && o.push({ id: 'kit' + i, part, mat, m })); add('flare', 'body', flare(c, cfg.flare)); add('exhaust', 'body', exhaust(c, cfg.exhaust));
  const D = d.cuts.doors[0], gx = D.glass[0][0] - .02, gy = c.by(gx) + .035, p = [gx, gy, c.base.side(gx, gy)]; mirrors[cfg.mirrors].make(c, p).forEach(([mat, m], i) => { o.push({ id: 'mirror_l' + i, part: 'door_fl', mat, m }, { id: 'mirror_r' + i, part: 'door_fr', mat, m: mirror(m) }); });
  // side moulding, split so each door carries its own piece
  const y = d.moulding === undefined ? .47 : d.moulding, a = c.archBox, sp = d.mouldingSpan, cutsX = [sp?.[0] ?? a[0][1] + .03, ...(y ? d.cuts.doors : []).flatMap(q => { const at = h => { const f = polyField(roundPoly(q.poly)), xs = []; for (let x = a[0][1]; x < a[1][0]; x += .004) if (f(x, h) < 0) xs.push(x); return [xs[0], xs.at(-1)]; }; return at(y); }), sp?.[1] ?? a[1][0] - .03];
  if (y && cfg.trim !== 'paint') for (let i = 0; i < cutsX.length - 1; i++) { const x0 = cutsX[i] + .006, x1 = cutsX[i + 1] - .006; if (!(x1 - x0 > .05)) continue; const m = rail(c, y, 'side', barProfile(.010, .026, .005), { from: x0, to: x1, out: .0 }), dn = i % 2 ? 'door_' + 'fr'[(i - 1) / 2] : null; if (!m.i.length) continue; o.push({ id: 'mould_l' + i, part: dn ? dn + 'l' : 'body', mat: T, m }, { id: 'mould_r' + i, part: dn ? dn + 'r' : 'body', mat: T, m: mirror(m) }); }
  if (d.sill && cfg.trim !== 'paint') o.push({ id: 'sill', part: 'body', mat: T, m: both(rail(c, d.sill.y, 'side', barProfile(.008, .016, .004), { from: d.sill.x[0], to: d.sill.x[1], out: 0 })) });
  return o;
}
export { fronts, rears, hoods, kits, flares, spoilers, mirrors, exhausts, styles as wheels, tris, ST, merge };
