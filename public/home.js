import {catalogue,serviceURL,trades} from './catalogue.js';
import {icon} from './icons.js';

const photos={
  Plumbing:['repair','Hands refitting a kitchen tap'],
  Electrical:['electrical','A screwdriver tightening a wall socket'],
  Carpentry:['carpentry','A screw going into a door hinge']
};
const money=n=>'₹'+n.toLocaleString('en-IN');

// Every repair is one plain link, so nobody has to open a menu to see what's covered.
function repairIndex(){
  return Object.keys(trades).map(trade=>{
    const [file,alt]=photos[trade];
    return `<section class="trade-row" data-trade="${trade}" aria-labelledby="trade-${trade}">
      <h3 id="trade-${trade}">${trade}</h3>
      <ul>${catalogue.filter(item=>item.trade===trade).map(item=>
        `<li><a href="${serviceURL(item)}">${item.task}</a></li>`).join('')}
        <li><a class="other" href="#request/${trade}/custom">Another ${trade.toLowerCase()} repair</a></li>
      </ul>
      <img src="/assets/${file}-sm.webp" srcset="/assets/${file}-sm.webp 512w, /assets/${file}.webp 960w"
        sizes="(max-width:760px) 34vw, 300px" width="512" height="320" loading="lazy" alt="${alt}">
    </section>`;
  }).join('');
}

const steps=[
  ['you','You','request a visit','Pick the repair, a day and a two-hour window. The visit is free.'],
  ['worker','The worker','accepts','You’ll see their name, experience and reviews before they come.'],
  ['worker','The worker','sends a quote','Labour and parts are listed separately, with the work each one covers.'],
  ['you','You','approve or decline','Nothing starts until you approve. A changed quote needs a fresh approval.'],
  ['worker','The worker','marks the job done','Only work on the approved quote can be marked done.'],
  ['you','You','check and confirm','You both keep the same receipt. Pay the worker directly.']
];

const questions=[
  ['Does the visit cost anything?','No. The visit fee is ₹0. You only agree to a repair price when you approve the itemised quote. Arrange payment directly with the worker.'],
  ['What if no one is available?','Choose another time or invite bids so workers can respond as they become available. You can also cancel the request from My bookings.'],
  ['Who can see my job details?','Invited workers and eligible bidders see the task, neighbourhood, visit time and public description. Your private note goes to the booked worker only.'],
  ['What happens after the repair?','Your worker marks the job done. Check the repair, confirm completion and save the shared receipt. You can then leave a review.'],
  ['What if there’s a problem?','Open the booking and choose Pause booking. Use Visit messages to discuss the issue. The person who paused the job can resume it.']
];

const example={labour:[500,500],parts:[150,200]};
const sum=i=>example.labour[i]+example.parts[i];
const outcomes={
  waiting:'Work is on hold until you decide.',
  approved:`Approved. The worker can carry on at ${money(sum(1))}.`,
  declined:'Declined. Work stays on hold until you approve another quote.'
};
function exampleQuote(){
  const row=(name,[before,after])=>`<tr${before===after?'':' class="changed"'}><th scope="row">${name}</th><td>${money(before)}</td><td>${money(after)}</td></tr>`;
  return `<div class="slip" data-decision="waiting">
    <div class="slip-head"><strong>Leaking tap</strong><span>Example quote</span></div>
    <table>
      <caption class="visually-hidden">Example of a revised quote</caption>
      <thead><tr><th scope="col">Item</th><th scope="col">Approved</th><th scope="col">Revised</th></tr></thead>
      <tbody>${row('Labour',example.labour)}${row('Parts',example.parts)}${row('Visit fee',[0,0])}</tbody>
      <tfoot><tr><th scope="row">Total</th><td>${money(sum(0))}</td><td>${money(sum(1))}</td></tr></tfoot>
    </table>
    <p class="slip-reason">Worker’s reason: new washer kit</p>
    <p class="slip-status" role="status">${outcomes.waiting}</p>
    <div class="slip-actions">
      <button type="button" class="btn" data-decide="approved">Approve ${money(sum(1))}</button>
      <button type="button" class="btn secondary" data-decide="declined">Decline revision</button>
      <button type="button" class="btn secondary" data-decide="waiting" hidden>Reset example</button>
    </div>
  </div>`;
}

export function homeSections(actor){
  return `<section class="wrap repairs" aria-labelledby="repairs-title">
    <h2 id="repairs-title">Pick a repair</h2>
    ${repairIndex()}
  </section>
  <section class="wrap ways" aria-labelledby="ways-title">
    <h2 id="ways-title">Two ways to find a worker</h2>
    <div><h3>Choose someone</h3>
      <p>Compare experience and reviews from completed jobs, then invite one worker who’s free at your time.</p></div>
    <div><h3>Ask for bids</h3>
      <p>Open the job to local workers. Each sends a private estimate for labour and parts. You pick one.</p></div>
  </section>
  <section class="quote-band" aria-labelledby="example-title">
    <div class="wrap">
      <div>
        <h2 id="example-title">The price can’t change without you</h2>
        <p>Say the worker finds a second worn part. The job stops and you get a new quote with the changed line marked. Try it.</p>
      </div>
      ${exampleQuote()}
    </div>
  </section>
  <section class="wrap handoffs" aria-labelledby="handoffs-title">
    <h2 id="handoffs-title">Who does what</h2>
    <ol>${steps.map(([lane,who,does,detail])=>`<li class="${lane}">
      <h3><b>${who}</b> ${does}</h3><p>${detail}</p></li>`).join('')}</ol>
  </section>
  <section class="wrap answers" aria-labelledby="questions-title">
    <h2 id="questions-title">Before you book</h2>
    <div>${questions.map(([label,answer])=>`<details>
      <summary>${label}${icon('plus',21)}</summary><p>${answer}</p>
    </details>`).join('')}</div>
  </section>
  ${actor?'':`<section class="work-invite" aria-labelledby="work-title">
    <div class="wrap"><div><h2 id="work-title">Do you fix things in Shivaji Nagar?</h2>
    <p>Create a profile, say when you’re available and bid on repairs in your trade.</p></div>
    <button class="btn" data-act="worker-join" aria-haspopup="dialog">Join as a worker</button></div>
  </section>`}`;
}

export function bindHome(main){
  const slip=main.querySelector('.slip');
  const buttons=[...slip.querySelectorAll('[data-decide]')];
  slip.addEventListener('click',event=>{
    const choice=event.target.closest('[data-decide]')?.dataset.decide;
    if(!choice)return;
    slip.dataset.decision=choice;
    slip.querySelector('.slip-status').textContent=outcomes[choice];
    for(const button of buttons)button.hidden=(button.dataset.decide==='waiting')===(choice==='waiting');
    buttons.find(button=>!button.hidden).focus();
  });
}
