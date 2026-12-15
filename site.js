'use strict';
// Shared by every page: theme, menu, clock, header, buttons, search, code walk, LedgerLift lab.
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const systemDark = matchMedia('(prefers-color-scheme: dark)');

/* theme */
const theme = $('#theme');
function themeLabel(){
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : systemDark.matches;
  theme.setAttribute('aria-pressed', String(dark));
  theme.setAttribute('aria-label', dark ? 'Use light theme' : 'Use dark theme');
}
themeLabel();
systemDark.addEventListener('change', themeLabel);
theme.onclick = () => {
  root.dataset.theme = theme.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
  try { localStorage.setItem('kinetic-theme', root.dataset.theme); } catch {}
  themeLabel();
};

/* menu */
const menu = $('#menu'), nav = $('#nav');
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); };
menu.onclick = () => setMenu(!nav.classList.contains('open'));
document.addEventListener('click', e => { if (!menu.contains(e.target) && !nav.contains(e.target)) setMenu(false); });
nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });

/* Harare clock */
const clockFmt = new Intl.DateTimeFormat('en-GB', {timeZone: 'Africa/Harare', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
const tick = () => $$('.harare').forEach(t => t.textContent = clockFmt.format(new Date()));
tick(); setInterval(tick, 15000);

/* header shrinks once the page moves; transform only, so nothing below shifts */
const top = $('.top');
let small = false;
const onScroll = () => { const s = scrollY > 24; if (s !== small) { small = s; top.classList.toggle('small', s); } };
addEventListener('scroll', onScroll, {passive: true}); onScroll();

/* magnetic primary buttons, at most 6px */
for (const el of $$('.magnetic')) {
  el.addEventListener('pointermove', e => {
    if (reduced.matches || !fine.matches) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    el.style.transform = `translate(${(dx * 6).toFixed(1)}px,${(dy * 6).toFixed(1)}px)`;
  });
  el.addEventListener('pointerleave', () => el.style.transform = '');
}

/* copy email */
for (const b of $$('[data-copy]')) {
  b.hidden = false;
  const label = b.querySelector('span') || b, original = label.textContent;
  b.onclick = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(b.dataset.copy); ok = true; } catch {}
    label.textContent = ok ? 'Copied' : b.dataset.copy;
    b.classList.toggle('copied', ok);
    const status = $('#status'); if (status) status.textContent = ok ? 'Email address copied' : '';
    setTimeout(() => { label.textContent = original; b.classList.remove('copied'); }, 2200);
  };
}

/* screenshot zoom */
const zoom = $('#zoom');
if (zoom) {
  zoom.querySelector('button').onclick = () => zoom.close();
  zoom.onclick = e => { if (e.target === zoom) zoom.close(); };
  for (const b of $$('[data-full]')) b.onclick = () => {
    const img = zoom.querySelector('img'), thumb = b.querySelector('img');
    img.src = b.dataset.full; img.alt = thumb.alt; zoom.showModal();
  };
}

/* Ctrl K search */
const palette = $('#palette');
if (palette) {
  const field = palette.querySelector('input'), items = [...palette.querySelectorAll('.results a')], empty = palette.querySelector('.results p');
  const search = () => {
    const q = field.value.trim().toLowerCase();
    items.forEach(a => a.hidden = !a.textContent.toLowerCase().includes(q));
    empty.hidden = items.some(a => !a.hidden);
  };
  const open = () => { if (zoom?.open) zoom.close(); field.value = ''; search(); palette.showModal(); field.focus(); };
  const jump = $('.jump'); if (jump) { jump.hidden = false; jump.onclick = open; }
  palette.querySelector('div>button').onclick = () => palette.close();
  palette.onclick = e => { if (e.target === palette || e.target.closest('a')) palette.close(); };
  field.oninput = search;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.open ? palette.close() : open(); return; }
    if (!palette.open) return;
    if (e.key === 'Escape') { e.preventDefault(); palette.close(); return; } // a search field eats the first Escape otherwise
    const visible = items.filter(a => !a.hidden);
    if (!visible.length) return;
    if (e.key === 'Enter' && e.target === field) { e.preventDefault(); visible[0].click(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = visible.indexOf(document.activeElement), d = e.key === 'ArrowDown' ? 1 : -1;
      visible[i < 0 ? (d > 0 ? 0 : visible.length - 1) : (i + d + visible.length) % visible.length].focus();
    }
  });
}

