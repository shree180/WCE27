import {active,catalogue,dateLabel,escape as esc,suggestions,stageName,trades,windowLabel} from './catalogue.js';
import {icon} from './icons.js';
import {homeSections,repairRoom,bindHome,motionControl} from './home.js';

const serviceURL = item => '#request/'+item.trade+(item.all?'':'/'+catalogue.indexOf(item));
const last = id => '#booking/'+encodeURIComponent(id);
const brand='<a class="brand" href="#home" aria-label="LocalWorks home">LocalWorks</a>';
const area=`<div class="location inline-icon">${icon('map-pin',18)}Shivaji Nagar</div>`;
export function header({actor},page) {
 const worker=actor?.role==='worker';
 const current=route=>route===page?'aria-current="page"':'';
 const historyName=worker?'My work':'My bookings';
 return `<div class="wrap mast">
   <div class="identity">${brand}${actor?`<span class="identity-note">${worker?'Worker':'Customer'} · ${esc(actor.name)}</span>`:''}</div>
   <nav aria-label="Main">
     ${worker?`<a href="#home" ${current('home')}>Jobs</a>`:''}
     <a href="#guide" ${current('guide')}>How it works</a>
   </nav>
   <div class="mast-actions">
     ${actor?`<a class="history-link" href="#bookings" ${current('bookings')} aria-label="${historyName}">${icon('clipboard-list',19)}<span>${historyName}</span></a>
     <button class="profile bare" data-act="profile" aria-label="Profile and settings" aria-haspopup="dialog">${icon('circle-user-round',27)}</button>`:
     `<button class="join-worker bare" data-act="worker-login" aria-haspopup="dialog">For workers</button>
     <button class="mode-switch" data-act="login" aria-haspopup="dialog">Sign in</button>`}
   </div>
 </div>`;
}
export function footer({actor}){
 return `<div class="wrap foot"><span>LocalWorks · Shivaji Nagar</span>
   <div><a href="#guide">How it works</a>${!actor?'<button data-act="worker-login">For workers</button>':''}<button data-act="help">Help</button></div></div>`;
}
const decision = (b,worker=false)=>!b.paused&&(worker?['REQUESTED','ACCEPTED','TERMS_DECLINED','APPROVED']:['QUOTED','WORK_REPORTED','UNMATCHED','CHOOSING',...(b.bids?.length?['BIDDING']:[])]).includes(b.stage);
const order = worker=>(a,b)=> Number(decision(b,worker))-Number(decision(a,worker))||b.updatedAt-a.updatedAt;
function next(b,worker) {
 if(b.paused)return 'View details';
 const c={CHOOSING:'Choose a worker',BIDDING:b.bids?.length?'Compare bids':'View request',REQUESTED:'View offer',UNMATCHED:'Choose another time',ACCEPTED:'View visit',QUOTED:b.quotes?.length>1?'Review changes':'Review quote',APPROVED:'View agreement',TERMS_DECLINED:'View terms',WORK_REPORTED:'Check the repair'};
 const w={BIDDING:b.bids?.length?'View bid':'Place bid',REQUESTED:'Review offer',ACCEPTED:'Prepare quote',QUOTED:'View quote',APPROVED:'View approved work',TERMS_DECLINED:'Revise quote',WORK_REPORTED:'View report'};
 return (worker?w:c)[b.stage]||(b.stage==='COMPLETED'?'View record':'View details');
}
function resume(state){
 const booking=state.bookings.filter(active).sort(order(false))[0];
 if(!booking)return '';
 const b=booking,w=state.workers.find(w=>w.id===b.assignedId), q=b.quotes?.at(-1);
 let label=esc(b.task)+' · '+stageName(b);
 if(!b.paused&&b.stage==='BIDDING'&&b.bids?.length)label=esc(b.task)+' · '+b.bids.length+(b.bids.length===1?' bid':' bids');
 if(!b.paused&&b.stage==='QUOTED'&&q)label=esc(w?.name||'Your worker')+(q.version>1?' updated your quote to ':' sent a quote for ')+'₹'+q.total.toLocaleString('en-IN');
 return `<a class="resume" href="${last(b.id)}"><span>${icon(decision(b)?'receipt-text':'calendar-days')}${label}</span><strong>${next(b,false)}</strong></a>`;
}
export function home(state){
 return `<section class="home-intro" aria-labelledby="repair-title">
    <div class="wrap">
      ${resume(state)}
      <div class="intro-grid">
      <div class="intro-copy">
        <div class="intro-meta">${area}${motionControl(true)}</div>
        <h1 id="repair-title" aria-label="What needs fixing?">What needs <span class="word-roll" aria-hidden="true"><b>fixing?</b><b>fitting?</b><b>mending?</b></span></h1>
        <p>Find a local plumber, electrician or carpenter. Choose a worker or compare bids.</p>
      </div>
      <div class="intro-search">
      <form id="find" role="search">
       <div class="search">${icon('search',22)}
        <input id="query" name="repair" type="search" aria-label="Search repairs" maxlength="80" placeholder="Search for a repair" autocomplete="off" autocapitalize="none" enterkeyhint="search" aria-controls="matches" aria-expanded="false" role="combobox" aria-autocomplete="list">
        <button class="bare clear" type="button" aria-label="Clear search" hidden>${icon('x',18)}</button>
        <button class="btn" type="submit" aria-label="Search"><span>Search</span>${icon('arrow-right',21)}</button>
       </div>
       <div id="results" hidden><p id="no-match" hidden>We couldn’t find that repair. Choose a trade to describe it yourself.</p>
       <div id="matches" role="listbox" aria-label="Matching repairs"></div></div>
       <span class="visually-hidden" role="status" id="search-status"></span>
      </form>
      <p class="trust">${icon('circle-check',17)}<span>₹0 visit fee &nbsp;·&nbsp; You approve the repair price first</span></p>
      </div>
      ${repairRoom()}
      </div>
    </div>
 </section>
 <section class="services wrap" aria-label="Choose a trade">
 ${Object.keys(trades).map(t=>`<button class="trade-tile" aria-haspopup="dialog" aria-label="${t}" data-trade="${t}">
    <img class="tool-art ${t}" src="/assets/trades.webp" width="210" height="210" alt="">
    <span class="trade-name">${t}<small>${trades[t].label}</small></span>
    <span class="tile-arrow">${icon('arrow-up-right',20)}</span>
   </button>`).join('')}
 </section>
 ${homeSections(state.actor)}`;
}
function matched(label,value){
 const words=value.match(/[\p{L}\p{N}]+/gu)?.filter(w=>w.length>1);
 return words?label.split(new RegExp('('+words.join('|')+')','iu')).map((s,i)=>i%2?'<mark>'+esc(s)+'</mark>':esc(s)).join(''):esc(label);
}
export function bindSearch(main,openOther){
 bindHome(main);
 const services=main.querySelector('.services');
 services?.addEventListener('click',async event=>{
   const trigger=event.target.closest('button[data-trade]');
   if(!trigger || services.hasAttribute('aria-busy'))return;
   services.setAttribute('aria-busy','true');
   const hint=trigger.querySelector('small');
   const original=hint.textContent;
   const loading=setTimeout(()=>{
     trigger.setAttribute('aria-busy','true');
     hint.textContent='Opening…';
     status.textContent='Opening '+trigger.dataset.trade+' repairs…';
   },180);
   try{
     const {openTrade}=await import('./assets/trade-picker.js');
     if(trigger.isConnected && !document.querySelector('dialog[open]'))openTrade(trigger);
   }catch{
     if(trigger.isConnected)location.hash='#request/'+trigger.dataset.trade;
   }finally{
     clearTimeout(loading);
     if(trigger.hasAttribute('aria-busy')){
       trigger.removeAttribute('aria-busy');
       hint.textContent=original;
       status.textContent='';
     }
     services.removeAttribute('aria-busy');
   }
 });
 const form=main.querySelector('#find'), field=form.querySelector('input'), list=form.querySelector('#matches');
 const results=form.querySelector('#results'), clear=form.querySelector('.clear'), empty=form.querySelector('#no-match'), status=form.querySelector('[role=status]');
 let index=-1;
 function close(){
   results.hidden=true;
   field.setAttribute('aria-expanded','false');
   field.removeAttribute('aria-activedescendant');
   status.textContent='';
   index=-1;
 }
 function select(i){
   index=i;
   [...list.children].forEach((row,k)=>row.setAttribute('aria-selected',String(i===k)));
   field.setAttribute('aria-activedescendant',list.children[i].id);
   list.children[i].scrollIntoView({block:'nearest'});
 }
 function show(){
   index=-1;
   clear.hidden=!field.value;
   field.removeAttribute('aria-activedescendant');
   const options=suggestions(field.value);
   empty.hidden=!!options.length;
   const items=options.length?options:Object.keys(trades).map(trade=>({other:true,trade,icon:trades[trade].icon,task:'Something else'}));
   list.innerHTML=items.map((item,i)=>`<a tabindex="-1" href="${item.other?'#request/'+item.trade+'/custom':serviceURL(item)}" ${item.other?'data-other="'+item.trade+'"':''} id="match-${i}" role="option" aria-selected="false">
     ${icon(item.icon,19)}<span>${matched(item.task,field.value)}</span><small>${item.trade}</small></a>`).join('');
   results.hidden=false;
   field.setAttribute('aria-expanded','true');
   status.textContent=options.length?options.length+(options.length===1?' match.':' matches.')+' Use up or down arrows to select.':empty.textContent;
   if(window.innerWidth<761 && form.getBoundingClientRect().top>window.visualViewport?.height*.37) field.scrollIntoView({block:'start'});
 }
 clear.onclick=()=>{field.value='';field.focus();show()};
 field.addEventListener('input',show);
 field.addEventListener('click',show);
 list.addEventListener('mousedown',e=>e.preventDefault());
 list.addEventListener('click',e=>{
    const link=e.target.closest('[data-other]');
    if(link){ e.preventDefault();openOther(link.dataset.other,field.value.trim()); }
 });
 form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget))close()});
 form.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();close();return}
   if(e.target!==field||!['ArrowDown','ArrowUp'].includes(e.key))return;
   e.preventDefault();
   if(results.hidden)show();
   const n=list.children.length;
   select(index<0?(e.key==='ArrowUp'?n-1:0):(index+(e.key==='ArrowUp'?-1:1)+n)%n);
 });
 form.onsubmit=e=>{
   e.preventDefault();
   if(index>=0)return list.children[index].click();
   const options=suggestions(field.value);
   if(field.value.trim()&&(options[0]?.all||options.length===1||options[0]?.task.toLowerCase()===field.value.trim().toLowerCase())){location.hash=serviceURL(options[0]);return}
   field.focus();show();
   if(options.length&&field.value.trim())select(0);
 };
}

