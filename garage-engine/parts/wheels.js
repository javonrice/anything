// Wheels and tyres. Built around the z axis with the outer face towards +z. One generator, many styles.
import { ST, mesh, lathe, slab, merge, rot, move, map, tube, circle, softBox, facet, grid, clamp, cut, flange, lerp, offset } from '../core/geom.js';
const IN = .0254, PI2 = Math.PI * 2;
const ring = (n, f, off = 0) => merge([...Array(n)].map((_, i) => rot(f(i), 'z', (i + off) / n * PI2)));
// a spoke running from r0 to r1: w = half-width curve, z = face height curve, th = thickness
function spoke(r0, r1, w, z, th, lean = 0, round = .35) {
  const P = [], N = 14; for (let i = 0; i <= N; i++) { const t = i / N, r = lerp(r0, r1, t), h = w(t), f = z(t), d = th(t), a = lean * t; const s = [[-h, f - d], [-h, f - h * round], [-h * .72, f], [h * .72, f], [h, f - h * round], [h, f - d], [-h, f - d]]; P.push(s.map(([y, q]) => [r * Math.cos(a) - y * Math.sin(a), r * Math.sin(a) + y * Math.cos(a), q])); }
  return facet(grid(P, {}), 28);
}
export const styles = {
  seven: { name: 'Seven', note: 'Seven soft spokes', face: (R, o) => ring(7, () => spoke(.035, R + .004, t => .021 + .012 * t * t, t => o - .012 + .014 * Math.sin(t * 2.6), () => .035)) },
  five: { name: 'Fivestar', note: 'Five wide spokes, deep face', dish: .02, face: (R, o) => ring(5, () => spoke(.03, R + .004, t => .036 - .010 * t, t => o - .03 * (1 - t) - .004, () => .04, 0, .5)) },
  split: { name: 'Split ten', note: 'Five pairs of thin spokes', face: (R, o) => ring(5, () => merge([-1, 1].map(s => rot(spoke(.04, R + .004, () => .0125, t => o - .016 + .016 * t, () => .032, s * .07), 'z', s * .10)))) },
  mesh: { name: 'Lattice', note: 'Crossed lattice with a stepped lip', dish: .045, face: (R, o) => ring(16, i => merge([-1, 1].map(s => spoke(.045, R + .004, () => .0068, t => o - .006 + (s > 0 ? .003 : 0) - .012 * t * t, () => .016, s * .36, .6)))) },
  rally: { name: 'Rally', note: 'Slotted steel with a trim ring', dish: .035, trim: true, face: (R, o) => { const d = lathe([[o - .01, .02], [o - .004, .06], [o - .012, R * .55], [o + .006, R * .74], [o - .004, R + .004]], 80, 60, true), slots = [...Array(10)].map((_, i) => { const a = (i + .5) / 10 * PI2; return [Math.cos(a) * R * .83, Math.sin(a) * R * .83, a]; }), f = (v, k) => { let m = 1; for (const [x, y, a] of slots) { const dx = v[k] - x, dy = v[k + 1] - y, u = dx * Math.cos(a) + dy * Math.sin(a), w = -dx * Math.sin(a) + dy * Math.cos(a); m = Math.min(m, Math.hypot(Math.max(0, Math.abs(w) - .016), u) - .017); } return m; }; const g = cut(d, f, 0, .008)[1]; return merge(g, flange(g, .008, [0, 0, 1])); } },
  wire: { name: 'Wire', note: 'Laced chrome spokes, knock-off center', dish: .02, all: 'chrome', face: (R, o) => merge([[-.03, .05, .15], [.012, .045, -.15], [-.05, .06, .3], [.004, .05, -.3]].map(([z, r, l], k) => ring(18, () => { const a = l, p = [[r, 0, o + z], [Math.cos(a) * R, Math.sin(a) * R, o - .045 + (k % 2) * .025]]; return tube(p, .0024, 5); }, k * .5))) },
  dish: { name: 'Deep dish', note: 'Five spokes far behind a polished lip', dish: .085, face: (R, o) => ring(5, () => spoke(.03, R + .004, t => .030 - .004 * t, t => o - .006 * t, () => .03, 0, .5)) },
  turbine: { name: 'Turbine', note: 'Twenty angled blades', dish: .012, face: (R, o) => ring(20, () => spoke(.05, R + .004, t => .0075 + .006 * t, t => o - .01 + .008 * t, () => .024, .22, .9)) },
};
// d: rim diameter (in), w: width (mm), profile: sidewall as % of width
export function wheel({ style = 'seven', rim = 17, width = 215, profile = 50, whitewall = 0 }) {
  const S = styles[style], Rr = rim * IN / 2, W = width / 1000, side = W * profile / 100, Ro = Rr + side, hw = W / 2, rw = hw * .92, lip = .012, zf = rw - .006, face = zf - .012 - (S.dish || 0), Ri = Rr - .020, o = {};
  const b = Math.min(.018, side * .3), bulge = .010, sw = (t) => [hw - .004 + bulge * Math.sin(t * Math.PI) - .010 * t * t, lerp(Rr + .004, Ro - b, t)], pr = [[rw - .02, Rr - .006]];
  for (let i = 0; i <= 8; i++) pr.push(sw(i / 8)); const sh = pr[pr.length - 1]; for (let i = 1; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pr.push([sh[0] - b * (1 - Math.cos(a)), sh[1] + b * Math.sin(a)]); }
  const zt = pr[pr.length - 1][0], gr = []; for (const g of [.62, .22]) gr.push([zt * g + .005, Ro], [zt * g + .004, Ro - .007], [zt * g - .004, Ro - .007], [zt * g - .005, Ro]); const half = [...pr, ...gr], full = [...half, ...half.slice().reverse().map(([z, r]) => [-z, r])];
  o.tire = lathe(full, 72, 40, true);
  if (whitewall) { const t0 = whitewall > 1 ? .12 : .42, t1 = whitewall > 1 ? .72 : .58; o.whitewall = lathe([...Array(7)].map((_, i) => { const p = sw(lerp(t0, t1, i / 6)); return [p[0] + .0012, p[1]]; }), 72, 80, true); }
  const barrel = lathe([[zf - .035, Rr - .030], [zf - .018, Ri], [zf - .004, Ri + .004], [zf, Rr - .006], [zf, Rr + lip * .5], [zf - .008, Rr + lip], [zf - .02, Rr + .002], [-rw + .02, Rr + .002], [-rw, Rr + lip], [-rw, Rr - .006], [-rw + .02, Ri - .01], [face - .06, Ri - .03], [face - .02, Ri - .006], [zf - .035, Rr - .030]], 72, 25, true);
  o.lip = barrel; o.rim = S.face(Ri, face);
  o.hub = lathe([[face - .05, .062], [face - .008, .060], [face + .003, .052], [face + .004, .036]], 40, 25);
  o.cap = lathe([[face + .004, .037], [face + .010, .033], [face + .014, .02], [face + .015, .0005]], 32, 40);
  o.lugs = style === 'wire' ? mesh() : ring(5, () => move(lathe([[-.004, .010], [.012, .0095], [.015, .006], [.0155, .0004]], 6, 25), .046, 0, face + (S.dish > .04 ? .001 : 0)));
  if (style === 'wire') o.cap = merge(o.cap, ring(3, () => move(softBox(.075, .018, .012, 4, 6), .032, 0, face + .012)));
  const br = Math.min(Rr - .045, .175); o.disc = lathe([[-.02, .06], [-.02, br], [-.034, br], [-.034, .06]], 56, 25, true); o.caliper = move(facet(map(softBox(.055, .15, .07, 7, 10), (x, y, z) => { const a = y / .12; return [(br - .028 + x) * Math.cos(a), (br - .028 + x) * Math.sin(a), z - .027]; }), 40), 0, 0, 0);
  return { parts: o, radius: Ro, half: hw, all: S.all, trim: S.trim };
}
