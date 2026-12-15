'use strict';
// Home only: commit ticker, drag chips, payment rail, showcase, work list preview, counters.
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (a, x, b) => Math.max(a, Math.min(x, b));
const visible = (el, cb, threshold = .35) => new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), {threshold}).observe(el);

/* ---------- latest commit ticker ---------- */
{
  const repos = ['ledgerlift', 'lantern', 'tollgate', 'procura', 'tenancy', 'taskline', 'signalroom'];
  const names = {ledgerlift: 'LedgerLift', lantern: 'Lantern', tollgate: 'Tollgate', procura: 'Procura', tenancy: 'Tenancy', taskline: 'Taskline', signalroom: 'Signalroom'};
  const stamp = $('#stamp'), key = 'sirwakaz-recent-v4';
  let latest = {repo: $('#repo').textContent, date: stamp.dateTime, message: $('#message').textContent};
  const paint = () => {
    const s = Math.max(0, (Date.now() - Date.parse(latest.date)) / 1000);
    const unit = s >= 86400 ? 'day' : s >= 3600 ? 'hour' : 'minute';
    const n = Math.floor(s / {day: 86400, hour: 3600, minute: 60}[unit]);
    stamp.textContent = 'updated ' + (n ? `${n} ${unit}${n === 1 ? '' : 's'} ago` : 'just now');
    stamp.dateTime = latest.date;
    $('#repo').textContent = latest.repo; $('#message').textContent = latest.message;
  };
  const subject = text => {
    const line = text.split('\n')[0].trim();
    // housekeeping (docs, READMEs, screenshots, tidy-ups) is real but says nothing about the work
    if (/^(?:docs?|chore|style)\b|\b(?:readme|screenshots?|tidy|typo)\b/i.test(line)) return '';
    const t = line.replace(/^[\w-]+(?:\([^)]+\))?!?:\s*/, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  async function refresh() {
    let cache; try { cache = JSON.parse(localStorage.getItem(key)); } catch {}
    if (cache?.item && Date.parse(cache.item.date) >= Date.parse(latest.date)) latest = cache.item;
    paint();
    if (!navigator.onLine || Date.now() - (cache?.checked || 0) < 9e5) return;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 7000);
    const results = await Promise.allSettled(repos.map(async repo => {
      const r = await fetch(`https://api.github.com/repos/SIRWAKAZ/${repo}/commits?per_page=10`, {signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
      if (!r.ok) throw Error('feed');
      return (await r.json()).map(({commit}) => ({repo: names[repo], date: commit.committer.date, message: subject(commit.message)}))
        .filter(x => x.message && Number.isFinite(Date.parse(x.date)));
    }));
    clearTimeout(timer);
    for (const r of results) if (r.status === 'fulfilled') for (const x of r.value) if (Date.parse(x.date) > Date.parse(latest.date)) latest = x;
    paint();
    try { localStorage.setItem(key, JSON.stringify({item: latest, checked: Date.now()})); } catch {}
  }
  refresh(); setInterval(paint, 60000);
}

/* ---------- drag chips: drift in, settle, throw with a little inertia ---------- */
{
  const hero = $('.hero'), chips = $$('.chip'), status = $('#status');
  const keepOut = () => $$('.hero h1 .line>span, .under>div, .rail');
  chips.forEach(el => {
    el.setAttribute('aria-pressed', 'false');
    const b = {x: 0, y: 0, frame: 0};
    const place = (x, y) => {
      const r = el.getBoundingClientRect(), s = hero.getBoundingClientRect();
      const cx = (r.left + r.right) / 2 - s.left - b.x, cy = (r.top + r.bottom) / 2 - s.top - b.y;
      const px = b.x, py = b.y;
      b.x = clamp(r.width / 2 + 4 - cx, x, s.width - r.width / 2 - 4 - cx);
      b.y = clamp(r.height / 2 + 4 - cy, y, s.height - r.height / 2 - 4 - cy);
      for (const t of keepOut()) {
        const k = t.getBoundingClientRect();
        const X = cx + b.x + s.left, Y = cy + b.y + s.top;
        if (X > k.left - r.width / 2 - 6 && X < k.right + r.width / 2 + 6 && Y > k.top - r.height / 2 - 6 && Y < k.bottom + r.height / 2 + 6) { b.x = px; b.y = py; break; }
      }
      el.style.translate = `calc(-50% + ${b.x}px) calc(-50% + ${b.y}px)`;
    };
    let pickup = null, pointer = null, vx = 0, vy = 0, then = 0;
    const grab = () => { cancelAnimationFrame(b.frame); pickup = {x: b.x, y: b.y}; vx = vy = 0; el.setAttribute('aria-pressed', 'true'); status.textContent = el.textContent + ' picked up. Arrow keys move it. Space drops it.'; };
    const drop = (cancel = false) => { if (!pickup) return; if (cancel) place(pickup.x, pickup.y); pickup = pointer = null; el.setAttribute('aria-pressed', 'false'); status.textContent = el.textContent + (cancel ? ' put back' : ' dropped'); };
    const coast = now => {
      if (reduced.matches || pickup) return;
      const dt = clamp(1, now - then, 32); then = now;
      const x = b.x + vx * dt, y = b.y + vy * dt; place(x, y);
      if (Math.abs(b.x - x) > .1) vx *= -.4;
      if (Math.abs(b.y - y) > .1) vy *= -.4;
      vx *= Math.exp(-dt / 140); vy *= Math.exp(-dt / 140);
      if (Math.hypot(vx, vy) > .015) b.frame = requestAnimationFrame(coast);
    };
    el.onpointerdown = e => { if (e.button || pointer) return; el.focus({preventScroll: true}); grab(); el.setPointerCapture(e.pointerId); pointer = {id: e.pointerId, x: e.clientX, y: e.clientY}; then = performance.now(); };
    el.onpointermove = e => {
      if (e.pointerId !== pointer?.id) return;
      const now = performance.now(), dt = Math.max(8, now - then), dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
      vx = clamp(-2, dx / dt, 2); vy = clamp(-2, dy / dt, 2);
      place(b.x + dx, b.y + dy); pointer.x = e.clientX; pointer.y = e.clientY; then = now;
    };
    el.onpointerup = e => { if (e.pointerId !== pointer?.id) return; drop(); if (!reduced.matches && performance.now() - then < 70) b.frame = requestAnimationFrame(coast); };
    el.onpointercancel = el.onlostpointercapture = () => { if (pointer) drop(true); };
    el.onblur = () => drop();
    el.onkeydown = e => {
      if (pointer) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) pickup ? drop() : grab(); return; }
      if (!pickup) return;
      if (e.key === 'Escape') { e.preventDefault(); drop(true); return; }
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
      if (d) { e.preventDefault(); const s = e.shiftKey ? 30 : 8; place(b.x + s * d[0], b.y + s * d[1]); }
    };
    addEventListener('resize', () => { cancelAnimationFrame(b.frame); b.x = b.y = 0; el.style.translate = ''; });
  });
}

