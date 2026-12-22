import {icon} from './icons.js';
import {spring, calm} from './spring.js';
import {kitchen} from './scene.js';
import {trades, find, jobs, money, slots, days, people, face, answers} from './data.js';
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const {gsap, ScrollTrigger, Flip} = window; gsap?.registerPlugin(ScrollTrigger, Flip);
$$('[data-icon]').forEach(i => i.innerHTML = icon(i.dataset.icon));
const book = name => 'app.html?repair=' + encodeURIComponent(name);

kitchen($('.hero'));

/* ---------- search ---------- */
{
  const form = $('.ask'), q = $('#q'), list = $('#found'); let at = -1, hits = [];
  const show = () => {
    const text = q.value.trim(); hits = text ? find(text).slice(0, 5) : []; at = hits.length ? 0 : -1; list.hidden = !text; q.setAttribute('aria-expanded', !!text);
    list.innerHTML = hits.map((j, i) => `<li role="option" id="hit${i}" class="moves" aria-selected="${i === at}">${icon(j.icon, 34)}${j.name}<small>${j.trade}</small></li>`).join('') || '<li class="none">No match yet. Try “tap”, “fan” or “cupboard”.</li>'; mark();
  };
  const mark = () => { $$('[role=option]', list).forEach((li, i) => { li.setAttribute('aria-selected', i === at); li.classList.toggle('on', i === at); }); at < 0 ? q.removeAttribute('aria-activedescendant') : q.setAttribute('aria-activedescendant', 'hit' + at); };
  const close = () => { list.hidden = true; q.setAttribute('aria-expanded', false); };
  q.addEventListener('input', show); q.addEventListener('focus', () => q.value.trim() && show());
  q.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (!hits.length || list.hidden) return; if (e.key === 'ArrowDown') { at = (at + 1) % hits.length; e.preventDefault(); mark(); } if (e.key === 'ArrowUp') { at = (at + hits.length - 1) % hits.length; e.preventDefault(); mark(); } });
  list.addEventListener('pointerdown', e => e.preventDefault());
  list.addEventListener('click', e => { const li = e.target.closest('[role=option]'); if (li) location.href = book(hits[+li.id.slice(3)].name); });
  form.addEventListener('submit', e => { e.preventDefault(); if (!q.value.trim()) { $('#repairs').scrollIntoView(); return; } if (list.hidden) show(); if (at >= 0) location.href = book(hits[at].name); });
  document.addEventListener('pointerdown', e => form.contains(e.target) || close());
}

