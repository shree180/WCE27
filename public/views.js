import {active,dateLabel,escape as esc,serviceURL,suggestions,stageName,trades,windowLabel} from './catalogue.js';
import {initial} from './account.js';
import {icon,repairIcon} from './icons.js';
import {deckJobs,deckView} from './deck.js';
import {homeSections,bindHome} from './home.js';
import {scheduleView} from './schedule.js';
import {termsBody} from './terms.js';
import {picture} from './wall.js';

const last = id => '#booking/'+encodeURIComponent(id);
const name='<svg class="jaali" viewBox="0 0 48 48" width="30" height="30" aria-hidden="true"><use href="#m"/></svg>LocalWorks';
export function header({actor},page) {
 const worker=actor?.role==='worker';
 const current=route=>route===page?'aria-current="page"':'';
 return `<div class="mast">
   <a class="brand" href="#home" aria-label="LocalWorks home">${name}</a>
   <nav aria-label="Main">
     ${worker?`<a href="#home" ${current('home')}>Jobs</a>`:''}
     <a href="#guide" ${current('guide')}>How it works</a>
   </nav>
   <div class="mast-actions">
     ${actor?`<a class="history-link" href="#bookings" ${current('bookings')}>${worker?'My work':'My bookings'}</a>
     <button class="who-am-i" data-act="profile" aria-label="${esc(actor.name)}, profile and settings" aria-haspopup="dialog"><i aria-hidden="true" data-initial="${esc(initial(actor.name))}"></i><span>${esc(actor.name)}</span></button>`:
     `<button class="join-worker" data-act="worker-login" aria-haspopup="dialog">For workers</button>
     <button class="btn sm" data-act="login" aria-haspopup="dialog">Sign in</button>`}
   </div>
 </div>`;
}
export function footer({actor}){
 return `<div class="foot"><span class="brand">${name}</span><p>Plumbers, electricians and carpenters in Shivaji Nagar</p>
   <nav aria-label="Footer"><a href="#guide">How it works</a><a href="#terms">Terms</a>${!actor?'<button data-act="worker-login">For workers</button>':''}<button data-act="help">Help</button></nav></div>`;
}
const decision = (b,worker=false)=>!b.paused&&(worker?['REQUESTED','ACCEPTED','TERMS_DECLINED','APPROVED']:['QUOTED','WORK_REPORTED','UNMATCHED','CHOOSING',...(b.bids?.length?['BIDDING']:[])]).includes(b.stage);
const order = worker=>(a,b)=> Number(decision(b,worker))-Number(decision(a,worker))||b.updatedAt-a.updatedAt;
function next(b,worker) {
 if(b.paused)return 'View details';
 const c={CHOOSING:'Choose a worker',BIDDING:b.bids?.length?'Compare bids':'View request',REQUESTED:'View offer',UNMATCHED:'Choose another time',ACCEPTED:'View visit',QUOTED:b.quotes?.length>1?'Review changes':'Review quote',APPROVED:'View agreement',TERMS_DECLINED:'View terms',WORK_REPORTED:'Check the repair'};
 const w={BIDDING:b.bids?.length?'View bid':'Place bid',REQUESTED:'Review offer',ACCEPTED:'Prepare quote',QUOTED:'View quote',APPROVED:'View approved work',TERMS_DECLINED:'Revise quote',WORK_REPORTED:'View report'};
 return (worker?w:c)[b.stage]||(b.stage==='COMPLETED'?'View record':'View details');
}
export function resume(state){
 const booking=state.bookings.filter(active).sort(order(false))[0];
 if(!booking)return '';
 const b=booking,w=state.workers.find(w=>w.id===b.assignedId), q=b.quotes?.at(-1);
 let label=esc(b.task)+' · '+stageName(b);
 if(!b.paused&&b.stage==='BIDDING'&&b.bids?.length)label=esc(b.task)+' · '+b.bids.length+(b.bids.length===1?' bid':' bids');
 if(!b.paused&&b.stage==='QUOTED'&&q)label=esc(w?.name||'Your worker')+(q.version>1?' updated your quote to ':' sent a quote for ')+'₹'+q.total.toLocaleString('en-IN');
 return `<a class="resume" href="${last(b.id)}">${repairIcon(b.task,b.trade,40)}<div><strong>${next(b,false)}</strong><span>${label}</span></div>${icon('next')}</a>`;
}
export function home(state){
 return `<section class="hero" aria-labelledby="repair-title">
   <div class="pitch">
     ${resume(state)}
     <h1 id="repair-title">What needs fixing?</h1>
     <p class="lead">Tap anything broken in this kitchen, or search for yours. <span class="nowrap">₹0 visit fee</span>, and you approve the repair price first.</p>
     <form id="find" role="search">
       <div class="search">${icon('search')}
         <input id="query" name="repair" type="search" aria-label="Search repairs" maxlength="80" placeholder="Leaking tap" autocomplete="off" autocapitalize="none" enterkeyhint="search" aria-controls="matches" aria-expanded="false" role="combobox" aria-autocomplete="list">
         <button class="bare clear" type="button" aria-label="Clear search" hidden>${icon('x',20)}</button>
         <button class="btn" type="submit">Find help</button>
       </div>
       <div id="results" hidden><p id="no-match" hidden>We couldn’t find that repair. Choose a trade to describe it yourself.</p>
       <div id="matches" role="listbox" aria-label="Matching repairs"></div></div>
       <span class="visually-hidden" role="status" id="search-status"></span>
     </form>
   </div>
   <div class="stage" data-view="desk"></div>
   <div class="dock" role="group" aria-label="Repairs in this kitchen"></div>
   <p class="sr" role="status" data-say></p>
 </section>
 ${homeSections(state.actor)}`;
}
function matched(label,value){
 const words=value.match(/[\p{L}\p{N}]+/gu)?.filter(w=>w.length>1);
 return words?label.split(new RegExp('('+words.join('|')+')','iu')).map((s,i)=>i%2?'<mark>'+esc(s)+'</mark>':esc(s)).join(''):esc(label);
}
export function bindSearch(main,openOther){
 bindHome(main);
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
   const items=options.length?options:Object.keys(trades).map(trade=>({other:true,trade,task:'Something else'}));
   list.innerHTML=items.map((item,i)=>`<a tabindex="-1" href="${item.other?'#request/'+item.trade+'/custom':serviceURL(item)}" ${item.other?'data-other="'+item.trade+'"':''} id="match-${i}" role="option" aria-selected="false">
     <span>${matched(item.task,field.value)}</span>${repairIcon(item.other||item.all?'':item.task,item.trade,34)}<small>${item.trade}</small></a>`).join('');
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
 return `<div class="booking-list">${items.map(b=>`<div class="booking-item">
  <a href="${last(b.id)}" class="booking-row${decision(b,worker)?' turn':''}">
   ${repairIcon(b.task,b.trade,56)}
   <span class="row-label"><strong>${esc(b.task)}</strong><small>${dateLabel(b.date)}, ${windowLabel[b.window]} IST</small></span>
   <span class="row-label row-state"><span>${worker&&b.stage==='REQUESTED'&&!b.paused?'New offer':stageName(b)}</span><small>${esc(b.id)}</small></span>
   <span class="action-label">${next(b,worker)}${icon('next',18)}</span></a>
   ${!worker&&b.stage==='COMPLETED'?`<button class="text-link" data-again="${esc(b.id)}">Book again</button>`:''}
 </div>`).join('')}</div>`;
}
const band=(inside,trade)=>`<div class="band">${trade?picture(trade,{cls:'band-pic',eager:true}):''}<div class="wrap">${inside}</div></div>`;
export function historyView(state,filter){
 const worker=state.actor.role==='worker';
 const items=state.bookings.filter(b=>!worker||b.stage!=='BIDDING'||b.bids?.length).sort(order(worker));
 const selected=items.filter(b=>filter==='all'||active(b)===(filter==='active'));
 const filtered=!!items.length;
 return `${band(`<h1>${worker?'My work':'My bookings'}</h1>
   <div class="seg filters" role="group" aria-label="Show">${[['all','All'],['active','In progress'],['past','Past']].map(([key,name])=>`<button data-filter="${key}" aria-pressed="${key===filter}">${name}</button>`).join('')}</div>`,items[0]?.trade??'Plumbing')}
  <section class="page over work-list">
   ${selected.length?bookingRows(selected,worker):`<div class="sheet empty"><div class="state">${icon(worker?'cupboard':'tap',84)}<h2>${filtered?'Nothing in this view':worker?'No visits yet':'No bookings yet'}</h2>
   <p>${filtered?'Try the All filter to see your full history.':worker?'Your offers and visits will appear here.':'Choose a repair to request a visit.'}</p>
   ${filtered?'':`<a class="btn" href="#home">${worker?'Back to jobs':'Find a repair'}</a>`}</div></div>`}
 </section>`;
}
export function workerView(state){
 const me=state.actor.id, w=state.workers.find(w=>w.id===me);
 const list=state.bookings.filter(active).sort(order(true));
 const offers=list.filter(b=>b.offerId===me&&!b.paused);
 const bidding=list.filter(b=>b.stage==='BIDDING'&&!b.paused);
 const sent=bidding.filter(b=>b.bids?.length), passed=bidding.filter(b=>b.passed&&!b.bids?.length);
 const jobs=list.filter(b=>!offers.includes(b)&&!bidding.includes(b));
 const past=state.bookings.filter(b=>!active(b)).sort(order(true));
 return `${band(`<div class="worker-top"><div><h1>${esc(w.name)}’s jobs</h1><p class="lead">${w.trade} in Shivaji Nagar</p>
   <button class="text-link" data-act="edit-profile">Edit profile and hours</button></div>
   <div class="availability"><div><strong>${w.optedIn?'Available for new offers':'New offers are off'}</strong>
   <p>${!w.optedIn?'Turn on availability to receive invitations and bid on repairs.':offers.length?'Turning off offers releases pending visits. Accepted visits stay with you.':'You can receive invitations and bid on local repairs.'}</p></div>
   <button role="switch" aria-label="Available for new offers" aria-checked="${w.optedIn}" data-act="availability" class="toggle"><span></span></button></div></div>
   ${scheduleView(state)}`)}
 <section class="page worker-page">
 ${deckView(deckJobs(state.bookings,me),me,w.optedIn)}
 ${jobs.length?`<h2>Current work</h2>`+bookingRows(jobs,true):''}
 ${sent.length?`<h2>Bids you’ve sent</h2>`+bookingRows(sent,true):''}
 ${passed.length?`<details class="passed"><summary>${passed.length===1?'1 job':passed.length+' jobs'} you passed on ${icon('down',20)}</summary><ul>${passed.map(b=>`<li>${repairIcon(b.task,b.trade,40)}<span><strong>${esc(b.task)}</strong><small>${dateLabel(b.date)}, ${windowLabel[b.window]}</small></span><button type="button" class="btn secondary sm" data-bring-back="${esc(b.id)}" aria-label="Bring back ${esc(b.task)}">Bring back</button></li>`).join('')}</ul></details>`:''}
  <div class="section-head"><h2>History</h2><a class="text-link" href="#bookings">All work</a></div>
 ${past.length?bookingRows(past.slice(0,3),true):'<p class="empty-row">Your completed visits will appear here.</p>'}
 </section>`;
}
export const termsView=()=>`${band('<h1>Terms</h1><p class="lead">What each person can expect, and what happens when plans change. The app enforces these rules.</p>','Electrical')}
  <section class="page terms">${termsBody()}</section>`;