/* ---------- payment rail: one event every ~6s, pausable ---------- */
{
  const rail = $('.rail'), nodes = $$('.rail .node'), wires = $$('.rail .wire');
  const due = $('#due'), from = 124050, paid = 60000;
  const money = c => (c / 100).toLocaleString('en-US', {minimumFractionDigits: 2});
  const finish = () => { nodes.forEach(n => n.classList.add('seen')); nodes[1].classList.add('blocked'); due.textContent = money(from - paid); };
  if (reduced.matches) { rail.classList.add('static'); finish(); }
  else {
    rail.classList.add('wait');
    const lit = i => nodes.forEach((n, k) => { n.classList.toggle('lit', k === i); if (k === i) n.classList.add('seen'); });
    const send = w => { w.classList.remove('done'); w.classList.add('go'); };
    const land = w => w.classList.add('done');
    const count = () => {
      const t0 = performance.now();
      const f = now => { const p = Math.min(1, (now - t0) / 700), e = 1 - (1 - p) ** 3; due.textContent = money(Math.round(from - paid * e)); if (p < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    };
    const reset = () => { nodes.forEach(n => n.classList.remove('lit', 'seen', 'blocked', 'bounce')); wires.forEach(w => w.classList.remove('go', 'done')); due.textContent = money(from); };
    const beats = [
      [0, () => { reset(); lit(0); }],
      [800, () => send(wires[0])],
      [1500, () => { land(wires[0]); lit(1); }],
      [2400, () => nodes[1].classList.add('bounce')],
      [2900, () => nodes[1].classList.add('blocked')],
      [3500, () => send(wires[1])],
      [4200, () => { land(wires[1]); lit(2); count(); }],
    ];
    const loop = 6400;
    let t = 0, next = 0, last = 0, held = false, seen = true;
    const frame = now => {
      if (!held && seen && !document.hidden) {
        t += Math.min(64, now - last);
        while (next < beats.length && t >= beats[next][0]) beats[next++][1]();
        if (t >= loop) { t = 0; next = 0; }
      }
      last = now; requestAnimationFrame(frame);
    };
    rail.addEventListener('pointerenter', () => held = true);
    rail.addEventListener('pointerleave', () => held = false);
    rail.addEventListener('focusin', () => held = true);
    rail.addEventListener('focusout', () => held = false);
    visible(rail, v => seen = v, .2);
    requestAnimationFrame(now => { last = now; frame(now); });
  }
}

/* ---------- showcase: swaps every 4s, pans to the proof, scroll and keys move it ---------- */
{
  const show = $('#showcase'), stage = show.querySelector('.stage');
  const slides = $$('.slide'), tabs = $$('.tab'), metas = $$('.meta'), url = show.querySelector('.chrome span');
  const N = slides.length;
  let i = 0, panTimer = 0;
  const auto = !reduced.matches;
  const go = (n, focus) => {
    n = (n + N) % N;
    if (n === i && slides[i].classList.contains('on')) { restart(); return; }
    const old = slides[i];
    old.classList.remove('on', 'pan'); old.classList.add('leaving');
    setTimeout(() => old.classList.remove('leaving'), 650);
    i = n;
    const s = slides[i];
    s.querySelectorAll('img').forEach(img => img.loading = 'eager');
    s.classList.add('on');
    clearTimeout(panTimer);
    panTimer = setTimeout(() => s.classList.add('pan'), auto ? 650 : 0);
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    metas.forEach((m, k) => m.setAttribute('aria-hidden', String(k !== i)));
    url.textContent = s.dataset.url;
    if (focus) tabs[i].focus();
    const strip = tabs[i].parentElement; // scroll only the tab strip, never the page
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({left: tabs[i].offsetLeft - 20, behavior: auto ? 'smooth' : 'auto'});
    restart();
  };
  function restart() {
    const fill = tabs[i].querySelector('.fill');
    fill.style.animation = 'none'; void fill.offsetWidth; fill.style.animation = '';
  }
  // preload the next slide quietly once the showcase is near
  const preload = () => new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { slides.forEach(s => s.querySelector('img').loading = 'eager'); io.disconnect(); } }, {rootMargin: '600px'}).observe(show);
  if (document.readyState === 'complete') setTimeout(preload, 1200); else addEventListener('load', () => setTimeout(preload, 1200));
  slides[0].classList.add('on');
  setTimeout(() => slides[0].classList.add('pan'), 400);
  if (auto) {
    show.classList.add('auto');
    tabs.forEach(t => t.querySelector('.fill').addEventListener('animationend', () => go(i + 1)));
    const pause = on => show.classList.toggle('paused', on);
    let hover = false, focus = false, seen = false;
    const sync = () => pause(hover || focus || !seen);
    stage.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; sync(); } });
    stage.addEventListener('pointerleave', () => { hover = false; sync(); });
    show.addEventListener('focusin', e => { focus = e.target.matches(':focus-visible'); sync(); });
    show.addEventListener('focusout', () => { focus = false; sync(); });
    visible(show, v => { seen = v; sync(); }, .4);
  }
  tabs.forEach((t, k) => t.onclick = () => go(k));
  show.querySelector('[role=tablist]').addEventListener('keydown', e => {
    const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
    const cur = tabs.indexOf(document.activeElement);
    if (d) { e.preventDefault(); go((cur < 0 ? i : cur) + d, true); }
    if (e.key === 'Home') { e.preventDefault(); go(0, true); }
    if (e.key === 'End') { e.preventDefault(); go(N - 1, true); }
  });
  // swipe on touch
  const view = show.querySelector('.slides');
  let sx = null, sy = 0;
  view.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
  view.addEventListener('pointerup', e => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1));
  });
  view.addEventListener('pointercancel', () => sx = null);
  // pinned on desktop: scrolling through the pin steps the slides
  if (auto && window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)', () => {
      let bucket = 0;
      const st = ScrollTrigger.create({
        trigger: show, start: 'top 56px', end: () => '+=' + Math.round(innerHeight * 2.2), pin: true, anticipatePin: 1,
        onUpdate: self => {
          const b = Math.min(N - 1, Math.floor(self.progress * N));
          if (b !== bucket) { go(i + (b - bucket)); bucket = b; }
        },
      });
      show.classList.add('pinned');
      return () => { st.kill(); show.classList.remove('pinned'); };
    });
  }
  // the clicked project's image morphs into the case hero
  const clearNames = () => $$('[style*="view-transition-name"]').forEach(el => el.style.viewTransitionName = '');
  addEventListener('pageshow', clearNames);
  show.addEventListener('click', e => {
    const a = e.target.closest('.meta a[href$=".html"]');
    if (a) { clearNames(); slides[i].querySelector('img').style.viewTransitionName = 'hero-shot'; }
  });
  window.__name = el => { clearNames(); if (el) el.style.viewTransitionName = 'hero-shot'; };
}