/* ---------- trades ---------- */
{
  const list = $('.trade-list'), pics = $('.trade-pics'); let now = 0;
  list.innerHTML = trades.map((t, i) => `<div class="trade${i ? '' : ' open'}"><img src="img/${t.pic}-800.webp" alt="${t.alt}" loading="lazy" width="800" height="640"><h3><button aria-expanded="${!i}" aria-controls="t${i}">${t.name}</button></h3>
    <div class="trade-body" id="t${i}"><div><ul class="jobs">${t.jobs.map(([n, ic]) => `<li><a class="moves" href="${book(n)}">${icon(ic, 42)}${n}${icon('next', 20)}</a></li>`).join('')}</ul></div></div></div>`).join('');
  pics.innerHTML = trades.map((t, i) => `<img src="img/${t.pic}.webp" alt="" loading="lazy" style="z-index:${i ? 0 : 1}">`).join('');
  const open = i => {
    if (i === now) return; const down = i > now, im = $$('img', pics); now = i;
    $$('.trade', list).forEach((d, k) => { d.classList.toggle('open', k === i); $('button', d).setAttribute('aria-expanded', k === i); });
    im.forEach(x => { if (x !== im[i] && x.style.zIndex > 1) x.style.zIndex = 1; }); const top = Math.max(...im.map(x => +x.style.zIndex)); im.forEach(x => x.style.zIndex = Math.max(0, x.style.zIndex - 1)); im[i].style.zIndex = top + 1;
    im[i].getAnimations().forEach(a => a.cancel());
    if (!calm.matches) im[i].animate([{clipPath: down ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)'}, {clipPath: 'inset(0)'}], {duration: 620, easing: 'cubic-bezier(.77,0,.175,1)'});
  };
  list.addEventListener('click', e => { const b = e.target.closest('h3 button'); if (b) open($$('h3 button', list).indexOf(b)); });
}

/* ---------- how: one booking, four moments ---------- */
{
  const row = (p, sel) => `<div class="mini${sel ? ' sel' : ''}">${face(p)}<span><strong>${p.name}</strong><small>${p.years} years, ${p.jobs} jobs</small></span>${sel ? icon('check') : ''}</div>`;
  const views = [
    `<h4>What’s wrong?</h4><div class="fig"><img src="img/tap-800.webp" alt="" loading="lazy"></div><p style="color:var(--ink)">“It drips all night, even when it’s shut tight.”</p><div class="chips"><span class="sel">12–2 pm</span><span>3–5 pm</span></div><span class="btn">Request a visit</span>`,
    `<h4>Three plumbers are free</h4>${people.map((p, i) => row(p, !i)).join('')}<p class="quote-mark">“Explained the price before she opened the box.”<small>Example review from a finished job</small></p><span class="btn">Invite Asha</span>`,
    `<h4>Asha’s price</h4><b class="big">₹600</b><div class="bill"><div>Labour <b>₹450</b></div><div>Washer kit <b>₹150</b></div><div>Visit <b>₹0</b></div></div><p>Work starts when you approve.</p><span class="btn">Approve ₹600</span>`,
    `<h4>All yours again</h4><div class="fig"><img src="img/hour-3.webp" alt="" loading="lazy" style="object-position:86% 50%"></div><div class="bill"><div>Approved <b>₹600</b></div><div>Paid to Asha <b>₹600</b></div></div><span class="btn ink">Save receipt</span>`,
  ];
  const states = ['Tomorrow, choose a time', 'Tomorrow, 12–2 pm', 'Asha is at your place', 'Finished tomorrow, 1.10 pm'];
  const head = i => `${icon('tap', 42)}<div><strong>Leaking tap</strong><span>${states[i]}</span></div>`;
  const steps = $$('.steps li'), job = $('.phone-rail .job'), reel = $('.phone-rail .reel'); let now = -1;
  steps.forEach((li, i) => { const d = document.createElement('div'); d.className = 'phone small'; d.inert = true; d.innerHTML = `<div class="job">${head(i)}</div><div class="reel"><div class="view">${views[i]}</div></div>`; li.append(d); });
  $('.phone-rail .phone').inert = true;
  const go = i => {
    if (i === now) return; const forward = i > now, first = now < 0, old = $('.view:last-child', reel); now = i;
    steps.forEach((s, k) => s.classList.toggle('now', k === i)); job.innerHTML = head(i);
    const v = document.createElement('div'); v.className = 'view'; v.innerHTML = views[i]; reel.append(v);
    if (first || calm.matches) { old?.remove(); return; }
    $$('.view', reel).slice(0, -2).forEach(x => x.remove());
    v.animate([{transform: `translateX(${forward ? 100 : -100}%)`}, {transform: 'none'}], {duration: 460, easing: 'cubic-bezier(.32,.72,0,1)'});
    old.animate([{transform: 'none', opacity: 1}, {transform: `translateX(${forward ? -40 : 40}%)`, opacity: 0}], {duration: 460, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards'}).onfinish = () => old.remove();
    $('.job span', job)?.animate([{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}], {duration: 260, easing: 'cubic-bezier(.23,1,.32,1)'});
  };
  go(0);
  if (ScrollTrigger) steps.forEach((s, i) => ScrollTrigger.create({trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: t => t.isActive && go(i)}));
}

/* ---------- price ---------- */
{
  const slip = $('.slip'), text = {
    waiting: 'On hold until you decide.', approved: 'Approved. Work carries on at ₹700.', declined: 'Declined. Work stays on hold until you agree on a price.'};
  slip.innerHTML = `<header><span>Leaking tap</span><small>Example quote</small></header><div class="roll" aria-hidden="true"><span class="rs">₹</span>${[6, 5, 0].map(() => `<span><b>${[...Array(10)].map((_, n) => `<i>${n}</i>`).join('')}</b></span>`).join('')}</div><p class="sr" data-total></p>
    <dl><div><dt>Labour</dt><dd>₹500</dd></div><div class="new"><dt>Parts<small>Second washer kit</small></dt><dd><s>₹150</s>₹200</dd></div><div><dt>Visit</dt><dd>₹0</dd></div></dl>
    <p class="out" role="status"></p><div class="acts"></div>`;
  const roll = n => { String(n).split('').forEach((d, i) => { const b = $$('.roll b', slip)[i]; b.style.transform = `translateY(-${d * 10}%)`; b.style.transitionDelay = i * 50 + 'ms'; }); $('[data-total]', slip).textContent = 'Total ' + money(n); };
  const set = (s, focus) => {
    slip.dataset.state = s; $('.new dd', slip).innerHTML = s === 'declined' ? '<s>₹200</s>₹150' : '<s>₹150</s>₹200'; $('.out', slip).textContent = text[s]; roll(s === 'declined' ? 650 : 700);
    $('.acts', slip).innerHTML = s === 'waiting' ? '<button class="btn" data-to="approved">Approve ₹700</button><button class="btn quiet" data-to="declined">Decline</button>' : `<button class="btn quiet" data-to="waiting">${icon('undo', 20)}Try the other answer</button>`;
    if (focus) $('.acts button', slip).focus({preventScroll: true});
  };
  slip.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) set(b.dataset.to, true); });
  set('waiting'); roll(650);
  // The price moves in front of you once: that is the whole point of the section.
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); setTimeout(() => slip.dataset.state === 'waiting' && roll(700), 700); } }, {threshold: .55}).observe(slip);
}

