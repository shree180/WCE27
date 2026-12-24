import {calendar, catalogue, serviceURL, trades, windowLabel} from './catalogue.js';
import {avatar} from './account.js';
import {icon, repairIcon} from './icons.js';
import {kitchen} from './kitchen.js';
import {preferred} from './request.js';
import {calm, spring} from './spring.js';
import {picture} from './wall.js';

const $ = (q, el) => el.querySelector(q), $$ = (q, el) => [...el.querySelectorAll(q)];
const money = n => '₹' + n.toLocaleString('en-IN');
const weekday = new Intl.DateTimeFormat('en-IN', {timeZone: 'UTC', weekday: 'short'});
const smooth = () => calm.matches ? 'instant' : 'smooth';

/* The people, offers and prices below are examples and say so on the page. Everything else is the real service. */
const people = [
  {id: 'a', name: 'Asha Jadhav', paint: '#c22b68', years: 9, jobs: 41, rating: '4.9', labour: 450, parts: 150, says: 'New washer kit, about 40 minutes'},
  {id: 'i', name: 'Imran Shaikh', paint: '#1d6fa5', years: 14, jobs: 63, rating: '4.8', labour: 500, parts: 150, says: 'Can bring spare spindles'},
  {id: 's', name: 'Sunil Pawar', paint: '#1f7a3a', years: 6, jobs: 18, rating: '4.7', labour: 400, parts: 120, says: 'Washer only, if the seat is fine'},
];
const total = p => p.labour + p.parts;

/* ---------- trades: every repair is one plain link ---------- */
const tradeList = () => Object.keys(trades).map((trade, i) => `<div class="trade trade-row${i ? '' : ' open'}" data-trade="${trade}">
    ${picture(trade, {sizes: '(max-width:1000px) 92vw, 1px', described: true})}
    <h3><button type="button" aria-expanded="${!i}" aria-controls="jobs-${trade}">${trade}</button></h3>
    <div class="trade-body" id="jobs-${trade}"><div><ul class="jobs">${catalogue.filter(item => item.trade === trade).map(item =>
      `<li><a class="moves" href="${serviceURL(item)}">${item.task}${repairIcon(item.task, trade, 42)}${icon('next', 20)}</a></li>`).join('')}
      <li><a class="other" href="#request/${trade}/custom">Another ${trade.toLowerCase()} repair</a></li></ul></div></div>
  </div>`).join('');

/* ---------- one booking, four moments ---------- */
const mini = (p, chosen) => `<div class="mini${chosen ? ' sel' : ''}">${avatar(p)}<span><strong>${p.name}</strong><small>${p.years} years, ${p.jobs} jobs</small></span>${chosen ? icon('check') : ''}</div>`;
const story = [
  {title: 'Say what’s wrong', text: 'Pick the repair, a day and a two-hour window. Add a note only the booked worker can read.', state: 'Tomorrow, choose a time',
    view: `<h4>What’s wrong?</h4><div class="fig"><img src="/img/tap-800.webp" alt="" loading="lazy"></div><p class="said">“It drips all night, even when it’s shut tight.”</p><div class="chips"><span>9–11 am</span><span class="sel">12–2 pm</span></div><span class="btn">Find workers</span>`},
  {title: 'Choose who comes', text: 'See who’s free at that time, with their experience and reviews from finished jobs.', state: 'Tomorrow, 12–2 pm',
    view: `<h4>Three plumbers are free</h4>${people.map((p, i) => mini(p, !i)).join('')}<p class="quoted">“Explained the price before she opened the box.”<small>Example review</small></p><span class="btn">Hire Asha</span>`},
  {title: 'Approve the price', text: 'The worker looks first, then sends labour and parts on separate lines. Nothing starts until you say yes.', state: 'Asha has seen it',
    view: `<h4>Asha’s quote</h4><b class="big">₹600</b><div class="bill"><div>Labour <b>₹450</b></div><div>Parts <b>₹150</b></div><div>Visit fee <b>₹0</b></div></div><p>Work starts when you approve.</p><span class="btn">Approve ₹600</span>`},
  {title: 'Check it, then pay', text: 'You confirm the repair, not the worker. You both keep the same receipt, and you pay them directly.', state: 'Finished, 1.10 pm',
    view: `<h4>Check the repair</h4><div class="fig"><img src="/img/hour-3.webp" alt="" loading="lazy" style="object-position:86% 50%"></div><div class="bill"><div>Approved <b>₹600</b></div><div>Pay Asha <b>₹600</b></div></div><span class="btn">Confirm completion</span>`},
];
const jobHead = i => `${icon('tap', 42)}<div><strong>Leaking tap</strong><span>${story[i].state}</span></div>`;

