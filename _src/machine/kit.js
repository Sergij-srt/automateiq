// Geometry helpers. Every part is built around its own Y axis, in millimetres.
import * as THREE from 'three';

export const D = Math.PI / 180, TAU = Math.PI * 2;
const V2 = THREE.Vector2, V3 = THREE.Vector3;
export const P = (x, z) => new V2(x, -z);

// Smooth normals inside the crease angle, weighted by area: flats stay flat and the bevels carry the highlight.
export function crease(geo, deg = 40) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position.array, nt = p.length / 9, nv = p.length / 3, cos = Math.cos(deg * D);
  const fn = new Float32Array(nt * 3), un = new Float32Array(nt * 3);
  for (let i = 0; i < nt; i++) {
    const a = i * 9, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2];
    const vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    fn.set([x, y, z], i * 3); un.set([x / l, y / l, z / l], i * 3);
  }
  const id = new Int32Array(nv), map = new Map(); let c = 0;
  const q = v => Math.round(v * 250) + 65536;
  for (let i = 0; i < nv; i++) {
    const k = q(p[i * 3]) * 17179869184 + q(p[i * 3 + 1]) * 131072 + q(p[i * 3 + 2]);
    let v = map.get(k); if (v === undefined) map.set(k, v = c++);
    id[i] = v;
  }
  const start = new Int32Array(c + 1), list = new Int32Array(nv);
  for (let i = 0; i < nv; i++) start[id[i] + 1]++;
  for (let i = 0; i < c; i++) start[i + 1] += start[i];
  const at = start.slice();
  for (let i = 0; i < nv; i++) list[at[id[i]]++] = i / 3 | 0;
  const n = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) {
    const f = (i / 3 | 0) * 3, fx = un[f], fy = un[f + 1], fz = un[f + 2]; let x = 0, y = 0, z = 0;
    for (let j = start[id[i]]; j < start[id[i] + 1]; j++) {
      const h = list[j] * 3;
      if (un[h] * fx + un[h + 1] * fy + un[h + 2] * fz >= cos) { x += fn[h]; y += fn[h + 1]; z += fn[h + 2]; }
    }
    const l = Math.hypot(x, y, z); if (l > 0) { n[i * 3] = x / l; n[i * 3 + 1] = y / l; n[i * 3 + 2] = z / l; } else n[i * 3 + 1] = 1;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

// aC: position from the part's own centre, aA: the part's own axis. The shader uses them for turned finishes.
export function fin(geo, deg = 40, smooth = true) {
  const g = smooth ? crease(geo, deg) : (geo.index ? geo.toNonIndexed() : geo);
  const pos = g.attributes.position, n = pos.count, o = new THREE.BufferGeometry();
  o.setAttribute('position', pos); o.setAttribute('normal', g.attributes.normal);
  o.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  o.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(pos.array), 3));
  const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a[i * 3 + 1] = 1;
  o.setAttribute('aA', new THREE.BufferAttribute(a, 3));
  return o;
}

export function mat({ p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const e = new THREE.Euler(r[0] * D, r[1] * D, r[2] * D, 'YXZ');
  return new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(e), Array.isArray(s) ? new V3(...s) : new V3(s, s, s));
}
export function put(g, o) {
  const M = o.isMatrix4 ? o : mat(o), R = new THREE.Matrix3().setFromMatrix4(M), N = new THREE.Matrix3().getNormalMatrix(M), out = new THREE.BufferGeometry();
  const run = (name, f) => { const a = g.attributes[name], b = new Float32Array(a.array.length), v = new V3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); f(v); b[i * 3] = v.x; b[i * 3 + 1] = v.y; b[i * 3 + 2] = v.z; } out.setAttribute(name, new THREE.BufferAttribute(b, 3)); };
  run('position', v => v.applyMatrix4(M)); run('normal', v => v.applyMatrix3(N).normalize());
  run('aC', v => v.applyMatrix3(R)); run('aA', v => v.applyMatrix3(R).normalize());
  out.setAttribute('uv', g.attributes.uv);
  return out;
}
export function merge(list) {
  const out = new THREE.BufferGeometry();
  for (const [name, k] of [['position', 3], ['normal', 3], ['uv', 2], ['aC', 3], ['aA', 3]]) {
    const b = new Float32Array(list.reduce((s, g) => s + g.attributes[name].array.length, 0)); let o = 0;
    for (const g of list) { b.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(b, k));
  }
  return out;
}

// Round the corners of a polyline. A point may carry its own radius as a third number.
export function fillet(pts, r = .3, n = 4, closed = true) {
  const out = [], m = pts.length;
  for (let i = 0; i < m; i++) {
    const c = pts[i], rr = c[2] ?? r;
    if ((!closed && (i === 0 || i === m - 1)) || rr <= 0) { out.push([c[0], c[1]]); continue; }
    const a = pts[(i + m - 1) % m], b = pts[(i + 1) % m];
    const la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]), k = Math.min(rr, la * .48, lb * .48);
    const s = [c[0] + (a[0] - c[0]) / la * k, c[1] + (a[1] - c[1]) / la * k], e = [c[0] + (b[0] - c[0]) / lb * k, c[1] + (b[1] - c[1]) / lb * k];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * c[0] + t * t * e[0], u * u * s[1] + 2 * u * t * c[1] + t * t * e[1]]); }
  }
  return out;
}