/* ---------- when: the sun follows the window you choose ---------- */
{
  const sky = $('.sky'), pick = $('.when-pick'), list = days(), small = matchMedia('(max-width:620px)').matches; let day = 0, slot = list[0].open.findIndex(Boolean);
  sky.innerHTML = [...Array(7)].map((_, i) => `<img data-src="img/hour-${i}${small ? '-s' : ''}.webp" alt="">`).join('');
  const im = $$('img', sky), sun = spring(x => { im.forEach((el, i) => { const d = x - i; el.style.opacity = d >= 0 && d < 1 || i === 0 && x < 0 ? 1 : d < 0 && d > -1 ? 1 + d : 0; }); }, {value: slot * 3, damping: 1, response: 1.5});
  const draw = () => {
    pick.innerHTML = `<div class="pick"><div class="slots" role="group" aria-label="Visit window">${slots.map(([n], i) => `<button data-slot="${i}" aria-pressed="${i === slot}" ${list[day].open[i] ? '' : 'disabled'}>${n}<small>${['Morning', 'Midday', 'Afternoon'][i]}</small></button>`).join('')}</div></div>
      <div class="pick"><div class="days" role="group" aria-label="Visit day">${list.map((d, i) => `<button data-day="${i}" aria-pressed="${i === day}">${d.name}<small>${d.date}</small></button>`).join('')}</div></div>`;
  };
  pick.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset.slot, x = $('.days', pick).scrollLeft;
    if (s) slot = +s; else { day = +b.dataset.day; if (!list[day].open[slot]) slot = list[day].open.findIndex(Boolean); }
    draw(); $('.days', pick).scrollLeft = x; $(s ? `[data-slot="${slot}"]` : `[data-day="${day}"]`, pick).focus({preventScroll: true}); sun.to(slot * 3);
  });
  draw(); sun.set(slot * 3);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); im.forEach(i => i.src = i.dataset.src); } }, {rootMargin: '900px'}).observe(sky);
}

/* ---------- hire: the same three people, two ways round ---------- */
{
  const ul = $('.people ul'), copy = $('[data-hire-text]'), total = p => p.labour + p.parts;
  const text = {pick: 'Read their reviews from finished jobs, then invite one person. If they can’t come, choose someone else.', bids: 'Everyone free at your time sends a private price for labour and parts. You pick one, and still approve the final quote.'};
  const li = (p, way) => `<li data-flip-id="${p.id}">${face(p)}<div><strong>${p.name}</strong><p>${way === 'pick' ? `${p.years} years’ experience, ${p.jobs} jobs done` : p.says}</p></div><div class="bid">${way === 'pick' ? `${p.rating}<small>out of 5</small>` : `${money(total(p))}<small>${money(p.parts)} is parts</small>`}</div></li>`;
  const show = way => {
    const state = Flip && !calm.matches && ul.children.length ? Flip.getState($$('li', ul)) : null;
    ul.innerHTML = [...people].sort((a, b) => way === 'pick' ? b.rating - a.rating : total(a) - total(b)).map(p => li(p, way)).join(''); copy.textContent = text[way];
    if (state) { Flip.from(state, {targets: $$('li', ul), duration: .55, ease: 'power3.inOut'}); gsap.from($$('.bid', ul), {opacity: 0, y: 10, duration: .35, delay: .12, stagger: .05, ease: 'power3.out'}); }
  };
  $('.hire .seg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.getAttribute('aria-pressed') === 'true') return; $$('.hire .seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); show(b.dataset.way); });
  show('pick');
}

