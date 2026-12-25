import {avatar} from './account.js';
import {calendar, dateLabel, escape as esc, tooLate, trades, windowLabel} from './catalogue.js';
import {icon} from './icons.js';
import {MAX_PHOTOS, photoStrip} from './photos.js';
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
// '09:30' as '9:30 am', and 90 as '1½ hours'
export const clock=time=>{const [h,m]=time.split(':').map(Number);return (h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+(h<12?' am':' pm')};
export const lasting=minutes=>({30:'30 minutes',60:'1 hour',90:'1½ hours',120:'2 hours'})[minutes];
export const planLine=plan=>plan?.arrive?`<p class="bid-plan">${icon('clock',18)}Arrives ${clock(plan.arrive)}, takes about ${lasting(plan.minutes)}</p>`:'';
function arrivals(b,now=Date.now()){
  const first=Number(b.window.slice(0,2))*60;
  return [0,30,60,90].map(n=>first+n).map(n=>String(n/60|0).padStart(2,'0')+':'+String(n%60).padStart(2,'0')).filter(time=>Date.parse(b.date+'T'+time+':00+05:30')>now);
}
const minutesLeft=(b,time)=>{const [h,m]=time.split(':').map(Number);return (Number(b.window.slice(0,2))+2)*60-h*60-m};
let sorting='price', editing='';
const breakdown=bid=>`<div class="bid-lines">
  <p>${esc(bid.scope)}</p>${planLine(bid)}
  <div><span>Labour ${money(bid.labour)} · Parts ${money(bid.parts)}</span><strong>${money(bid.total)}</strong></div>
</div>`;
function bidForm(b){
  const bid=b.bids[0];
  const others=(b.bidCount??0)-(bid?1:0), rivals=others>0?`<p class="mk-rivals">${count(others,'other bid')} so far</p>`:'<p class="mk-rivals">No other bids yet</p>';
  if(bid&&editing!==b.id)return `<div class="mk-lead"><h1>Bid sent</h1><p>Wait for the customer to select your bid and approve the quote before you start work.</p>${rivals}</div>
    <div class="mk-list"><div class="sheet mk-sent">${breakdown(bid)}<div class="mk-sent-act">${action('editBid','Change bid','btn')}${action('withdrawBid','Withdraw bid','btn secondary')}</div></div></div>`;
  const times=arrivals(b), chosen=times.includes(bid?.arrive)?bid.arrive:times[0];
  return `<div class="mk-lead"><h1>${bid?'Change your bid':'Place a bid'}</h1>
    <p>Include the full cost of the repair. Only the customer sees your bid.</p>${rivals}</div>
    <form id="bid-form" class="sheet">
      <label>Work included<textarea name="scope" maxlength="200" required rows="2">${esc(bid?.scope??b.task)}</textarea></label>
      <div class="bid-pair">
        <label>Labour (₹)<input required name="labour" inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}" value="${bid?.labour??''}"></label>
        <label>Parts (₹)<input required name="parts" inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}" value="${bid?.parts??0}"></label>
      </div>
      ${times.length?`<div class="bid-pair">
        <label>Arrive at<select name="arrive">${times.map(time=>`<option value="${time}"${time===chosen?' selected':''}>${clock(time)}</option>`).join('')}</select></label>
        <label>Repair takes<select name="minutes" data-want="${bid?.minutes??60}"></select></label>
      </div>`:''}
      <div class="bid-total"><strong>Total</strong><output class="none" aria-live="polite">Enter amounts</output></div>
      ${warning}<button class="btn" type="submit">${bid?'Update bid':'Send bid'}</button>${bid?action('keepBid','Keep the old bid','btn secondary'):''}
    </form>`;
}
function workerRow(w,bid,available,tag=''){
  return `<article class="mk-worker">
    <button type="button" data-do="view" data-id="${esc(w.id)}" class="mk-overview" aria-haspopup="dialog">
      ${avatar(w)}
      <span class="mk-name"><strong>${esc(w.name)}</strong>${reputation(w)}
        <span class="mk-profile">View profile</span>
      </span>
    </button>
    ${bid?(tag?`<p class="bid-tag">${tag}</p>`:'')+breakdown(bid):''}
    ${available?action(bid?'acceptBid':'hire',bid?'Choose bid':'Hire','btn',w.id,(bid?'Choose bid from ':'Hire ')+w.name):'<small>Unavailable for this time</small>'}
  </article>`;
}
export function directory(b,workers){
  const bidding=b.stage==='BIDDING', expired=tooLate(b);
  const lookup=new Map(workers.map(w=>[w.id,w]));
  const rows=bidding?b.bids.map(bid=>({w:lookup.get(bid.workerId),bid})):b.eligibleIds.map(id=>({w:lookup.get(id)}));
  const people=rows.filter(entry=>entry.w);
  const lowest=Math.min(...people.map(({bid})=>bid?.total??Infinity)), only=people.filter(({bid})=>bid?.total===lowest).length===1;
  if(bidding)people.sort(sorting==='time'?(x,y)=>(x.bid.arrive??'99').localeCompare(y.bid.arrive??'99')||x.bid.total-y.bid.total
    :sorting==='rating'?(x,y)=>(y.w.rating??0)-(x.w.rating??0)||x.bid.total-y.bid.total:(x,y)=>x.bid.total-y.bid.total);
  const lastEvent=b.events.at(-1)?.type;
  if(expired)return `<div class="mk-lead"><h1>Choose another time</h1><p>This visit window is over or almost over. Update it to find available workers.</p>${action('reschedule','Change visit time')}</div>`;
  return `<div class="mk-lead"><h1>${bidding?(people.length?'Compare bids':'Open for bids'):'Choose a worker'}</h1>
    ${b.leftReason?`<p class="mk-alert">Your worker can’t make it: ${esc(b.leftReason)}. Choose someone else or invite bids.</p>`:''}
    ${['decline','withdraw'].includes(lastEvent)?'<p class="mk-alert">Your previous invitation wasn’t accepted. Choose another worker or invite bids.</p>':''}
    ${bidding?`<p>${people.length?'Choose one bid, then review and approve the quote.':'Available '+trades[b.trade].person+'s in Shivaji Nagar can send you an estimate.'}</p>`:''}
    ${people.length?`<div class="mk-list-heading">
      <h2>${bidding?count(people.length,'bid'):count(people.length,'worker')+' available'}</h2>
      ${bidding?'':action('openBids','Invite bids','text-link')}
    </div>`:''}
    ${bidding&&people.length>1?`<div class="seg bid-sort" role="group" aria-label="Sort bids">${[['price','Lowest price'],['time','Earliest'],['rating','Best rated']].map(([key,label])=>`<button type="button" data-do="sort" data-id="${key}" aria-pressed="${key===sorting}">${label}</button>`).join('')}</div>`:''}
    ${bidding?action('closeBids','Close bidding and choose directly','text-link'):''}</div>
    <div class="mk-list">${people.map(({w,bid})=>workerRow(w,bid,b.eligibleIds.includes(w.id),bid&&only&&people.length>1&&bid.total===lowest?'Lowest price':'')).join('')||
      `<div class="mk-empty sheet state">${icon(bidding?'bell':'door',84)}
        <h2>${bidding?'Waiting for the first bid':'No workers available for this time'}</h2>
        <p>${bidding?'Bids will appear here and in My bookings.':'Try another time or invite bids to reach workers as they become available.'}</p>
        ${bidding?'':action('openBids','Invite bids')}</div>`}
    </div>`;
}

export function marketView(main,b,state,ui){
  const customer=state.actor.role==='customer', bidding=b.stage==='BIDDING';
  const worker=id=>state.workers.find(w=>w.id===id);
  const removable=customer&&!b.bids?.length, room=customer&&(b.photos?.length??0)<MAX_PHOTOS;
  const visit=`<aside class="mk-visit">
    ${photoStrip(b,removable)}
    ${room?`<label class="photo-add">${icon('plus',22)}<span>${b.photos?.length?'Add another photo':'Add a photo of the problem'}</span><input class="visually-hidden" type="file" accept="image/*" data-add-photo="${esc(b.id)}"></label>`:''}
    ${!b.description?'':customer?`<details class="mk-disclosure">
      <summary>Job description ${icon('down',20)}</summary>
      <p class="mk-description">${esc(b.description)}</p>
    </details>`:`<p class="mk-description">${esc(b.description)}</p>`}
    <small>₹0 visit fee. ${b.trade} request ${esc(b.id)}</small>
    ${customer?`<div class="mk-manage">${tooLate(b)?'':action('reschedule','Change time','text-link')}${action('cancel','Cancel request','text-link')}</div>`:''}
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
  // Show the same booking again after a choice that only changes this page.
  const again=focus=>{marketView(main,b,state,ui);main.querySelector(focus)?.focus()};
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
      case 'sort':sorting=workerId;return again(`[data-do=sort][data-id="${workerId}"]`);
      case 'editBid':editing=b.id;return again('#bid-form input');
      case 'keepBid':editing='';return again('[data-do=editBid]');
      case 'view':return showWorker(ui,workerId,b.eligibleIds.includes(workerId)?
        action(bid?'acceptBid':'hire',bid?'Choose bid · '+money(bid.total):'Hire '+esc(w.name),'btn full',w.id):'',handle);
      case 'hire':return confirm(type,'Invite '+w.name+'?',`${esc(b.task)} · ${when(b)}. The visit is free. Once ${esc(w.name)} accepts, you’ll approve a quote before work starts.`,'Send invitation',{workerId});
      case 'openBids':return confirm(type,'Invite local bids?','Available '+trades[b.trade].person+'s will see your task, photos, description, neighbourhood and visit time. Your name and private note stay hidden until you choose a bid.','Open for bids');
      case 'closeBids':return confirm(type,'Close bidding?','Existing bids will be removed. You can then invite one worker directly.','Close bidding');
      case 'acceptBid':return confirm(type,'Choose '+w.name+'?',breakdown(bid)+'This closes bidding. You’ll still need to approve the quote before work starts.','Choose and review',{workerId,total:bid.total});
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
  const {labour,parts,arrive,minutes}=form.elements;
  // Only repair lengths that end inside the window are on offer.
  const lengths=()=>{
    if(!arrive)return;
    const want=Number(minutes.value||minutes.dataset.want), fits=[30,60,90,120].filter(n=>n<=minutesLeft(b,arrive.value));
    minutes.innerHTML=fits.map(n=>`<option value="${n}"${n===Math.min(want,fits.at(-1))?' selected':''}>${lasting(n)}</option>`).join('');
  };
  lengths();
  const total=()=>{
    const sum=Number(labour.value)+Number(parts.value);
    const output=form.querySelector('output'), ready=labour.value&&parts.value&&Number.isInteger(sum);
    output.value=ready?money(sum):'Enter amounts';
    output.classList.toggle('none',!ready);
  };
  total();
  form.oninput=e=>{form.dataset.dirty='true';if(e.target===arrive)lengths();total()};
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=form.querySelector('[type=submit]');
    btn.disabled=true;
    const type=b.bids[0]?'editBid':'bid', was=editing;editing='';
    try{await command(type,Object.fromEntries(new FormData(form)))}
    catch(error){editing=was;ui.failure(form,error)}
    finally{btn.disabled=false}
  };
}
