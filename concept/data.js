// Real catalogue, windows and answers from the app. People, offers and prices are examples and are labelled as such.
export const trades = [
  {name: 'Plumbing', person: 'plumber', pic: 'tap', alt: 'Brass kitchen tap on teal tiles', jobs: [['Leaking tap', 'tap', 'drip dripping leak faucet basin sink mixer'], ['Blocked drain', 'drain', 'clog sink shower blockage'], ['Pipe repair', 'pipe', 'water leakage burst joint'], ['Toilet repair', 'toilet', 'flush tank cistern commode'], ['Tap installation', 'tapNew', 'new replace fitting faucet']]},
  {name: 'Electrical', person: 'electrician', pic: 'electrical', alt: 'Yellow lamp, wall fan and a loose socket', jobs: [['Switch or socket repair', 'socket', 'power outlet switchboard plug point'], ['Fan installation', 'fanCeiling', 'ceiling exhaust mount fit replace'], ['Light fitting', 'light', 'lamp bulb tube led installation'], ['Fan repair', 'fan', 'noisy ceiling slow speed regulator'], ['Doorbell repair', 'bell', 'button']]},
  {name: 'Carpentry', person: 'carpenter', pic: 'carpentry', alt: 'Slipping wall shelf above a red toolbox', jobs: [['Door repair', 'door', 'stuck hinge lock jammed latch handle'], ['Cupboard repair', 'cupboard', 'wardrobe cabinet drawer sliding hinge'], ['Furniture assembly', 'chair', 'table sofa bed wood desk setup'], ['Shelf installation', 'shelf', 'wooden wall shelves drill mount rack'], ['Furniture repair', 'table', 'chair sofa bed wooden broken leg']]},
];
export const jobs = trades.flatMap(t => t.jobs.map(([name, icon, words]) => ({name, icon, trade: t.name, person: t.person, words: `${t.name} ${t.person} ${name} ${words}`.toLowerCase()})));
export const find = text => {
  const w = text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(x => !['a', 'the', 'my', 'need', 'for', 'fix', 'to', 'me', 'an', 'is', 'i', 'and', 'broken', 'not', 'working'].includes(x)) ?? [];
  return w.length ? jobs.filter(j => w.every(x => j.words.includes(x))) : [];
};
export const money = n => '₹' + n.toLocaleString('en-IN');
export const slots = [['9–11 am', 9], ['12–2 pm', 12], ['3–5 pm', 15]];
export function days(now = Date.now()) { // next seven days in India, without windows that have already started
  const ist = new Date(now + 330 * 60000), f = o => new Intl.DateTimeFormat('en-IN', {timeZone: 'UTC', ...o});
  return Array.from({length: 8}, (_, i) => { const d = new Date(ist.getTime() + i * 864e5); return {name: i ? i === 1 ? 'Tomorrow' : f({weekday: 'short'}).format(d) : 'Today', date: f({day: 'numeric', month: 'short'}).format(d), open: slots.map(s => i > 0 || s[1] > ist.getUTCHours())}; }).filter(d => d.open.some(Boolean)).slice(0, 7);
}
export const people = [
  {id: 'a', name: 'Asha Jadhav', first: 'A', paint: '#c22b68', years: 9, jobs: 41, rating: '4.9', labour: 450, parts: 150, says: 'New washer kit, about 40 minutes'},
  {id: 'i', name: 'Imran Shaikh', first: 'I', paint: '#1d6fa5', years: 14, jobs: 63, rating: '4.8', labour: 500, parts: 150, says: 'Can bring spare spindles'},
  {id: 's', name: 'Sunil Pawar', first: 'S', paint: '#1f7a3a', years: 6, jobs: 18, rating: '4.7', labour: 400, parts: 120, says: 'Washer only, if the seat is fine'},
];
export const face = p => `<svg class="face" viewBox="0 0 76 76" aria-hidden="true"><rect width="76" height="76" fill="${p.paint}"/><g fill="#fff" opacity=".16" transform="translate(30 30) scale(1.250)"><use href="#m" width="48" height="48"/></g><text x="16" y="54" font-size="46" font-weight="700" letter-spacing="-2" fill="#fff">${p.first}</text></svg>`;
export const answers = [
  ['Does the visit cost anything?', 'No. The visit fee is ₹0. You only agree to a repair price when you approve the itemised quote. Arrange payment directly with the worker.'],
  ['What if no one is available?', 'Choose another time or invite bids so workers can respond as they become available. You can also cancel the request from My bookings.'],
  ['Who can see my job details?', 'Invited workers and eligible bidders see the task, neighbourhood, visit time and public description. Your private note goes to the booked worker only.'],
  ['What happens after the repair?', 'Your worker marks the job done. Check the repair, confirm completion and save the shared receipt. You can then leave a review.'],
  ['What if there’s a problem?', 'Open the booking and choose Pause booking. Use Visit messages to discuss the issue. The person who paused the job can resume it.'],
];