/* ---------- a price change you can answer ---------- */
const example = {labour: [500, 500], parts: [150, 200], visit: [0, 0]}, sum = i => example.labour[i] + example.parts[i];
const outcomes = {
  waiting: 'Work is on hold until you decide.',
  approved: `Approved. The worker can carry on at ${money(sum(1))}.`,
  declined: 'Declined. Work stays on hold until you approve another quote.',
};
const exampleQuote = () => {
  const row = (name, [before, after]) => `<tr${before === after ? '' : ' class="changed"'}><th scope="row">${name}</th><td>${money(before)}</td><td>${money(after)}</td></tr>`;
  return `<div class="slip" data-decision="waiting">
    <div class="slip-head"><strong>Leaking tap</strong><span>Example quote</span></div>
    <div class="roll" aria-hidden="true"><span class="rs">₹</span>${[6, 5, 0].map(d => `<span><b style="transform:translateY(-${d * 10}%)">${[...Array(10)].map((_, n) => `<i>${n}</i>`).join('')}</b></span>`).join('')}</div>
    <table>
      <caption class="visually-hidden">Example of a revised quote</caption>
      <thead><tr><th scope="col">Item</th><th scope="col">Approved</th><th scope="col">Revised</th></tr></thead>
      <tbody>${row('Labour', example.labour)}${row('Parts', example.parts)}${row('Visit fee', example.visit)}</tbody>
      <tfoot class="visually-hidden"><tr><th scope="row">Total</th><td>${money(sum(0))}</td><td>${money(sum(1))}</td></tr></tfoot>
    </table>
    <p class="slip-reason">Worker’s reason: new washer kit</p>
    <p class="slip-status" role="status">${outcomes.waiting}</p>
    <div class="slip-actions">
      <button type="button" class="btn" data-decide="approved">Approve ${money(sum(1))}</button>
      <button type="button" class="btn secondary" data-decide="declined">Decline revision</button>
      <button type="button" class="btn secondary" data-decide="waiting" hidden>Reset example</button>
    </div>
  </div>`;
};

const ways = {
  pick: 'Read their reviews from finished jobs, then invite one person. If they can’t come, choose someone else.',
  bids: 'Everyone free at your time can send a private price for labour and parts. You pick one, and still approve the final quote.',
};
const personRow = (p, way) => `<li data-person="${p.id}">${avatar(p)}<div><strong>${p.name}</strong><p>${way === 'pick' ? `${p.years} years’ experience, ${p.jobs} jobs done` : p.says}</p></div>
  <div class="bid">${way === 'pick' ? `${p.rating}<small>out of 5</small>` : `${money(total(p))}<small>${money(p.parts)} is parts</small>`}</div></li>`;

const offers = [
  {pic: 'rani', job: 'Switch or socket repair', when: 'Today, 3–5 pm', alt: 'A pink kitchen'},
  {pic: 'sky', job: 'Fan repair', when: 'Tomorrow, 9–11 am', alt: 'A blue kitchen'},
  {pic: 'peacock', job: 'Light fitting', when: 'Tomorrow, 12–2 pm', alt: 'A green kitchen'},
];

const questions = [
  ['Does the visit cost anything?', 'No. The visit fee is ₹0. You only agree to a repair price when you approve the itemised quote. Arrange payment directly with the worker.'],
  ['What if no one is available?', 'Choose another time or invite bids so workers can respond as they become available. You can also cancel the request from My bookings.'],
  ['Who can see my job details?', 'Invited workers and eligible bidders see the task, neighbourhood, visit time and public description. Your private note goes to the booked worker only.'],
  ['What happens after the repair?', 'Your worker marks the job done. Check the repair, confirm completion and save the shared receipt. You can then leave a review.'],
  ['What if there’s a problem?', 'Open the booking and choose Pause booking. Use Visit messages to discuss the issue. The person who paused the job can resume it.'],
];

