// Whole dash faces that belong to one kind of car, and the factory steering wheels that go with them.
// Flat drawings facing the driver: x right (0 is the steering wheel), y up, z out of the dash, metres. The padded top and hood come from dash.js.
import { merge, move, rot, tube, lathe, roundPoly, lerp, circle, slab } from '../core/geom.js';
import { sheet, lin, box, rect, ring, tile, ink, pad } from './upholstery.js';
import { rimOf, spoke, hub, line2 } from './dash.js';

const PI = Math.PI;
const small = { fuel: [['E', 205], ['F', 335]], temp: [['C', 205], ['H', 335]], oil: [['0', 205], ['80', 335]], volt: [['8', 205], ['18', 335]] };
const make = K => {
  const { put, dial, chromeBox, vent, slots, knob } = K;
  const board = (pts, mat = 'wood', z = 0, t = .004) => { const p = roundPoly(pts, .006, 5); return [[mat, tile(p, z, t)], ['chrome', ring(p, .0014, z + t + .0002)]]; };
  const rounds = (r, n = 7) => [['black', lathe([[-.010, r], [-.010, .0004]], 36, 30, true)], ['plastic', merge(lathe([[-.010, r], [.007, r], [.010, r * 1.06], [.007, r * 1.12], [0, r * 1.12]], 40, 40), ...lin(-1, 1, n - 1).map(t => { const h = Math.sqrt(1 - (t * .86) ** 2) * r * 1.94; return move(rot(box(0, 0, 0, .0022, h, .012, 5, 5), 'y', .35), t * r * .86, 0, -.001); }))], ['chrome', ring(circle(0, 0, r * 1.09, 44), .0012, .0092)]];
  const little = (r, G, kind) => dial(r, G, { ticks: [205, 335, 6, 3].map((v, i) => i === 0 ? -205 + 360 : i === 1 ? 25 : v), marks: [[158, small[kind][0][0], .52, .24], [22, small[kind][1][0], .52, .24]], at: [[kind === 'fuel' ? 60 : 95, .78]], title: [[kind.toUpperCase(), 0, -.42, .20]] });
  const timer = (r, G) => { const a = h => 90 - h * 30; return dial(r, G, { ticks: [90, -270, 60, 5], marks: [...Array(12)].map((_, i) => [a(i + 1), String(i + 1), .68, .15]), at: [[a(10.15), .50], [a(1.8), .76]], title: [['QUARTZ', 0, -.34, .08]] }); };
  const sleeve = (r, h = .030, k = 1.34) => ['pad', lathe([[.004, r * 1.05], [h * .8, r * 1.16], [h, r * 1.22], [h * .92, r * k], [0, r * (k + .06)]], 56, 50)];
  const wide = (w, h, n = 6) => [...chromeBox(w, h, .006, .0030), ['plastic', merge(move(slots(w * .92, h * .86, n, .5, true, .016), 0, 0, .004), move(slots(w * .92, h * .80, 2, .2, false, .008), 0, 0, .001))], ['chrome', ring(rect(w * 1.06, h * 1.10, .007), .0012, .0014)]];
  const upright = (w, h) => [...chromeBox(w, h, .005, .0024), ...[-1, 1].flatMap(s => put(vent(w * .43, h * .90, 9), s * w * .24, 0, .003)), ['chrome', tile(rect(.0026, h * .94, .0008), .004, .0030)]];
  const light = (x, y, z) => put([['chrome', knob(.0150, .022, 32)], ['black', move(lathe([[.0221, .0105], [.0223, .0004]], 24), 0, 0, 0)], ['dialInk', ink('LIGHTS', .0042, 0, -.0225, .0006, .17)]], x, y, z);
  const wipers = (x, y, z, w = .058, h = .046) => put([...chromeBox(w, h, .004), ['dialInk', merge(ink('WIPER', .0042, 0, h * .34, .0026, .17), ink('WASH', .0036, 0, -h * .38, .0026, .17))], ['plastic', box(0, -.001, .007, w * .42, h * .34, .011, 7, 6)], ['chrome', ring(rect(w * .5, h * .44, .002, 0, -.001), .0009, .003, 5)]], x, y, z);
  const lock = (x, y, z) => put([['chrome', knob(.0125, .008, 32)], ['chromeDim', merge(lathe([[0, .017], [.0025, .0162], [.003, .0125]], 32), box(0, 0, .0085, .0022, .009, .002, 5, 4))]], x, y, z);
  const badge = (word, x, y, z, w = .062) => word ? put([['black', tile(rect(w, .017, .002), 0, .003)], ['chrome', merge(ring(rect(w, .017, .002), .0011, .003, 5), ink(word, Math.min(.0082, w * .88 / word.length / .92), 0, 0, .0034, .19))]], x, y, z) : [];
  const glove = (w = .30, x = .012) => [...put(pad({ h: .124, t: .022, r: .012, c: .010, W: () => w, skin: 'pad' }), x, -.002, .004), ...lock(x + .02, .060, .026)];
  return { ...K, board, rounds, little, timer, sleeve, wide, upright, light, wipers, lock, badge, glove };
};
const cowl = grow => grow(-.022);