function bookingRows(items,worker=false){
 return items.map(b=>`<div class="booking-item">
  <a href="${last(b.id)}" class="booking-row">
   <span class="history-task"><img class="tool-art ${b.trade}" src="/assets/trades.webp" width="50" height="50" alt=""><span class="row-label"><strong>${esc(b.task)}</strong><small>${b.trade} · ${dateLabel(b.date)}, ${windowLabel[b.window]} IST</small></span></span>
   <span class="row-label"><span>${worker&&b.stage==='REQUESTED'&&!b.paused?'New offer':stageName(b)}</span><small>${esc(b.id)}</small></span>
   <span class="action-label">${next(b,worker)}</span></a>
   ${!worker&&b.stage==='COMPLETED'?`<button class="text-link" data-again="${esc(b.id)}">Book again</button>`:''}
 </div>`).join('');
}
export function historyView(state,filter){
 const worker=state.actor.role==='worker';
 const items=state.bookings.filter(b=>!worker||b.stage!=='BIDDING'||b.bids?.length).sort(order(worker));
 const selected=items.filter(b=>filter==='all'||active(b)===(filter==='active'));
 const filtered=!!items.length;
 return `<section class="work-list"><h1>${worker?'My work':'My bookings'}</h1>
   <div class="filters">${[['all','All'],['active','In progress'],['past','Past']].map(([key,name])=>`<button class="bare" data-filter="${key}" aria-pressed="${key===filter}">${name}</button>`).join('')}</div>
   ${bookingRows(selected,worker)||`<div class="empty">${icon('calendar-days',30)}<h2>${filtered?'Nothing in this view':worker?'No visits yet':'No bookings yet'}</h2>
   <p>${filtered?'Try the All filter to see your full history.':worker?'Your offers and visits will appear here.':'Choose a repair to request a visit.'}</p>
   ${filtered?'':`<a class="btn secondary" href="#home">${worker?'Back to jobs':'Browse services'}</a>`}</div>`}
 </section>`;
}
export function workerView(state){
 const w=state.workers.find(w=>w.id===state.actor.id);
 const list=state.bookings.filter(active).sort(order(true));
 const offers=list.filter(b=>b.offerId===w.id&&!b.paused);
 const open=list.filter(b=>b.stage==='BIDDING'&&!b.paused);
 const jobs=list.filter(b=>!offers.includes(b)&&!open.includes(b));
 const past=state.bookings.filter(b=>!active(b)).sort(order(true));
 const firstOffer=offers[0];
 const reason=firstOffer?.offers?.find(offer=>offer.workerId===w.id&&offer.status==='open')?.reason;
 const offerSummary=firstOffer?`<section class="job-ticket">
   <div><p>Next visit offer</p><h2>${esc(firstOffer.task)}</h2>
     <p class="job-when">${icon('map-pin',17)}${esc(firstOffer.area)} <span>${dateLabel(firstOffer.date)}, ${windowLabel[firstOffer.window]} IST</span></p>
     ${reason?`<p class="job-reason">${esc(reason)}</p>`:''}
     <a class="btn" href="${last(firstOffer.id)}">Review offer</a></div>
   <img src="/assets/trades.webp" class="tool-art ${firstOffer.trade}" width="180" height="180" alt="">
 </section>`:'';
 return `<section class="work-list worker-page">
 <div class="worker-header"><div><h1>${esc(w.name)}’s jobs</h1><p>${w.trade} · Shivaji Nagar</p></div>
 <button class="text-link" data-act="edit-profile">${icon("user-round-cog",18)} Edit profile</button></div>
 ${offerSummary}
 <div class="availability"><div><strong>${w.optedIn?'Available for new offers':'New offers are off'}</strong>
 <p>${!w.optedIn?'Turn on availability to receive invitations and bid on repairs.':offers.length?'Turning off offers releases pending visits. Accepted visits stay with you.':'You can receive invitations and bid on local repairs.'}</p></div>
 <button role="switch" aria-label="Available for new offers" aria-checked="${w.optedIn}" data-act="availability" class="toggle"><span></span></button></div>
 ${offers.length>1?'<h2>Other offers</h2>'+bookingRows(offers.slice(1),true):''}
 ${jobs.length?'<h2>Current work</h2>'+bookingRows(jobs,true):''}
 ${w.optedIn||open.length?`<h2>Open for bids</h2>${bookingRows(open,true)||'<p class="empty-row">No open requests for your trade right now.</p>'}`:''}
  <div class="section-head"><h2>History</h2><a class="text-link" href="#bookings">All work</a></div>
 ${bookingRows(past.slice(0,3),true)||'<p class="empty-row">Your completed visits will appear here.</p>'}
 </section>`;
}

