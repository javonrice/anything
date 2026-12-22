// Builds a finished car from a vehicle recipe plus a list of choices.
// Output: components [{id, part, mat, m}] where `part` is a neutral rig name any exporter can translate.
import { ST, merge, mirror, both, cut, clip, refine, flange, offset, tris, move, rot, map, roundPoly, polyField, smooth, clamp, circle, lerp, bounds, grid, tube, loops, resample, softBox, facet, slab, lathe } from './geom.js';
import { body, views, wheelArch, axles, stretched, unstretchX } from './body.js';
export { axles };
import { fronts, rears, grilles, lamps } from '../parts/faces.js';
import { probe, rail, barProfile, edge, outline, near, setUV, bars } from '../parts/kit.js';
import { spoilers, hoods, kits, kit, flares, flare, mirrors, exhausts, exhaust, interior } from '../parts/addons.js';
import { wheel, styles, brakes, RIM } from '../parts/wheels.js';
import { engines, bay, install } from '../parts/engines.js';
import * as IN from '../parts/interior.js';
import { swatch, blocks, dressUp, pipework, leads, bays, bodyHex } from './palette.js';

export { inLists } from '../parts/interior.js';
export const roofs = {
  painted: { name: 'Painted' }, black: { name: 'Gloss black' }, landau: { name: 'Landau vinyl', vinyl: 'rear' }, full: { name: 'Full vinyl', vinyl: 'all' }, halo: { name: 'Halo vinyl', vinyl: 'halo' },
};
// A sunroof is its own part, so it can sit in a painted roof or a vinyl one. `steps` are the positions it can be left in.
export const sunroofs = {
  none: { name: 'None' },
  moon: { name: 'Glass moonroof', note: 'One tinted panel', open: 'sun', steps: ['Closed', 'Vent', 'Open'] },
  steel: { name: 'Steel sunroof', note: 'Painted sliding panel', open: 'sun', steps: ['Closed', 'Vent', 'Open'] },
  twin: { name: 'Twin glass tops', note: 'Two panels that lift out', open: 'twin', steps: ['On', 'Off'] },
  pano: { name: 'Four-panel glass roof', note: 'Front vents, three stack', open: 'pano', steps: ['Closed', 'Vent', 'Part open', 'Mostly open', 'All open'] },
};
export const schemes = { solid: { name: 'Solid' }, twotone: { name: 'Two-tone' }, rally: { name: 'Twin stripes' }, offset: { name: 'Offset stripe' }, hoodtop: { name: 'Contrast top' } };
export const badges = { on: { name: 'On' }, off: { name: 'Shaved' } };
export const trims = { chrome: { name: 'Chrome' }, blackGloss: { name: 'Blackout' }, paint: { name: 'Body color' } };

export const lips = { auto: { name: 'As made' }, chrome: { name: 'Polished' }, match: { name: 'Match face' }, paint: { name: 'Body color' }, black: { name: 'Gloss black' } };

// ---------- which parts fit which car ----------
// A recipe names the shared parts that really fit it (`fits`) and brings its own (`parts`). Nothing else is offered for that car.
const SHARED = { front: fronts, grille: grilles, rear: rears, hood: hoods, kit: kits, flare: flares, spoiler: spoilers, mirrors, exhaust: exhausts, roof: roofs, sunroof: sunroofs, lamps, wheel: styles, engine: engines };
// What a tire can wear on its side.
export const tireWalls = { 0: 'Black', 1: 'Pinstripe white', 2: 'Wide white', 3: 'White letters', 5: 'Outlined letters', 4: 'White and stripe', 6: 'Thin color line' };
export const SLOTS = Object.keys(SHARED), known = new WeakMap();
export function partsFor(d, slot) {
  let m = known.get(d); if (!m) known.set(d, m = {}); if (m[slot]) return m[slot];
  if (slot === 'engine' && !d.bay) return m[slot] = { none: engines.none }; const own = d.parts?.[slot] ?? {}, all = SHARED[slot];
  return m[slot] = { ...own, ...Object.fromEntries((d.fits?.[slot] ?? Object.keys(all)).filter(k => all[k] && !own[k]).map(k => [k, all[k]])) };
}
// ---------- every corner is its own ----------
// These choices are kept once per wheel, as key_fl, key_fr, key_rl, key_rr. A plain key sets all four; keyF and keyR set an axle.
export const CORNERS = ['fl', 'fr', 'rl', 'rr'], PER = ['wheel', 'wheelFinish', 'lip', 'rim', 'tireW', 'profile', 'whitewall', 'height', 'camber', 'poke', 'depth'], stem = k => k.replace(/_(fl|fr|rl|rr)$/, '');
const LOOSE = new Set(PER.flatMap(k => [k, k + 'F', k + 'R']));
export function fan(o) { const r = {}; for (const k in o) if (!LOOSE.has(k)) r[k] = o[k]; for (const k of PER) for (const c of CORNERS) { const v = o[k + '_' + c] ?? o[k + (c[0] === 'f' ? 'F' : 'R')] ?? o[k]; if (v !== undefined) r[k + '_' + c] = v; } return r; }
export const corner = (cfg, c) => Object.fromEntries(PER.map(k => [k, cfg[k + '_' + c]]));
export { RIM };
// Room for the tire: how much bigger the arch must be cut, and how far the body must come up.
export const tireRadius = w => w.rim * .0127 + w.tireW / 1000 * w.profile / 100;
export function room(d, cfg, c) { const A = c[0] === 'f' ? d.arch : { ...d.arch, ...d.arch.rear }, R = tireRadius(corner(cfg, c)), g = Math.max(partsFor(d, 'flare')[cfg.flare]?.open ?? 0, Math.min(.12, Math.max(0, Math.ceil((R + .006 - A.r) * 100) / 100))), up = (r, o) => r + .022 - (A.r * (A.top ?? 1) + o) - (A.y - d.tireR); return { open: g, lift: Math.max(0, Math.ceil((up(R, g) - Math.max(0, up(d.tireR, 0))) * 200) * 5) }; }
// Make a list of choices possible: every part must fit this car. Older saved builds are brought up to date here too.
export function settle(d, cfg) {
  const s = defaults(d), f = fan(cfg); if (f.roof === 'glass' || f.roof === 'twin') { f.sunroof ??= f.roof === 'glass' ? 'moon' : 'twin'; f.roof = 'painted'; }
  const o = { ...s, ...f, car: d.id }; for (const k of SLOTS) if (k !== 'wheel' && !partsFor(d, k)[o[k]]) o[k] = s[k];
  for (const c of CORNERS) { if (!partsFor(d, 'wheel')[o['wheel_' + c]]) o['wheel_' + c] = s['wheel_' + c]; o['rim_' + c] = clamp(o['rim_' + c], ...RIM); }
  o.sunOpen = clamp(Math.round(o.sunOpen) || 0, 0, (partsFor(d, 'sunroof')[o.sunroof].steps?.length ?? 1) - 1); return o;
}

