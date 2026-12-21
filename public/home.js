import {catalogue,popular} from './catalogue.js';
import {icon} from './icons.js';

const route=item=>'#request/'+item.trade+'/'+catalogue.indexOf(item);
const featured=[...popular,...catalogue.filter(item=>!popular.includes(item))];
const points=[['cupboard','Cupboard repair'],['pendant','Light fitting'],['sink','Leaking tap']];

export function repairRoom(){
  return `<div class="workroom" role="group" aria-label="Choose a repair in the kitchen">
    <img src="/assets/workroom-640.webp" srcset="/assets/workroom-640.webp 640w, /assets/workroom-1280.webp 1280w"
      sizes="(max-width: 650px) 79vw, (max-width: 1380px) 44vw, 610px"
      width="640" height="512" fetchpriority="high" alt="">
    ${points.map(([position,name])=>{
      const item=catalogue.find(item=>item.task===name);
      return `<a class="repair-point ${position}" aria-label="${name}" href="${route(item)}">
        ${icon('plus',19)}<span>${name}</span>
      </a>`;
    }).join('')}
  </div>`;
}

// Keep one keyboard stop per service. The second copy only bridges the loop.
function repairGroup(copy){
  return `<div class="repair-group"${copy?' aria-hidden="true"':''}>${featured.map(item=>
    `<a href="${route(item)}"${copy?' tabindex="-1"':''}>${icon(item.icon,19)}${item.task}</a>`
  ).join('')}</div>`;
}

const questions=[
  ['Does the visit cost anything?', 'The visit fee is ₹0. You only agree to a repair price when you approve the itemised quote. Arrange payment directly with the worker.'],
  ['What if no one is available?', 'Choose another time or invite bids so workers can respond as they become available. You can also cancel the request from My bookings.'],
  ['Who can see my job details?', 'Invited workers and eligible bidders see the task, neighbourhood, visit time and public description. Your private note goes to the booked worker. Use Visit messages to coordinate after booking.'],
  ['What happens after the repair?', 'Your worker marks the job done. Check the repair, confirm completion and save the shared receipt. You can then leave a review.'],
  ['What if there’s a problem?', 'Open the booking and choose Pause booking. Use Visit messages to discuss the issue. The person who paused the job can resume it.']
];

export function motionControl(withLabel=false){
  return `<button class="motion-switch bare" type="button" aria-label="Pause animations" aria-controls="repair-title repair-strip">
    ${icon('pause',18)}${icon('play',18)}${withLabel?'<span>Pause</span>':''}
  </button>`;
}

