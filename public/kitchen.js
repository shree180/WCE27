import {spring, calm} from './spring.js';
import {icon} from './icons.js';
import {catalogue, serviceURL} from './catalogue.js';
import map from './kitchen-map.js';

// The kitchen on the home page. The room is rendered ahead of time; this file only chooses which frame to show.
// Six real things that go wrong, and the repair in the catalogue each one belongs to.
export const faults = {
  tap:    {name: 'Dripping tap', task: 'Leaking tap', person: 'plumber', icon: 'tap', done: 'No more drip.'},
  lamp:   {name: 'Dead lamp', task: 'Light fitting', person: 'electrician', icon: 'light', done: 'And there’s light.'},
  shelf:  {name: 'Slipping shelf', task: 'Shelf installation', person: 'carpenter', icon: 'shelf', done: 'Level again.'},
  switch: {name: 'Loose socket', task: 'Switch or socket repair', person: 'electrician', icon: 'socket', done: 'Back in the wall.'},
  door:   {name: 'Hanging door', task: 'Cupboard repair', person: 'carpenter', icon: 'cupboard', done: 'Shuts properly now.'},
  fan:    {name: 'Stuck fan', task: 'Fan repair', person: 'electrician', icon: 'fan', done: 'Feel that?'},
};
const order = Object.keys(faults);
// How far along each rendered frame is. 0 is the broken picture underneath; past 1 is the overshoot.
const steps = {shelf: [.25, .55, .85, 1, 1.14], door: [.3, .65, 1, 1.12], switch: [.35, .7, 1, 1.15]};
const hit = { // tap targets: centre x, centre y, width, height as fractions of the picture
  desk: {tap: [.746, .645, .10, .19], lamp: [.652, .265, .075, .11], shelf: [.785, .435, .2, .16], switch: [.605, .518, .058, .1], door: [.641, .895, .078, .2], fan: [.898, .2, .11, .19]},
  phone: {tap: [.59, .70, .3, .135], lamp: [.857, .415, .25, .1], shelf: [.70, .575, .46, .105], switch: [.196, .626, .2, .08], door: [.25, .915, .27, .13], fan: [.217, .463, .3, .15]},
};

// What you have repaired stays repaired while you look around the rest of the app.
const fixed = new Set();
const booking = task => serviceURL(catalogue.find(item => item.task === task));

