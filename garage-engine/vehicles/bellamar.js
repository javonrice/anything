// Late-1970s personal luxury coupe. Original design; every number is in metres.
export default {
  id: 'bellamar', name: 'Bellamar', kind: 'Late-1970s personal luxury coupe', doors: 2, mass: 1760,
  L: 5.42, FO: 1.06, WB: 2.86, track: .800, tireR: .345,
  arch: { y: .335, r: .405, square: 2.35, rear: { r: .400, y: .335, square: 2.5, top: .86 } },
  body: {
    width: [[0, .905], [.4, .945], [1.1, .968], [2.4, .958], [3.6, .978], [4.6, .955], [5.42, .895]],
    top: [[0, .872], [.3, .905], [1.0, .940], [1.75, .962], [3.0, .980], [4.0, .985], [4.9, .955], [5.42, .915]],
    shY: [[0, .872], [.4, .902], [1.1, .925], [1.9, .925], [2.7, .905], [3.45, .940], [4.2, .945], [5.0, .912], [5.42, .880]],
    shIn: [[0, .030], [1.1, .045], [2.4, .040], [3.5, .055], [5.42, .035]], crown: [[0, 5], [1.5, 5], [5.42, 4]], shR: .048,
    charY: [[0, .640], [.8, .665], [1.9, .610], [2.8, .565], [3.5, .640], [4.3, .660], [5.42, .620]], upBow: .020, lowBow: .014,
    lowY: [[0, .37], [1, .345], [4.4, .345], [5.42, .40]], lowIn: [[0, .045], [1, .040], [4.4, .040], [5.42, .05]],
    botY: [[0, .240], [.6, .205], [4.4, .215], [5.42, .300]], botIn: [[0, .10], [1, .090], [5.42, .12]],
    flare: .010, flareW: .11,
    nose: { rz: .035, ry: .028, bow: .055, pow: 3.2, reach: .8, prof: [[.24, .10], [.40, .045], [.50, .012], [.60, .004], [.88, 0]] },
    tail: { rz: .040, ry: .035, bow: .050, pow: 3, reach: .9, prof: [[.30, .13], [.45, .05], [.56, .012], [.70, .010], [.95, .075]] },
  },
  cabin: {
    roof: [[1.690, .945], [1.98, 1.105], [2.26, 1.250], [2.50, 1.318], [2.90, 1.345], [3.35, 1.332], [3.62, 1.290], [3.80, 1.165], [4.02, .965]],
    baseY: [[1.69, .915], [2.6, .900], [3.5, .925], [4.02, .935]], baseZ: [[1.69, .800], [2.4, .862], [3.3, .880], [4.02, .820]],
    tumble: .34, curve: .22, foot: .010, crown: .040, edgeR: [[1.69, .018], [2.3, .028], [2.6, .070], [3.4, .075], [3.7, .050], [4.02, .035]], wsBow: .19, rwBow: .07, rwReach: .7,
  },
  cuts: {
    hood: [[.055, -.1], [.055, .770, .04], [.9, .800, .4], [1.690, .800, .04], [1.640, .40, .2], [1.620, -.1]],
    trunk: [[4.075, -.1], [4.075, .770, .05], [4.8, .790, .3], [5.365, .770, .04], [5.7, .770], [5.7, -.1]], trunkFace: { w: .62, y0: .640 },
    doors: [{ id: 'front', poly: [[1.790, .255, .03], [1.765, .60, .3], [1.835, .915, .03], [2.12, 1.105, .04], [2.45, 1.268, .08], [3.085, 1.290, .02], [3.120, .93, .03], [3.140, .255, .03]], glass: [[2.010, .940, .015], [2.21, 1.085, .04], [2.475, 1.226, .07], [3.045, 1.246, .012], [3.075, .945, .012]], handle: [2.93, .700], hinge: 1.80 }],
    quarterGlass: [[3.300, 1.000, .018], [3.290, 1.205, .018], [3.415, 1.205, .018], [3.435, 1.000, .018]],
    screen: { front: [1.735, 2.43, .050, .045], rear: [3.655, 3.950, .125, .060] },
    fuel: null, belt: [[1.95, 3.14], .928],
    sun: [2.60, 3.05, .38],
  },
  slot: { nose: { y0: .27, y1: .868, bumper: .500, plate: .43 }, tail: { y0: .33, y1: .890, bumper: .530, plate: .66 } },
  cabinBox: { floor: .30, dash: 1.98, rowF: 2.66, rowR: 3.42, halfW: .76 },
  // Shared parts that fit this car. Anything not listed here is not offered for it.
  rims: [14, 30], fits: { front: ['formal', 'fullwidth'], rear: ['opera', 'lightbar'], grille: ['stock', 'billet', 'mesh', 'crate', 'blackout'], hood: ['stock', 'dome'], kit: ['none'], spoiler: ['none', 'lip'], flare: ['none', 'lip', 'opened'], mirrors: ['bullet', 'sport'], exhaust: ['single', 'dual'], wheel: ['wire', 'rally', 'dish', 'turbine', 'laced', 'ymesh', 'blades', 'drops', 'scoop', 'double', 'swirl', 'spinner'] },
  // Big-wheel stances: thin tires, front a touch higher than the back, fenders opened from 26 inches up.
  setupsTitle: 'Big wheels', setups: [
    ['On 24s', { rim: 24, tireW: 255, profile: 30, heightF: 30, heightR: 10, camber: 0, poke: 0, flare: 'none' }], ['On 26s', { rim: 26, tireW: 275, profile: 25, heightF: 45, heightR: 25, camber: 0, poke: 5, flare: 'opened' }],
    ['On 28s', { rim: 28, tireW: 275, profile: 25, heightF: 90, heightR: 65, camber: 0, poke: 5, flare: 'opened' }], ['On 30s', { rim: 30, tireW: 285, profile: 25, heightF: 118, heightR: 98, camber: 0, poke: 10, flare: 'opened' }],
  ],
  stock: { front: 'formal', rear: 'opera', wheel: 'wire', rim: 15, tireW: 225, roof: 'landau', trim: 'chrome', mirrors: 'bullet', paint: 'burgundy', exhaust: 'single', wheelFinish: 'chrome', profile: 70, whitewall: 1, interior: 'oxblood', plate: 'SUNDAY' },
};
