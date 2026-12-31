// Cameras. Every section of the site looks at another place of the same machine.
// wide = 16:9 background with the subject on the free side of the page, tall = 9:16 for phones.
import { build as make, SLOW } from './machine.js';
const D = Math.PI / 180, TAU = Math.PI * 2, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), mix = (a, b, k) => a.map((v, i) => v + b[i] * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a); return a.map(v => v / l); };

// Where to aim so that `target` lands on (x, y) of the frame, both from 0 to 1.
function aim(eye, target, fov, aspect, x, y) {
  let at = target.slice(); const k = Math.tan(fov * D / 2);
  for (let i = 0; i < 14; i++) { const f = unit(sub(at, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(target, eye), z = dot(d, f), ex = .5 + dot(d, r) / z / k / aspect / 2 - x, ey = .5 - dot(d, u) / z / k / 2 - y, q = Math.hypot(...sub(at, eye)); at = mix(mix(at, r, ex * 2 * k * aspect * q), u, -ey * 2 * k * q); }
  return at;
}
const orbit = (t, az, el, dist) => [t[0] + dist * Math.cos(el * D) * Math.cos(az * D), t[1] + dist * Math.sin(el * D), t[2] + dist * Math.cos(el * D) * Math.sin(az * D)];

export async function build(S) {
  const M = await make(S), aspect = S.w / S.h, tall = aspect < 1, shots = {};
  // o: target, az (0 = from the right, 90 = from the front, 180 = from the left), el, dist, fov, place [x, y], blur (lens radius), focus, loop (seconds), sway (mm)
  const shot = (name, wide, narrow, opt = {}, args = {}) => {
    const o = tall ? { ...wide, ...narrow } : wide, eye0 = o.eye || orbit(o.target, o.az, o.el, o.dist), at = aim(eye0, o.target, o.fov, aspect, ...o.place), f = unit(sub(at, eye0)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), n = o.sway ?? 0;
    const drum = [.4, 40.4];
    shots[name] = { loop: o.loop, start: o.start || 0, opt: { expo: .92, bloom: .32, vig: .22, ...opt }, args: { front: Math.atan2(-(eye0[2] - drum[1]), eye0[0] - drum[0]) / D, ...args },
      camera: t => { const a = t / o.loop * TAU; return { eye: mix(mix(eye0, r, n * Math.sin(a)), u, n * .45 * Math.cos(a)), at, fov: o.fov, focus: o.focus || o.target, aperture: o.blur }; } };
  };
  const chip = [-65, 7, 8], gauge = [-6.1, 37.2, -16.9], barrel = [-10, 11, 10], wheel = [54, 4, -14], drum = [.4, 12, 40.4], plate = [92, 1, 46];
  shot('system', { target: [-10, 11, 10], eye: [-74, 74, 112], fov: 45, place: [.655, .605], focus: [-22, 9, 20], blur: 1.9, loop: 12, start: 4.3, sway: 3 }, { eye: [-98, 158, 160], fov: 50, place: [.605, .74], blur: 2.4 });
  shot('agent', { target: chip, az: 128, el: 34, dist: 78, fov: 34, place: [.73, .52], blur: 1.9, loop: 12, start: 4.3, sway: 1.6 }, { az: 118, el: 44, dist: 112, place: [.5, .31] });
  shot('gears', { target: wheel, az: 118, el: 36, dist: 118, fov: 36, place: [.24, .52], focus: [50, 8, 0], blur: 2.4, loop: 6, sway: 1.4 }, { az: 112, el: 44, dist: 172, place: [.5, .32] }, {}, { noTag: true });
  shot('force', { target: barrel, az: 74, el: 27, dist: 92, fov: 34, place: [.745, .405], focus: [-10, 12, 17], blur: 2.2, loop: 6, start: .4 }, { az: 84, el: 28, dist: 158, place: [.5, .355] }, {}, { noDrum: true, cycle: 5 });
  shot('gauge', { target: gauge, az: 74, el: 20, dist: 74, fov: 32, place: [.22, .46], blur: 1.8, loop: 6, sway: 1 }, { az: 82, el: 20, dist: 138, place: [.5, .295] }, {}, { pressure: t => { const u = t % 6 / 6, up = Math.min(1, Math.max(0, (u - .18) / .22)), down = Math.min(1, Math.max(0, (u - .62) / .16)), e = x => x * x * (3 - 2 * x); return .33 + .29 * e(up) * (1 - e(down)) + .012 * Math.sin(t * TAU / 6 * 9) * e(up) * (1 - e(down)); } });
  shot('plate', { target: plate, az: 106, el: 31, dist: 83, fov: 32, place: [.785, .44], blur: 1.9, loop: 6, sway: 1.8 }, { az: 100, el: 36, dist: 118, place: [.5, .33] });
  shot('result', { target: drum, az: 122, el: 24, dist: 78, fov: 32, place: [.24, .45], focus: [-6, 12, 51], blur: 1.8, loop: 12, start: 7.3, sway: 1.2 }, { az: 112, el: 26, dist: 122, place: [.5, .30] });
  return { ...M, triangles: M.triangles, meshes: M.meshes, shots, animate: (t, a) => M.animate(t, a) };
}