export function kitchen(root, {signal}) {
  const narrow = matchMedia('(max-width:620px)'); let view, alive = 0, wake;
  signal.addEventListener('abort', () => { alive = -1; clearTimeout(wake); });
  const stage = root.querySelector('.stage'), dock = root.querySelector('.dock'), say = root.querySelector('[data-say]');

  function build() {
    if (alive < 0) return; const id = ++alive; view = narrow.matches ? 'phone' : 'desk'; const {regions, points} = map[view], [big, small] = view === 'desk' ? [2400, 1500] : [1080, 720];
    const pic = lamp => `srcset="/img/${view}-${lamp}-${small}.webp ${small}w, /img/${view}-${lamp}-${big}.webp ${big}w" sizes="${view === 'desk' ? 'max(100vw,178svh)' : '100vw'}"`;
    const layer = lamp => `<div class="layer" data-lamp="${lamp}"><img ${lamp ? `data-${pic(1)}` : pic(0)} alt="" decoding="async">${Object.entries(regions).map(([k, [x, y, w, h]]) =>
      `<canvas data-part="${k}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"></canvas>`).join('')}</div>`;
    stage.dataset.view = view;
    stage.innerHTML = `<img class="shade" src="/img/${view}-shade.webp" alt="">${layer(0)}${layer(1)}
      <i class="drop" style="left:${points.spout[0] * 100}%;top:${points.spout[1] * 100}%;--fall:${view === 'desk' ? 14.6 : 11.5}cqh"></i>
      ${order.map(k => { const [x, y, w, h] = hit[view][k]; return `<button class="spot" data-fix="${k}" style="left:${(x - w / 2) * 100}%;top:${(y - h / 2) * 100}%;width:${w * 100}%;height:${h * 100}%"><span class="sr">${faults[k].name}. Fix it</span></button>`; }).join('')}
      <div class="tag" hidden></div>`;
    const [day, lit] = stage.querySelectorAll('.layer'), sun = day.querySelector('img');
    sun.decode().catch(() => {}).then(() => { if (id === alive) { stage.classList.add('sunny'); setTimeout(() => id === alive && ready(id, lit), 60); } });
    parts = {}; tag = stage.querySelector('.tag');
    for (const k of Object.keys(steps)) parts[k] = part(k);
    parts.fan = fan(); parts.lamp = lamp(lit); parts.tap = {set: on => stage.classList.toggle('dry', on)};
    for (const k of fixed) parts[k].set(true, true);
  }
  let parts = {}, tag;
  const strips = {};
  const strip = (k, l) => strips[`${view}-${k}-${l}`] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `/img/${view}-${k}-${l}.webp`; });
  const boards = k => [...stage.querySelectorAll(`canvas[data-part="${k}"]`)];

  function painter(k, count) {
    const c = boards(k); let shown = -1, imgs = [];
    const load = (l = 0) => imgs[l] ? Promise.resolve() : strip(k, l).then(i => { imgs[l] = i; c[l].width = i.width; c[l].height = i.height / count; const s = shown; shown = -2; draw(s); }).catch(() => {});
    const draw = f => { if (f === shown) return; shown = f; c.forEach((b, l) => { const i = imgs[l]; if (!i) return; const g = b.getContext('2d'); g.clearRect(0, 0, b.width, b.height); if (f >= 0) g.drawImage(i, 0, f * b.height, b.width, b.height, 0, 0, b.width, b.height); }); };
    return {load, draw};
  }
  function part(k) {
    const at = steps[k], p = painter(k, at.length);
    const s = spring(x => { let best = -1, d = Math.abs(x); at.forEach((t, i) => { if (Math.abs(t - x) < d) { d = Math.abs(t - x); best = i; } }); p.draw(best); }, {damping: .38, response: k === 'shelf' ? .42 : .34});
    return {load: p.load, set: (on, now) => now ? s.set(+on) : s.to(+on)};
  }
  // Nothing drips, flickers or spins while the kitchen is off screen.
  const watchers = [on => stage.classList.toggle('away', !on)], watch = f => watchers.push(f);
  const eye = new IntersectionObserver(([e]) => watchers.forEach(f => f(e.isIntersecting))); eye.observe(stage);
  signal.addEventListener('abort', () => eye.disconnect());
  function fan() {
    const p = painter('fan', 8), id = alive; let on = false, speed = 0, turn = 0, last, raf = 0, seen = true;
    const tick = now => {
      if (id !== alive) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
      speed += ((on ? 26 : 0) - speed) * Math.min(1, dt * (on ? 1.6 : 1.1)); turn += speed * dt; p.draw(Math.floor(turn) % 8);
      if (!on && speed < 1.2) { raf = 0; p.draw(-1); return; }
      raf = seen ? requestAnimationFrame(tick) : 0;
    };
    const go = () => { if (!raf && !calm.matches && (on || speed > 1)) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    watch(on => { seen = on; if (on) go(); });
    return {load: p.load, set: v => { on = v; if (calm.matches) p.draw(v ? 0 : -1); else go(); }};
  }
  // The lamp-lit frames are half the download, so they wait for the first sign of interest.
  const warm = () => Promise.all(Object.entries(parts).map(([k, p]) => k === 'lamp' ? 0 : p.load?.(1)));
  function lamp(layer) {
    let want = false; const show = (on, now) => { layer.classList.remove('faulty'); layer.classList.toggle('steady', now); layer.classList.toggle('on', on); };
    return {load: () => { const i = layer.querySelector('img'); if (!i.srcset) { i.sizes = i.getAttribute('sizes'); i.srcset = i.dataset.srcset; } return i.decode().catch(() => {}); }, set: (on, now) => { want = on; if (on) warm().then(() => want && show(true, now)); else show(false, now); }};
  }
  async function ready(id, lit) {
    await Promise.all(Object.values(parts).map(p => p.load?.())); if (id !== alive) return;
    if (!fixed.has('lamp')) lit.classList.add('faulty');
    for (const e of ['pointerover', 'focusin']) root.addEventListener(e, warm, {once: true, passive: true, signal});
    if (fixed.size < order.length) wake = setTimeout(() => id === alive && hint(), 900);
  }

  // One label at a time: what just got fixed, or the next thing worth tapping.
  function place(k, html, cls) {
    const [x, y, w, h] = hit[view][k];
    tag.hidden = false; tag.className = 'tag ' + cls; tag.innerHTML = html;
    const above = k === 'tap' || k === 'shelf' || k === 'door' || (k === 'lamp' && view === 'desk'); tag.dataset.at = above ? 'above' : 'below';
    const box = stage.getBoundingClientRect(), seen = root.getBoundingClientRect(), tw = tag.offsetWidth, th = tag.offsetHeight;
    const cx = box.left + x * box.width, minX = Math.max(seen.left, 0) + 14, maxX = Math.min(seen.right, innerWidth) - tw - 14;
    const px = Math.min(maxX, Math.max(minX, cx - tw / 2)); let py = above ? (y - h / 2) * box.height - th - 10 : (y + h / 2) * box.height + 10;
    tag.style.left = px - box.left + 'px'; tag.style.top = py + 'px'; tag.style.setProperty('--nib', Math.min(tw - 22, Math.max(22, cx - px)) + 'px');
    tag.getAnimations().forEach(a => a.cancel());
    if (!calm.matches) tag.animate([{opacity: 0, transform: 'scale(.94)'}, {opacity: 1, transform: 'none'}], {duration: 220, easing: 'cubic-bezier(.23,1,.32,1)'});
  }
  const hint = () => { const k = order.find(k => !fixed.has(k)); if (k) place(k, `<button data-fix="${k}" tabindex="-1"><b>${faults[k].name}</b> Tap to fix</button>`, 'hint'); };

  function set(k, on) {
    clearTimeout(wake); on ? fixed.add(k) : fixed.delete(k); parts[k].set(on);
    const f = faults[k], all = fixed.size === order.length;
    if (on) place(k, `<div><b>${f.done}</b><span>At yours, ${f.person === 'electrician' ? 'an' : 'a'} ${f.person} does this.</span></div><a class="btn sm" href="${booking(f.task)}">Book it</a>`, 'fixed'); else tag.hidden = true;
    // The label steps aside after a moment, unless someone is on it, and points at the next thing.
    const move = () => { if (tag.matches(':hover, :focus-within')) wake = setTimeout(move, 1500); else if (all) tag.hidden = true; else hint(); };
    if (on) wake = setTimeout(move, 5200);
    say.textContent = on ? `${f.name}: fixed. ${all ? 'Everything in the kitchen works.' : `${order.length - fixed.size} left.`}` : `${f.name}: broken again.`;
    paint();
  }
  function paint() {
    dock.querySelectorAll('[data-fix]').forEach(b => { const on = fixed.has(b.dataset.fix); b.setAttribute('aria-pressed', on); });
    dock.querySelector('[data-count]').textContent = fixed.size === order.length ? 'All fixed' : fixed.size ? `${fixed.size} of ${order.length} fixed` : 'Six things are broken';
    dock.querySelector('[data-reset]').hidden = !fixed.size;
  }
  dock.innerHTML = `<p data-count></p><ul>${order.map(k => `<li><button class="moves" data-fix="${k}" aria-pressed="false" aria-label="${faults[k].name}" title="${faults[k].name}">${icon(faults[k].icon, 34)}<i>${icon('check', 14)}</i></button></li>`).join('')}</ul><button class="again" data-reset hidden>${icon('undo', 20)}<span>Break it again</span></button>`;
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-fix]'); if (b) { const k = b.dataset.fix; set(k, !fixed.has(k)); return; }
    if (e.target.closest('[data-reset]')) { clearTimeout(wake); [...fixed].forEach(k => parts[k].set(false)); fixed.clear(); tag.hidden = true; say.textContent = 'Everything is broken again.'; paint(); dock.querySelector('[data-fix]').focus({preventScroll: true}); }
  });
  narrow.addEventListener('change', build, {signal}); addEventListener('resize', () => { if (tag) tag.hidden = true; }, {signal});
  build(); paint();
}
