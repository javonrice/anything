// Front and rear styles. Everything is written in "face units" so any style fits any body:
//   a = 0 at the centre line, 1 at the corner, above 1 wrapping onto the side;  b = 0 at the bottom, 1 at the top edge.
import { bars, lamp, rail, barProfile, edge, setUV, flange, offset, merge, softBox, move, mirror, both, near, tube, slab, rot } from './kit.js';
import { roundPoly } from '../core/geom.js';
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
  rounds: {
    name: 'Twin rounds', note: 'Two round lamps each side', cover: true,
    regions: [.50, .77].map((w, i) => ({ id: 'lampR' + i, ring: [w, .785, i ? .066 : .078], make: r => [...lamp(r, { cover: 'red', depth: .03, inner: 'lampRed', bezel: 'chrome' }), ['redGlow', offset(r.scaled(.42), .002)]] })),
  },
};
export { barBumper, roundPoly };
