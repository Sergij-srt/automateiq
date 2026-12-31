// One machine: a message comes in as light, the board decides, the hydraulics push, the gears do the work, the drum shows the result.
import * as THREE from 'three';
import * as K from './kit.js';
const { D, TAU, P, put, merge, cyl, lathe, block, plate, gear } = K;

export const T = 2.5, LOOP = 10, SLOW = 1.2;             // machine seconds per message and per loop; the film runs 1.2 times slower
export const SIGNAL = [1., .145, .010];                   // the amber light of a message
export const SIGNALS = ['WHATSAPP', 'CALL', 'LEAD', 'ORDER'], RESULTS = ['ANSWERED', 'BOOKED', 'FOLLOWED UP', 'SYNCED'];

// Positions in millimetres, seen from above (x to the right, z towards the viewer).
const Crank = [51.5, 10], W1 = [56, -27.2], W4 = [37.5, 27.6], P2 = [15.66, 33], Drum = [.4, 40.4], W2 = [8, -48.5], W3 = [93.1, -83.6];
const R = 8, ROD = 28, AXIS = 10.5, BARREL = [-23, 3], PISTON = 35;
const ang = (a, b) => Math.atan2(-(b[1] - a[1]), b[0] - a[0]), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mesh2 = (fi, Ni, Nj, al) => al + Math.PI - Math.PI / Nj + (al - fi) * Ni / Nj;

export function pose(t) {
  const th = Math.PI + TAU * (t - 1.8) / T, pin = [Crank[0] + R * Math.cos(th), Crank[1] + R * Math.sin(th)];
  const cross = pin[0] - Math.sqrt(ROD * ROD - (pin[1] - Crank[1]) ** 2), f1 = -th;
  const w1 = mesh2(f1, 12, 48, ang(Crank, W1)), w4 = mesh2(f1, 12, 24, ang(Crank, W4)), p2 = mesh2(w4, 24, 12, ang(W4, P2)), w2 = mesh2(w1, 48, 36, ang(W1, W2)), w3 = mesh2(w1, 48, 60, ang(W1, W3));
  const g = ang(P2, Drum), ref = mesh2(mesh2(-TAU, 12, 24, ang(Crank, W4)), 24, 12, ang(W4, P2));     // driver pin meets the drum at full extension
  const beta = p2 - ref + g, n = Math.floor((beta - g + Math.PI) / TAU), e = beta - g - n * TAU, psi = Math.abs(e) < Math.PI / 4 ? Math.atan2(Math.sin(e), Math.SQRT2 - Math.cos(e)) : Math.sign(e) * Math.PI / 4;
  return { th, pin, cross, piston: cross - PISTON, f1, w1, p2, w2, w3, w4, driver: beta, geneva: g + Math.PI - (n * Math.PI / 2 + psi), n, open: ss(1.78, 1.9, ((t % T) + T) % T) * (1 - ss(3.05 - T, 3.17 - T, ((t % T) + T) % T)) + (((t % T) + T) % T < .55 ? 1 - ss(.55, .67, ((t % T) + T) % T) : 0) };
}

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
const FONT = 'Bahnschrift, "DIN Alternate", Arial';

// A rounded strap along a curve: [x, z, radius] points.
function strap(pts) {
  const n = 40, c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), false, 'catmullrom', .5), L = [], Rr = [];
  for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), d = c.getTangent(i / n), l = Math.hypot(d.x, d.z), nx = -d.z / l, nz = d.x / l; L.push([p.x + nx * p.y, p.z + nz * p.y]); Rr.push([p.x - nx * p.y, p.z - nz * p.y]); }
  const cap = (p, from, to) => { const a0 = Math.atan2(from[1] - p[1], from[0] - p[0]), out = []; let a1 = Math.atan2(to[1] - p[1], to[0] - p[0]); while (a1 > a0) a1 -= TAU; for (let i = 1; i < 16; i++) { const a = a0 + (a1 - a0) * i / 16; out.push([p[0] + p[2] * Math.cos(a), p[1] + p[2] * Math.sin(a)]); } return out; };
  const e = pts[pts.length - 1], s = pts[0];
  return K.poly([...L, ...cap(e, L[n], Rr[n]), ...Rr.reverse(), ...cap(s, Rr[n], L[0])]);
}
// Outline of one big circle joined with smaller ones around it.
function joined(c, r, sat) {
  const arcs = sat.map(([p, q]) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]), a = Math.atan2(p[1] - c[1], p[0] - c[0]), h = Math.acos((d * d + r * r - q * q) / (2 * d * r)); return { p, q, a0: a - h, a1: a + h }; }).sort((x, y) => x.a0 - y.a0), pts = [];
  arcs.forEach((s, i) => {
    const e = i ? arcs[i - 1].a1 : arcs[arcs.length - 1].a1 - TAU, n = Math.max(2, Math.round((s.a0 - e) / .07));
    for (let k = 0; k <= n; k++) { const a = e + (s.a0 - e) * k / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), k === 0 || k === n ? 1.6 : 0]); }
    const f = a => Math.atan2(c[1] + r * Math.sin(a) - s.p[1], c[0] + r * Math.cos(a) - s.p[0]), b0 = f(s.a0); let b1 = f(s.a1); while (b1 < b0) b1 += TAU; const m = Math.max(10, Math.round((b1 - b0) / .09));
    for (let k = 1; k < m; k++) { const a = b0 + (b1 - b0) * k / m; pts.push([s.p[0] + s.q * Math.cos(a), s.p[1] + s.q * Math.sin(a), 0]); }
  });
  return K.fillet(pts, 0, 4);
}