// Colors under the hood: each engine brings its own, and the owner can change any of them.
export function engineLook(d, cfg) {
  const E = partsFor(d, 'engine')[cfg.engine] ?? {}, body = bodyHex(cfg), get = (list, id) => { const s = swatch(list, id); return [s[1] ?? body, s[2] ?? .1, s[3] ?? .3]; };
  const block = cfg.engineColor === 'stock' ? [E.color ?? '#333333', E.metal ? .8 : 0, .45] : get(blocks, cfg.engineColor), own = (list, id, stock) => id !== 'stock' ? get(list, id) : stock === 'engine' ? block : get(list, stock ?? 'steel');
  return { engine: block, covers: own(dressUp, cfg.coverFin, E.covers), lid: own(dressUp, cfg.lidFin, E.lid), header: own(pipework, cfg.headerFin, E.header), wires: [cfg.wires === 'stock' ? E.wires ?? '#1b1b1d' : swatch(leads, cfg.wires)[1], 0, .45], bay: get(bays, cfg.bayColor) };
}

const memo = (S, k, f) => { if (S[k.slot]?.key === k.key) return S[k.slot].val; const val = f(); S[k.slot] = { key: k.key, val }; return val; };
export function garage() { const store = {}; return { build: (d, c) => assemble(d, c, store[d.id] ??= {}) }; }

// `d.build` is somebody's finished car: every choice is written down, so later changes to the factory car never touch it.
export function defaults(d) {
  const s = { grille: 'stock', lamps: 'stock', sunroof: 'none', brake: 'stock', lip: 'auto', paint2: 'graphite', finish: 'metallic', scheme: 'solid', hood: 'stock', kit: 'none', flare: 'none', spoiler: 'none', vinyl: 'bone', caliper: 'steel', whitewall: 0, interior: 'stone', plate: d.name.toUpperCase(), wheelFinish: 'silver', profile: 45, ...d.stock };
  return fan({ car: d.id, paint: s.paint, paint2: s.paint2, finish: s.finish, pearl: 'galaxy', pearl2: 'violet', pearl3: 'turquoise', scheme: s.scheme, front: s.front, grille: s.grille, lamps: s.lamps, beam: 'warm', park: s.park ?? 'amber', halo: 'white', rear: s.rear, hood: s.hood, kit: s.kit, flare: s.flare, spoiler: s.spoiler, mirrors: s.mirrors, exhaust: s.exhaust, roof: s.roof, sunroof: s.sunroof, sunOpen: 0, vinyl: s.vinyl, trim: s.trim, tint: 25, wheel: s.wheel, wheelFinish: s.wheelFinish, lip: s.lip, caliper: s.caliper, brake: s.brake, rim: s.rim, tireW: s.tireW, profile: s.profile, whitewall: s.whitewall, height: 0, camber: 0, poke: 0, depth: 0, interior: s.interior, plate: s.plate, ...(d.inside ? { ...IN.inDefaults, ...d.inside.stock } : {}), badges: 'on', tireText: s.tireText ?? 'Street Radial', tireText2: s.tireText2 ?? 'Super S/R', letterStyle: s.letterStyle ?? 'wide', tread: s.tread ?? 'auto', stripe: s.stripe ?? 'gold', shine: 'satin', engine: d.bay ? s.engine : 'none', engineColor: 'stock', coverFin: 'stock', lidFin: 'stock', headerFin: 'stock', wires: 'stock', bayColor: 'black', ...d.build });
}