export function guide(state){
  const shot=(file,alt,at='50% 50%')=>`<div class="shot"><img src="/img/${file}.webp" alt="${alt}" loading="lazy" style="object-position:${at}"></div>`;
  return `${band(`<h1>How it works</h1><p class="lead">A visit request, an agreed price and a shared record of the repair.</p>`,'Carpentry')}
  <section class="page guide">
    ${[
      ['Request a visit','Choose the repair and a two-hour window in Shivaji Nagar, and add up to three photos of the problem. The visit costs ₹0. You haven’t agreed to any repair yet.',shot('hour-0','Morning light on the kitchen wall','80% 60%')],
      ['Choose a worker','Compare local profiles and invite one worker, or open the request to bids. Available workers in that trade see your photos and send a price, an arrival time and how long it should take. You choose whose quote to review.',shot('carpentry-800','A red toolbox under a slipping shelf','40% 90%')],
      ['Agree on the cost','The worker sends a quote for labour and parts. Only the customer can approve it. If the terms change, the worker must wait for approval again, even when the total stays the same.',shot('tap-800','A brass kitchen tap')],
      ['Check the repair','The worker marks the job done. The customer confirms it, or sends it back if it isn’t fixed. Both see the same work record. Arrange payment directly with the worker.',shot('night-1400','The kitchen at night with the lamp on','78% 40%')]
    ].map(([title,detail,art])=>`<article><div><h2>${title}</h2><p>${detail}</p></div>${art}</article>`).join('')}
    <p class="safety">An issue pauses the job for both people. Use Visit messages to coordinate with your booked worker. The person who paused the job can resume it once it’s resolved. The <a class="text-link" href="#terms">terms</a> cover cancelling, no-shows and leaving a job.</p>
    <a href="#home" class="btn">${state.actor?.role==='worker'?'View jobs':'Find a repair'}</a>
    </section>`;
}
/** A page with nothing on it but what went wrong and the way back. */
export const message=({title,text='',action='',art='door'})=>`<div class="band"><div class="wrap"></div></div>
  <section class="page over"><div class="sheet"><div class="state">${icon(art,92)}<h1>${title}</h1>${text?`<p>${text}</p>`:''}${action}</div></div></section>`;