export const lathe = (pts, seg = 96, r = .15, deg = 40) => fin(new THREE.LatheGeometry(fillet(pts, r, 3, false).map(p => new V2(Math.max(p[0], 0), p[1])), seg), deg);
export const cyl = (r, h, { b = .15, seg = 64, hole = 0 } = {}) => hole
  ? lathe([[hole, 0], [r, 0], [r, h], [hole, h], [hole, 0]].map((p, i) => [p[0], p[1], i % 4 ? b : 0]), seg)
  : lathe([[0, 0, 0], [r, 0, b], [r, h, b], [0, h, 0]], seg);

export function plate(shape, h, { b = .2, seg = 3, curve = 14, deg = 40 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(h - 2 * b, .001), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve, steps: 1 });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2);
  return fin(g, deg);
}
export const poly = pts => new THREE.Shape(pts.map(p => P(p[0], p[1])));
export function hole(shape, x, z, r) { const h = new THREE.Path(); h.absarc(x, -z, r, 0, TAU, true); shape.holes.push(h); return shape; }
export const disc = r => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; };
export const rect = (w, d, r = 1) => poly(fillet([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], r, 6));
export function block(w, h, d, { r = .8, b = .35, holes = [], seg = 3 } = {}) { const s = rect(w, d, r); holes.forEach(o => hole(s, ...o)); return plate(s, h, { b, seg, curve: 24 }); }

export function gearPoints(N, m, backlash = .04) {
  const rp = m * N / 2, ra = rp + m, rf = rp - 1.25 * m, al = 20 * D, rb = rp * Math.cos(al), inv = a => Math.tan(a) - a;
  const half = Math.PI / (2 * N) - backlash / rp, r0 = Math.max(rb, rf + .1 * m), th = r => half + inv(al) - inv(Math.acos(Math.min(1, rb / r))), up = [];
  const t0 = th(r0), q = Math.min(.35 * m, (Math.PI / N - t0) * rf * .8);
  for (let j = 0; j <= 4; j++) { const t = j / 4, u = 1 - t; up.push([u * u * rf + 2 * u * t * rf + t * t * (rf + q), u * u * (t0 + q / rf) + 2 * u * t * t0 + t * t * t0]); }
  for (let j = 0; j <= 7; j++) { const r = r0 + (ra - .1 * m - r0) * j / 7; if (r > rf + q) up.push([r, th(r)]); }
  up.push([ra - .03 * m, th(ra) - .03 * m / ra], [ra, th(ra) - .1 * m / ra]);
  const out = [];
  for (let k = 0; k < N; k++) {
    const c = k * TAU / N, at = (r, a) => out.push([r * Math.cos(c + a), r * Math.sin(c + a)]);
    at(rf, -Math.PI / N); up.forEach(([r, a]) => at(r, -a)); at(ra, 0); [...up].reverse().forEach(([r, a]) => at(r, a));
  }
  return out;
}
// Window between two spokes, with rounded corners.
export function spokeWindow(shape, r1, r2, a1, a2, w, rr = 1.2) {
  const pts = [], n = 14, half = r => Math.asin(Math.min(.9, w / 2 / r));
  for (let j = 0; j <= n; j++) { const a = a1 + half(r2) + (a2 - a1 - 2 * half(r2)) * j / n; pts.push([r2 * Math.cos(a), r2 * Math.sin(a), j === 0 || j === n ? rr : 0]); }
  for (let j = 0; j <= n; j++) { const a = a2 - half(r1) - (a2 - a1 - 2 * half(r1)) * j / n; pts.push([r1 * Math.cos(a), r1 * Math.sin(a), j === 0 || j === n ? rr * .7 : 0]); }
  shape.holes.push(new THREE.Path(fillet(pts, rr, 5).map(p => P(p[0], p[1])).reverse()));
  return shape;
}
export function gear(N, m, h, { bore = 2, spokes = 0, spokeW = 3, hub = 6, rim = 3, holes = 0, holeR = 3, holeAt = .6, b = .18 } = {}) {
  const s = poly(gearPoints(N, m)), rf = m * N / 2 - 1.25 * m;
  if (bore) hole(s, 0, 0, bore);
  for (let k = 0; k < spokes; k++) spokeWindow(s, hub, rf - rim, k * TAU / spokes, (k + 1) * TAU / spokes, spokeW);
  for (let k = 0; k < holes; k++) hole(s, rf * holeAt * Math.cos((k + .5) * TAU / holes), rf * holeAt * Math.sin((k + .5) * TAU / holes), holeR);
  return plate(s, h, { b, curve: 28 });
}