function context(d) {
  const base = body(d), sN = d.slot.nose, sT = d.slot.tail, L = d.L, c = { d, base, wellIn: d.wellIn ?? .33, W: base.W, f: base.f, by: base.by };
  c.corner = [base.W(0) + d.body.nose.bow, base.W(L) + d.body.tail.bow]; c.yF = b => sN.y0 + b * (sN.y1 - sN.y0); c.yR = b => sT.y0 + b * (sT.y1 - sT.y0); c.bumperF = c.yF(.385); c.bumperR = c.yR(.36);
  c.local = kind => { const x0 = kind === 'nose' ? 0 : L; return (v, k) => Math.abs(v[k + 2]) + Math.abs(v[k] - base.warp(x0, v[k + 1], 0)); }; // distance around the corner, measured from the face at that height
  c.archs = [wheelArch(d, 0), wheelArch(d, 1)]; c.archLine = k => c.archs[k].slice(0, -2).filter(p => p[1] > c.f.botY(p[0]) - .0).map(p => [p[0], p[1]]); c.archMid = k => [k ? d.FO + d.WB : d.FO, (k ? d.arch.rear : d.arch).y]; c.archBox = [0, 1].map(k => { const x = c.archs[k].map(p => p[0]); return [Math.min(...x), Math.max(...x)]; });
  const side = clip(base.lower, (v, k) => 1.2 - v[k + 8]), top = clip(base.lower, (v, k) => v[k + 8] - 1.6);
  c.sideZ = (x, y) => probe(side, 2, x, y)?.h ?? null; c.sideHit = (x, y) => probe(side, 2, x, y); c.deckY = (x, z) => probe(top, 1, x, Math.abs(z))?.h ?? c.f.top(x) - .02; c.hoodY = c.deckY;
  c.real = x => unstretchX(d, x); c.trunkHalf = d.cuts.trunk[1][1] - .02; c.deck = back => { const x = L - d.body.tail.prof[d.body.tail.prof.length - 1][1] - back - .03; return { x, y: c.deckY(x, 0) }; };
  c.at = (kind, w, y) => { const p = outline(c, y, kind, { to: c.corner[kind === 'nose' ? 0 : 1] + .3, step: .02 }); let b = null, bd = 9; for (const q of p) { const e = Math.abs(q[2] - Math.min(w, 9)); if (q[2] > 0 && e < bd) { bd = e; b = q; } } return b; };
  c.clearWells = m => { for (const k of [0, 1]) { const [cx, cy] = c.archMid(k), [a, b] = c.archBox[k], r = (b - a) / 2 * 1.06, f = (v, q) => Math.min(r - Math.hypot(v[q] - cx, (v[q + 1] - cy) * .97), Math.abs(v[q + 2]) - c.wellIn + .008), x = bounds(m); if (x[3] < cx - r || x[0] > cx + r || x[1] > cy + r) continue; m = cut(m, f, 0, .03)[0]; } return m; }; // seats and carpet stop at the wheel wells
  c.kit = (...a) => kit(c, ...a); c.cabEdge = s => { const yr = base.roof(s), h = Math.max(.002, yr - base.by(s)); return base.side(s, yr - Math.min(d.cabin.crown ?? .04, h * .3)); };
  return c;
}