/* code blocks: number lines, edge fade only while more code is hidden to the right */
for (const pre of $$('pre')) {
  const code = pre.querySelector('code');
  if (code && !code.querySelector('.ln')) {
    const start = +(pre.dataset.start || 1);
    code.innerHTML = code.innerHTML.split('\n').map((l, i) => `<span class="ln" data-n="${start + i}">${l || ' '}</span>`).join('');
  }
  const box = pre.parentElement;
  const fade = () => box.style.setProperty('--fade', pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 2 ? 1 : 0);
  pre.addEventListener('scroll', fade, {passive: true}); addEventListener('resize', fade); fade();
}

/* code walk: the explanation step in the middle of the screen lights its lines */
for (const walk of $$('.walk')) {
  const says = [...walk.querySelectorAll('.say')], lines = [...walk.querySelectorAll('.ln')];
  const show = say => {
    says.forEach(s => s.classList.toggle('on', s === say));
    const [a, b] = say.dataset.lines.split('-').map(Number);
    lines.forEach(l => { const n = +l.dataset.n; l.classList.toggle('hl', n >= a && n <= (b || a)); });
  };
  walk.classList.add('lit-code');
  show(says[0]);
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) show(e.target); }, {rootMargin: '-45% 0px -45% 0px'});
  says.forEach(s => io.observe(s));
  says.forEach(s => { s.tabIndex = 0; s.addEventListener('focus', () => show(s)); });
}

/* LedgerLift lab: two schedules over cents */
const lab = $('.lab');
if (lab) {
  const modes = [...lab.querySelectorAll('.modes button')], lanes = [...lab.querySelectorAll('.lanes div')];
  const run = lab.querySelector('.run'), step = lab.querySelector('.step');
  lab.querySelector('.controls').hidden = run.hidden = false;
  const invoice = 50000, amount = 30000, money = c => '$' + (c / 100).toFixed(0);
  let timer, frames, locked = false;
  const setLane = (i, label, done) => { lanes[i].querySelector('span').textContent = label; lanes[i].style.setProperty('--done', done / 100); };
  const total = (paid, label) => {
    lab.querySelector('.meter').style.setProperty('--cut', (100 - paid / (2 * amount) * 100) + '%');
    lab.querySelector('.outcome strong').textContent = money(paid);
    lab.querySelector('.outcome span').textContent = label;
  };
  const explain = t => lab.querySelector('.reason').textContent = t;
  function* schedule(lock) {
    let paid = 0;
    const firstRead = invoice - paid;
    let secondRead = lock ? null : invoice - paid;
    total(paid, 'Reading balance');
    setLane(0, 'Read ' + money(firstRead), 35); setLane(1, lock ? 'Waiting' : 'Read ' + money(secondRead), lock ? 0 : 35);
    explain(lock ? 'Clerk A locks the invoice. Clerk B waits.' : 'In this example, both clerks read $500 due before either writes.');
    yield;
    if (firstRead >= amount) paid += amount;
    total(paid, money(invoice - paid) + ' due');
    setLane(0, 'Paid ' + money(amount), 100);
    if (lock) secondRead = invoice - paid;
    setLane(1, 'Read ' + money(secondRead), 65);
    explain(lock ? 'Clerk A commits. Clerk B reads the new balance.' : 'Clerk B still has the old $500 balance.');
    yield;
    const approved = secondRead >= amount;
    if (approved) paid += amount;
    setLane(1, approved ? 'Paid ' + money(amount) : 'Refused', 100);
    total(paid, paid > invoice ? money(paid - invoice) + ' overpaid' : money(invoice - paid) + ' due');
    explain(approved ? 'Both $300 payments went through using the same balance.' : 'The second $300 payment exceeds the $200 left to pay.');
  }
  function advance(auto) {
    clearTimeout(timer);
    if (!frames) frames = schedule(locked);
    const {done} = frames.next();
    step.textContent = done ? 'Step through' : 'Next step';
    if (done) frames = null;
    else if (auto) { if (reduced.matches) advance(true); else timer = setTimeout(() => advance(true), 660); }
  }
  function play(lock) {
    locked = lock;
    modes.forEach((b, i) => b.setAttribute('aria-pressed', String(Boolean(i) === lock)));
    run.textContent = lock ? 'Replay without lock' : 'Replay with lock';
    lab.classList.toggle('safe', lock);
    frames = schedule(lock); advance(true);
  }
  step.onclick = () => advance(false);
  modes.forEach((b, i) => b.onclick = () => play(Boolean(i)));
  run.onclick = () => play(!locked);
}
})();