export const layouts = {
  // One sweep of woodgrain with round dials and round vents, three of them over the radio.
  wrap: ({ add, add2, G, words, kit, radioAt }) => {
    const K = make(kit), { put } = kit;
    add(K.board([[-.330, -.074, .008], [-.342, .080, .05], [-.312, .156, .04], [-.05, .178, .5], [.250, .172, .04], [.312, .130, .03], [.312, -.074, .008]]));
    add(put(K.rounds(.034, 8), -.276, .082, .006));
    if (G.digital) add(put(K.digits(.285, .118), -.080, .092, .006));
    else { add(put(K.timer(.043, G), -.184, .088, .0125)); for (const [k, x, y] of [['fuel', -.112, .122], ['temp', -.062, .126], ['oil', -.112, .072], ['volt', -.062, .074]]) add(put(K.little(.0205, G, k), x, y, .0125)); add(put(K.speedo(.053, G), .022, .098, .0125)); }
    for (const [x, y] of [[.124, .126], [.189, .126], [.254, .122]]) add(put(K.rounds(.0265, 7), x, y, .006));
    radioAt(.200, .052, .005, .172, .052); add(put(K.climate(.172, .050), .200, -.030, .005));
    add(K.wipers(-.290, -.026, .005, .046, .056)); add(K.wipers(-.238, -.026, .005, .046, .050)); add(K.light(-.182, -.022, .005));
    add2(put([['pad', tile(roundPoly([[-.345, .006, .01], [-.352, .150, .02], [.352, .144, .02], [.366, .070, .03], [.330, .006, .02]], .01, 5), 0, .008)]], 0, 0, 0)); add2(K.glove(.40, -.040));
    add2([['pad', tube([[-.200, .108, .010], [-.190, .116, .034], [-.170, .118, .040], [.110, .118, .040], [.130, .116, .034], [.140, .108, .010]], .0115, 12)], ['chrome', merge(tube([[-.186, .1245, .040], [.126, .1245, .040]], .0028, 6), box(-.196, .110, .016, .018, .030, .012, 6, 6), box(.136, .110, .016, .018, .030, .012, 6, 6))]]);
    add2(put(K.upright(.040, .100), .306, .070, .014)); add2(K.badge(words.dash, .235, .040, .009, .084));
  },
  // Two deep round pods in front of the driver, wide vents outside them and woodgrain below the vents.
  pods: ({ add, add2, G, words, kit, grow, radioAt }) => {
    const K = make(kit), { put } = kit;
    add([['pad', tile(cowl(grow), -.002, .006)]]);
    if (G.digital) add(put(K.digits(.285, .118), -.002, .072, .006));
    else { const pod = (x, l) => add(put([K.sleeve(.058, .034), ['chrome', ring(circle(0, 0, .0655, 56), .0014, .0290)], ...put(l, 0, 0, .008)], x, .066, .004)); pod(-.081, K.speedo(.057, G)); pod(.081, K.cluster(.057, G)); }
    add(put(K.wide(.122, .056, 6), -.246, .128, .010)); add(put(K.wide(.128, .056, 6), .234, .126, .010));
    add(K.board([[-.318, -.072, .006], [-.320, .084, .006], [-.182, .084, .006], [-.176, -.072, .006]], 'wood', .004)); add(K.board([[.166, -.072, .006], [.166, .084, .006], [.306, .084, .006], [.306, -.072, .006]], 'wood', .004));
    add(K.light(-.214, .052, .009)); add(K.wipers(-.278, .046, .009, .054, .044)); add(put([...K.chromeBox(.120, .050, .004), ['plastic', merge(...[-.038, 0, .038].map(x => box(x, .001, .007, .024, .030, .011, 7, 6)))], ['dialInk', merge(ink('PANEL', .0036, -.038, -.0205, .0026, .17), ink('DEFOG', .0036, 0, -.0205, .0026, .17), ink('ANTENNA', .0036, .038, -.0205, .0026, .17))]], -.248, -.028, .009));
    radioAt(.236, .040, .009, .128, .050); add(put(K.climate(.128, .050), .236, -.030, .009));
    add2([['pad', tile(roundPoly([[-.345, .006, .01], [-.352, .150, .02], [.352, .144, .02], [.366, .070, .03], [.330, .006, .02]], .01, 5), 0, .008)]]);
    add2(put(K.wide(.116, .050, 6), -.275, .094, .014)); add2(put(K.wide(.104, .050, 5), .280, .092, .014)); add2(K.glove(.38, 0)); add2(K.badge(words.dash, .150, .100, .010, .080));
    add2([['chrome', merge(tube([[-.196, .086, .010], [.200, .086, .010]], .0018, 6), box(-.02, .012, .030, .060, .007, .006, 5, 5))]]);
  },
  // A soft, body-colored face: woodgrain panel with two big dials, two small ones over a vent, upright vents by the passenger.
  twin: ({ add, add2, G, words, kit, grow, radioAt }) => {
    const K = make(kit), { put } = kit;
    add([['pad', tile(cowl(grow), -.002, .006)], ['chromeDim', ring(roundPoly([[-.322, -.068, .008], [-.330, .080, .04], [-.306, .150, .03], [-.05, .171, .5], [.246, .166, .03], [.300, .122, .04], [.300, -.068, .008]], .01, 6), .0010, .0044)]]);
    add(put(K.board([[-.126, -.060, .010], [-.130, .066, .014], [.122, .066, .014], [.118, -.060, .010]], 'wood', 0), 0, .092, .004));
    if (G.digital) add(put(K.digits(.225, .106), -.004, .094, .010)); else { add(put(K.cluster(.047, G), -.064, .092, .0165)); add(put(K.speedo(.052, G), .054, .094, .0165)); add([['plastic', merge(...[-.012, .004].map(x => box(x - .001, .146, .009, .012, .008, .004, 5, 5)))]]); }
    if (!G.digital) for (const [k, x] of [['fuel', -.278], ['temp', -.196]]) add(put([K.sleeve(.0225, .016, 1.40), ...put(K.little(.022, G, k), 0, 0, .0045)], x, .122, .004));
    add(put(K.wide(.134, .054, 9), -.238, .052, .008));
    add(put([K.sleeve(.0225, .016, 1.40), ...(G.digital ? [['black', lathe([[0, .023], [0, .0004]], 32, 30, true)]] : put(K.timer(.022, G), 0, 0, .0045))], .176, .130, .004)); add(put(K.rounds(.0215, 6), .248, .128, .006));
    add(put(K.climate(.140, .046), .212, .072, .008));
    add(put(K.board([[-.150, -.030, .006], [-.150, .032, .006], [.150, .032, .006], [.150, -.030, .006]].map(([x, y, r]) => [x * .52, y, r]), 'wood', 0), -.240, -.030, .004)); add(put(K.board([[-.082, -.030, .006], [-.082, .032, .006], [.082, .032, .006], [.082, -.030, .006]], 'wood', 0), .212, -.030, .004));
    add(K.wipers(-.284, -.028, .009, .054, .044)); add(K.light(-.206, -.022, .009)); radioAt(.212, -.029, .009, .146, .050);
    soft(add2, K, words);
  },
  // A long level speedometer in a chrome-lined window, clock over heater controls, woodgrain along the bottom.
  strip: ({ add, add2, G, words, kit, grow, radioAt }) => {
    const K = make(kit), { put } = kit, W = .262, H = .098;
    add([['pad', tile(cowl(grow), -.002, .006)]]);
    const win = [...K.chromeBox(W, H, .012, .0022)], X = v => lerp(-W * .40, W * .42, v / 100), Y = x => H * .16 - 1.1 * x * x, L = [];
    if (G.digital) add(put(K.digits(W, H), -.038, .102, .008)); else {
      for (let v = 0; v <= 100; v += 5) { const x = X(v), y = Y(x), big = v % 10 === 0; L.push(tile(line2(x, y - H * .10, x, y - H * (big ? .22 : .17), big ? .0015 : .0008), .0030, .0004)); if (big) L.push(ink(String(v), v === 100 ? .0084 : .0098, x, y + .002, .0030, .17)); }
      win.push([G.face ?? 'dialFace', tile(rect(W * .955, H * .88, .009), .0021, .0006)], [G.ink ?? 'dialInk', merge(...L, ink('MPH', .0062, W * .38, -H * .22, .0030, .17), ink('7 7 1 0 4', .0060, .010, -H * .34, .0030, .16), ink('FUEL', .0050, -W * .36, -H * .22, .0030, .17), ink('E', .0058, -W * .43, -H * .36, .0030, .17), ink('F', .0058, -W * .24, -H * .36, .0030, .17), tile(rect(W * .15, .0010, .0002, -W * .335, -H * .36), .0030, .0004))], ['needle', merge(tile(line2(X(0), Y(X(0)) - H * .12, X(0) + .004, Y(X(0)) - H * .34, .0020), .0040, .0008), tile(line2(-W * .295, -H * .30, -W * .285, -H * .42, .0016), .0040, .0008))], ['lensClear', tile(rect(W * .95, H * .90, .009), .0090, .0004)]);
      add(put([...win, ['pad', ringPad(W, H)]], -.038, .102, .006)); add(put([...K.chromeBox(.082, .014, .003, .0010), ['dialInk', ink('P R N D 2 1', .0068, 0, 0, .0026, .17)]], -.038, .036, .006)); }
    add(put([...K.chromeBox(.082, .046, .005, .0014), ...K.wipers(0, 0, .002, .060, .036)], -.262, .128, .006)); add(put(K.wide(.086, .056, 6), -.262, .062, .008));
    const clock = [...K.chromeBox(.146, .050, .005, .0014), ['dialInk', merge(...[...Array(12)].map((_, i) => { const a = i * PI / 6, c = Math.cos(a), s = Math.sin(a), k = Math.min(.058 / Math.max(.001, Math.abs(c)), .0200 / Math.max(.001, Math.abs(s))); return tile(line2(c * k * .74, s * k * .74, c * k, s * k, i % 3 ? .0009 : .0016), .0030, .0004); }), ink('QUARTZ', .0038, .048, -.0185, .0030, .17))], ['needle', merge(tile(line2(0, 0, -.016, .009, .0022), .0038, .0006), tile(line2(0, 0, .030, .010, .0016), .0046, .0006))], ['chrome', move(knob0(), 0, 0, .004)]];
    add(put(clock, .212, .138, .006)); add(put(K.climate(.146, .050), .212, .074, .006));
    add(K.board([[-.322, -.072, .006], [-.324, .020, .006], [.122, .020, .006], [.122, -.072, .006]], 'wood', .004)); add(K.board([[.132, -.072, .006], [.132, .036, .006], [.304, .036, .006], [.304, -.072, .006]], 'wood', .004));
    add(K.light(-.262, -.016, .009)); radioAt(.218, -.020, .009, .150, .050);
    soft(add2, K, words);
  },
};
const knob0 = () => lathe([[0, .0034], [.003, .003], [.0034, .0004]], 14, 30);
const ringPad = (w, h) => { const a = rect(w * 1.03, h * 1.07, .014), b = rect(w * 1.10, h * 1.20, .018); return tube([...b, b[0]].map(([x, y]) => [x, y, .004]), .0062, 8); };
// The smooth passenger's side with a pair of upright vents at the middle and one at the door.
function soft(add2, K, words) {
  add2([['pad', tile(roundPoly([[-.345, .006, .01], [-.352, .150, .02], [.352, .144, .02], [.366, .070, .03], [.330, .006, .02]], .01, 5), 0, .010)]]);
  add2(K.put(K.upright(.092, .116), -.290, .078, .012)); add2(K.put(K.upright(.040, .108), .318, .076, .012)); add2(K.badge(words.dash, .225, .048, .011, .084));
  add2([['black', merge(tube([[-.215, .030, .0105], [.200, .030, .0105]], .0012, 5))]]); add2(K.lock(-.010, .014, .012));
}