export function homeSections(actor) {
  return `<section class="trades" id="repairs" aria-labelledby="repairs-title">
    <h2 id="repairs-title">Taps, fans, hinges and a dozen more</h2>
    <p class="chosen" hidden>${icon('clock', 20)}<span></span></p>
    <div class="trade-list">${tradeList()}</div>
    <div class="trade-pics" aria-hidden="true">${Object.keys(trades).map((t, i) => picture(t, {sizes: '58vw', cls: i ? '' : 'top'})).join('')}</div>
  </section>

  <section class="how" aria-labelledby="how-title">
    <h2 id="how-title">From drip to done</h2>
    <ol class="steps">${story.map((s, i) => `<li${i ? '' : ' class="now"'}><h3>${s.title}</h3><p>${s.text}</p>
      <div class="phone small" inert><div class="job">${jobHead(i)}</div><div class="reel"><div class="view">${s.view}</div></div></div></li>`).join('')}</ol>
    <div class="phone-rail" inert><div class="phone"><div class="job">${jobHead(0)}</div><div class="reel"><div class="view">${story[0].view}</div></div></div></div>
  </section>

  <section class="price" aria-labelledby="price-title">
    <div><h2 id="price-title">The price can’t change without you</h2>
      <p class="lead">Halfway through, the worker finds a second worn washer. Work stops and the new line is marked. You decide.</p></div>
    ${exampleQuote()}
  </section>

  <section class="when" aria-labelledby="when-title">
    <div class="when-copy"><h2 id="when-title">When suits you?</h2>
      <p class="lead">Choose a two-hour window on any of the next seven days. The sun moves with it.</p>
      <div class="when-pick"></div></div>
    <div class="sky"></div>
  </section>

  <section class="hire" aria-labelledby="hire-title">
    <div><h2 id="hire-title">Pick a person, or compare prices</h2>
      <p class="lead" data-way-text>${ways.pick}</p>
      <div class="seg" role="group" aria-label="How to find a worker"><button type="button" aria-pressed="true" data-way="pick">Choose someone</button><button type="button" aria-pressed="false" data-way="bids">Ask for bids</button></div></div>
    <div class="people"><ul>${people.map(p => personRow(p, 'pick')).join('')}</ul><p class="example-note">Example people and prices</p></div>
  </section>

  ${actor ? '' : `<section class="work" aria-labelledby="work-title">
    <div><h2 id="work-title">You fix things? Pick your kitchens.</h2>
      <p class="lead">See the job, the neighbourhood and the time before you say yes. Passing on one costs you nothing.</p>
      <button class="btn ink" data-act="worker-join" aria-haspopup="dialog">Join as a worker</button></div>
    <div class="deck-wrap"><div class="deck"></div><div class="deck-act"></div><p class="example-note">Example jobs. Drag one, or use the buttons.</p><p class="sr" role="status" data-deck-say></p></div>
  </section>`}

  <section class="answers" aria-labelledby="questions-title">
    <h2 id="questions-title">Before you book</h2>
    <div>${questions.map(([q, a]) => `<details name="answers"><summary>${q}${icon('plus', 26)}</summary><p>${a}</p></details>`).join('')}</div>
  </section>

  <section class="night" aria-labelledby="night-title">
    <picture><source media="(max-width:620px)" srcset="/img/night-phone-720.webp 720w, /img/night-phone.webp 1080w" sizes="100vw"><img src="/img/night-1400.webp" srcset="/img/night-1400.webp 1400w, /img/night.webp 2400w" sizes="max(100vw,1100px)" loading="lazy" alt="The same kitchen at night. Everything is repaired and the lamp is on."></picture>
    <div class="last"><h2 id="night-title">Fixed by tonight?</h2><p class="lead">If someone’s free this afternoon, it could be.</p><button type="button" class="btn" data-to-search>Find a repair</button></div>
  </section>`;
}