// Opened fenders change the shape of the body itself, so they get their own copy of the recipe.
const opened = (d, gf, gr) => { const A = d.arch, B = { ...A, ...A.rear }, w = (a, g) => ({ ...a, r: a.r + g, r2: (a.r2 ?? a.r) + g, top: (a.top ?? 1) * a.r / (a.r + g) + g / (a.r + g) }); return { ...d, arch: { ...w(A, gf), rear: w(B, gr) }, mouldingSpan: d.mouldingSpan && [d.mouldingSpan[0] + gf, d.mouldingSpan[1] - gr] }; };
function assemble(d, cfg, S) {
  const top = S, [gf, gr] = [['fl', 'fr'], ['rl', 'rr']].map(p => Math.max(...p.map(q => room(d, cfg, q).open))); if (gf || gr) { const key = gf + '|' + gr; if (S.opened?.key !== key) S.opened = { key, recipe: opened(d, gf, gr) }; S = S.opened; d = S.recipe; }
  const t0 = performance.now(), c = memo(S, { slot: 'ctx', key: '1' }, () => context(d)), out = [];
  const t1 = performance.now(), K = (...k) => k.map(x => cfg[x]).join('|');
  const spec = d.bay && partsFor(d, 'engine')[cfg.engine], eng = spec && memo(S, { slot: 'engine', key: cfg.engine }, () => { const e = install(c, cfg.engine, spec); return { hole: e.hole, list: [...[...bay(c, cfg.engine, e), ...e.hoses].map(([mat, m], i) => ({ id: 'bay' + i, part: 'engine', mat, m })), ...e.parts.map(([mat, m], i) => ({ id: 'engine' + i, part: 'engine', mat, m }))].filter(x => x.m.i.length) }; });
  const cutKey = K('front', 'grille', 'lamps', 'rear', 'hood') + '|' + (eng?.hole ?? ''), raw = memo(S, { slot: 'cut', key: cutKey }, () => lower(c, cfg, eng?.hole)); if (eng) out.push(...eng.list);
  out.push(...memo(S, { slot: 'lower', key: cutKey + '|' + K('scheme', 'trim') }, () => raw.flatMap(x => x.panel ? PAINTED(x.id, x.part, x.m, cfg, c) : [{ ...x, mat: x.mat === '~trim' ? cfg.trim : x.mat[0] === '~' && cfg.trim !== 'chrome' ? cfg.trim : x.mat.replace('~', '') }]).filter(x => x.m.i.length)));
  out.push(...memo(S, { slot: 'cabin', key: K('roof', 'sunroof', 'sunOpen', 'trim', 'scheme') }, () => cabin(c, cfg)));
  const I = d.inside, pack = (id, part, l) => l.map(([mat, m], i) => ({ id: id + i, part, mat, m })).filter(x => x.m?.i.length); if (I) { // a full interior: each area is rebuilt only when its own choices change
    out.push(...memo(S, { slot: 'shell', key: '1' }, () => [...pack('inside', 'interior', IN.shell(c, I)), ...pack('headliner_', 'body', IN.above(c)), ...pack('hinge', 'trunk', IN.hinges(c)), ...under(c)]), ...memo(S, { slot: 'seats', key: cfg.seats }, () => pack('seat', 'interior', IN.seats(I, cfg))), ...memo(S, { slot: 'back', key: K('backSeat', cfg.backSeat === 'match' ? 'seats' : 'backSeat') }, () => pack('back', 'interior', IN.rear(I, cfg))),
      ...memo(S, { slot: 'cockpit', key: K('gauges', 'steer', 'radio') + IN.isBucket(cfg) + (IN.isBucket(cfg) ? cfg.console : '') }, () => pack('cockpit', 'interior', IN.cockpit(c, I, cfg))), ...memo(S, { slot: 'doors', key: K('doorTrim', 'windows') }, () => IN.doors(c, I, cfg).map(([part, mat, m], i) => ({ id: 'doortrim' + i, part, mat, m })).filter(x => x.m.i.length)), ...memo(S, { slot: 'parcel', key: cfg.shelf }, () => pack('parcel', 'interior', IN.shelf(c, cfg))), ...memo(S, { slot: 'boot', key: cfg.trunk }, () => pack('boot', 'interior', IN.trunk(c, I, cfg).filter(Boolean))));
  } else out.push(...memo(S, { slot: 'inside', key: '1' }, () => [...interior(c).map(([mat, m], i) => ({ id: 'inside' + i, part: 'interior', mat, m: c.clearWells(m) })).filter(x => x.m.i.length), ...under(c)]));
  out.push(...memo(S, { slot: 'bolt', key: K('kit', 'flare', 'spoiler', 'mirrors', 'exhaust', 'trim') }, () => bolt(c, cfg)));
  const E = cfg.badges !== 'off' && d.emblems; if (E) out.push(...memo(S, { slot: 'badge', key: K('front', 'grille', 'rear', 'roof') }, () => E.body(c, cfg)));
  const wheels = {}, live = new Map(); for (const q of CORNERS) { const u = corner(cfg, q), key = [u.wheel, u.rim, u.tireW, u.profile, u.whitewall, [0, 3, 5].includes(u.whitewall) ? cfg.tireText + '/' + cfg.tireText2 + '/' + cfg.letterStyle : '', cfg.tread, u.depth, cfg.brake, cfg.badges].join('|'), w = live.get(key) ?? top.wheels?.get(key) ?? wheel({ badge: E && E.wheel, style: u.wheel, own: partsFor(d, 'wheel')[u.wheel], rim: u.rim, width: u.tireW, profile: u.profile, whitewall: u.whitewall, text: cfg.tireText, text2: cfg.tireText2, letters: cfg.letterStyle, tread: cfg.tread, depth: u.depth, brake: cfg.brake }); live.set(key, w); wheels[q] = w; } top.wheels = live;
  if (d.stretch) out.forEach((x, i) => { if (!x.set) out[i] = { ...x, m: stretched(d, x.m, x.part === 'engine') }; });
  return { comps: out, wheels, wheel: wheels.fl, ctx: c, hole: !!eng?.hole, rig: rig(c), ms: { base: t1 - t0, parts: performance.now() - t1 } };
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
    let f; if (r.field) f = r.field(c); else if (r.ring) { const [a, b, rad] = r.ring; f = (v, k) => Math.abs(v[k] - x0) > .9 ? 1 : Math.hypot(Math.abs(v[k + 2]) + Math.abs(v[k] - x0) - a * C, v[k + 1] - Y(b)) - rad; }
    else if (r.local) { const p = polyField(roundPoly(r.poly.map(([a, b, q]) => [a * C, Y(b), q ?? .004]))), w = c.local(kind); f = (v, k) => Math.abs(v[k] - x0) > .6 ? 1 : p(w(v, k), v[k + 1]); }
    else f = views[nose ? 'front' : 'rear'](roundPoly(r.poly.map(([a, b, q]) => [a * C, Y(b), q ?? .004])), x0);
    const [inn, rest] = cut(m, f, .005, .010); m = rest; if (!inn.i.length) continue;
    const mid = !r.ring && !r.field && r.poly.some(p => p[0] < 0), reg = Object.assign(inn, { x0, unit: u => ({ ...u, w: u.w * C, y: Y(u.b) }), scaled: k => { const [a, b, rad] = r.ring; return clip(inn, (v, j) => Math.hypot(v[j + 2] + Math.abs(v[j] - x0) - a * C, v[j + 1] - Y(b)) - rad * k); } });
    (r.id === 'grille' && swap?.grille || /^lampF\d?$/.test(r.id) && swap?.lamp || r.make)(reg, r.make).forEach(([mat, g], i) => { if (!g.i.length) return; if (mid && !r.id.startsWith('lamp')) comps.push({ id: `${r.id}_${i}`, part: 'bumper_' + end, mat: T(mat), m: both(g) }); else for (const [s, h] of [['l', g], ['r', mirror(g)]]) comps.push({ id: `${r.id}_${i}_${s}`, part: `lamp_${end}${s}`, mat: T(mat), m: h }); });
  }
  if (style.extra) style.extra(c).forEach(([mat, g], i) => comps.push({ id: `bar_${end}_${i}`, part: 'bumper_' + end, mat: T(mat), m: g })); return m;
}