/* ---------- workers: a deck you can throw ---------- */
{
  const offers = [{pic: 'rani', job: 'Switch or socket repair', when: 'Today, 3–5 pm'}, {pic: 'sky', job: 'Fan repair', when: 'Tomorrow, 9–11 am'}, {pic: 'peacock', job: 'Light fitting', when: 'Tomorrow, 12–2 pm'}];
  const deck = $('.deck'), act = $('.deck-act'); let left = [...offers], took = 0;
  const rest = i => `translateY(${i * -34}px) scale(${1 - i * .055})`;
  const draw = () => {
    deck.innerHTML = left.length ? left.map((o, i) => `<article class="offer" style="z-index:${9 - i};transform:${rest(i)}" ${i ? 'aria-hidden="true"' : ''}><img src="img/${o.pic}.webp" alt="" loading="lazy"><div><strong>${o.job}</strong><p>${icon('clock', 20)}${o.when}</p><p>${icon('pin', 20)}Shivaji Nagar</p></div><span class="verdict yes">Taking it</span><span class="verdict no">Passing</span></article>`).join('')
      : `<div class="empty">${took ? `${took === 1 ? 'One visit' : took === 2 ? 'Two visits' : 'Three visits'} on your calendar` : 'You passed on all three. That’s fine too.'}<button class="btn ink sm" data-again>Deal them again</button></div>`;
    act.innerHTML = left.length ? `<button class="btn quiet" data-go="-1">Pass</button><button class="btn ink" data-go="1">Take it</button>` : ''; if (left.length) grab(deck.firstElementChild);
  };
  const throwIt = (card, dir, vx = 0) => {
    if (card.dataset.gone) return; card.dataset.gone = 1; if (dir > 0) took++;
    $(dir > 0 ? '.yes' : '.no', card).style.opacity = 1; const from = card.x?.value ?? 0;
    $$('.offer', deck).slice(1).forEach((c, i) => c.animate([{transform: rest(i + 1)}, {transform: rest(i)}], {duration: calm.matches ? 0 : 320, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards'}));
    const out = card.animate([{transform: `translateX(${from}px) rotate(${from * .05}deg)`, opacity: 1}, {transform: `translateX(${dir * 620}px) rotate(${dir * 22}deg)`, opacity: calm.matches ? 0 : 1}], {duration: calm.matches ? 1 : Math.max(200, 420 - Math.abs(vx) * .08), easing: 'cubic-bezier(.3,.6,.6,1)', fill: 'forwards'});
    out.onfinish = () => { left.shift(); draw(); };
  };
  const grab = card => {
    let x0, y0, id, trail = [], on; const x = card.x = spring(v => { card.style.transform = `translateX(${v}px) rotate(${v * .05}deg)`; $('.yes', card).style.opacity = Math.min(1, Math.max(0, v / 90)); $('.no', card).style.opacity = Math.min(1, Math.max(0, -v / 90)); }, {damping: .78, response: .34}); let base = 0;
    card.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; base = x.value; trail = [[e.timeStamp, x0]]; on = false; });
    card.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x0; if (!on && Math.abs(dx) < 8) return; if (!on) { on = true; x0 = e.clientX; try { card.setPointerCapture(id); } catch {} return; } trail.push([e.timeStamp, e.clientX]); trail = trail.slice(-6); x.set(base + e.clientX - x0); });
    const end = e => { if (e.pointerId !== id) return; id = null; if (!on) return; const [a, b] = [trail[0], trail.at(-1)], v = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0, lands = x.value + v / 1000 * .99 / .01 * 2; if (Math.abs(lands) > 130) throwIt(card, Math.sign(lands), v); else x.to(0, {velocity: v}); };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; x.to(0); } });
  };
  act.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && deck.firstElementChild?.matches('.offer')) throwIt(deck.firstElementChild, +b.dataset.go); });
  deck.addEventListener('click', e => { if (e.target.closest('[data-again]')) { left = [...offers]; took = 0; draw(); $('[data-go="1"]', act).focus({preventScroll: true}); } });
  draw();
}

$('.faq').innerHTML = answers.map(([q, a], i) => `<details name="faq"${i ? '' : ' open'}><summary>${q}${icon('plus', 26)}</summary><p>${a}</p></details>`).join('');
addEventListener('load', () => ScrollTrigger?.refresh());
