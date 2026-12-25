// A card you can throw. It follows the finger, springs back if let go early, and leaves at the speed it was thrown.
import {escape as esc, dateLabel, windowLabel} from './catalogue.js';
import {icon} from './icons.js';
import {photoURL} from './photos.js';
import {calm, spring} from './spring.js';
import {picture} from './wall.js';

const lean=x=>`translateX(${x}px) rotate(${x*.05}deg)`;
export const rest=i=>`translateY(${i*-34}px) scale(${1-i*.055})`;

export function throwable(card,onThrow){
  let start,base,id=null,trail=[],held;
  const yes=card.querySelector('.yes'),no=card.querySelector('.no');
  const x=card.x=spring(v=>{
    card.style.transform=lean(v);
    yes.style.opacity=Math.min(1,Math.max(0,v/90));no.style.opacity=Math.min(1,Math.max(0,-v/90));
  },{damping:.78,response:.34});
  card.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('a,button'))return;id=e.pointerId;start=e.clientX;base=x.value;trail=[[e.timeStamp,start]];held=false});
  card.addEventListener('pointermove',e=>{
    if(e.pointerId!==id)return;
    if(!held){if(Math.abs(e.clientX-start)<8)return;held=true;card.dataset.held='';start=e.clientX;try{card.setPointerCapture(id)}catch{}return}
    trail=[...trail,[e.timeStamp,e.clientX]].slice(-6);x.set(base+e.clientX-start);
  });
  const drop=()=>{id=null;delete card.dataset.held};
  card.addEventListener('pointerup',e=>{
    if(e.pointerId!==id)return;drop();if(!held)return;
    const [a,b]=[trail[0],trail.at(-1)],still=e.timeStamp-b[0]>90; // Holding still first means no throw.
    const v=!still&&b[0]>a[0]?(b[1]-a[1])/(b[0]-a[0])*1000:0,lands=x.value+v*.2;
    if(Math.abs(lands)>130)onThrow(Math.sign(lands),v);else x.to(0,{velocity:v});
  });
  card.addEventListener('pointercancel',e=>{if(e.pointerId===id){drop();x.to(0)}});
}
/** Send a card off to one side and move the ones behind it forward. */
export function leave(card,way,speed=0){
  const x=card.x.value,quick=calm.matches;
  card.querySelector(way>0?'.yes':'.no').style.opacity=1;
  [...card.parentElement.querySelectorAll('.offer')].slice(1).forEach((c,i)=>c.animate([{transform:rest(i+1)},{transform:rest(i)}],{duration:quick?0:320,easing:'cubic-bezier(.23,1,.32,1)',fill:'forwards'}));
  return card.animate([{transform:lean(x)},{transform:`translateX(${way*620}px) rotate(${way*22}deg)`}],{duration:quick?0:Math.max(200,420-Math.abs(speed)*.08),easing:'cubic-bezier(.3,.6,.6,1)',fill:'forwards'}).finished;
}

/* ---------- the worker's own deck, dealt from real requests ---------- */
let lastPassed=null;
const invited=(b,me)=>b.stage==='REQUESTED'&&b.offerId===me;
export const deckJobs=(bookings,me)=>bookings.filter(b=>!b.paused&&(invited(b,me)||b.stage==='BIDDING'&&!b.bids.length&&!b.passed))
  .sort((a,b)=>invited(b,me)-invited(a,me)||a.startAt-b.startAt);