function lower(c, cfg, hole) {
  const { d, base } = c, o = [], L = d.L, F = partsFor(d, 'front')[cfg.front], Q = partsFor(d, 'rear')[cfg.rear], H = partsFor(d, 'hood')[cfg.hood], P = (id, part, m) => o.push({ id, part, m, panel: true }); let m = base.lower, a;
  for (const k of [0, 1]) m = cut(m, views.sideX(c.archs[k], 1.7), 0, .010)[1];
  [a, m] = cut(m, (v, k) => Math.max((3.75 - v[k + 8]) * .1, .10 - v[k + 9], v[k + 9] - L + .10), 0, .1); o.push({ id: 'floor', part: 'body', mat: 'black', m: both(a) });
  // opening for the cabin
  const s0 = d.cabin.roof[0][0], s1 = d.cabin.roof.at(-1)[0], foot = []; const e0 = s0 + .06, e1 = s1 - .07, fb = d.cabin.wsBow ?? .14, rb = d.cabin.rwBow ?? .1; for (let i = 0; i <= 60; i++) { const s = lerp(e0, e1, i / 60), k = Math.min(1, Math.sqrt(Math.max(0, (s - e0) / fb)), Math.sqrt(Math.max(0, (e1 - s) / rb))); foot.push([s, k * (base.bz(s) - .035), .004]); } foot.push([e1, -.2, 0], [e0, -.2, 0]); // both ends follow the bow of the glass
  [a, m] = cut(m, views.top(roundPoly(foot, .03), 1.5), 0, .03); a = clip(a, (v, k) => -(Math.max(d.cabinBox.dash - .12 - v[k], v[k] - (d.cabinBox.rowR + .46)))); o.push({ id: 'shelf', part: 'body', mat: d.inside ? 'pad' : 'trim', m: both(a) });
  m = regions(c, m, F, 'nose', o, cfg.trim, { grille: partsFor(d, 'grille')[cfg.grille]?.make, lamp: partsFor(d, 'lamps')[cfg.lamps]?.make }); m = regions(c, m, Q, 'tail', o, cfg.trim);
  // hood
  const hp = d.cuts.hood, hx = { x0: hp[0][0], x1: hp[3][0] }; [a, m] = cut(m, views.top(roundPoly(hp, .02)), .006); const bump = H.bump || (d.hoodForm && ((x, z, h) => d.hoodForm(x, z, h))); if (bump) { a = refine(a, () => 0, .05, 1, 0); const g = map(a, (x, y, z) => [x, y + bump(x, z, hx), z]); const e = .01, u = g.v; for (let k = 0; k < u.length; k += ST) { const x = a.v[k], z = a.v[k + 2], dx = (bump(x + e, z, hx) - bump(x - e, z, hx)) / (2 * e), dz = (bump(x, z + e, hx) - bump(x, z - e, hx)) / (2 * e); let n = [u[k + 3] - dx * u[k + 4], u[k + 4], u[k + 5] - dz * u[k + 4]]; const l = Math.hypot(...n); for (let j = 0; j < 3; j++) u[k + 3 + j] = n[j] / l; } a = g; }
  if (H.cuts) for (const p of H.cuts(hx)) { const [i, r] = cut(a, views.topX(roundPoly(p)), 0, .01); a = r; o.push({ id: 'vent', part: 'hood', mat: 'black', m: both(merge(offset(i, -.03), flange(i, .03))) }, { id: 'ventbars', part: 'hood', mat: 'blackGloss', m: both(bars(offset(i, -.004), (v, k) => v[k], .045, .38, .014)) }); }
  if (hole) { const [i, r] = cut(a, views.topX(roundPoly([[hole[0], -.3], [hole[0], hole[2], .03], [hole[1], hole[2], .03], [hole[1], -.3]], .03)), 0, .012); a = r; o.push({ id: 'hoodhole', part: 'hood', mat: 'rubber', m: both(edge(i, .006, 6, 0)) }); }
  P('hood', 'hood', both(a)); if (H.add) H.add(c, hx).forEach(([mat, g], i) => o.push({ id: 'hoodadd' + i, part: 'hood', mat, m: g })); if (cfg.hood === 'cowl') { }
  if (!d.bay) o.push({ id: 'hoodinner', part: 'hood', mat: 'black', m: both(offset(a, -.022)) });
  else { // stamped inner panel: a frame round the edge, a V and one crossbar
    const rim = polyField(roundPoly(hp, .02)), A = [hx.x0 + .12, 0], B = [hx.x1 - .10, hp[3][1] - .06], l = Math.hypot(B[0] - A[0], B[1]), n = [-B[1] / l, (B[0] - A[0]) / l], f = (v, k) => { const x = v[k], z = v[k + 2]; return Math.max(rim(v[k + 9], z) + .070, .036 - Math.abs((x - A[0]) * n[0] + z * n[1]), .034 - Math.abs(x - lerp(hx.x0, hx.x1, .56))); }, [i, r] = cut(refine(a, () => 0, .05, 1, 0), f, 0, .008), low = offset(i, -.012);
    o.push({ id: 'hoodinner', part: 'hood', mat: 'bay', m: both(merge(offset(r, -.036), low, flange(low, .024))) });
  }
  // trunk lid wraps over the edge and down the tail
  const tf = views.top(roundPoly([...d.cuts.trunk.slice(0, 3), [L - .02, d.cuts.trunk[3][1], .02], [L - .02, -.1]], .02)), ff = views.rear(roundPoly([[-.3, d.cuts.trunkFace.y0], [d.cuts.trunkFace.w, d.cuts.trunkFace.y0, .04], [d.cuts.trunkFace.w + .02, 2], [-.3, 2]], .02), L), fl = d.cuts.trunkFace.local && polyField(roundPoly([[-.3, d.cuts.trunkFace.y0], [d.cuts.trunkFace.w, d.cuts.trunkFace.y0, .02], [d.cuts.trunkFace.w + .01, 2], [-.3, 2]], .02)), lw = c.local('tail'), tk = (v, k) => Math.min(tf(v, k), v[k] > L - .5 ? (fl ? fl(lw(v, k), v[k + 1]) : ff(v, k)) : 1);
  [a, m] = cut(m, tk, .006); P('trunk', 'trunk', both(a)); o.push({ id: 'trunkinner', part: 'trunk', mat: d.inside ? 'paint' : 'black', m: both(offset(a, -.022)) });
  // bumper skins
  if (F.cover) { const y = d.slot.nose.bumper, C = c.corner[0]; [a, m] = cut(m, views.front(F.mouth ? [[-.5, -.5], [2, -.5], [2, y], [-.5, y]] : [[-.5, -.5], [2, -.5], [2, y], [.41 * C, y], [.40 * C, 2], [-.5, 2]], 0), .005); P('cover_f', 'bumper_f', both(a)); }
  if (Q.cover) { const y = d.slot.tail.bumper, C = c.corner[1]; [a, m] = cut(m, views.rear([[-.5, -.5], [2, -.5], [2, y], [-.5, y]], L), .005); P('cover_r', 'bumper_r', both(a)); }
  d.cuts.doors.forEach((D, i) => { [a, m] = cut(m, views.side(roundPoly(D.poly), 1.02), .006); const side = 'fr'[i]; for (const [s, g] of [['l', a], ['r', mirror(a)]]) { P(`door_${side}${s}`, `door_${side}${s}`, g); if (!d.inside) o.push({ id: `doorcard_${side}${s}`, part: `door_${side}${s}`, mat: 'trim', m: offset(clip(g, (v, k) => 1.9 - v[k + 8]), -.035) }); }
    if (d.inside) { const [t, r] = cut(m, (v, k) => Math.max(.945 - .11 * smooth(1.86, 1.92, v[k]) - v[k + 8], D.poly[2][0] + .02 - v[k + 9], v[k + 9] - D.poly[7][0] + .012, .90 - v[k + 1]), .004); m = r; for (const [s, g] of [['l', t], ['r', mirror(t)]]) P(`doortop_${side}${s}`, `door_${side}${s}`, g); } // the ledge under the window goes with the door
    const h = c.sideHit(...D.handle); if (h) { const sl = '~trim', g = merge(move(map(softBox(.17, .026, .028, 4, 10), (x, y, z) => [x, y, z - x * x * 1.6]), D.handle[0], D.handle[1], h.h + .017)); for (const [s, q] of [['l', g], ['r', mirror(g)]]) o.push({ id: `handle_${side}${s}`, part: `door_${side}${s}`, mat: sl, m: q }); } });
  if (d.cuts.fuel) { const [x, y, r] = d.cuts.fuel;[a, m] = cut(m, views.side(circle(x, y, r, 36)), .004); P('fuel', 'body', mirror(a)); P('fuel_blank', 'body', a); }
  P('shell', 'body', both(m)); // folded lips around the wheel openings come with the shell edge
  // number plates sit on whatever face is there
  for (const [k, b, x, s] of [['f', F.cover ? .40 : .15, 0, -1], ['r', Q.plate ?? .80, L, 1]]) { const y = k === 'f' && F.plateOn ? c.yF(F.plateOn.b) - F.plateOn.drop : (k === 'f' ? c.yF : c.yR)(b), w = .305 / 2, h = .152 / 2, on = k === 'f' && F.plateOn, g = probe(base.lower, 0, on ? c.yF(on.b) : y, .02, s > 0 ? 'max' : 'min'); const px = (g ? g.h : x) + s * (on ? on.out : k === 'r' && Q.plateOut || .014), q = { v: [], i: s > 0 ? [0, 2, 1, 2, 3, 1] : [0, 1, 2, 2, 1, 3] }; for (const [dy, dz, u, vv] of [[-h, -w, 0, 0], [-h, w, 1, 0], [h, -w, 0, 1], [h, w, 1, 1]]) { const tl = k === 'r' ? (g ? -g.n[1] / Math.max(.3, Math.abs(g.n[0])) : 0) * dy : 0; q.v.push(px + tl, y + dy, dz, s, 0, 0, s > 0 ? 1 - u : u, vv, 0, 0); } o.push({ id: 'plate_' + k, part: k === 'f' ? 'bumper_f' : y > d.cuts.trunkFace.y0 ? 'trunk' : 'bumper_r', mat: 'plate', m: q }); }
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
  const U = partsFor(d, 'sunroof')[cfg.sunroof], at = cfg.sunOpen, holes = [];
  if (U.open === 'sun') { const [x0, x1, w] = C.sun, hole = views.top(roundPoly([[x0, -.2], [x0, w, .05], [x1, w, .05], [x1, -.2]], .05), 1.1), steel = cfg.sunroof === 'steel', y0 = base.roof(x0); holes.push(hole); [g, m] = cut(m, hole, .006); if (at < 2) { const p = steel ? merge(g, flange(g, .02)) : g; o.push({ id: 'sunroof', part: 'body', mat: steel ? R.vinyl === 'all' || R.vinyl === 'halo' ? 'vinyl' : cfg.roof === 'black' ? 'blackGloss' : 'paint' : 'glassRoof', m: both(at ? move(rot(move(p, -x0, -y0, 0), 'z', .11), x0, y0 + .003, 0) : p) }); } o.push({ id: 'sunroof_trim', part: 'body', mat: 'black', m: both(merge(edge(g, steel ? .0035 : .006), flange(g, .024))) }); }
  if (U.open === 'twin') { const [x0, x1] = C.sun, hole = views.top(roundPoly([[x0 - .10, .055, .02], [x0 - .06, .60, .05], [x1 + .04, .62, .05], [x1 + .04, .055, .02]], .03), 1.25); holes.push(hole); [g, m] = cut(m, hole, .006); if (!at) o.push({ id: 'tops', part: 'body', mat: 'glassRoof', m: both(g) }); o.push({ id: 'tops_trim', part: 'body', mat: T, m: both(merge(edge(g, .006), flange(g, .02))) }); }
  if (U.open === 'pano') { // a short panel that tips up as a wind deflector, then three that ride up and stack at the back
    const x0 = C.pano?.[0] ?? rA + .075, x1 = C.pano?.[1] ?? Math.min(rB - .15, x0 + 1.12), w = C.pano?.[2] ?? .41, hole = views.top(roundPoly([[x0, -.2], [x0, w, .06], [x1, w, .06], [x1, -.2]], .06), 1.15), n = .155, l = (x1 - x0 - n) / 3, S = [x0 + n, x0 + n + l, x0 + n + 2 * l]; holes.push(hole); [g, m] = cut(m, hole, .008); const P = []; let r = g; for (const s of S) { const [i, q] = cut(r, (v, k) => v[k] - s, .007); P.push(i); r = q; } P.push(r);
    const front = [x0, ...S], y = base.roof, put = (i, tx, ty, a) => { let p = offset(P[i], .003); if (tx !== undefined) p = move(rot(move(p, -front[i], -y(front[i]), 0), 'z', a), tx, ty, 0); o.push({ id: 'sunroof_' + i, part: 'body', mat: 'glassRoof', m: both(p) }, { id: 'sunroof_edge' + i, part: 'body', mat: 'black', m: both(edge(p, .0045, 6, 0)) }); }, stack = (i, j) => { const x = x1 - .16 - j * .060; put(i, x, y(x) + .014, .20); };
    at ? put(0, x0, y(x0) + .003, .24) : put(0); at < 2 ? put(1) : at < 4 ? put(1, S[0] + l * .94, y(S[0] + l * .94) + .014, y(S[1] + l) < y(S[1]) ? -.01 : .01) : stack(1, 2); at < 3 ? put(2) : stack(2, 1); at < 2 ? put(3) : stack(3, 0);
    const line = []; for (let i = 0; i <= 20; i++) { const x = lerp(x0 + .02, x1 - .02, i / 20); line.push([x, (probe(base.cabin, 1, x, w - .012)?.h ?? y(x)) - .014, w - .012]); } o.push({ id: 'sunroof_rail', part: 'body', mat: 'chromeDim', m: both(tube(line, .006, 6)) }, { id: 'sunroof_trim', part: 'body', mat: 'black', m: both(merge(edge(g, .0075, 6, 0), flange(g, .030))) });
  }
  if (d.inside) o.push({ id: 'headliner', part: 'body', mat: 'headliner', m: both(offset(m, -.024)) }); // the whole greenhouse is trimmed inside, pillars too
  if (R.vinyl) {
    const mid = C.vinyl?.[0] ?? C.sun[1] + .16, lean = C.vinyl?.[1] ?? .06, f = R.vinyl === 'all' ? (v, k) => .006 - (v[k + 1] - base.by(v[k + 9]) - .035) : R.vinyl === 'rear' ? (v, k) => Math.max(mid + (v[k + 1] - 1.2) * lean - v[k], .035 - (v[k + 1] - base.by(v[k + 9]))) : (v, k) => Math.max(rA + .06 - v[k + 9], v[k + 9] - rB + .05, (v[k + 8] - .86) * .3);
    [g, m] = cut(m, f, 0, .014); const gg = offset(g, .0035); o.push({ id: 'vinyl', part: 'body', mat: 'vinyl', m: both(merge(gg, flange(gg, .008))) }, { id: 'vinyl_trim', part: 'body', mat: T, m: both(edge(gg, .0065, 6, 0)) });
  }
  const blackTop = cfg.roof === 'black'; if (blackTop) o.push({ id: 'roof', part: 'body', mat: 'blackGloss', m: both(merge(m, flange(m, .02))) }); else if (cfg.scheme === 'hoodtop') o.push({ id: 'roof', part: 'body', mat: 'paint2', m: both(merge(m, flange(m, .02))) }); else o.push(...PAINTED('roof', 'body', both(m), cfg.scheme === 'twotone' ? { ...cfg, scheme: 'solid' } : cfg, c));
  if (d.inside) return o.filter(x => x.m.i.length);
  let lining = clip(base.cabin, (v, k) => Math.max(v[k + 8] - 1.6, rA - v[k + 9], v[k + 9] - rB)); for (const h of holes) lining = cut(lining, h, .010)[1]; o.push({ id: 'headliner', part: 'body', mat: 'headliner', m: both(offset(lining, -.02)) });
  return o.filter(x => x.m.i.length);
}