let life;
/** Stops everything the home page started: observers, timers, listeners on the window. */
export function leaveHome() { life?.abort(); life = undefined; }

export function bindHome(main) {
  leaveHome(); life = new AbortController(); const {signal} = life;
  const see = (el, options, f) => { const o = new IntersectionObserver(es => f(es.at(-1), o), options); o.observe(el); signal.addEventListener('abort', () => o.disconnect()); };
  kitchen($('.hero', main), {signal});
  $('[data-to-search]', main).onclick = () => { scrollTo({top: 0, behavior: smooth()}); $('#query', main).focus({preventScroll: true}); };

  { // trades: the picture wipes in the direction you moved
    const list = $('.trade-list', main), rows = $$('.trade', list), pics = $$('.trade-pics img', main); let now = 0;
    list.addEventListener('click', e => {
      const button = e.target.closest('h3 button'), i = rows.findIndex(row => row.contains(button)); if (!button || i === now) return;
      const down = i > now, was = pics[now]; now = i;
      rows.forEach((row, k) => { row.classList.toggle('open', k === i); $('h3 button', row).setAttribute('aria-expanded', k === i); });
      pics.forEach(p => { p.classList.toggle('top', p === pics[i]); p.classList.toggle('under', p === was); });
      if (!calm.matches) pics[i].animate([{clipPath: down ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)'}, {clipPath: 'inset(0)'}], {duration: 620, easing: 'cubic-bezier(.77,0,.175,1)'});
    });
  }

  { // how: the phone turns its own pages as you read
    const steps = $$('.steps>li', main), job = $('.phone-rail .job', main), reel = $('.phone-rail .reel', main); let now = 0;
    const go = i => {
      if (i === now) return; const side = i > now ? 1 : -1, old = $('.view:last-child', reel); now = i;
      steps.forEach((s, k) => s.classList.toggle('now', k === i)); job.innerHTML = jobHead(i);
      const page = document.createElement('div'); page.className = 'view'; page.innerHTML = story[i].view; reel.append(page);
      if (calm.matches) { old.remove(); return; }
      $$('.view', reel).slice(0, -2).forEach(x => x.remove()); const move = {duration: 460, easing: 'cubic-bezier(.32,.72,0,1)'};
      page.animate([{transform: `translateX(${side * 100}%)`}, {transform: 'none'}], move);
      old.animate([{transform: 'none', opacity: 1}, {transform: `translateX(${side * -40}%)`, opacity: 0}], {...move, fill: 'forwards'}).onfinish = () => old.remove();
    };
    steps.forEach((step, i) => see(step, {rootMargin: '-45% 0px -54% 0px'}, e => e.isIntersecting && go(i)));
  }

  { // price: the total moves in front of you once, because that is the point of the section
    const slip = $('.slip', main), wheels = $$('.roll b', slip), buttons = $$('[data-decide]', slip);
    const roll = n => String(n).split('').forEach((d, i) => { wheels[i].style.transform = `translateY(-${d * 10}%)`; wheels[i].style.transitionDelay = i * 50 + 'ms'; });
    slip.addEventListener('click', event => {
      const choice = event.target.closest('[data-decide]')?.dataset.decide; if (!choice) return;
      slip.dataset.decision = choice; $('.slip-status', slip).textContent = outcomes[choice]; roll(sum(choice === 'declined' ? 0 : 1));
      for (const b of buttons) b.hidden = (b.dataset.decide === 'waiting') === (choice === 'waiting');
      buttons.find(b => !b.hidden).focus({preventScroll: true});
    });
    see(slip, {threshold: .5}, (e, o) => { if (e.isIntersecting) { o.disconnect(); setTimeout(() => slip.dataset.decision === 'waiting' && roll(sum(1)), calm.matches ? 0 : 700); } });
  }

  { // when: the sun follows the window, and the window follows you into the request
    const sky = $('.sky', main), pick = $('.when-pick', main), list = calendar(), slots = Object.keys(windowLabel), small = matchMedia('(max-width:620px)').matches;
    const chosen = $('.chosen', main); let day = Math.max(0, list.findIndex(d => d.value === preferred.date)), slot = list[day].windows.includes(preferred.window) ? preferred.window : list[day].windows[0];
    sky.innerHTML = [...Array(7)].map((_, i) => `<img data-src="/img/hour-${i}${small ? '-s' : ''}.webp" alt="">`).join('');
    const im = $$('img', sky), sun = spring(x => im.forEach((el, i) => { const d = x - i; el.style.opacity = d >= 0 && d < 1 || i === 0 && x < 0 ? 1 : d < 0 && d > -1 ? 1 + d : 0; }), {damping: 1, response: 1.5});
    const at = () => slots.indexOf(slot) * 3, said = () => `${list[day].title}, ${windowLabel[slot]}`;
    const note = () => { chosen.hidden = !preferred.date; $('span', chosen).textContent = preferred.date ? `Your time: ${said()}. Now pick the repair.` : ''; };
    const draw = () => {
      pick.innerHTML = `<div class="pick"><div class="slots" role="group" aria-label="Visit window">${slots.map((s, i) => `<button type="button" data-slot="${s}" aria-pressed="${s === slot}"${list[day].windows.includes(s) ? '' : ' disabled'}>${windowLabel[s]}<small>${['Morning', 'Midday', 'Afternoon'][i]}</small></button>`).join('')}</div></div>
        <div class="pick"><div class="days" role="group" aria-label="Visit day">${list.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}"><span class="long">${d.title} <small>${d.label}</small></span><span class="short">${weekday.format(new Date(d.value))} <small>${+d.value.slice(-2)}</small></span></button>`).join('')}</div></div>
        <button type="button" class="btn" data-use>Pick a repair for ${said().replace(/^To/, 'to')}</button>`;
    };
    pick.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.use !== undefined) { Object.assign(preferred, {date: list[day].value, window: slot}); note(); const h = $('#repairs-title', main); h.tabIndex = -1; h.focus({preventScroll: true}); $('#repairs', main).scrollIntoView({behavior: smooth()}); return; }
      const {slot: s} = b.dataset;
      if (s) slot = s; else { day = +b.dataset.day; if (!list[day].windows.includes(slot)) slot = list[day].windows[0]; }
      if (preferred.date) { Object.assign(preferred, {date: list[day].value, window: slot}); note(); }
      draw(); $(s ? `[data-slot="${slot}"]` : `[data-day="${day}"]`, pick).focus({preventScroll: true}); sun.to(at());
    });
    draw(); note(); sun.set(at());
    see(sky, {rootMargin: '900px'}, (e, o) => { if (e.isIntersecting) { o.disconnect(); im.forEach(i => i.src = i.dataset.src); } });
  }

  { // hire: the same three people, two ways round. Each row travels to its new place.
    const ul = $('.people ul', main), buttons = $$('[data-way]', main);
    $('.hire .seg', main).addEventListener('click', e => {
      const b = e.target.closest('[data-way]'); if (!b || b.getAttribute('aria-pressed') === 'true') return; const {way} = b.dataset;
      const from = new Map($$('li', ul).map(li => [li.dataset.person, li.getBoundingClientRect().top]));
      buttons.forEach(x => x.setAttribute('aria-pressed', x === b)); $('[data-way-text]', main).textContent = ways[way];
      ul.innerHTML = people.toSorted((a, b) => way === 'pick' ? b.rating - a.rating : total(a) - total(b)).map(p => personRow(p, way)).join('');
      if (calm.matches) return;
      for (const li of $$('li', ul)) {
        const gap = from.get(li.dataset.person) - li.getBoundingClientRect().top;
        if (gap) li.animate([{transform: `translateY(${gap}px)`}, {transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.32,.72,0,1)'});
        $('.bid', li).animate([{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.23,1,.32,1)'});
      }
    });
  }

  if ($('.deck', main)) deal($('.deck', main), $('.deck-act', main), $('[data-deck-say]', main));
}

/* ---------- workers: a deck you can throw ---------- */
function deal(deck, act, say) {
  let left = [...offers], took = 0;
  const rest = i => `translateY(${i * -34}px) scale(${1 - i * .055})`;
  const draw = () => {
    deck.innerHTML = left.length ? left.map((o, i) => `<article class="offer" style="z-index:${9 - i};transform:${rest(i)}"${i ? ' aria-hidden="true"' : ''}><img src="/img/${o.pic}.webp" alt="${o.alt}" loading="lazy" draggable="false"><div><strong>${o.job}</strong><p>${icon('clock', 20)}${o.when}</p><p>${icon('pin', 20)}Shivaji Nagar</p></div><span class="verdict yes" aria-hidden="true">Taking it</span><span class="verdict no" aria-hidden="true">Passing</span></article>`).join('')
      : `<div class="deck-empty">${took ? `${['One visit', 'Two visits', 'Three visits'][took - 1]} on your calendar` : 'You passed on all three. That’s fine too.'}<button type="button" class="btn ink sm" data-deal>Deal them again</button></div>`;
    act.innerHTML = left.length ? '<button type="button" class="btn secondary" data-go="-1">Pass</button><button type="button" class="btn ink" data-go="1">Take it</button>' : '';
    if (left.length) grab(deck.firstElementChild);
  };
  const toss = (card, way, speed = 0) => {
    if (card.dataset.gone) return; card.dataset.gone = 1; if (way > 0) took++;
    $(way > 0 ? '.yes' : '.no', card).style.opacity = 1; const x = card.x.value, focused = act.contains(document.activeElement);
    const quick = calm.matches; $$('.offer', deck).slice(1).forEach((c, i) => c.animate([{transform: rest(i + 1)}, {transform: rest(i)}], {duration: quick ? 0 : 320, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards'}));
    card.animate([{transform: `translateX(${x}px) rotate(${x * .05}deg)`}, {transform: `translateX(${way * 620}px) rotate(${way * 22}deg)`}], {duration: quick ? 0 : Math.max(200, 420 - Math.abs(speed) * .08), easing: 'cubic-bezier(.3,.6,.6,1)', fill: 'forwards'}).onfinish = () => {
      left.shift(); say.textContent = `${way > 0 ? 'Taken' : 'Passed'}. ${left.length ? 'Next: ' + left[0].job : 'No more jobs.'}`; draw();
      if (focused) (left.length ? $(`[data-go="${way}"]`, act) : $('[data-deal]', deck)).focus({preventScroll: true});
    };
  };
  const grab = card => {
    let x0, base, id = null, trail = [], on;
    const x = card.x = spring(v => { card.style.transform = `translateX(${v}px) rotate(${v * .05}deg)`; $('.yes', card).style.opacity = Math.min(1, Math.max(0, v / 90)); $('.no', card).style.opacity = Math.min(1, Math.max(0, -v / 90)); }, {damping: .78, response: .34});
    card.addEventListener('pointerdown', e => { if (e.button) return; id = e.pointerId; x0 = e.clientX; base = x.value; trail = [[e.timeStamp, x0]]; on = false; });
    card.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; if (!on && Math.abs(e.clientX - x0) < 8) return;
      if (!on) { on = true; x0 = e.clientX; try { card.setPointerCapture(id); } catch {} return; }
      trail = [...trail, [e.timeStamp, e.clientX]].slice(-6); x.set(base + e.clientX - x0);
    });
    card.addEventListener('pointerup', e => {
      if (e.pointerId !== id) return; id = null; if (!on) return;
      const [a, b] = [trail[0], trail.at(-1)], v = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0, lands = x.value + v * .2;
      if (Math.abs(lands) > 130) toss(card, Math.sign(lands), v); else x.to(0, {velocity: v});
    });
    card.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; x.to(0); } });
  };
  act.addEventListener('click', e => { const b = e.target.closest('[data-go]'), top = $('.offer', deck); if (b && top) toss(top, +b.dataset.go); });
  deck.addEventListener('click', e => { if (e.target.closest('[data-deal]')) { left = [...offers]; took = 0; draw(); $('[data-go="1"]', act).focus({preventScroll: true}); } });
  draw();
}
