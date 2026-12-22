import {avatar} from './account.js';
import {calendar, dateLabel, escape as esc, trades, windowLabel} from './catalogue.js';
import {icon} from './icons.js';
import {jobBand} from './wall.js';

const money=n=>'₹'+Number(n).toLocaleString('en-IN');
const warning='<p class="error" role="alert" hidden></p>';
const count=(n,term)=>n+' '+term+(n===1?'':'s');
const action=(type,label,style='btn',id='',accessibleName='')=>
  `<button type="button" class="${style}" data-do="${type}" data-id="${esc(id)}"${accessibleName?' aria-label="'+esc(accessibleName)+'"':''}>${label}</button>`;
const when=b=>dateLabel(b.date)+' · '+windowLabel[b.window]+' IST';
function reputation(w){
  const score=w.reviewCount?`<b class="mk-rating">${icon('star',16)}${w.rating.toFixed(1)}</b> <span>${count(w.reviewCount,'review')}</span>`:'No reviews yet';
  return `<span class="mk-stats">${score}${w.experience==null?'':`<span>${w.experience===0?'Under 1 year':count(w.experience,'year')} experience</span>`}</span>`;
}
export function showWorker(ui,id,cta='',onAction){
  const w=ui.state.workers.find(w=>w.id===id);
  if(!w)return ui.notice('This profile is no longer available.');
  ui.dialog('Worker profile',`<div class="mk-person">
    <div class="mk-overview">${avatar(w)}<div><h3>${esc(w.name)}</h3><p>${esc(w.trade)} · ${esc(w.area)}</p>${reputation(w)}</div></div>
    ${w.bio?`<p class="mk-bio">${esc(w.bio)}</p>`:''}
    <p>${count(w.completed,'repair')} completed on LocalWorks</p>
    ${w.phone?`<a class="text-link" href="tel:${esc(w.phone)}">Call ${esc(w.phone)}</a>`:`<p class="mk-private">Phone number kept private</p>`}
    ${cta}
    <div class="mk-reviews"><h3>Customer reviews</h3>
    ${w.reviews.map(r=>`<article><strong class="mk-rating">${icon('star',16)}${r.score} / 5</strong><p>${esc(r.comment)}</p></article>`).join('')||'<p>No reviews yet.</p>'}</div>
  </div>`);
  const btn=ui.modal.querySelector('[data-do]');
  if(btn)btn.onclick=()=>onAction(btn);
}
const breakdown=bid=>`<div class="bid-lines">
  <p>${esc(bid.scope)}</p>
  <div><span>Labour ${money(bid.labour)} · Parts ${money(bid.parts)}</span><strong>${money(bid.total)}</strong></div>
</div>`;
function bidForm(b){
  const bid=b.bids[0];
  if(bid)return `<div class="mk-lead"><h1>Bid sent</h1><p>Wait for the customer to select your bid and approve the quote before you start work.</p></div>
    <div class="mk-list"><div class="sheet mk-sent">${breakdown(bid)}${action('withdrawBid','Withdraw bid','btn secondary')}</div></div>`;
  return `<div class="mk-lead"><h1>Place a bid</h1>
    <p>Include the full cost of the repair. Only the customer sees your bid.</p></div>
    <form id="bid-form" class="sheet">
      <label>Work included<textarea name="scope" maxlength="200" required rows="2">${esc(b.task)}</textarea></label>
      <div class="bid-pair">
        <label>Labour (₹)<input required name="labour" inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}"></label>
        <label>Parts (₹)<input required name="parts" inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}" value="0"></label>
      </div>
      <div class="bid-total"><strong>Total</strong><output class="none" aria-live="polite">Enter amounts</output></div>
      ${warning}<button class="btn" type="submit">Send bid</button>
    </form>`;
}
function workerRow(w,bid,available){
  return `<article class="mk-worker">
    <button type="button" data-do="view" data-id="${esc(w.id)}" class="mk-overview" aria-haspopup="dialog">
      ${avatar(w)}
      <span class="mk-name"><strong>${esc(w.name)}</strong>${reputation(w)}
        <span class="mk-profile">View profile</span>
      </span>
    </button>
    ${bid?breakdown(bid):''}
    ${available?action(bid?'acceptBid':'hire',bid?'Choose bid':'Hire','btn',w.id,(bid?'Choose bid from ':'Hire ')+w.name):'<small>Unavailable for this time</small>'}
  </article>`;
}
export function directory(b,workers){
  const bidding=b.stage==='BIDDING', expired=b.startAt<=Date.now();
  const lookup=new Map(workers.map(w=>[w.id,w]));
  const rows=bidding?b.bids.map(bid=>({w:lookup.get(bid.workerId),bid})):b.eligibleIds.map(id=>({w:lookup.get(id)}));
  const people=rows.filter(entry=>entry.w);
  const lastEvent=b.events.at(-1)?.type;
  if(expired)return `<div class="mk-lead"><h1>Choose another time</h1><p>The visit window has started. Update it to find available workers.</p>${action('reschedule','Change visit time')}</div>`;
  return `<div class="mk-lead"><h1>${bidding?(people.length?'Compare bids':'Open for bids'):'Choose a worker'}</h1>
    ${['decline','withdraw'].includes(lastEvent)?'<p class="mk-alert">Your previous invitation wasn’t accepted. Choose another worker or invite bids.</p>':''}
    ${bidding?`<p>${people.length?'Choose one bid, then review and approve the quote.':'Available '+trades[b.trade].person+'s in Shivaji Nagar can send you an estimate.'}</p>`:''}
    ${people.length?`<div class="mk-list-heading">
      <h2>${bidding?count(people.length,'bid'):count(people.length,'worker')+' available'}</h2>
      ${bidding?'':action('openBids','Invite bids','text-link')}
    </div>`:''}
    ${bidding?action('closeBids','Close bidding and choose directly','text-link'):''}</div>
    <div class="mk-list">${people.map(({w,bid})=>workerRow(w,bid,b.eligibleIds.includes(w.id))).join('')||
      `<div class="mk-empty sheet state">${icon(bidding?'bell':'door',84)}
        <h2>${bidding?'Waiting for the first bid':'No workers available for this time'}</h2>
        <p>${bidding?'Bids will appear here and in My bookings.':'Try another time or invite bids to reach workers as they become available.'}</p>
        ${bidding?'':action('openBids','Invite bids')}</div>`}
    </div>`;
}