// ---------- factory steering wheels ----------
export const wheels = {
  // A padded tee, wood and bright metal along its edges.
  tee: word => {
    const path = [[-.182, .030, .012], [.182, .030, .012], [.176, -.020, .010], [.062, -.036, .03], [.034, -.075, .03], [.024, -.180, .006], [-.024, -.180, .006], [-.034, -.075, .03], [-.062, -.036, .03], [-.176, -.020, .010]], out = roundPoly(path, .02, 6), half = [[.174, .023, .008], [.168, -.008, .008], [.050, -.022, .03], [.020, -.066, .03], [.013, -.172, .004]], inn = roundPoly([[-.174, .023, .008], ...half, ...half.slice(1).reverse().map(([x, y, r]) => [-x, y, r])], .02, 6), dish = l => l.map(([m, g]) => [m, sink(g)]);
    return [...rimOf('pad', .0135), ...dish([['wood', slab(out, .012, .003)], ['chrome', merge(tube([...out, out[0]].map(([x, y]) => [x, y, .0122]), .0016, 6), tube([...inn, inn[0]].map(([x, y]) => [x, y, .0130]), .0012, 6))], ['hide', slab(inn, .0155, .003)], ['chrome', merge(tube(circle(0, 0, .0135, 32).map(([x, y]) => [x, y, .0154]), .0012, 6, true), slab([[0, -.0100], [.0062, .0070], [0, .0100], [-.0062, .0070]], .0166, .0008))], ...(word ? [['chrome', ink(word, .0060, 0, -.150, .0170, .19)]] : [])]), ['black', lathe([[-.080, .034], [-.034, .040], [-.026, .046]], 32, 40)]];
  },
  // Four slotted brushed spokes round a black pad.
  four: word => [...rimOf('pad', .0140), ['chromeDim', merge(...[.30, PI - .30, -.98, PI + .98].map(a => spoke(a, .046, .030, .030, .186, -.034, -.002, true)))], ...hub(.040, -.080, -.036, 'chromeDim'), ['pad', lathe([[-.036, .040], [-.016, .039], [-.008, .032], [-.006, .0004]], 36, 40)], ['chrome', merge(tube(circle(0, 0, .0365, 40).map(([x, y]) => [x, y, -.0145]), .0018, 6, true), word ? ink(word, .0062, 0, -.021, -.0068, .2) : ring(circle(0, 0, .01, 20), .001, -.006))], ['redPart', move(slab([[-.0040, -.0085], [.0040, -.0085], [.0040, .0055], [0, .0120], [-.0040, .0055]], .0012, .0004), 0, .004, -.0060)]],
};
const sink = g => move(g, 0, 0, -.0125); // flat, just inside the rim