export const ngon = (n, af, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i + .5) * TAU / n + turn, r = af / 2 / Math.cos(Math.PI / n); return [r * Math.cos(a), r * Math.sin(a)]; });
// Socket head cap screw, standing on y = 0.
export function capScrew(r, h, { knurl = true } = {}) {
  const n = 40, pts = [];
  for (let i = 0; i < n * 4; i++) { const a = i * TAU / n / 4, k = knurl && i % 4 === 0 ? .955 : 1; pts.push([r * k * Math.cos(a), r * k * Math.sin(a)]); }
  const s = poly(pts); s.holes.push(new THREE.Path(ngon(6, r * 1.05).map(p => P(...p)).reverse()));
  return merge([plate(s, h, { b: r * .1 }), put(cyl(r * .75, h * .35, { b: 0, seg: 24 }), { p: [0, .02, 0] })]);
}
// Slotted screw, the watchmaker's kind.
export function slotScrew(r, h, slot = .24) {
  const w = r * slot, a0 = Math.asin(w / r), half = [];
  for (let i = 0; i <= 40; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 40; half.push([r * Math.cos(a), r * Math.sin(a)]); }
  const g = plate(poly(half), h, { b: r * .09 });
  return merge([g, put(g, { r: [0, 180, 0] }), put(cyl(r * .97, h * .5, { b: 0, seg: 48 }), {})]);
}
export const nut = (af, h, bore) => { const s = poly(ngon(6, af)); if (bore) hole(s, 0, 0, bore); return plate(s, h, { b: af * .045, curve: 24 }); };

class Helix extends THREE.Curve {
  constructor(r, pitch, turns, flat = 0) { super(); Object.assign(this, { r, pitch, turns, flat }); }
  getPoint(t, o = new V3()) { const a = t * this.turns * TAU; let y = t * this.turns * this.pitch; return o.set(this.r * Math.cos(a), y, this.r * Math.sin(a)); }
}
export const coil = (r, pitch, turns, wire, seg = 40, rad = 10) => fin(new THREE.TubeGeometry(new Helix(r, pitch, turns), Math.round(turns * seg), wire, rad), 60);
export const ball = (r, n = 28) => fin(new THREE.SphereGeometry(r, n, n * .7 | 0), 60);
export const ring = (R, r, a = 96, b = 20) => { const g = new THREE.TorusGeometry(R, r, b, a); g.rotateX(Math.PI / 2); return fin(g, 60); };

export function curve(pts, tension = .5) { return new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'catmullrom', tension); }
export function tube(c, r, seg = 120, rad = 20) { return fin(new THREE.TubeGeometry(c, seg, r, rad), 60); }

// Flat conductor on a board. uv.x is the distance along it, uv.y goes across.
export function track(pts, w, h, y = 0) {
  const n = pts.length, L = [], pos = [], uv = [], side = []; let s = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[i], b = pts[Math.min(n - 1, i + 1)];
    let d1 = [c[0] - a[0], c[1] - a[1]], d2 = [b[0] - c[0], b[1] - c[1]]; const l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
    if (!l1) d1 = d2; if (!l2) d2 = d1; const u1 = d1.map(v => v / Math.hypot(...d1)), u2 = d2.map(v => v / Math.hypot(...d2));
    let nx = -(u1[1] + u2[1]), nz = u1[0] + u2[0]; const l = Math.hypot(nx, nz), k = 2 / l / l * l / 2; nx = nx / l; nz = nz / l;
    const mit = 1 / Math.max(.5, nx * -u1[1] + nz * u1[0]); side.push([nx * mit * w / 2, nz * mit * w / 2]); s += i ? l1 : 0; L.push(s);
  }
  const quad = (a, b, c, d, ua, ub, uc, ud) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); };
  for (let i = 0; i < n - 1; i++) {
    const p = pts[i], q = pts[i + 1], a = side[i], b = side[i + 1], t = y + h;
    const lp = [p[0] - a[0], t, p[1] - a[1]], rp = [p[0] + a[0], t, p[1] + a[1]], lq = [q[0] - b[0], t, q[1] - b[1]], rq = [q[0] + b[0], t, q[1] + b[1]], dn = v => [v[0], y, v[2]];
    quad(lp, rp, rq, lq, [L[i], 0], [L[i], 1], [L[i + 1], 1], [L[i + 1], 0]);
    quad(dn(lp), lp, lq, dn(lq), [L[i], 0], [L[i], 0], [L[i + 1], 0], [L[i + 1], 0]);
    quad(rp, dn(rp), dn(rq), rq, [L[i], 1], [L[i], 1], [L[i + 1], 1], [L[i + 1], 1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const out = fin(g, 30); out.userData.length = s; return out;
}
export const triangles = g => g.attributes.position.count / 3;