function under(c) { // wheel wells and a flat floor so you never see through the car
  const { d } = c, o = []; for (const k of [0, 1]) { const arc = c.archs[k].slice(0, -2), lo = p => [p[0], c.f.botY(p[0]) - .004], line = [lo(arc[0]), ...arc, lo(arc.at(-1))], cx = c.archMid(k), in0 = k ? c.wellIn : d.bay?.wall ?? .33, P = line.map(([x, y]) => [in0, lerp(in0, Math.max(.60, in0 + .06), .35), Math.max(.60, in0 + .06), .74].map((z, j) => [cx[0] + (x - cx[0]) * 1.03, y > .36 ? cx[1] + (y - cx[1]) * 1.03 + .004 : y, j === 3 ? Math.max(.7, (c.sideZ(x, y + .03) ?? c.W(x) - .10) - .014) : z])); const w = grid(P, { flip: true }), wall = { v: [], i: [] }, r0 = P.map(p => p[0]); wall.v.push(cx[0], c.f.botY(cx[0]) - .004, in0, 0, 0, 1, 0, 0, 0, 0); for (const p of r0) wall.v.push(...p, 0, 0, 1, 0, 0, 0, 0); for (let i = 1; i < r0.length; i++) wall.i.push(0, i, i + 1); o.push({ id: 'well' + k, part: 'body', mat: 'black', m: both(merge(w, wall)) }); }
  const a = c.archBox; o.push({ id: 'axles', part: 'body', mat: 'black', m: merge(...[0, 1].map(k => move(softBox(.10, .09, 1.30, 5, 8), c.archMid(k)[0], .30 - (k ? 0 : d.bay?.drop ?? 0), 0))) }); return o;
}