function card(b,i,me){
  const mine=invited(b,me), bids=b.bidCount?`${b.bidCount} ${b.bidCount===1?'bid':'bids'} so far`:'No bids yet';
  return `<article class="offer" data-job="${esc(b.id)}" style="z-index:${9-i};transform:${rest(i)}"${i?' inert':''}>
    ${b.photos?.length?`<img src="${esc(photoURL(b,b.photos[0]))}" alt="The customer’s photo of the problem" draggable="false">`:picture(b.trade,{sizes:'400px',eager:!i})}
    <div><p class="offer-kind${mine?' mine':''}">${mine?'You’re invited':'Open for bids. '+bids}</p>
      <strong>${esc(b.task)}</strong>
      ${b.description?`<p class="offer-says">${esc(b.description)}</p>`:''}
      <p>${icon('clock',20)}${dateLabel(b.date)}, ${windowLabel[b.window]}</p><p>${icon('pin',20)}${esc(b.area)}</p>
      <a class="text-link" href="#booking/${encodeURIComponent(b.id)}">See all details</a></div>
    <span class="verdict yes" aria-hidden="true">${mine?'Accept':'Bid'}</span><span class="verdict no" aria-hidden="true">${mine?'Decline':'Pass'}</span></article>`;
}
export function deckView(jobs,me,on){
  const [top]=jobs, mine=top&&invited(top,me);
  return `<section class="finder" aria-labelledby="finder-title"><div class="finder-say">
      <h2 id="finder-title">${jobs.length?jobs.length===1?'One job to look at':jobs.length+' jobs to look at':on?'You’ve seen every job':'New offers are off'}</h2>
      <p>${jobs.length?'Swipe right to take a job or bid on it, and left to pass. The buttons do the same.':on?'New requests for your trade appear here by themselves.':'Turn on availability above to receive invitations and bid on repairs.'}</p>
      <p class="sr" role="status" data-deck-say></p>
      ${lastPassed?`<button type="button" class="text-link" data-undo>${icon('undo',20)}Undo pass on ${esc(lastPassed.task)}</button>`:''}</div>
    <div class="deck-wrap"><div class="deck">${top?jobs.slice(0,3).map((b,i)=>card(b,i,me)).join(''):`<div class="deck-empty">${icon('cupboard',84)}<span>${on?'Nothing waiting right now':'Your deck is empty'}</span></div>`}</div>
      ${top?`<div class="deck-act"><button type="button" class="btn secondary" data-go="-1">${mine?'Decline':'Pass'}</button><button type="button" class="btn ink" data-go="1">${mine?'Accept visit':'Place a bid'}</button></div>`:''}</div>
  </section>`;
}
export function bindDeck(main,state,ui){
  const finder=main.querySelector('.finder');if(!finder)return;
  const me=state.actor.id, top=finder.querySelector('.offer'), job=top&&state.bookings.find(b=>b.id===top.dataset.job);
  const run=async(type,b,extra)=>{try{await ui.command({type,id:b.id,revision:b.revision,...extra});return true}catch(error){ui.draw(false);ui.notice(error.message)}};
  finder.querySelector('[data-undo]')?.addEventListener('click',()=>{const b=state.bookings.find(b=>b.id===lastPassed.id);lastPassed=null;b?run('unpass',b):ui.draw(false)});
  if(!job)return;
  const mine=invited(job,me);
  let busy=false;
  const go=async(way,speed)=>{
    if(busy)return;
    if(mine){ // Accepting or declining someone who chose you is worth one more look.
      top.x.to(0,{velocity:speed||0});
      ui.dialog(way>0?'Accept this visit?':'Decline this visit?',`<p>${esc(job.task)}, ${dateLabel(job.date)}, ${windowLabel[job.window]} IST. ${way>0?'You’ll be booked for this window and can then send a quote.':'The customer can choose another worker. You won’t be offered this visit again at this time.'}</p>
        <form class="mk-confirm"><p class="error" role="alert" hidden></p><div class="dialog-buttons"><button type="button" class="btn secondary" data-act="close">Go back</button><button type="submit" class="btn${way>0?'':' danger'}">${way>0?'Accept visit':'Decline offer'}</button></div></form>`);
      const form=ui.modal.querySelector('form');
      form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('[type=submit]');b.disabled=true;
        try{await ui.command({type:way>0?'accept':'decline',id:job.id,revision:job.revision});if(way>0)ui.go('booking/'+job.id)}catch(error){ui.failure(form,error)}finally{b.disabled=false}};
      return;
    }
    busy=true;top.dataset.held='';
    await leave(top,way,speed);
    if(way>0)return ui.go('booking/'+job.id);
    const focused=finder.contains(document.activeElement);
    lastPassed={id:job.id,task:job.task};
    if(!await run('pass',job))return void(lastPassed=null);
    const say=document.querySelector('[data-deck-say]');if(say)say.textContent='Passed on '+job.task+'.';
    if(focused)document.querySelector('.finder [data-go="-1"],.finder [data-undo]')?.focus({preventScroll:true});
  };
  throwable(top,go);
  finder.querySelector('.deck-act').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(+b.dataset.go)});
}
export const forgetPass=()=>{lastPassed=null};
