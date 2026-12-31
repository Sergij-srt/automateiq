// The film in the background, the menu, the contact form and the voice demo.
// Without this script the page still shows the first picture and all the text.
(() => {
  const media = new URL('media/', document.currentScript.src), root = document.documentElement, stage = document.querySelector('.stage');

  // ---------- Film: a still picture first, the moving one only when the page has finished loading ----------
  const tall = matchMedia('(max-aspect-ratio: 4/5)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const net = navigator.connection || {}, saving = net.saveData || /[23]g/.test(net.effectiveType || '');
  const store = { get: () => { try { return localStorage.getItem('still'); } catch { return null; } }, set: v => { try { localStorage.setItem('still', v); } catch { /* private mode */ } } };
  let moving = !saving && (store.get() ?? (calm.matches ? '1' : '0')) === '0', loaded = false, codec, current, wanted;
  const scenes = new Map(), kind = () => tall.matches ? 'tall' : 'wide';

  const reveal = (el, layer) => { el.classList.add('ok'); if (layer) layer.ready = true; };
  const first = stage.querySelector('.scene');
  const adopt = (el, name, shape) => { const s = { el, name, shape, img: el.querySelector('img') }; scenes.set(name, s); return s; };

  function build(name) {
    const old = scenes.get(name), shape = kind();
    if (old && old.shape === shape) return old;
    if (old) old.el.remove();
    const el = document.createElement('div'), img = new Image();
    el.className = 'scene'; el.dataset.scene = name; img.alt = ''; img.src = new URL(`${name}-${shape}.avif`, media);
    img.onerror = () => { img.onerror = null; img.src = new URL(`${name}-${shape}.webp`, media); };
    img.onload = () => reveal(img);
    el.append(img); stage.append(el);
    return adopt(el, name, shape);
  }

  // The lightest format this device can play smoothly
  async function choose() {
    const size = tall.matches ? { width: 720, height: 1280 } : { width: 1920, height: 1080 }, types = { av1: 'video/mp4; codecs="av01.0.08M.08"', h264: 'video/mp4; codecs="avc1.640028"' }, probe = document.createElement('video'), info = {};
    for (const key in types) {
      if (!probe.canPlayType(types[key])) continue;
      try { info[key] = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: types[key], ...size, bitrate: 3e6, framerate: 30 } }); } catch { info[key] = { smooth: key === 'h264' }; }
    }
    const good = key => info[key]?.smooth && info[key].powerEfficient;
    return good('av1') ? 'av1' : good('h264') ? 'h264' : info.av1?.smooth ? 'av1' : 'h264';
  }

  async function roll(s) {                                            // start the film of a scene
    if (!moving || !loaded || !s) return;
    codec ||= await choose();
    if (!s.video) {
      const v = s.video = document.createElement('video');
      v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.disableRemotePlayback = true; v.tabIndex = -1;
      v.src = new URL(`${s.name}-${s.shape}.${codec}.mp4`, media);
      v.addEventListener('playing', () => { const show = () => reveal(v); v.requestVideoFrameCallback?.(show); setTimeout(show, 500); if (s === current) work(shown++ ? 2600 : 7000); }, { once: true });      // fade in with the first real frame
      v.addEventListener('error', () => { v.remove(); if (s.video === v) { s.video = null; if (codec === 'av1') { codec = 'h264'; roll(s); } } }, { once: true });      // try the other format once
      s.el.append(v);
    }
    if (s === current && speed) { s.video.playbackRate = speed; s.video.play().catch(() => {}); }
  }

  function show(name) {
    if (name === wanted && current?.shape === kind()) return;
    wanted = name;
    const s = build(name), go = () => {
      if (wanted !== name || (current === s)) return;
      const before = current; current = s; speed = goal = 1;
      stage.append(s.el); void s.el.offsetWidth; s.el.classList.add('on');
      setTimeout(() => { for (const x of scenes.values()) if (x !== current) { x.el.classList.remove('on'); x.video?.pause(); } }, before ? 1250 : 0);
      roll(s); tidy(); work(!moving ? 0 : s.video ? 2600 : 6000);
    };
    s.img.complete && s.img.naturalWidth ? (reveal(s.img), go()) : s.img.decode().then(go, go);
  }

  function tidy() {                                                   // keep at most three films in memory
    const live = [...scenes.values()].filter(s => s.video && s !== current);
    live.slice(0, Math.max(0, live.length - 2)).forEach(s => { s.video.removeAttribute('src'); s.video.load(); s.video.remove(); s.video = null; });
  }

  // ---------- Pace: scrolling drives the machine. Stop to read, and it coasts to rest while the picture fades back ----------
  const sheets = new Set(), FAST = .34, SLOW = .1;
  let speed = 1, goal = 1, busyUntil = moving ? performance.now() + 9000 : 0, calmFrom = busyUntil, shown = 0, glide, recheck;

  function work(ms) { busyUntil = calmFrom = performance.now() + ms; settle(); }      // a new scene first shows what it does

  function settle() {
    clearTimeout(recheck);
    const now = performance.now(), read = sheets.size > 0, left = busyUntil - now;
    if (read && left > 0) recheck = setTimeout(settle, left + 20);
    root.classList.toggle('reading', read && now >= calmFrom);
    goal = read && left <= 0 ? 0 : 1;
    clearInterval(glide);
    if (speed !== goal) glide = setInterval(step, 160);
  }

  function step() {                                                   // speed up and slow down like a real machine
    speed = goal > speed ? Math.min(goal, speed + FAST) : Math.max(goal, speed - SLOW);
    const v = current.video;
    if (v && moving) {
      if (speed < .15) v.pause();
      else { v.playbackRate = speed; if (v.paused) v.play().catch(() => {}); }
    }
    if (speed === goal) clearInterval(glide);
  }

  addEventListener('scroll', () => { busyUntil = Math.max(busyUntil, performance.now() + 450); if (!goal) settle(); }, { passive: true });

  if (stage && first) {
    current = adopt(first, first.dataset.scene, kind()); wanted = current.name;
    if (current.img.complete) reveal(current.img); else current.img.addEventListener('load', () => reveal(current.img), { once: true });

    const parts = [...document.querySelectorAll('[data-scene]')].filter(x => !stage.contains(x));
    const names = [...new Set(parts.map(x => x.dataset.scene))];
    const seen = new IntersectionObserver(list => { for (const x of list) if (x.isIntersecting) { show(x.target.dataset.scene); if (loaded) next(); } }, { rootMargin: '-55% 0px -44% 0px' });
    const next = () => { const i = names.indexOf(wanted) + 1; if (names[i]) build(names[i]); };   // the picture of the next section waits in advance
    parts.forEach(x => seen.observe(x));
    tall.addEventListener('change', () => { const name = wanted; wanted = null; codec = null; show(name); });

    const begin = () => { loaded = true; roll(current); setTimeout(next, 1200); };
    const ready = () => (window.requestIdleCallback || (f => setTimeout(f, 200)))(begin, { timeout: 1200 });
    document.readyState === 'complete' ? ready() : addEventListener('load', ready, { once: true });

    // A sheet of text in the middle of the screen means that somebody is reading
    const reads = new IntersectionObserver(list => { for (const x of list) x.isIntersecting ? sheets.add(x.target) : sheets.delete(x.target); settle(); }, { rootMargin: '-36% 0px -36% 0px' });
    document.querySelectorAll('.panel').forEach(x => reads.observe(x));

    const button = document.querySelector('.still');
    const paint = () => button.setAttribute('aria-pressed', String(!moving));
    button.hidden = false; paint();
    button.addEventListener('click', () => {
      moving = !moving; store.set(moving ? '0' : '1'); paint();
      if (moving) { speed = goal = 1; roll(current); work(6000); } else for (const s of scenes.values()) s.video?.pause();
    });
  }

  // ---------- Phone layout: the first screen leaves room for the machine under the text ----------
  const copy = document.querySelector('.hero-copy');
  if (copy && 'ResizeObserver' in window) new ResizeObserver(() => root.style.setProperty('--copy', `${Math.round(copy.offsetTop + copy.offsetHeight)}px`)).observe(copy);

  // ---------- Menu ----------
  const menu = document.querySelector('.menu'), nav = document.getElementById('nav');
  if (menu && nav) {
    const toggle = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); };
    menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
    nav.parentElement.addEventListener('click', event => { if (event.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) { toggle(false); menu.focus(); }
    });
  }

  // ---------- Contact form ----------
  const form = document.getElementById('form');
  if (form) {
    const button = form.querySelector('button'), status = document.getElementById('form-status');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const value = name => form.elements[name].value.trim();
      if (value('_honey')) return;
      const name = value('name'), email = value('email');
      const data = new FormData();
      data.append('name', name);
      data.append('email', email);
      data.append('_subject', `🔔 New AutomateIQ Lead: ${name}`);
      data.append('notes', value('notes'));
      data.append('tools', value('tools') || '—');
      data.append('page', form.dataset.page);
      data.append('_captcha', 'false');
      data.append('_template', 'table');
      button.disabled = true;
      status.className = 'form-status';
      status.textContent = 'Sending…';
      try {
        const response = await fetch('https://formsubmit.co/ajax/sirotinskijsergij@gmail.com', { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        const answer = await response.json().catch(() => ({}));      // the service can refuse a message and still answer 200
        if (!response.ok || String(answer.success) === 'false') throw new Error(answer.message || String(response.status));
        const sent = document.createElement('div'), title = document.createElement('h3'), text = document.createElement('p');
        sent.className = 'sent';
        sent.tabIndex = -1;
        title.textContent = `Thank you, ${name}`;
        text.textContent = `Your message is on its way to Serhii. We’ll reply to ${email}.`;
        sent.append(title, text);
        form.replaceChildren(sent);
        sent.focus();
      } catch {
        status.classList.add('bad');
        status.textContent = 'Your message was not sent. Please try again, or write to Serhii on Upwork.';
        button.disabled = false;
      }
    });
  }

  // ---------- Voice demo: loads only after a click ----------
  const talk = document.getElementById('talk'), emma = document.getElementById('emma');
  if (talk && emma) {
    const status = document.getElementById('talk-status');
    talk.addEventListener('click', () => {
      talk.disabled = true;
      status.textContent = 'Loading…';
      const settings = {
        'data-retell-widget': 'true', 'data-voice-public-key': emma.dataset.key, 'data-voice-agent-id': emma.dataset.agent,
        'data-agent-version': emma.dataset.version, 'data-title': 'Emma, demo agent', 'data-theme-color': '#17324b', 'data-component-color': '#17324b',
      };
      for (const name in settings) emma.setAttribute(name, settings[name]);
      emma.hidden = false;
      const script = document.createElement('script');
      script.src = 'https://dashboard.retellai.com/retell-widget-embed.js';
      script.onload = () => { talk.hidden = true; status.textContent = 'Start the call below and allow the microphone.'; };
      script.onerror = () => { script.remove(); emma.hidden = true; talk.disabled = false; status.textContent = 'The demo did not load. Please try again.'; };
      document.head.append(script);
    });
  }
})();
