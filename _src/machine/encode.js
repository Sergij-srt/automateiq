// Turns rendered frames into MP4 files: ?dir=system-wide&n=360&av1=30&h264=24 (quality numbers, lower is better).
const q = Object.fromEntries(new URLSearchParams(location.search)), post = (p, body) => fetch(p, { method: 'POST', body }), log = m => { document.getElementById('log').textContent += m + '\n'; return post('/log', String(m)); };
window.onunhandledrejection = e => { log('REJECT ' + (e.reason?.stack || e.reason)).then(() => post('/done', '')); };
const fps = +(q.fps || 30), n = +q.n, pic = async i => createImageBitmap(await (await fetch(`/out/${q.dir}/${String(i).padStart(4, '0')}.webp`)).blob());
const first = await pic(0), w = +(q.w || first.width), h = +(q.h || first.height);

// A very small MP4 writer: one video track, index first, so playback starts while the file is still loading.
const u8 = (...a) => new Uint8Array(a.flat(9)), u32 = v => [v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255], u16 = v => [v >> 8 & 255, v & 255], str = s => [...s].map(c => c.charCodeAt(0)), zero = k => Array(k).fill(0);
const cat = l => { const o = new Uint8Array(l.reduce((s, a) => s + a.length, 0)); let p = 0; for (const a of l) { o.set(a, p); p += a.length; } return o; };
const box = (type, ...parts) => { const b = cat(parts.map(x => x instanceof Uint8Array ? x : u8(x))); return cat([u8(u32(b.length + 8), str(type)), b]); };
const matrix = [u32(65536), zero(12), u32(65536), zero(12), u32(0x40000000)];
function mp4(kind, config, chunks) {
  const scale = fps * 512, step = 512, dur = chunks.length * step, sizes = chunks.map(c => c.data.length), brand = kind === 'av1' ? 'av01' : 'avc1';
  const colr = box('colr', str('nclx'), u16(1), u16(1), u16(1), 0), entry = box(brand, zero(6), u16(1), zero(16), u16(w), u16(h), u32(0x480000), u32(0x480000), zero(4), u16(1), zero(32), u16(24), u16(0xffff), box(kind === 'av1' ? 'av1C' : 'avcC', config), colr);
  const make = offset => box('moov', box('mvhd', zero(12), u32(1000), u32(Math.round(dur / scale * 1000)), u32(65536), u16(256), zero(10), matrix, zero(24), u32(2)),
    box('trak', box('tkhd', u32(3), zero(8), u32(1), zero(4), u32(Math.round(dur / scale * 1000)), zero(16), matrix, u32(w * 65536), u32(h * 65536)),
      box('mdia', box('mdhd', zero(12), u32(scale), u32(dur), u16(0x55c4), u16(0)), box('hdlr', zero(8), str('vide'), zero(12), str('v'), 0),
        box('minf', box('vmhd', u32(1), zero(8)), box('dinf', box('dref', u32(0), u32(1), box('url ', u32(1)))),
          box('stbl', box('stsd', u32(0), u32(1), entry), box('stts', u32(0), u32(1), u32(chunks.length), u32(step)), box('stss', u32(0), u32(chunks.filter(c => c.key).length), chunks.flatMap((c, i) => c.key ? u32(i + 1) : [])), box('stsc', u32(0), u32(1), u32(1), u32(chunks.length), u32(1)), box('stsz', u32(0), u32(0), u32(sizes.length), sizes.flatMap(u32)), box('stco', u32(0), u32(1), u32(offset)))))));
  const head = box('ftyp', str('isom'), u32(512), str('isom'), str('iso6'), str(brand), str('mp41')), size = head.length + make(0).length + 8, body = cat(chunks.map(c => c.data));
  return cat([head, make(size), u8(u32(body.length + 8), str('mdat')), body]);
}
// Sequence header of the first AV1 frame, needed for the av1C record
function av1C(d) { let i = 0; while (i < d.length) { const s = i, t = d[i] >> 3 & 15, ext = d[i] & 4; i += ext ? 2 : 1; let size = 0, k = 0, b; do { b = d[i++]; size |= (b & 127) << 7 * k++; } while (b & 128); if (t === 1) { const level = q.level ? +q.level : 8; return cat([u8(0x81, level, 0x0c), u8(0), d.slice(s, i + size)]); } i += size; } throw new Error('no sequence header'); }

const cv = new OffscreenCanvas(w, h), x = cv.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high';
for (const [kind, codecs] of [['av1', ['av01.0.08M.08', 'av01.0.09M.08']], ['h264', ['avc1.640028', 'avc1.64002a', 'avc1.4d0028']]]) {
  if (!q[kind]) continue; const wanted = q[kind].split(','); 
  for (const ql of wanted) {
    let cfg; for (const codec of codecs) for (const hw of kind === 'av1' ? ['prefer-software', 'no-preference'] : ['prefer-software', 'no-preference', 'prefer-hardware']) for (const mode of ql.endsWith('k') ? ['variable', 'constant'] : ['quantizer']) {
      const c = { codec, width: w, height: h, framerate: fps, latencyMode: 'quality', hardwareAcceleration: hw, bitrateMode: mode, ...(ql.endsWith('k') ? { bitrate: parseInt(ql) * 1000 } : {}), ...(kind === 'h264' ? { avc: { format: 'avc' } } : {}) };
      if (!cfg && (await VideoEncoder.isConfigSupported(c)).supported) cfg = c;
    }
    if (!cfg) { await log(kind + ' ' + ql + ': not supported'); continue; }
    const chunks = []; let config, bad; const enc = new VideoEncoder({ output: (c, meta) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); chunks.push({ data: d, key: c.type === 'key', t: c.timestamp }); if (meta?.decoderConfig?.description && !config) config = new Uint8Array(meta.decoderConfig.description.slice ? meta.decoderConfig.description.slice(0) : meta.decoderConfig.description); }, error: e => bad = e });
    enc.configure(cfg); const t0 = performance.now(), per = Math.round(1e6 / fps);
    for (let i = 0; i < n && !bad; i++) { const b = i ? await pic(i) : first; x.drawImage(b, 0, 0, w, h); if (i) b.close(); const f = new VideoFrame(cv, { timestamp: i * per, duration: per }), o = { keyFrame: i === 0 }; if (!ql.endsWith('k')) o[kind === 'av1' ? 'av1' : 'avc'] = { quantizer: +ql }; enc.encode(f, o); f.close(); while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 3)); }
    if (!bad) await enc.flush().catch(e => bad = e); if (bad) { await log(kind + ' failed: ' + bad); continue; }
    const file = mp4(kind, kind === 'av1' ? av1C(chunks[0].data) : config, chunks), name = `${q.out || q.dir}.${kind}${wanted.length > 1 ? '-' + ql : ''}.mp4`;
    await post('/save?name=' + name, file); await log(`${kind} ${ql} (${cfg.codec}, ${cfg.hardwareAcceleration}): ${n} frames, ${chunks.filter(c => c.key).length} key, ${chunks.some((c, i) => i && c.t < chunks[i - 1].t) ? 'REORDERED, ' : ''}${Math.round(file.length * 8 / (n / fps) / 1000)} kbit/s, ${Math.round((performance.now() - t0) / 1000)} s`);
  }
}
await post('/done', '');
