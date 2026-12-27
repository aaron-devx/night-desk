// Buttons, pages and links around the 3D scene.
import { games, tools, about, contact, classic } from './content.js';
import { makeSound } from './sound.js';

const $ = id => document.getElementById(id), body = document.body;
const pages = Object.fromEntries([...games, ...tools, about, contact].map(p => [p.id, p]));
const groups = { games, tools }, order = [...games, ...tools, about, contact].map(p => p.id);
const sectionOf = id => games.some(g => g.id === id) ? 'games' : tools.some(t => t.id === id) ? 'tools' : id;
const sound = makeSound(); let stage = null, now = null, waiting = null, hintT = 0;

// ---- the page beside an object
const link = (label, href, cls) => { const a = document.createElement('a'); a.textContent = label; a.href = href; if (cls) a.className = cls; return a; };
const fill = p => {
  $('kind').textContent = p.kind; $('title').textContent = p.title; $('text').textContent = p.text || ''; $('text').hidden = !p.text; $('made').textContent = p.made || '';
  const list = $('list'); list.replaceChildren(); list.className = p.id === 'more' ? 'tight' : '';
  for (const [a, b, href] of p.list || []) { const dt = document.createElement('dt'), dd = document.createElement('dd'); if (href && p.id === 'more') dt.append(link(a, href)); else dt.textContent = a; if (href && p.id !== 'more') dd.append(link(b, href)); else dd.textContent = b; list.append(dt, dd); }
  $('links').replaceChildren(...(p.links || []).map(([a, h]) => link(a, h)));
  if (p.copy && navigator.clipboard) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Copy email'; b.onclick = () => navigator.clipboard.writeText(p.copy).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = p.copy; }); $('links').append(b); }
  document.querySelector('.scroll').scrollTop = 0; $('panel').classList.remove('tall');
};
const noise = { games: 'case', tools: 'paper', about: 'page', contact: 'phone' };
const show = id => {
  const p = pages[id]; if (id === now) return;
  if (p) { if (!stage.lit) light(true); fill(p); if (!now) { $('panel').hidden = false; } sound.play(noise[sectionOf(id)]); }
  else { $('panel').hidden = true; sound.play('back'); }
  const back = !p && now; now = p ? id : null; body.classList.toggle('open', !!p); stage.go(now); hint('');
  for (const a of $('nav').children) { const on = p && a.hash.slice(1) === sectionOf(id); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }
  if (p) $('title').focus({ preventScroll: true }); else if (back) $('nav').querySelector(`[href="#${sectionOf(back)}"]`)?.focus({ preventScroll: true });
};
const open = id => { const t = id || 'desk'; if (location.hash.slice(1) !== t) location.hash = t; route(t); };
const route = t => { const h = typeof t === 'string' ? t : location.hash.slice(1), id = groups[h] ? groups[h][0].id : h; if (!stage) { waiting = id; return; } show(pages[id] ? id : null); };
addEventListener('hashchange', () => route());
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); if (stage) sound.start(); const h = a.hash.slice(1); open(groups[h] ? groups[h][0].id : pages[h] ? h : null); });
const move = d => open(order[(order.indexOf(now) + d + order.length) % order.length]);
$('close').onclick = () => open(null); $('prev').onclick = () => move(-1); $('next').onclick = () => move(1);
addEventListener('keydown', e => { if (!now) return; if (e.key === 'Escape') open(null); else if (e.key === 'ArrowRight') move(1); else if (e.key === 'ArrowLeft') move(-1); });