function bolt(c, cfg) {
  const { d } = c, o = [], T = cfg.trim === 'chrome' ? 'chrome' : cfg.trim, add = (id, part, list) => (list || []).forEach(([mat, m], i) => m.i.length && o.push({ id: id + i, part, mat, m }));
  add('spoiler', 'trunk', spoilers[cfg.spoiler].make?.(c)); (kits[cfg.kit].make?.(c) || []).forEach(([part, mat, m], i) => m.i.length && o.push({ id: 'kit' + i, part, mat, m })); add('flare', 'body', flare(c, cfg.flare)); add('exhaust', 'body', exhaust(c, cfg.exhaust));
  const D = d.cuts.doors[0], gx = D.glass[0][0] - .02, gy = c.by(gx) + .035, p = [gx, gy, c.base.side(gx, gy)]; mirrors[cfg.mirrors].make(c, p).forEach(([mat, m], i) => { o.push({ id: 'mirror_l' + i, part: 'door_fl', mat, m }, { id: 'mirror_r' + i, part: 'door_fr', mat, m: mirror(m) }); });
  // side moulding, split so each door carries its own piece
  const y = d.moulding === undefined ? .47 : d.moulding, a = c.archBox, sp = d.mouldingSpan, cutsX = [sp?.[0] ?? a[0][1] + .03, ...(y ? d.cuts.doors : []).flatMap(q => { const at = h => { const f = polyField(roundPoly(q.poly)), xs = []; for (let x = a[0][1]; x < a[1][0]; x += .004) if (f(x, h) < 0) xs.push(x); return [xs[0], xs.at(-1)]; }; return at(y); }), sp?.[1] ?? a[1][0] - .03];
  if (y && cfg.trim !== 'paint') for (let i = 0; i < cutsX.length - 1; i++) { const x0 = cutsX[i] + .006, x1 = cutsX[i + 1] - .006; if (!(x1 - x0 > .05)) continue; const m = rail(c, y, 'side', barProfile(.010, .026, .005), { from: x0, to: x1, out: .0 }), dn = i % 2 ? 'door_' + 'fr'[(i - 1) / 2] : null; if (!m.i.length) continue; o.push({ id: 'mould_l' + i, part: dn ? dn + 'l' : 'body', mat: T, m }, { id: 'mould_r' + i, part: dn ? dn + 'r' : 'body', mat: T, m: mirror(m) }); }
  if (d.archTrim && cfg.trim !== 'paint' && !flares[cfg.flare]?.w) for (const k of [0, 1]) { const w = d.archTrim, line = c.archLine(k).map(([x, y]) => [x, y, (c.sideZ(x, y + .006) ?? c.W(x)) + .001]); o.push({ id: 'archtrim' + k, part: 'body', mat: T, m: both(tube(resample(line, .02), w, 6)) }); } // bright lip around the wheel openings
  if (d.trims) add('trim', 'hood', d.trims(c, cfg).map(([m, g]) => [m === 'chrome' ? T : m, g]));
  if (d.sill && cfg.trim !== 'paint') o.push({ id: 'sill', part: 'body', mat: T, m: both(rail(c, d.sill.y, 'side', barProfile(.008, .016, .004), { from: d.sill.x[0], to: d.sill.x[1], out: 0 })) });
  return o;
}
export { fronts, rears, lamps, brakes, hoods, kits, flares, spoilers, mirrors, exhausts, styles as wheels, tris, ST, merge };