export function marketView(main,b,state,ui){
  const customer=state.actor.role==='customer', bidding=b.stage==='BIDDING';
  const worker=id=>state.workers.find(w=>w.id===id);
  const visit=`<aside class="mk-visit">
    ${!b.description?'':customer?`<details class="mk-disclosure">
      <summary>Job description ${icon('down',20)}</summary>
      <p class="mk-description">${esc(b.description)}</p>
    </details>`:`<p class="mk-description">${esc(b.description)}</p>`}
    <small>₹0 visit fee. ${b.trade} request ${esc(b.id)}</small>
    ${customer?`<div class="mk-manage">${b.startAt<=Date.now()?'':action('reschedule','Change time','text-link')}${action('cancel','Cancel request','text-link')}</div>`:''}
  </aside>`;
  main.innerHTML=`<section class="market">
    ${jobBand(b,`<a class="back" href="${customer?'#bookings':'#home'}">${icon('back',20)}${customer?'My bookings':'Jobs'}</a>`)}
    <div class="mk-layout wrap${customer?'':' mk-bidder'}">
      <div class="mk-content">${customer?directory(b,state.workers):bidForm(b)}
        ${visit}
        ${warning}
      </div>
    </div>
  </section>`;
  const command=(type,fields)=>ui.command({type,id:b.id,revision:b.revision,...fields});
  function confirm(type,title,detail,label,fields={},formContent=''){
    ui.dialog(title,`<p>${detail}</p><form class="mk-confirm">${formContent}${warning}
      <div class="dialog-buttons"><button type="button" class="btn secondary" data-act="close">Go back</button>
        <button type="submit" class="btn ${type==='cancel'?'danger':''}">${label}</button></div></form>`);
    const form=ui.modal.querySelector('form');
    form.onsubmit=async event=>{
      event.preventDefault();
      const btn=form.querySelector('[type=submit]');
      btn.disabled=true;
      try{await command(type,{...fields,...Object.fromEntries(new FormData(form))})}
      catch(error){ui.failure(form,error)}
      finally{btn.disabled=false}
    };
    return form;
  }
  function handle(btn){
    const {do:type,id:workerId}=btn.dataset;
    const w=worker(workerId);
    const bid=b.bids.find(item=>item.workerId===workerId);
    switch(type){
      case 'view':return showWorker(ui,workerId,b.eligibleIds.includes(workerId)?
        action(bid?'acceptBid':'hire',bid?'Choose bid · '+money(bid.total):'Hire '+esc(w.name),'btn full',w.id):'',handle);
      case 'hire':return confirm(type,'Invite '+w.name+'?',`${esc(b.task)} · ${when(b)}. The visit is free. Once ${esc(w.name)} accepts, you’ll approve a quote before work starts.`,'Send invitation',{workerId});
      case 'openBids':return confirm(type,'Invite local bids?','Available '+trades[b.trade].person+'s will see your task, description, neighbourhood and visit time. Your name and private note stay hidden until you choose a bid.','Open for bids');
      case 'closeBids':return confirm(type,'Close bidding?','Existing bids will be removed. You can then invite one worker directly.','Close bidding');
      case 'acceptBid':return confirm(type,'Choose '+w.name+'?',breakdown(bid)+'This closes bidding. You’ll still need to approve the quote before work starts.','Choose and review',{workerId});
      case 'withdrawBid':return confirm(type,'Withdraw your bid?','You can send another estimate while bidding is open.','Withdraw bid');
      case 'cancel':return confirm(type,'Cancel this request?','This closes the request and any open bids. The record will stay in your bookings.','Cancel request');
      case 'reschedule':{
        const days=calendar().map(d=>({...d,windows:d.windows.filter(slot=>d.value!==b.date||slot!==b.window)})).filter(d=>d.windows.length);
        const form=confirm(type,'Change visit time',bidding?'Changing the time closes bidding and removes current bids.':'Your repair details will stay the same.','Update time',{},
          `<label>Visit day<select name="date">${days.map(d=>`<option value="${d.value}">${d.label}</option>`).join('')}</select></label>
          <label>Time (IST)<select name="window"></select></label>`);
        const {date,window:time}=form.elements;
        date.onchange=()=>time.innerHTML=days.find(d=>d.value===date.value).windows.map(slot=>`<option value="${slot}">${windowLabel[slot]}</option>`).join('');
        date.onchange();
      }
    }
  }
  main.querySelector('.market').onclick=e=>{
    const btn=e.target.closest('[data-do]');
    if(btn)handle(btn);
  };
  const form=main.querySelector('#bid-form');
  if(!form)return;
  const {labour,parts}=form.elements;
  form.oninput=()=>{
    form.dataset.dirty='true';
    const total=Number(labour.value)+Number(parts.value);
    const output=form.querySelector('output'), ready=labour.value&&parts.value&&Number.isInteger(total);
    output.value=ready?money(total):'Enter amounts';
    output.classList.toggle('none',!ready);
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=form.querySelector('[type=submit]');
    btn.disabled=true;
    try{await command('bid',Object.fromEntries(new FormData(form)))}
    catch(error){ui.failure(form,error)}
    finally{btn.disabled=false}
  };
}
