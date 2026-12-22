import {icon, objects, controls} from './icons.js';
import {spring, calm} from './spring.js';
import {jobs} from './data.js';
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];

const css = getComputedStyle(document.documentElement), hex = v => css.getPropertyValue(v).trim();
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.length === 4 ? h[(i + 1) / 2].repeat(2) : h.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + .05) / (y + .05)).toFixed(1); };
const chip = ([v, name, use, on], cls = '') => { const bg = hex(v), fg = hex(on); return `<div class="${cls}" style="background:${bg};color:${fg}"><strong>${name}</strong><small>${use}<br>${bg}, text at ${ratio(bg, fg)}:1</small></div>`; };
$('.paint').innerHTML = chip(['--wall', 'Wall', 'The kitchen, headers, the brand', '--paper']) + chip(['--ceramic', 'Sink', 'Page background', '--ink']) + chip(['--marigold', 'Cupboard', 'The next step', '--ink']) + chip(['--ink', 'Counter', 'Text', '--paper'])
  + `<div class="thin">${[['--chilli', 'Toolbox', 'Changed or wrong', '--paper'], ['--leaf', 'Plant', 'Agreed, done', '--paper'], ['--rani', 'Rani', 'The worker’s side', '--paper'], ['--night', 'Night', 'The end of the job', '--paper']].map(c => chip(c)).join('')}</div>`;

const names = {tap: 'Leaking tap', signal: 'No signal'}; jobs.forEach(j => names[j.icon] = j.name);
$('.objs').innerHTML = objects.map(n => `<li><button class="moves" data-ob>${icon(n, 72)}${names[n]}</button></li>`).join('');
$('.objs').addEventListener('click', e => { const b = e.target.closest('[data-ob]'); if (!b) return; b.classList.remove('moves', 'on'); void b.offsetWidth; b.classList.add('moves', 'on'); setTimeout(() => b.classList.remove('on'), 1900); });
$('.ctrls').innerHTML = controls.map(n => `<li>${icon(n, 30)}</li>`).join('');

$('.moves4').innerHTML = [
  ['settle', 'Settle', 'A repair has weight. It overshoots once and stops.', 'Spring, damping 0.38, response 0.42 s', '<div class="plank"></div>'],
  ['carry', 'Carry', 'The booking stays put while the step under it changes. Forward goes left, back goes right.', '460 ms, drawer curve', `<div class="cards"><b>${icon('tap', 30)}Leaking tap</b><span>Choose</span></div>`],
  ['sun', 'Sunlight', 'Time passes as light across the wall. It also stands in for loading.', 'Spring, damping 1, response 1.5 s', [...Array(7)].map((_, i) => `<img src="img/hour-${i}-s.webp" alt="" loading="lazy" style="opacity:${i ? 0 : 1}">`).join('')],
  ['press', 'Press', 'Every control answers the finger at once, before anything loads.', '160 ms, scale 0.97', '<button class="btn" data-press style="min-width:200px;min-height:64px;font-size:1.25rem">Press me</button>'],
].map(([k, n, p, spec, demo]) => `<article class="mv" data-mv="${k}"><div class="demo">${demo}</div><div class="txt"><div><h3>${n}</h3><p>${p}<code>${spec}</code></p></div>${k === 'press' ? '' : `<button class="btn sm quiet" data-play="${k}">Play</button>`}</div></article>`).join('');
const plank = spring(x => $('.plank').style.transform = `rotate(${6.5 * (1 - x)}deg)`, {damping: .38, response: .42}), sun = spring(x => $$('[data-mv=sun] img').forEach((im, i) => { const d = x - i; im.style.opacity = d >= 0 && d < 1 ? 1 : d < 0 && d > -1 ? 1 + d : 0; }), {damping: 1, response: 1.5});
let up = 0, late = 0, step = 0, dir = 1;
const play = {
  settle: () => plank.to(up ^= 1), sun: () => sun.to(late = late ? 0 : 6),
  carry: () => { if (step + dir > 2 || step + dir < 0) dir *= -1; step += dir; const box = $('.cards'), old = $('.cards>span:last-child'), s = document.createElement('span'); s.textContent = ['Choose', 'Approve', 'Done'][step]; box.append(s); if (calm.matches) { old.remove(); return; } const o = {duration: 460, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'both'}; s.animate([{transform: `translateX(${dir * 100}%)`}, {transform: 'none'}], o); old.animate([{transform: 'none', opacity: 1}, {transform: `translateX(${dir * -40}%)`, opacity: 0}], o).onfinish = () => old.remove(); },
};
$('.moves4').addEventListener('click', e => { const b = e.target.closest('[data-play]'); if (b) play[b.dataset.play](); });

const send = $('[data-sends]'); send.addEventListener('click', () => {
  if (send.dataset.busy) return; send.dataset.busy = 1; const petal = 'M24 16.3l2.53 2.53L37.4 7.96a20.9 20.9 0 0 0-26.8 0l10.87 10.87Z';
  send.innerHTML = `<svg class="jaali-load" viewBox="0 0 48 48" width="26" height="26" fill="currentColor" aria-hidden="true">${[0, 90, 180, 270].map(a => `<path d="${petal}" transform="rotate(${a} 24 24)"/>`).join('')}</svg><span role="status">Sending</span>`;
  setTimeout(() => { send.innerHTML = `${icon('check')}<span role="status">Price sent</span>`; setTimeout(() => { send.innerHTML = '<span>Send price</span>'; delete send.dataset.busy; }, 1800); }, 1500);
});
const f = $('#f1'), err = $('#f1e'); f.addEventListener('input', () => { const n = f.value.replace(/\D/g, '').length, ok = n === 10; f.setAttribute('aria-invalid', !ok); err.textContent = ok ? '' : `That’s ${n} digit${n === 1 ? '' : 's'}. We need 10.`; });
$('.parts .seg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) $$('.parts .seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