// ---- on a phone the page is a sheet: pull up for more, flick down to put it back, swipe sideways for the next one
{
  const panel = $('panel'), text = panel.querySelector('.scroll'), sheet = matchMedia('(max-width: 820px), (max-aspect-ratio: 11/10)'); let g = null;
  panel.addEventListener('touchstart', e => { g = null; if (!sheet.matches || e.touches.length > 1) return; const t = e.touches[0]; g = { x: t.clientX, y: t.clientY, t: e.timeStamp, dx: 0, dy: 0, top: text.scrollTop <= 0 || !text.contains(e.target), way: '' }; }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (!g) return; const t = e.touches[0]; g.dx = t.clientX - g.x; g.dy = t.clientY - g.y; const ax = Math.abs(g.dx), ay = Math.abs(g.dy);
    if (!g.way) { if (ax + ay < 10) return; const more = text.scrollHeight > text.clientHeight + 4 && !panel.classList.contains('tall'); g.way = ax > ay * 1.4 ? 'side' : g.dy > 0 && g.top ? 'down' : g.dy < 0 && more ? 'up' : 'read'; }
    if (g.way === 'read') return; if (e.cancelable) e.preventDefault(); panel.classList.add('held');
    panel.style.translate = g.way === 'side' ? `${g.dx * .5}px 0` : g.way === 'down' ? `0 ${Math.max(0, g.dy)}px` : `0 ${Math.max(-24, g.dy * .25)}px`;
  }, { passive: false });
  const end = e => {
    if (!g) return; const { way, dx, dy } = g, quick = e.timeStamp - g.t < 260; g = null; panel.classList.remove('held'); panel.style.translate = ''; if (e.type === 'touchcancel') return;
    if (way === 'side' && Math.abs(dx) > (quick ? 34 : 80)) move(dx < 0 ? 1 : -1);
    else if (way === 'down' && dy > (quick ? 34 : 90)) panel.classList.contains('tall') ? panel.classList.remove('tall') : open(null);
    else if (way === 'up' && dy < -24) panel.classList.add('tall');
  };
  panel.addEventListener('touchend', end); panel.addEventListener('touchcancel', end);
}

// ---- lamp, sound, hints
const hint = t => { clearTimeout(hintT); $('hint').classList.toggle('on', !!t); if (t) { $('hint').textContent = t; hintT = setTimeout(() => $('hint').classList.remove('on'), 9000); } };
const light = on => {
  stage.light(on); body.classList.toggle('dark', !on); sound.play('lamp'); $('light').inert = on;
  if (on) { stage.start(); setTimeout(() => { if (!now) hint(stage.panMax ? 'Drag to look around. Tap anything, even the cat.' : stage.touch ? 'Tap anything, even the cat.' : 'Click anything, even the cat.'); }, 1600); } else hint('');
};
const label = () => { $('sound').textContent = sound.on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', sound.on); };
$('sound').onclick = () => { if (!sound.ready && sound.on) sound.start(); else sound.toggle(); label(); }; label();
$('light').onclick = () => { sound.start(); light(true); };

const heard = {
  hover: n => { $('label').classList.toggle('on', !!n); if (n) { $('label').textContent = n; sound.play('tick'); } },
  label: ([x, y]) => { const el = $('label'), w = el.offsetWidth / 2 + 8; el.style.transform = `translate(${Math.min(innerWidth - w, Math.max(w, x))}px, ${Math.max(60, y)}px) translate(-50%, -100%)`; },
  pick: id => { sound.start(); if (id) open(id); else if (now) open(null); },
  light: on => { sound.start(); light(on); if (!on && now) open(null); },
  purr: v => sound.purr(v), bat: () => sound.play('yarn'), yarn: () => { sound.start(); sound.play('yarn'); }, bump: () => sound.play('yarn'), mug: () => { sound.start(); sound.play('mug'); }, panned: () => hint(''),
};

// ---- if the 3D scene can't run here, everything is still readable as a plain page
const plain = () => {
  const el = $('plain'), add = (tag, t, to = el) => { const n = document.createElement(tag); n.textContent = t; to.append(n); return n; };
  add('h1', about.title); add('p', about.text); add('p', 'The 3D desk can’t run in this browser, so here is everything on it.');
  for (const p of [...games, ...tools, { ...about, title: 'About' }, contact]) { add('h2', p.title); if (p.text) add('p', p.text); for (const [a, b, h] of p.list || []) { const l = add('p', ''); if (h) l.append(link(a, h), ': ' + b); else l.textContent = a + ': ' + b; } const l = add('p', ''); (p.links || []).filter(([, h]) => h[0] !== '#').forEach(([a, h]) => l.append(link(a, h), '  ')); }
  el.hidden = false; $('intro').hidden = true; $('nav').hidden = true; $('sound').hidden = true;
};

try {
  const { makeStage } = await import('./stage.js');
  stage = await makeStage({ canvas: $('scene'), emit: (e, v) => heard[e]?.(v), progress: k => { $('bar').style.scale = `${k} 1`; } });
  body.classList.add('ready'); $('light').disabled = false; $('lighttext').textContent = 'Turn on the light';
  const first = waiting || location.hash.slice(1); if (first && first !== 'desk') route(first);
  window.desk = stage; window.ready = true;
} catch (e) { console.error(e); plain(); window.ready = true; }
