// A worker's three windows today. It shows the rule that matters most: finish early and the window is yours again.
import {active, escape as esc, slotOpen, windowLabel} from './catalogue.js';

const today=now=>new Date(now+330*60000).toISOString().slice(0,10);
// The same rule as `holds` in server/domain.mjs.
const holds=b=>active(b)&&!(b.stage==='WORK_REPORTED'&&!b.paused&&b.report?.at>=b.startAt);
export function windowsToday(state,now=Date.now()){
  const me=state.actor.id, w=state.workers.find(w=>w.id===me), date=today(now);
  return Object.keys(windowLabel).map(slot=>{
    const mine=state.bookings.filter(b=>b.date===date&&b.window===slot&&b.assignedId===me&&b.stage!=='CANCELLED'), job=mine.find(holds);
    if(job)return {slot,kind:'busy',say:'On a job',job};
    if(!slotOpen(date,slot,now))return {slot,kind:'over',say:mine.length?mine.length===1?'1 job done':mine.length+' jobs done':'Over'};
    if(!w.windows?.includes(slot))return {slot,kind:'off',say:'Not working'};
    if(!w.optedIn)return {slot,kind:'off',say:'Offers off'};
    return mine.length?{slot,kind:'freed',say:'Finished early, free again'}:{slot,kind:'free',say:'Free'};
  });
}
export const scheduleView=state=>`<h2 class="shifts-title">Your windows today</h2><ol class="shifts">${windowsToday(state).map(({slot,kind,say,job})=>`<li class="${kind}"><strong>${windowLabel[slot]}</strong><span>${job?`<a href="#booking/${encodeURIComponent(job.id)}">${esc(job.task)}</a>`:say}</span></li>`).join('')}</ol>`;
let timer;
/** A window closes on the clock, not on a click, so look again every minute. */
export function bindSchedule(main,state){
  clearInterval(timer);
  const list=main.querySelector('.shifts');
  timer=setInterval(()=>{if(!list.isConnected)return clearInterval(timer);if(!list.contains(document.activeElement)){const el=document.createElement('div');el.innerHTML=scheduleView(state);const next=el.querySelector('ol').innerHTML;if(list.innerHTML!==next)list.innerHTML=next}},60000);
}