let cycle = LOOP;                                                                                   // after this time the first input gets a message again
export async function build(S) {
  const M = S.metal.bind(S), m = {
    base: M({ color: [.60, .69, .79], rough: .34, bump: .07, scale: 9, finish: 3 }),
    floor: M({ color: [.70, .73, .78], rough: .27, aniso: .7, bump: .10, scale: 4.2, finish: 5 }),
    steel: M({ color: [.78, .80, .83], rough: .25, aniso: .82, bump: .10, scale: 7, finish: 1 }),
    bright: M({ color: [.84, .86, .89], rough: .11, bump: 0 }),
    chrome: M({ color: [.88, .90, .92], rough: .05, dust: .05 }),
    brass: M({ color: [.93, .70, .40], rough: .24, aniso: .82, bump: .10, scale: 7, finish: 1 }),
    gold: M({ color: [1., .77, .42], rough: .17 }),
    dark: M({ color: [.17, .19, .22], rough: .30, aniso: .7, bump: .08, scale: 7, finish: 1 }),
    slate: M({ color: [.20, .27, .35], rough: .34, bump: .22, scale: 10, finish: 3 }),
    blue: M({ color: [.07, .16, .50], rough: .15 }),
    stripe: M({ color: [.80, .82, .85], rough: .20, aniso: .85, bump: .30, scale: 3.6, finish: 4, dir: [1, 0, -.45] }),
    ruby: M({ color: [.78, .05, .20], metal: 0, rough: .05, emit: [.16, .008, .035] }),
    rubber: M({ color: [.03, .032, .036], metal: 0, rough: .42 }),
    epoxy: M({ color: [.030, .033, .038], metal: 0, rough: .46, bump: .16, scale: 16, finish: 3 }),
    plastic: M({ color: [.045, .05, .058], metal: 0, rough: .30 }),
    copper: M({ color: [.96, .50, .30], rough: .17 }),
    tin: M({ color: [.80, .81, .83], rough: .19 }),
    ceramic: M({ color: [.56, .44, .33], metal: 0, rough: .38 }),
    fibre: null,
  };
  const bag = {}, A = (k, ...g) => (bag[k] ||= []).push(...g); let tri = 0, count = 0;
  const flush = (b, parent) => { for (const k in b) { const g = merge(b[k]), x = new THREE.Mesh(g, typeof k === 'string' && m[k] || k); x.frustumCulled = false; parent.add(x); tri += K.triangles(g); count++; } };
  const group = () => { const o = new THREE.Group(), b = {}; S.scene.add(o); return { o, add(k, ...g) { (b[k] ||= []).push(...g); return this; }, done() { flush(b, o); return o; } }; };
  const one = (g, mt, parent = S.scene) => { const x = new THREE.Mesh(g, mt); x.frustumCulled = false; parent.add(x); tri += K.triangles(g); count++; return x; };
  const screw = (x, y, z, r = 2.2, h = 1.4, turn = 0) => A('blue', put(K.slotScrew(r, h), { p: [x, y, z], r: [0, turn, 0] }));

  // Base: a blasted plate with a pocket for the wheels and a spotted floor below.
  const top = K.poly(K.fillet([[-130, -150], [165, -150], [165, 70], [-130, 70]], 6, 6));
  top.holes.push(new THREE.Path(joined(W1, 33.6, [[Crank, 10.8], [W2, 26], [W3, 41]]).map(p => P(...p)).reverse()));
  A('base', put(plate(top, 3.2, { b: .55, seg: 4 }), { p: [0, -3.2, 0] }));
  A('floor', put(block(300, 5, 226, { r: 4, b: .3 }), { p: [18, -8.4, -41] }));

  // Wheels
  const w1 = group().add('brass', gear(48, 1.25, 4, { bore: 2.6, spokes: 6, spokeW: 4.6, hub: 10, rim: 4.4 })).add('steel', put(lathe([[0, 0, 0], [6.4, 0], [6.4, .9, .3], [4.2, 1.5, .4], [4.2, 2.6], [1.5, 2.8, .3], [1.5, 4.6, .3], [0, 4.6, 0]]), { p: [0, 3.8, 0] }));
  for (let i = 0; i < 6; i++) w1.add('blue', put(K.slotScrew(1.15, .8), { p: [8 * Math.cos((i + .5) * TAU / 6), 3.9, 8 * Math.sin((i + .5) * TAU / 6)], r: [0, -(i + .5) * 60 + 35, 0] }));
  w1.done();
  const w2 = group().add('steel', gear(36, 1.25, 4, { bore: 2.4, holes: 6, holeR: 4.6, holeAt: .62 }), put(lathe([[0, 0, 0], [5, 0], [5, 1.2, .5], [1.4, 1.6, .3], [1.4, 4, .3], [0, 4, 0]]), { p: [0, 3.9, 0] })).done();
  const w3 = group().add('brass', gear(60, 1.25, 4, { bore: 3, spokes: 5, spokeW: 5, hub: 9, rim: 4.5 })).add('steel', put(cyl(5, 6), { p: [0, 1, 0] })).done();
  const w4 = group().add('brass', gear(24, 1.25, 2.7, { bore: 2, holes: 5, holeR: 2.7, holeAt: .58, b: .2 })).add('steel', put(lathe([[0, 0, 0], [4.2, 0], [4.2, .8, .3], [2.8, 1.2, .3], [0, 1.2, 0]]), { p: [0, 2.6, 0] })).add('blue', put(K.slotScrew(1.9, 1), { p: [0, 3.7, 0], r: [0, 20, 0] })).done();
  A('steel', put(cyl(5, .6, { hole: 2 }), { p: [W4[0], 0, W4[1]] }), put(cyl(4.4, .5, { hole: 1.8 }), { p: [P2[0], 0, P2[1]] }));
  const pinion = h => [gear(12, 1.25, h, { bore: 0, b: .16 })];
  const crank = group().add('steel', ...pinion(4.6), put(cyl(3.2, 9), {}));
  { // crank disc with a counterweight cut
    const pts = []; for (let i = 0; i < 90; i++) { const a = i * TAU / 90, side = Math.cos(a); pts.push([(side > -.2 ? 1 : 1) * 13 * Math.cos(a), 13 * Math.sin(a)]); }
    const s = K.poly(pts); K.hole(s, -6.4, 4.6, 2.3); K.hole(s, -6.4, -4.6, 2.3); K.hole(s, -8.6, 0, 1.5);
    crank.add('bright', put(plate(s, 3, { b: .5, seg: 4 }), { p: [0, 5.2, 0] })).add('steel', put(lathe([[0, 0, 0], [4.6, 0], [4.6, .8, .3], [2.4, 1.2, .3], [0, 1.2, 0]]), { p: [0, 8.1, 0] })).add('blue', put(K.slotScrew(1.7, .9), { p: [0, 9.2, 0] }));
    crank.add('chrome', put(cyl(1.9, 7.2, { b: .25 }), { p: [R, 7.6, 0] })).add('gold', put(K.nut(4.4, 1.5, 1.6), { p: [R, 13.2, 0] }));
  } crank.done();
  const p2 = group().add('steel', ...pinion(3.4), put(cyl(2.1, 19.5, { b: .3 }), {})).done();

  // Connecting rod: I-section with two bushed eyes
  const rod = group(); {
    const s = K.poly(K.fillet([...Array.from({ length: 21 }, (_, i) => { const a = (28 + i * (304 / 20)) * D; return [ROD + 4.5 * -Math.cos(a) * -1 * -1, 4.5 * Math.sin(a)]; })], 0));
    const eye = (x, r) => plate(K.hole(K.disc(r), 0, 0, r * .52), 3, { b: .35, curve: 30 });
    rod.add('bright', put(eye(0, 4.6), {}), put(eye(0, 4.6), { p: [ROD, 0, 0] }), put(block(ROD - 7.4, 1.9, 4.6, { r: .3, b: .2 }), { p: [ROD / 2, .55, 0] }), put(block(ROD - 7.6, 3, 1.1, { r: .2, b: .25 }), { p: [ROD / 2, 0, 1.9] }), put(block(ROD - 7.6, 3, 1.1, { r: .2, b: .25 }), { p: [ROD / 2, 0, -1.9] }));
    for (const x of [0, ROD]) rod.add('gold', put(cyl(2.36, 3.3, { hole: 1.92, b: .12 }), { p: [x, -.15, 0] }));
  } rod.done();

  // Cylinder: two end caps, tie rods, a glass barrel full of oil
  const capBlock = put(block(17, 7, 17, { r: 2.2, b: .55, seg: 4 }), { r: [0, 0, 90] });         // axis along x
  for (const x of [BARREL[0], BARREL[1] + 7]) A('slate', put(capBlock, { p: [x, AXIS, Crank[1]] }));
  for (const [y, z] of [[6.4, 6.4], [6.4, -6.4], [-6.4, 6.4], [-6.4, -6.4]]) {
    A('chrome', put(cyl(.95, 44, { b: .2, seg: 32 }), { p: [13.4, AXIS + y, Crank[1] + z], r: [0, 0, 90] }));
    for (const x of [-30.05, 11.75]) A('gold', put(K.nut(3.5, 1.7, 0), { p: [x === 11.75 ? 11.7 : -30, AXIS + y, Crank[1] + z], r: [0, 0, 90] }));
  }
  for (const x of BARREL) A('rubber', put(K.ring(6.95, .5, 64, 14), { p: [x + (x < 0 ? .35 : -.35), AXIS, Crank[1]], r: [0, 0, 90] }));
  A('brass', put(lathe([[2.5, 0, 0], [5, 0], [5, 2.2, .4], [3.6, 3.2, .3], [2.5, 3.2, 0]]), { p: [10, AXIS, Crank[1]], r: [0, 0, -90] }));
  for (const x of [-26.5, 6.5]) A('slate', put(block(11, 2.4, 22, { r: 2, b: .4 }), { p: [x, 0, Crank[1]] }), put(block(7, 3, 9), { p: [x, 1, Crank[1]] })), [-8.6, 8.6].forEach(z => screw(x, 2.3, Crank[1] + z, 1.7, 1.1, x * 9 + z * 7));
  const piston = group().add('chrome', put(cyl(2.35, PISTON - 3, { b: .3, seg: 72 }), { p: [PISTON - 2, 0, 0], r: [0, 0, 90] }))
    .add('steel', put(lathe([[0, 0, 0], [6.1, 0], [6.1, .9, .1], [5.5, 1, .1], [5.5, 1.9, .1], [6.1, 2, .1], [6.1, 3, .1], [5.5, 3.1, .1], [5.5, 4, .1], [6.1, 4.1, .1], [6.1, 5], [0, 5, 0]]), { p: [2.5, 0, 0], r: [0, 0, 90] }))
    .add('rubber', put(K.ring(5.75, .55, 72, 14), { p: [1.05, 0, 0], r: [0, 0, 90] }), put(K.ring(5.75, .55, 72, 14), { p: [-1.05, 0, 0], r: [0, 0, 90] }))
    .add('bright', put(block(8.4, 9.2, 7.4, { r: 2.2, b: .5 }), { p: [PISTON - 1.2, -6.3, 0] }), put(block(8.4, 2.2, 7.4, { r: 2.6, b: .45 }), { p: [PISTON - .2, 2.1, 0] }))
    .add('gold', put(K.nut(4.2, 1.4, 0), { p: [PISTON, 4.2, 0] })).done();

  // Valve block with the solenoid, the fittings and the gauge
  const V = [-20, -16];
  A('slate', put(block(34, 12, 17, { r: 1.6, b: .6, seg: 4 }), { p: [V[0], 0, V[1]] }));
  for (const x of [-34.4, -5.6]) for (const z of [-22, -10]) A('steel', put(K.capScrew(1.7, 1.7), { p: [x, 11.9, z] }));
  const sx = -28.5, sz = -16;
  A('steel', put(lathe([[0, 0, 0], [8.4, 0], [8.4, 1.6, .4], [7.4, 2, .2], [0, 2, 0]]), { p: [sx, 11.9, sz] }));
  A('plastic', put(cyl(8, 1.5, { b: .3, seg: 72 }), { p: [sx, 13.9, sz] }), put(cyl(8, 1.5, { b: .3, seg: 72 }), { p: [sx, 28.4, sz] }));
  A('copper', put(K.coil(6.7, .78, 16.6, .385, 44, 10), { p: [sx, 15.6, sz] })); A('plastic', put(cyl(6.3, 13, { b: 0 }), { p: [sx, 15.4, sz] }));
  A('steel', put(lathe([[2.7, 0, 0], [6.4, 0], [6.4, 1.2, .3], [4.4, 1.8, .3], [4.4, 3.2, .4], [2.7, 3.2, 0]]), { p: [sx, 29.8, sz] }));
  const coilLamp = one(put(K.ring(5.5, .8, 90, 16), { p: [sx, 31.3, sz] }), M({ color: [.20, .09, .03], metal: 0, rough: .18, emit: [0, 0, 0] }));
  const plunger = group().add('chrome', put(cyl(2.4, 9, { b: .5 }), { p: [0, 0, 0] })).add('steel', put(K.coil(3.35, 1.05, 4.4, .3, 40, 10), { p: [0, 4.2, 0] }), put(lathe([[0, 0, 0], [4.2, 0], [4.2, 1.2, .35], [0, 1.2, 0]]), { p: [0, 9, 0] })).done();
  const fitting = (p, r) => { A('brass', put(K.nut(6.2, 2.6, 0), { p, r }), put(merge([put(lathe([[1.9, 0, 0], [3, 0], [3, 1.4, .3], [2.6, 2.6, .3], [1.9, 2.6, 0]]), { p: [0, 2.6, 0] })]), K.mat({ p, r }))); };
  const F = [[-14.6, 11.9, -12], [-8.4, 11.9, -12]], C = [[-26.5, 18.9, 10], [6.5, 18.9, 10]];
  [...F, ...C].forEach(p => fitting(p, [0, 12, 0]));

  // Hoses: clear walls, amber oil and drifting bubbles
  const hose = [K.curve([[F[0][0], 15, F[0][2]], [F[0][0] - .4, 22, F[0][2] + 1], [-17.4, 30, -3], [-23.4, 31, 6.4], [-26.4, 27, 9.8], [C[0][0], 22, C[0][2]]]), K.curve([[F[1][0], 15, F[1][2]], [F[1][0] + .4, 21, F[1][2] + 1.2], [-4.4, 27, -4.6], [2.6, 28.4, 5.6], [6.2, 25.6, 9.4], [C[1][0], 22, C[1][2]]])];
  const oil = { tint: [.012, .15, .85], r: 1.5, bend: .9, glow: .10, color: [1., .46, .08] };
  const glass = (g, o, order) => { const x = one(g, S.clear(o), S.glass); x.renderOrder = order; return x; };
  hose.forEach((c, i) => { glass(K.tube(c, 1.5, 150, 24), i ? { ...oil, tint: [.010, .10, .50] } : oil, 2); glass(K.tube(c, 2.25, 150, 28), { shell: 1, tint: [.8, .9, 1.] }, 4); });
  const bubbles = hose.map((c, i) => Array.from({ length: 9 }, (_, k) => { const r = .28 + .32 * ((k * .618 + i * .3) % 1), x = glass(K.ball(r, 18), { tint: [.02, .10, .45], r, bend: -1.6, glow: .10, color: [1., .72, .36] }, 3); x.userData = { c, s: (k + .5) / 9 + .02 * Math.sin(k * 7), o: [(Math.sin(k * 5.1) * .7), Math.cos(k * 3.7) * .7], d: i ? -1 : 1 }; return x; })).flat();
  const chamber = put(cyl(6.25, 1, { b: 0, seg: 90 }), { r: [0, 0, -90] });                       // unit length along x
  const oilA = glass(chamber, { ...oil, tint: [.004, .066, .34], r: 6.2, bend: .85 }, 1), oilB = glass(chamber, { tint: [.003, .024, .110], r: 6.2, bend: .85, glow: .04, color: [1, .6, .25] }, 1);
  const shell = glass(put(cyl(7.5, 26, { b: 0, seg: 110 }), { p: [BARREL[0], AXIS, Crank[1]], r: [0, 0, -90] }), { shell: 1.1, tint: [.75, .88, 1.] }, 5); shell.renderOrder = 5;

  // Pressure gauge: the scale says what the workflow does when something fails
  const dial = canvas(1024, 1024, (x, w) => {
    x.translate(w / 2, w / 2); x.fillStyle = '#eef1f1'; x.beginPath(); x.arc(0, 0, w / 2, 0, TAU); x.fill();
    const a = v => (-220 + v * 260) * D, arc = (v0, v1, c, r, l) => { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.arc(0, 0, r, a(v0), a(v1)); x.stroke(); };
    arc(0, .56, '#3f8f7b', 392, 26); arc(.575, .80, '#e79a2c', 392, 26); arc(.815, 1, '#c8453c', 392, 26);
    for (let i = 0; i <= 50; i++) { const v = i / 50, b = i % 5 === 0; x.strokeStyle = '#1b2732'; x.lineWidth = b ? 7 : 3; x.beginPath(); x.moveTo(Math.cos(a(v)) * 366, Math.sin(a(v)) * 366); x.lineTo(Math.cos(a(v)) * (b ? 318 : 340), Math.sin(a(v)) * (b ? 318 : 340)); x.stroke(); }
    x.fillStyle = '#1b2732'; x.textAlign = 'center'; x.textBaseline = 'middle'; const put = (s, v, r, px) => { x.font = `600 ${px}px ${FONT}`; x.fillText(s, Math.cos(a(v)) * r, Math.sin(a(v)) * r); };
    put('OK', .13, 222, 78); put('RETRY', .745, 218, 60); put('ALERT', .94, 222, 56); x.font = `600 50px ${FONT}`; x.fillText('ERRORS', 0, 196); x.font = `400 38px ${FONT}`; x.fillText('AutomateIQ', 0, 260);
  });
  const Gq = K.mat({ p: [-7, 35, -22.4], r: [68, 9, 0] }), G = (k, g) => A(k, put(g, Gq));
  A('brass', put(K.nut(5.4, 3, 0), { p: [-7, 11.9, -20.6] }), put(cyl(1.7, 16), { p: [-7, 14, -20.6] }));
  G('bright', lathe([[0, 0, 0], [10.8, 0], [12.2, 1.2], [12.2, 6.4, .4], [12.6, 6.8, .3], [12.6, 8.6, .5], [11.2, 8.6, .4], [11, 7.2, .1], [10.9, 5.4, 0]], 128));
  const face = one(put(put(cyl(11, .3, { b: 0, seg: 96 }), { p: [0, 5, 0] }), Gq), M({ color: [.8, .82, .82], metal: 0, rough: .4, finish: 6, ink: [-1, 0, 0], map: dial, mapT: [.5, .5, 1, 1] }));
  { // flat uv for the dial
    const g = face.geometry, a = K.put(put(cyl(11, .3, { b: 0, seg: 96 }), { p: [0, 5, 0] }), {}), p = a.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / 22 + .5; uv[i * 2 + 1] = .5 - p.getZ(i) / 22; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); face.material.uniforms.uMapT.value.set(0, 0, 0, 0);
  }
  const needle = new THREE.Group(); needle.applyMatrix4(Gq); S.scene.add(needle); const hand = new THREE.Group(); hand.position.y = 5.75; needle.add(hand);
  one(plate(K.poly([[-2.6, -.55], [7.9, -.16], [8.3, 0], [7.9, .16], [-2.6, .55]]), .3, { b: .06 }), M({ color: [.75, .16, .10], metal: 0, rough: .3 }), hand); one(put(cyl(1.1, .9, { b: .25 }), {}), m.steel, hand);
  const lens = glass(put(put(cyl(11.1, .5, { b: 0, seg: 96 }), { p: [0, 7.4, 0] }), Gq), { shell: .25, tint: [.8, .9, 1] }, 6);

  // Bridges over the wheels, striped like a watch movement
  const bridge = (pts, y, jewel, screws) => {
    A('stripe', put(plate(strap(pts), 3, { b: .5, seg: 4 }), { p: [0, y, 0] }));
    const j = jewel; A('gold', put(cyl(3.4, 3.3, { hole: 2.3, b: .18 }), { p: [j[0], y - .1, j[1]] })); A('ruby', put(lathe([[.9, 0, 0], [2.3, 0, 0], [2.3, 3.05, .1], [1.7, 3.1, .3], [1.0, 2.6, .2], [.9, 0, 0]], 64), { p: [j[0], y, j[1]] })); A('chrome', put(cyl(.92, 3.05, { b: .3 }), { p: [j[0], y, j[1]] }));
    screws.forEach(([x, z], i) => { screw(x, y + 2.5, z, 2.2, 1.2, 25 + i * 70); A('steel', put(cyl(4.4, y), { p: [x, 0, z] })); });
  };
  bridge([[34, -78, 5.4], [36, -62, 5], [44, -42, 5], [W1[0], W1[1], 6.4]], 5.6, W1, [[34, -78]]);
  bridge([[-28, -60, 5], [-14, -58, 4.6], [-2, -52, 4.6], [W2[0], W2[1], 5.6]], 5.6, W2, [[-28, -60]]);

  // Geneva drive: turns steady rotation into one step per message
  const Cd = Math.hypot(Drum[0] - P2[0], Drum[1] - P2[1]), a0 = Cd / Math.SQRT2, ray = (d, rad, ro) => { const s = Cd * Math.sin(d); return Math.abs(s) < rad && Math.cos(d) > 0 ? Math.min(ro, Cd * Math.cos(d) - Math.sqrt(rad * rad - s * s)) : ro; };
  const gp = []; for (let k = 0; k < 4; k++) { const c = k * 90 * D, w = 1.62, ro = 12, edge = Math.asin(w / ro), rot = (x, y, r) => gp.push([x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c), r]); rot(3.6, -w, 0); for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 - i * Math.PI / 8; rot(3.6 + w * Math.cos(a), w * Math.sin(a), 0); } rot(3.6, w, 0); rot(ro * Math.cos(edge), w, .3); for (let i = 1; i <= 30; i++) { const a = edge + .02 + (90 * D - 2 * edge - .04) * (i - .5) / 30, r = ray(a - 45 * D, 8.2, ro); rot(r * Math.cos(a), r * Math.sin(a), 0); } const e = 90 * D - edge; rot(ro * Math.cos(e), ro * Math.sin(e), .3); }
  const gen = group().add('brass', put(plate(K.poly(K.fillet(gp, 0, 3)), 2.6, { b: .3 }), { p: [0, 18.6, 0] })).add('steel', put(lathe([[0, 0, 0], [3, 0], [3, 1, .3], [1.6, 1.5, .3], [0, 1.5, 0]]), { p: [0, 21.1, 0] })).add('blue', put(K.slotScrew(1.3, .7), { p: [0, 22.4, 0] })).done();
  const drv = group(); { const lp = []; for (let i = 0; i < 80; i++) { const a = i * TAU / 80, d = Math.atan2(Math.sin(a), Math.cos(a)), r = ray(d, 12.5, 7.9); lp.push([r * Math.cos(a), r * Math.sin(a)]); }
    drv.add('steel', put(plate(K.poly(lp), 2.6, { b: .3 }), { p: [0, 18.6, 0] })).add('bright', put(plate(strap([[0, 0, 4.4], [a0 * .5, 0, 3], [a0, 0, 2.5]]), 1.6, { b: .3 }), { p: [0, 21.6, 0] })).add('chrome', put(cyl(1.5, 4.4, { b: .3 }), { p: [a0, 18, 0] })).add('blue', put(K.slotScrew(1.7, .9), { p: [0, 23.1, 0] })); } drv.done();

  // Result drum
  const print = canvas(4096, 580, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#14304a'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [...RESULTS].reverse().forEach((s, i) => { const c = (i + .5) * w / 4, two = s.split(' '); x.font = `600 ${s.length > 8 ? 168 : s.length > 6 ? 178 : 218}px ${FONT}`; if (two.length > 1) { x.fillText(two[0], c, h / 2 - 82); x.fillText(two[1], c, h / 2 + 92); } else x.fillText(s, c, h / 2 + 6); x.fillRect(i * w / 4 - 3, 60, 6, h - 120); });
    for (let i = 0; i < 160; i++) { x.fillRect(i * w / 160, h - 26, 4, i % 10 ? 14 : 26); } });
  const drum = group().add('bright', put(cyl(14, 1.6, { b: .35, seg: 120 }), { p: [0, 4.6, 0] }), put(cyl(14, 1.6, { b: .35, seg: 120 }), { p: [0, 16.4, 0] })).add('steel', put(cyl(2.4, 19), { p: [0, 0, 0] })); drum.done();
  { const g = new THREE.CylinderGeometry(13.5, 13.5, 10.4, 160, 1, true); g.translate(0, 11.3, 0); one(K.fin(g, 60), M({ color: [.84, .86, .86], metal: 0, rough: .2, finish: 6, ink: [.02, .055, .10], map: print, bump: 0, scale: 10 }), drum.o); }
  const foot = one(put(block(16, 4.4, 16, { r: 3, b: .5 }), { p: [Drum[0], 0, Drum[1]] }), m.slate);

  const index = group().add('slate', put(block(4.6, 3, 5.4, { r: .8, b: .3 }), { p: [18.4, 0, 0] })).add('gold', put(lathe([[0, 0, 0], [1.75, 0], [1.75, 1.1, .25], [1.25, 1.5, .15], [0, 1.5, 0]], 48), { p: [18.2, 2.9, 0] })).done();
  const pip = one(put(K.ball(1.2, 32), { p: [18.2, 4.5, 0] }), M({ color: [.26, .10, .03], metal: 0, rough: .07, emit: [0, 0, 0] }), index);
  await board(S, { A, m, M, one, glass, group, canvas, screw });

  // Name plate, corner screws, dowels
  const name = canvas(2048, 520, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#000'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.font = `600 250px ${FONT}`; x.fillText('AutomateIQ', w / 2, 200); x.font = `600 112px ${FONT}`; x.letterSpacing = '12px'; x.fillText('Dubno, Ukraine', w / 2, 402); });
  const tag = one(put(block(38, 1, 9.65, { r: 1, b: .2 }), { p: [92, 0, 46] }), M({ color: [.78, .80, .83], rough: .26, finish: 6, ink: [.03, .045, .07], map: name, mapT: [.5, .5, 1 / 38, -1 / 9.65], bump: .02 })); one(merge([put(K.slotScrew(1.4, .9), { p: [71.2, .2, 46], r: [0, 40, 0] }), put(K.slotScrew(1.4, .9), { p: [112.8, .2, 46], r: [0, 100, 0] })]), m.blue, tag);
  for (const [x, z] of [[-122, 62], [157, 62], [118, -34], [126, 20], [-44, -46], [52, 58]]) A('steel', put(K.capScrew(3.4, 3.2), { p: [x, 0, z] })), A('steel', put(cyl(4.6, .6, { hole: 2.8 }), { p: [x, 0, z] }));
  for (const [x, z] of [[140, 40], [112, -6], [-52, -34], [70, 26]]) A('chrome', put(cyl(1.6, 1.6, { b: .4 }), { p: [x, 0, z] }));
  flush(bag, S.scene);

  const front = 0;                                                             // direction the label faces, set per shot
  const animate = (time, o = {}) => {
    const t = time / SLOW; tag.visible = !o.noTag; for (const x of [drum.o, gen, drv.o, p2, w4, index, foot]) x.visible = !o.noDrum;
    const p = pose(t), set = (g, x, y, z, r) => { g.position.set(x, y, z); g.rotation.y = r; };
    set(crank.o, Crank[0], -1.2, Crank[1], p.f1); set(w1.o, W1[0], -1, W1[1], p.w1); set(p2, P2[0], .3, P2[1], p.p2); set(w4, W4[0], .5, W4[1], p.w4); set(w2, W2[0], -1, W2[1], p.w2); set(w3, W3[0], -1, W3[1], p.w3);
    set(drv.o, P2[0], 0, P2[1], p.driver); set(gen, Drum[0], 0, Drum[1], p.geneva);
    const rest = ang(P2, Drum) + Math.PI - Math.PI / 4, off = (o.front ?? 0) * D - rest - Math.PI / 4;        // one label faces the chosen direction while the drum rests
    set(drum.o, Drum[0], 0, Drum[1], p.geneva + off + (o.label ?? 1) * Math.PI / 2);
    index.position.set(Drum[0], 0, Drum[1]); index.rotation.y = (o.front ?? 0) * D;
    { const u = ((t % T) + T) % T, done = ss(.72, .86, u) * (1 - ss(1.5, 2.2, u)), f = (o.front ?? 0) * D; coilLamp.material.uniforms.uEmit.value.set(...SIGNAL).multiplyScalar(.05 + 4.2 * p.open); S.lamp(4, [sx + 3, 34.4, sz + 5], [1., .34, .05], 60 * p.open, 3); pip.material.uniforms.uEmit.value.set(...SIGNAL).multiplyScalar(.1 + 4.4 * done); S.lamp(5, [Drum[0] + 19.4 * Math.cos(f), 7, Drum[1] - 19.4 * Math.sin(f)], [1., .34, .05], 60 * done, 1.4); }
    piston.position.set(p.piston, AXIS, Crank[1]); rod.o.position.set(p.cross, 9, Crank[1]); rod.o.rotation.y = -Math.atan2(p.pin[1] - Crank[1], p.pin[0] - p.cross);
    const L = p.piston - 2.5 - BARREL[0], Rr = BARREL[1] - p.piston - 2.5; oilA.position.set(BARREL[0], AXIS, Crank[1]); oilA.scale.x = Math.max(L, .01); oilB.position.set(p.piston + 2.5, AXIS, Crank[1]); oilB.scale.x = Math.max(Rr, .01);
    plunger.position.set(sx, 26.6 + 2.2 * p.open, sz); plunger.updateMatrixWorld();
    const flow = (p.piston + 11.5) / 16;
    for (const b of bubbles) { const u = b.userData, s = u.s + flow * .22 * u.d, k = ((s % 1) + 1) % 1, c = u.c.getPointAt(k), e = Math.min(1, k * 12, (1 - k) * 12); b.position.set(c.x + u.o[0] * .5, c.y + .35, c.z + u.o[1] * .5); b.scale.setScalar(Math.max(.01, e)); }
    const pr = o.pressure ? o.pressure(time) : .36 + .10 * Math.cos(p.th) + .015 * Math.sin(p.th * 3); hand.rotation.y = -(-220 + pr * 260) * D;
    cycle = o.cycle || LOOP; for (const f of S.ticks || []) f(t, p);
  };
  return { animate, get triangles() { return tri; }, get meshes() { return count; }, S, one, glass, M, m };
}