/* ---------- work list: screenshot follows the cursor ---------- */
{
  const list = $('.list'), peek = $('.peek'), imgs = $$('.peek img'), items = $$('.item');
  let on = false, raf = 0, x = 0, y = 0, tx = 0, ty = 0, rot = 0;
  const w = () => peek.offsetWidth, h = () => peek.offsetHeight;
  const step = () => {
    const dx = tx - x; x += dx * .16; y += (ty - y) * .16;
    rot += (clamp(-8, dx * .06, 8) - rot) * .2;
    peek.style.transform = `translate3d(${(x + 28).toFixed(1)}px,${(y - h() / 2).toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg)`;
    raf = on || Math.abs(dx) > .5 ? requestAnimationFrame(step) : 0;
  };
  const enabled = () => fine.matches && !reduced.matches;
  items.forEach((item, k) => {
    item.addEventListener('pointerenter', e => {
      if (!enabled() || e.pointerType !== 'mouse') return;
      imgs.forEach((im, j) => { if (j === k) im.loading = 'eager'; im.classList.toggle('on', j === k); });
      if (!on) { x = tx = e.clientX; y = ty = e.clientY; }
      on = true; peek.classList.add('on');
      if (!raf) raf = requestAnimationFrame(step);
    });
    item.querySelector('h3 a').addEventListener('click', () => { if (on) window.__name(imgs[k]); });
  });
  list.addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; });
  list.addEventListener('pointerleave', () => { on = false; peek.classList.remove('on'); });
  // after a scroll, show whichever row is now under the cursor
  addEventListener('scroll', () => {
    if (!on) return;
    const row = document.elementFromPoint(tx, ty)?.closest('.item');
    if (!row) { on = false; peek.classList.remove('on'); return; }
    const k = items.indexOf(row);
    imgs.forEach((im, j) => { if (j === k) im.loading = 'eager'; im.classList.toggle('on', j === k); });
  }, {passive: true});
}

/* ---------- counters from real repo numbers ---------- */
if (!reduced.matches) for (const el of $$('[data-count]')) {
  const to = +el.dataset.count;
  let done = false;
  visible(el, v => {
    if (!v || done) return; done = true;
    const t0 = performance.now();
    const f = now => { const p = Math.min(1, (now - t0) / 900); el.textContent = Math.round(to * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }, .6);
}
})();