export function guide(state){
  return `<section class="guide">
    <h1>How it works</h1><p>A visit request, an agreed price and a shared record of the repair.</p>
    ${[
      ['calendar-days','Request a visit','Choose the trade, repair and a two-hour window in Shivaji Nagar. The visit costs ₹0. You haven’t agreed to any repair yet.'],
      ['users-round','Choose a worker','Compare local profiles and invite one worker, or open the request to bids. Available workers in that trade can send an estimate. You choose whose quote to review.'],
      ['receipt-text','Agree on the cost','The worker sends a quote for labour and parts. Only the customer can approve it. If the terms change, the worker must wait for approval again, even when the total stays the same.'],
      ['clipboard-check','Check the repair','The worker marks the job done. The customer checks it and confirms completion. Both see the same work record. Arrange payment directly with the worker.']
    ].map(([name,title,detail])=>`<article>${icon(name,23)}<div><h2>${title}</h2><p>${detail}</p></div></article>`).join('')}
    <p class="safety">An issue pauses the job for both people. Use Visit messages to coordinate with your booked worker. The person who paused the job can resume it once it’s resolved.</p>
    <a href="#home" class="btn">${state.actor?.role==='worker'?'View jobs':'Choose a service'}</a>
    </section>`;
}

export function catalogueView(){
  const sections=Object.keys(trades).map(trade=>{
    const links=catalogue.filter(item=>item.trade===trade).map(item=>
      `<a href="${serviceURL(item)}">${item.task}${icon('chevron-right',16)}</a>`
    ).join('');
    return `<section><h3><img class="tool-art ${trade}" src="/assets/trades.webp" width="58" height="58" alt="">${trade}</h3>${links}</section>`;
  });
  return `<div class="all-tasks">${sections.join('')}</div>`;
}