// The board: four inputs, one agent, one output.
async function board(S, { A, M, one, glass, canvas }) {
  S.ticks = []; const X = u => -92 + u, Z = v => -13 + v, Y = 4.6, w = 52, h = 42, vin = [9, 17, 25, 33], amber = SIGNAL, cast = [1., .34, .05];
  const chip = [27, 21], pins = 20, pitch = .62, pin = k => (k - (pins - 1) / 2) * pitch;
  // copper: [points, width]
  const nets = [], via = [], pads = [], inPath = [], N = (p, wd = .3) => nets.push([p, wd]);
  vin.forEach((v, j) => { const y = chip[1] + pin(4 + j * 3.6 | 0), d = Math.abs(v - y), x1 = 17.2 - d - (j === 1 || j === 2 ? .8 : 0); inPath.push([[8.6, v], [x1, v], [x1 + d, y], [19, y]]); });
  const outPath = [[35, 21], [37.4, 21], [39.2, 22.8], [41.6, 22.8]], outB = [[45.2, 21], [47.4, 21]];
  for (let k = 0; k < pins; k++) {                                                                 // fan out the other pins
    const x = chip[0] + pin(k), s = k - (pins - 1) / 2;
    const up = 2.2 + (Math.abs(s) % 3) * 1.15 + (k % 2) * .9, dx = s * .42; N([[x, chip[1] - 8], [x, chip[1] - 8 - up], [x + dx, chip[1] - 8 - up - Math.abs(dx)], [x + dx, 6.6 + (k % 4) * .8]], .22); via.push([x + dx, 6.4 + (k % 4) * .8]);
    N([[x, chip[1] + 8], [x, chip[1] + 8 + up], [x - dx * -.9, chip[1] + 8 + up + Math.abs(dx) * .9], [x + dx * .9, 36.4 - (k % 3) * .9]], .22); via.push([x + dx * .9, 36.6 - (k % 3) * .9]);
    if (k < 3 || k > 16) { const y = chip[1] + pin(k); N([[19, y], [17.6, y], [16.2, y + Math.sign(s) * 1.4], [16.2, y + Math.sign(s) * 3]], .22); via.push([16.2, y + Math.sign(s) * 3.1]); }
    if (Math.abs(s) > 2) { const y = chip[1] + pin(k); N([[35, y], [36.4 + (k % 3) * .5, y], [37.6 + (k % 3) * .5, y + Math.sign(s) * 1.2], [37.6 + (k % 3) * .5, y + Math.sign(s) * (2 + k % 4)]], .22); via.push([37.6 + (k % 3) * .5, y + Math.sign(s) * (2.1 + k % 4)]); }
  }
  const px = 72, tex = canvas(w * px, h * px, x => {
    x.scale(px, px); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineCap = 'round'; x.lineJoin = 'round';
    x.fillStyle = 'rgb(0,0,150)'; x.beginPath(); x.roundRect(.8, .8, w - 1.6, h - 1.6, 1); x.fill();
    const line = (p, wd, c) => { x.strokeStyle = c; x.lineWidth = wd; x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); };
    const all = [...nets, ...inPath.map(p => [p, .62]), [outPath, .8], [outB, .8]];
    all.forEach(([p, wd]) => line(p, wd + .52, '#000')); via.forEach(([a, b]) => { x.fillStyle = '#000'; x.beginPath(); x.arc(a, b, .62, 0, TAU); x.fill(); });
    all.forEach(([p, wd]) => line(p, wd, 'rgb(0,0,255)'));
    const dot = (a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
    const thermal = []; for (let i = 0; i < 90; i++) { const a = 1.6 + (i * 7.31) % 49, b = 1.6 + (i * 4.77) % 39; if (Math.hypot(a - chip[0], b - chip[1]) > 11) thermal.push([a, b]); }
    [...via, ...thermal].forEach(([a, b]) => { dot(a, b, .38, 'rgb(0,255,255)'); dot(a, b, .17, '#000'); });
    x.fillStyle = 'rgb(0,255,255)'; for (let k = 0; k < pins; k++) { const o = pin(k); x.fillRect(chip[0] + o - .19, chip[1] - 9.1, .38, 1.7); x.fillRect(chip[0] + o - .19, chip[1] + 7.4, .38, 1.7); x.fillRect(chip[0] - 9.1, chip[1] + o - .19, 1.7, .38); x.fillRect(chip[0] + 7.4, chip[1] + o - .19, 1.7, .38); }
    for (const [a, b] of [[2.6, 2.6], [w - 2.6, 2.6], [2.6, h - 2.6], [w - 2.6, h - 2.6]]) { dot(a, b, 2.1, 'rgb(0,255,255)'); }
    pads.forEach(r => x.fillRect(...r));
    x.globalCompositeOperation = 'lighter'; x.fillStyle = '#f00'; x.strokeStyle = '#f00'; const text = (s, a, b, z, al = 'left', wt = 600) => { x.font = `${wt} ${z}px ${FONT}`; x.textAlign = al; x.textBaseline = 'middle'; x.globalCompositeOperation = 'source-over'; x.fillText(s, a, b); };
    x.globalCompositeOperation = 'source-over'; x.lineWidth = .16; x.strokeRect(chip[0] - 9.9, chip[1] - 9.9, 19.8, 19.8); dot(chip[0] - 9.2, chip[1] - 9.2, .32, '#f00');
    SIGNALS.forEach((s, j) => text('IN ' + (j + 1), 10.2, vin[j] - 1.5, 1.2)); text('OUT', 45.4, 26.2, 1.4); text('AutomateIQ', 27, 40.2, 1.7, 'center'); text('U1', 37.2, 10.2, 1.3);
    x.lineWidth = .14; x.beginPath(); x.arc(44, 8.4, 6.1, 0, TAU); x.stroke();
  });
  const pcbM = M({ color: [.010, .050, .066], metal: 0, rough: .19, finish: 7, map: tex, mapT: [.5, .5, 1 / w, -1 / h], dust: .06 });
  one(put(block(w, 1.6, h, { r: 1.6, b: .12, holes: [[-23.4, -18.4, 1.25], [23.4, -18.4, 1.25], [-23.4, 18.4, 1.25], [23.4, 18.4, 1.25]] }), { p: [-66, Y - 1.6, 8] }), pcbM);
  for (const [u, v] of [[2.6, 2.6], [w - 2.6, 2.6], [2.6, h - 2.6], [w - 2.6, h - 2.6]]) A('gold', put(K.nut(4.4, 3, 0), { p: [X(u), 0, Z(v)] })), A('steel', put(K.capScrew(1.8, 1.6), { p: [X(u), Y, Z(v)] }));

  // The agent chip
  const mark = canvas(1400, 1400, (x, W) => { x.clearRect(0, 0, W, W); x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 250px ${FONT}`; x.fillText('AI AGENT', W / 2, 590); x.font = `400 104px ${FONT}`; x.fillText('reads · decides · acts', W / 2, 800); x.font = `400 84px ${FONT}`; x.fillText('AutomateIQ', W / 2, 1130); x.beginPath(); x.arc(190, 190, 48, 0, TAU); x.fill(); x.lineWidth = 10; x.strokeStyle = '#000'; x.strokeRect(96, 96, W - 192, W - 192); });
  one(put(block(14.6, 2, 14.6, { r: .5, b: .28 }), { p: [X(chip[0]), Y + .35, Z(chip[1])] }), M({ color: [.024, .027, .032], metal: 0, rough: .40, finish: 6, ink: [.52, .56, .58], map: mark, mapT: [.5, .5, 1 / 14.6, -1 / 14.6], bump: .10, scale: 15 }));
  const leg = put(plate(K.poly(K.fillet([[0, 1.0], [.55, 1.0], [.95, .12], [1.75, .12], [1.75, 0], [.82, 0], [.42, .82], [0, .82]], .07, 3)), .26, { b: .03, seg: 2 }), { r: [90, 0, 0], p: [0, 0, 0] });
  for (let k = 0; k < pins; k++) for (let s = 0; s < 4; s++) { const o = pin(k), M4 = new THREE.Matrix4().makeTranslation(X(chip[0]), Y + .02, Z(chip[1])).multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(7.2, 0, o + .13)); A('tin', put(put(leg, { s: [1, -1, 1] }), M4)); }

  // Live signals: glass fibres into the board, then copper tracks
  const glow = o => M({ color: [1., .74, .40], rough: .25, finish: 8, emit: amber.map(v => v * 4.2), ...o });
  const lamp = [];
  vin.forEach((v, j) => {
    const c = K.curve([[X(-64), 34 - j * 3, Z(v) + 30 - j * 5], [X(-40), 26 - j * 2, Z(v) + 17 - j * 3], [X(-18), 11.6, Z(v) + 4], [X(-6), 8.2, Z(v) + .4], [X(3), 8, Z(v)]]), len = c.getLength();
    const core = one(K.tube(c, .98, 220, 18), glow({ color: [.035, .10, .15], metal: 0, rough: .10, pulse: [-20, 17, 1, len], emit: amber.map(v => v * 5) })); glass(K.tube(c, 1.42, 220, 24), { shell: .35, tint: [.5, .75, 1] }, 3);
    const tr = one(put(K.track(inPath[j].map(q => [X(q[0]), Z(q[1])]), .62, .10, Y), {}), glow({ color: [.07, .22, .22], rough: .3, pulse: [-20, 9, 1, 1] }));
    A('gold', put(lathe([[1.5, 0, 0], [2.4, 0], [2.4, 2.6, .3], [2.0, 3.6, .3], [1.5, 3.6, 0]], 48), { p: [X(.6), 8, Z(v)], r: [0, 0, 90] }), put(K.nut(4.6, 1.5, 0), { p: [X(1.6), 8, Z(v)], r: [0, 0, 90] }));
    const led = one(put(block(1.7, .9, 1, { r: .2, b: .16 }), { p: [X(12.2), Y + .05, Z(v) + 1.7] }), M({ color: [.9, .8, .6], metal: 0, rough: .2, emit: amber })); lamp.push(led); [-1.05, 1.05].forEach(o => A('tin', put(block(.5, .7, 1.05, { r: .1, b: .1 }), { p: [X(12.2) + o, Y, Z(v) + 1.7] })));
    S.ticks.push(t => { const u = j * T < cycle ? (((t - j * T) % cycle) + cycle) % cycle : 99, q = u > cycle - .6 ? u - cycle : u, along = clamp(q / .80, -1, 1.9), on = q > -.1 && q < 1.5;
      core.material.uniforms.uPulse.value.x = -6 + along * (len + 6); const head = (q - .74) / .34 * 14; tr.material.uniforms.uPulse.value.x = head; led.material.uniforms.uEmit.value.set(...amber).multiplyScalar(.10 + 3.4 * ss(.70, .82, q) * (1 - ss(1.3, 2.1, q)));
      if (on) { const p = c.getPointAt(clamp((-6 + along * (len + 6)) / len)), e = ss(-.05, .1, q) * (1 - ss(.80, .95, q)); S.lamp(0, [p.x, p.y + 1.6, p.z], cast, 60 * e, 1.6); const L = inPath[j], k = clamp(head / 11), a = k < .5 ? L[0] : L[1], b = k < .5 ? L[1] : L[3], m = (k * 2) % 1.0001; S.lamp(1, [X(a[0] + (b[0] - a[0]) * m), Y + 1.5, Z(a[1] + (b[1] - a[1]) * m)], cast, 26 * ss(.72, .84, q) * (1 - ss(1.12, 1.4, q)), 1.1); } });
  });
  const plate4 = canvas(560, 2240, (x, W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle'; SIGNALS.forEach((s, j) => { x.save(); x.translate(W / 2, H * (vin[j] - 5) / 32); x.font = `600 ${s.length > 6 ? 96 : 122}px ${FONT}`; x.fillText(s, 0, -96); x.restore(); }); });
  one(put(block(8, 6.6, 32, { r: 1.2, b: .7, seg: 4 }), { p: [X(5.2), Y, Z(21)] }), M({ color: [.20, .27, .35], rough: .32, finish: 6, ink: [.86, .89, .92], map: plate4, mapT: [.5, .5, 1 / 8, -1 / 32], bump: .12, scale: 11 }));
  const lens = vin.map(v => { A('steel', put(cyl(1.55, .5, { hole: 1.05, b: .14 }), { p: [X(5.2), Y + 6.5, Z(v + 1.5)] })); return one(put(K.ball(1.12, 28), { p: [X(5.2), Y + 6.6, Z(v + 1.5)], s: [1, .62, 1] }), M({ color: [.26, .10, .03], metal: 0, rough: .07, emit: [0, 0, 0] })); });
  S.ticks.push(t => vin.forEach((v, j) => { const q = j * T < cycle ? (((t - j * T + 1) % cycle) + cycle) % cycle - 1 : 99, on = ss(.62, .74, q) * (1 - ss(2.0, 2.7, q)); lens[j].material.uniforms.uEmit.value.set(...amber).multiplyScalar(.05 + 4.6 * on); }));
  const out = [outPath, outB].map((p, i) => one(put(K.track(p.map(q => [X(q[0]), Z(q[1])]), .8, .10, Y), {}), glow({ pulse: [-20, 9, 1, 1] })));
  const sq = 6.32, cx = X(chip[0]), cz = Z(chip[1]), run = one(put(K.track([[cx - sq, cz], [cx - sq, cz - sq], [cx + sq, cz - sq], [cx + sq, cz + sq], [cx - sq, cz + sq], [cx - sq, cz]], .40, .05, Y + 2.33), {}), M({ color: [.30, .33, .35], metal: 0, rough: .35, finish: 8, emit: amber.map(v => v * 5.2), pulse: [-20, 16, 1, 1] })), around = 8 * sq;
  const eye = one(put(K.ring(1, .16, 72, 10), { p: [X(chip[0]) - 5.2, Y + 2.32, Z(chip[1]) + 5.0] }), M({ color: [.6, .5, .3], metal: 0, rough: .3, emit: amber }));
  S.ticks.push(t => { const u = ((t % T) + T) % T, h = (u - .98) / .50 * around, k = clamp(h / around) * 4, side = Math.floor(Math.min(k, 3.999)), f = (k - side) * 2 * sq; out[0].material.uniforms.uPulse.value.x = (u - 1.46) / .22 * 8; out[1].material.uniforms.uPulse.value.x = (u - 1.66) / .12 * 4; eye.material.uniforms.uEmit.value.set(...amber).multiplyScalar(.15 + 3.6 * ss(1.02, 1.12, u) * (1 - ss(1.5, 1.9, u))); run.material.uniforms.uPulse.value.x = h;
    const at = k < .5 ? [-sq, -k * 2 * sq] : k < 1.5 ? [-sq + (k - .5) * 2 * sq, -sq] : k < 2.5 ? [sq, -sq + (k - 1.5) * 2 * sq] : k < 3.5 ? [sq - (k - 2.5) * 2 * sq, sq] : [-sq, sq - (k - 3.5) * 2 * sq]; S.lamp(2, [cx + at[0], Y + 3.8, cz + at[1]], cast, 34 * ss(.98, 1.06, u) * (1 - ss(1.46, 1.66, u)), 1.2);
    const o = clamp((u - 1.46) / .26); S.lamp(3, [X(36 + 11 * o), Y + 1.6, Z(21.6)], cast, 24 * ss(1.44, 1.54, u) * (1 - ss(1.74, 1.95, u)), 1.1); });

  // Driver, terminals, wires to the solenoid
  A('epoxy', put(block(4.2, 1.7, 4.6, { r: .3, b: .22 }), { p: [X(43.4), Y + .2, Z(22)] })); A('tin', put(block(2.2, .6, 4, { r: .2, b: .12 }), { p: [X(45.4), Y, Z(22)] })); for (const o of [-1.4, 0, 1.4]) A('tin', put(leg, { p: [X(41.4), Y, Z(22) + o - .13], r: [0, 180, 0], s: [1, -1, 1] }));
  A('plastic', put(block(5.4, 6.4, 9.4, { r: .4, b: .35 }), { p: [X(49.6), Y, Z(20)] })); for (const o of [-2.2, 2.2]) A('steel', put(K.slotScrew(1.45, .8), { p: [X(49.6), Y + 6.1, Z(20) + o], r: [0, 30 + o * 20, 0] }));
  const wire = (pts, c) => one(K.tube(K.curve(pts), .72, 100, 16), M({ color: c, metal: 0, rough: .28 }));
  wire([[X(51.8), 8, Z(17.8)], [X(55), 8.4, Z(17.6)], [-34, 13, -3], [-36.4, 18, -9.6], [-34.8, 18.6, -13.6]], [.80, .32, .06]); wire([[X(51.8), 8, Z(22.2)], [X(56), 8.2, Z(22)], [-32, 15, 1.6], [-33.2, 24, -7], [-33.2, 26, -11.4]], [.05, .06, .075]);

  // Toroid, capacitors, crystal, small parts
  const tor = [44, 8.4], tw = 26, pts = []; for (let i = 0; i <= tw * 22; i++) { const f = i / 22 * TAU, a = i / (tw * 22) * TAU * .93; const rr = 3.6 + 1.75 * Math.cos(f); pts.push([X(tor[0]) + rr * Math.cos(a), Y + 2.3 + 1.95 * Math.sin(f), Z(tor[1]) + rr * Math.sin(a)]); }
  A('copper', K.fin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), tw * 34, .36, 10), 60)); A('dark', put(K.ring(3.6, 1.35, 72, 18), { p: [X(tor[0]), Y + 2.3, Z(tor[1])] }));
  const can = (u, v, r, H) => { A('bright', put(lathe([[0, 0, 0], [r, 0, .2], [r, .9, .15], [r * .93, 1.2, .15], [r, 1.5, .15], [r, H, .5], [r * .86, H + .02, .1], [0, H - .06, 0]], 80), { p: [X(u), Y + .7, Z(v)] })); A('plastic', put(block(r * 2.1, .9, r * 2.1, { r: .4, b: .15 }), { p: [X(u), Y, Z(v)] })); const g = new THREE.CylinderGeometry(r + .02, r + .02, H - 2.6, 20, 1, true, .5, 1.1); g.translate(0, H / 2 + 1.3, 0); A('plastic', put(K.fin(g, 60), { p: [X(u), Y + .7, Z(v)] })); };
  can(43.4, 34.6, 3.1, 8.2); can(35.6, 36.4, 2.5, 6.6); can(48.6, 30, 1.9, 5.2);
  A('bright', put(plate(strap([[-3, 0, 1.75], [0, 0, 1.75], [3, 0, 1.75]]), 2.9, { b: .5, seg: 4 }), { p: [X(14.6), Y + .35, Z(38.4)] })); A('tin', put(plate(strap([[-3, 0, 2.1], [0, 0, 2.1], [3, 0, 2.1]]), .5, { b: .15 }), { p: [X(14.6), Y, Z(38.4)] }));
  const smd = (u, v, turn, kind, l = 1.6, d = .85, hh = .75) => { const M4 = K.mat({ p: [X(u), Y, Z(v)], r: [0, turn, 0] }); A(kind, put(block(l - .5, hh, d, { r: .06, b: .06, seg: 2 }), M4)); for (const o of [-1, 1]) A('tin', put(put(block(.36, hh + .05, d + .05, { r: .08, b: .08, seg: 2 }), { p: [o * (l / 2 - .16), 0, 0] }), M4), put(put(block(.5, .28, d + .25, { r: .1, b: .1, seg: 2 }), { p: [o * (l / 2 + .12), 0, 0] }), M4)); };
  [[21, 8.6], [23.6, 8.6], [26.2, 8.6], [28.8, 8.6], [31.4, 8.6], [34, 8.6]].forEach(([u, v], i) => smd(u, v, 90, i % 2 ? 'epoxy' : 'ceramic')); [[20.6, 34], [23, 34], [25.4, 34], [27.8, 34], [30.2, 34]].forEach(([u, v], i) => smd(u, v, 90, i % 3 ? 'ceramic' : 'epoxy')); [[39.6, 14.6], [39.6, 17], [39.8, 27.4], [41.8, 27.4], [14.4, 13], [14.4, 29], [47, 15.4]].forEach(([u, v], i) => smd(u, v, i % 2 ? 0 : 90, i % 2 ? 'epoxy' : 'ceramic', 2, 1.1, .9));
  A('epoxy', put(block(5, 1.4, 3.8, { r: .2, b: .2 }), { p: [X(20.4), Y + .2, Z(4)] })); for (let k = 0; k < 4; k++) { A('tin', put(leg, { p: [X(20.4) - 1.9 + k * 1.27 + .13, Y, Z(4) + 1.8], r: [0, -90, 0], s: [1, -1, 1] })); }
}