export function homeSections(actor){
  return `<section class="repairs" aria-labelledby="repairs-heading">
    <div class="wrap repairs-heading">
      <h2 id="repairs-heading">Common repairs</h2>
      ${motionControl()}
      <button class="text-link" data-act="catalogue" aria-haspopup="dialog">View all<span> repairs</span> ${icon('arrow-right',18)}</button>
    </div>
    <div class="repair-rail" id="repair-strip">
      <div class="repair-track">${repairGroup(false)}${repairGroup(true)}</div>
    </div>
  </section>
  <section class="wrap home-feature hiring" aria-labelledby="hire-title">
    <div class="hiring-photo"><img src="/assets/carpentry.webp" srcset="/assets/carpentry-sm.webp 512w, /assets/carpentry.webp 960w" sizes="(max-width:760px) 90vw, 46vw" width="960" height="480" alt="A carpenter adjusting a door hinge" loading="lazy"></div>
    <div class="feature-content">
      <h2 id="hire-title">Two ways to hire.</h2>
      <p>Tell us what needs work and pick a two-hour visit window in Shivaji Nagar. Then choose how to find your worker.</p>
      <div class="hire-choice">${icon('user-round-search',25)}<div><h3>Choose a worker</h3>
        <p>Compare experience and reviews from completed jobs. Invite one available worker for a visit.</p></div></div>
      <div class="hire-choice">${icon('message-square-quote',25)}<div><h3>Invite bids</h3>
        <p>Local workers send private estimates. Compare the work included, labour and parts before you choose.</p></div></div>
      <button class="text-link" data-act="catalogue" aria-haspopup="dialog">Find your repair ${icon('arrow-right',18)}</button>
    </div>
  </section>
  <section class="quote-band" aria-labelledby="example-title">
    <div class="wrap home-feature">
      <div class="feature-content">
        <h2 id="example-title">You approve<br> every change.</h2>
        <p>See the cost of labour and parts before work starts. If the price or the work changes, the repair pauses until you approve a new quote.</p>
        <a class="text-link" href="#guide">How bookings work ${icon('arrow-right',18)}</a>
      </div>
      <div class="estimate-example">
        <div class="estimate-head">${icon('receipt-text',22)}<strong>Leaking tap</strong><span>Example quote</span></div>
        <table aria-label="Example of a revised quote">
          <thead><tr><th scope="col">Item</th><th scope="col">Approved</th><th scope="col">Revised</th></tr></thead>
          <tbody>
           <tr><th scope="row">Visit fee</th><td>₹0</td><td>₹0</td></tr>
           <tr><th scope="row">Labour</th><td>₹500</td><td>₹500</td></tr>
           <tr><th scope="row">Parts</th><td>₹150</td><td>₹200</td></tr>
          </tbody>
          <tfoot><tr><th scope="row">Total</th><td>₹650</td><td>₹700</td></tr></tfoot>
        </table>
        <p>${icon('message-square-text',17)} New washer kit <strong>+₹50</strong></p>
      </div>
    </div>
  </section>
  <section class="wrap home-feature answers" aria-labelledby="questions-title">
    <div class="feature-content"><h2 id="questions-title">Before you book</h2></div>
    <div>${questions.map(([label,answer])=>`<details>
      <summary>${label}${icon('plus',21)}</summary><p>${answer}</p>
    </details>`).join('')}</div>
  </section>
  ${actor?'':`<section class="wrap work-invite" aria-labelledby="work-title">
    <div><h2 id="work-title">Work in Shivaji Nagar?</h2>
    <p>Create a profile, set your availability and bid on repairs in your trade.</p></div>
    <button class="btn" data-act="worker-join" aria-haspopup="dialog">Join as a worker ${icon('arrow-up-right',18)}</button>
  </section>`}
  <button class="back-search text-link" type="button">Back to search ${icon('arrow-right',18)}</button>`;
}

let paused=false;
export function bindHome(main){
  const toggles=main.querySelectorAll('.motion-switch');
  const rail=main.querySelector('.repair-rail');
  function applyMotion(){
    for(const toggle of toggles){
      toggle.title=paused?'Resume animations':'Pause animations';
      toggle.setAttribute('aria-label',toggle.title);
      const label=toggle.querySelector('span');
      if(label)label.textContent=paused?'Resume':'Pause';
    }
    main.querySelector('.repairs').classList.toggle('motion-off',paused);
    main.querySelector('.home-intro').classList.toggle('motion-off',paused);
  }
  applyMotion();
  for(const toggle of toggles)toggle.onclick=()=>{paused=!paused;applyMotion()};
  // Hybrid touchscreens can report hover:none even when a mouse is connected.
  rail.addEventListener('pointerenter',e=>{
    if(e.pointerType==='mouse')rail.classList.add('pointing');
  });
  rail.addEventListener('pointerleave',()=>rail.classList.remove('pointing'));
  // The browser can reveal all original links in their natural order on Tab.
  rail.addEventListener('focusin',event=>{
    if(event.target.matches(':focus-visible')){
      rail.classList.add('using-keys');
      event.target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  });
  rail.addEventListener('focusout',e=>{
    if(!rail.contains(e.relatedTarget)){
      rail.scrollLeft=0;
      rail.classList.remove('using-keys');
    }
  });
  main.querySelector('.back-search').onclick=()=>{
    const field=main.querySelector('#query');
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'center',behavior:'instant'});
  };
}
