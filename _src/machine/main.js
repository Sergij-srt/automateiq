// Entry point: ?shot=name&w=960&h=540&spp=32&t=0 renders one picture, &clip=1 renders the whole loop.
import * as THREE from 'three';
const q = Object.fromEntries(new URLSearchParams(location.search)), num = (k, d) => q[k] === undefined ? d : +q[k];
const post = (path, body) => fetch(path, { method: 'POST', body });
const log = m => { document.getElementById('log').textContent += m + '\n'; return post('/log', String(m)); };
window.onerror = (m, s, l, c, e) => { log('ERROR ' + m + ' ' + s + ':' + l + '\n' + (e?.stack || '')).then(() => post('/done', '')); };
window.onunhandledrejection = e => { log('REJECT ' + (e.reason?.stack || e.reason)).then(() => post('/done', '')); };
const cerr = console.error; console.error = (...a) => { log('console: ' + a.map(String).join(' ').slice(0, 3000)); cerr(...a); };

const { Studio } = await import('./render.js'), scene = await import('./' + (q.scene || 'shots') + '.js');
const w = num('w', 960), h = num('h', 540), spp = num('spp', 24), S = new Studio(document.getElementById('c'), w, h, { steps: num('steps', 26) });
const dbg = S.gl.getExtension('WEBGL_debug_renderer_info'); await log(S.gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
let t0 = performance.now(); const M = await scene.build(S, q); await log(`built in ${Math.round(performance.now() - t0)} ms, ${M.triangles} triangles, ${M.meshes} meshes`);
if (q.cam) q.shot = q.cam.split(';').map((c, i) => { const [a, b, d, x, y, z, fov, fx, fy, fz, ap] = c.split(',').map(Number); M.shots['c' + i] = { args: M.shots.main.args, opt: {}, camera: () => ({ eye: [a, b, d], at: [x, y, z], fov, focus: [fx, fy, fz], aperture: ap }) }; return 'c' + i; }).join(',');
const names = (q.shot || 'main').split(','), shot = M.shots[names[0]], optOf = s => { const o = { spp, expo: 1, ...s.opt }; for (const k of ['expo', 'bloom', 'vig', 'shutter']) if (q[k] !== undefined) o[k] = +q[k]; return o; }, opt = optOf(shot);
if (q.bg) { const b = q.bg.split(';').map(c => c.split(',').map(Number)); ['bgA', 'bgB', 'bgC'].forEach((k, i) => S.light.uniforms[k].value.set(...b[i])); }
for (const k of ['uKey', 'uWarm', 'uCool', 'uFill']) if (q[k] !== undefined) S.look[k].value = +q[k];
const save = async name => { const b = await new Promise(r => document.getElementById('c').toBlob(r, 'image/png')); await post('/save?name=' + encodeURIComponent(name), b); };
if (!q.clip) {
  for (const n of names) for (const t of String(q.t ?? M.shots[n].start ?? 0).split(',')) { const s = M.shots[n]; t0 = performance.now(); await S.frame(s.camera, x => M.animate(x, s.args), +t, optOf(s)); await log(`${n} t=${t}: ${Math.round(performance.now() - t0)} ms`); await save((q.out || 'still') + (names.length > 1 ? '-' + n : '') + (String(q.t).includes(',') ? '-' + t : '') + '.png'); }
} else {                                                   // the frames of a loop, so a long job can be split and repeated
  const fps = num('fps', 30), tempo = num('tempo', 1), step = num('step', 1), all = Math.round(shot.loop * fps / tempo), from = num('from', 0), to = Math.min(all, num('to', all)), cv = document.getElementById('c'), at = i => shot.start + i / fps * tempo; let made = 0;
  for (let i = from - 5 * step; i < from; i += step) await S.frame(shot.camera, x => M.animate(x, shot.args), at(i), { shutter: .5 / fps, ...opt });      // reflections come from the frame before, so a run starts a little earlier
  t0 = performance.now();
  for (let i = from; i < to; i += step) {
    await S.frame(shot.camera, x => M.animate(x, shot.args), at(i), { shutter: .5 / fps, ...opt });
    const b = await new Promise(r => cv.toBlob(r, 'image/webp', .97)); await post(`/save?name=${q.out}/${String(i).padStart(4, '0')}.webp`, b);
    if (++made % 30 === 0 || i + step >= to) await log(`${q.out} ${i + 1}/${to} ${((performance.now() - t0) / made / 1000).toFixed(2)} s per frame`);
  }
}
await post('/done', '');
