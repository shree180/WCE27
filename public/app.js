import {marketView,showWorker} from './market.js';
import {auth,profile,editProfile} from './account.js';
import {renderBooking,clearBookingDrafts} from './booking.js';
import {icon} from './icons.js';
import {catalogue, trades, resolveRequest,escape as esc} from './catalogue.js';
import {header, footer, home, resume, bindSearch, historyView, guide, termsView, workerView, message} from './views.js';
import {leaveHome} from './home.js';
import {bindDeck, forgetPass} from './deck.js';
import {bindSchedule} from './schedule.js';
import {shrink} from './photos.js';
import {requestView,bindRequest,clearRequestDrafts} from './request.js';

const $=s=>document.querySelector(s);
const main=$('#main'), modal=$('#overlay');
// The header floats over the wall, so each page needs to know how tall it is, also when large text wraps it.
new ResizeObserver(([entry])=>document.documentElement.style.setProperty('--head',Math.ceil(entry.target.offsetHeight)+'px')).observe($('#header'));
let state, busy=false, filter=history.state?.filter||'all', lastWrite, toastTimeout, refreshSeq=0;
const pendingKey='lw:pending';
try{lastWrite=JSON.parse(sessionStorage.getItem(pendingKey))}catch{}
function remember(write){
  lastWrite=write;
  try{if(write) sessionStorage.setItem(pendingKey,JSON.stringify(write));else sessionStorage.removeItem(pendingKey)}catch{}
}
function clearDrafts(){
  remember(null); forgetPass(); clearBookingDrafts();clearRequestDrafts();
}
$('.skip').onclick=e=>{e.preventDefault();main.focus()};
document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement){
    e.target.classList.add('image-unavailable');
  }
},true);
function notice(message){
  const toast=$('#toast');
  toast.textContent=message;
  toast.hidden=false;
  clearTimeout(toastTimeout);
  toastTimeout=setTimeout(()=>toast.hidden=true,8500);
}
function route(){return (location.hash.slice(1)||'home').split('/')}
function go(to,replace=false,context=null) {
  if(location.hash!=='#'+to||context) history[replace?'replaceState':'pushState'](context,'','#'+to);
  draw();
}

async function api(path,body){
  const headers={Accept:'application/json'};
  const payload=body&&JSON.stringify(body);
  if(body){
    headers['Content-Type']='application/json';
    headers['X-CSRF-Token']=state.csrf;
    if(path==='command'){
      const fingerprint=state.actor.id+':'+payload;
      if(lastWrite?.fingerprint!==fingerprint) remember({fingerprint,key:crypto.randomUUID()});
      headers['Idempotency-Key']=lastWrite.key;
    }
  }
  let response, data;
  try{
    response=await fetch('/api/'+path,{method:body?'POST':'GET',headers,body:payload,cache:'no-store',signal:AbortSignal.timeout(15000)});
    data=await response.json();
  }catch{
    throw Object.assign(new Error(body?'Save not confirmed. Check your connection, then retry the same action.':'Couldn’t reach LocalWorks. Check your connection and retry.'),{uncertain:!!body});
  }
  if(!response.ok) throw Object.assign(new Error(data.error||'Please try again.'),{status:response.status});
  if(path==='command')remember(null);
  return data;
}

function failure(form,error){
  const el=form?.querySelector('.error');
  if(!el||!form.isConnected) return notice(error.message);
  el.hidden=false;
  el.textContent=error.message;
  el.tabIndex=-1;
  el.focus();
}

async function mutate(action,body){
  if(busy) throw new Error('A change is already being saved.');
  busy=true;

  $('#toast').hidden=true;
  refreshSeq++;
  try{
    try{state=await api(action,body)}
    catch(e){
      if(action!=='command'||(!e.uncertain&&!(e.status>=500)))throw e;
      const latest=await api('state').catch(()=>null);
      if(!latest||latest.csrf!==state.csrf||latest.actor?.id!==state.actor?.id)throw e;
      // A response can be lost after commit. Replaying the same operation key
      // asks the server for its current projection without a second booking.
      state=await api(action,body);
    }
    if(['register','login','logout'].includes(action))clearDrafts();
  }catch(e){
    if([401,403,409].includes(e.status)){
      await refresh(true).catch(()=>{});
      notice(action==='command'&&e.status===409?'This booking changed. Review the latest details before trying again.':e.message);
    }
    throw e;
  }finally{busy=false}
}

async function command(cmd,photos=[]){
  await mutate('command',cmd);
  if(cmd.type==='message'){
    draw(false);
    const thread=main.querySelector('.bk-messages');
    if(thread){thread.open=true;thread.querySelector('textarea')?.focus()}
    return;
  }
  if(cmd.type==='request'){
    const {id}=state.bookings.at(-1);
    // The booking is safe by now, so a photo that fails is reported and can be added again from the booking.
    let failed=0;
    for(const photo of photos)try{await mutate('attach',{id,photo})}catch{failed++}
    go('booking/'+id,true);
    if(failed)notice(failed===1?'Your request is saved, but a photo didn’t upload. Add it again below.':'Your request is saved, but '+failed+' photos didn’t upload. Add them again below.');
    return;
  }
  if(cmd.type==='pass'||cmd.type==='unpass')return draw(false);
  if(cmd.type==='decline')notice('Offer declined.');
  if(cmd.type==='release')notice('You left the job. The customer can choose someone else.');
  if(cmd.id&&!state.bookings.some(b=>b.id===cmd.id)) return go('home',true);
  draw();
}
async function submitForm(form,cmd,photos) {
  const button=form.querySelector('[type=submit]');
  if(!state.actor){
    auth(ui,'customer',false,async ()=>{
      try{await command(cmd,photos)}
      catch(error){
        if(form.isConnected){modal.close();failure(form,error);$('#header').innerHTML=header(state,'request')}
        else notice(error.message);
      }
    });
    return false;
  }
  const original=button.innerHTML;
  button.disabled=true;
  const slow=setTimeout(()=>button.textContent='Saving…',350);
  try{await command(cmd,photos);return true}catch(e){failure(form,e);return false}
  finally{clearTimeout(slow);button.innerHTML=original;button.disabled=false}
}
const ui={go,icon,escape:esc,command,dialog,mutate,notice,failure,modal,
  get state(){return state},draw,
  showWorker(id){showWorker(ui,id)}
};

function draw(focus=true){
  if(!state)return;
  if(modal.open)modal.close();
  const [page,key,choice,...rest]=route();
  const target=page==='request'&&!rest.length&&resolveRequest(key,choice);
  const worker=state.actor?.role==='worker', actorId=state.actor?.id||'guest';
  const booking=state.bookings.find(b=>b.id===key);
  $('#header').innerHTML=header(state,page);
  $('#footer').innerHTML=footer(state);
  leaveHome();
  if(!state.actor&&['booking','bookings'].includes(page)){
    main.innerHTML=message({title:'Sign in to see your bookings',art:'cupboard',action:'<button class="btn" data-act="login">Sign in</button>'});
  }else if(page==='booking'&&booking&&choice===undefined){
    if(!booking.paused&&['CHOOSING','BIDDING'].includes(booking.stage))marketView(main,booking,state,ui);
    else main.replaceChildren(renderBooking(booking,state,ui));
  }else if(page==='bookings'){
    main.innerHTML=historyView(state,filter);
  }else if(page==='guide'){
    main.innerHTML=guide(state);
  }else if(page==='terms'){
    main.innerHTML=termsView();
  }else if(target&&!worker){
    const params=history.state?.actor===actorId?history.state:{};
    const options={actorId,custom:target.custom,again:!!params.again,attemptId:params.attemptId,other:params.other};
    main.innerHTML=requestView(key,target.item,options);
    bindRequest(main,key,submitForm,options);
  }else if(page==='home'){
    main.innerHTML=worker?workerView(state):home(state);
    if(worker){bindDeck(main,state,ui);bindSchedule(main,state)}
    else bindSearch(main,(trade,other)=>go('request/'+trade+'/custom',false,{actor:actorId,other}));
  }else{
    main.innerHTML=message({title:'Page unavailable',text:page==='booking'?'This job may have closed or been assigned.':'Choose another page to continue.',action:'<a class="btn" href="#home">Back to home</a>'});
  }
  const title=main.querySelector('h1')||main;
  document.title=(page==='home'?(worker?'Jobs':'Home repairs in Shivaji Nagar'):title.textContent.trim())+' · LocalWorks';
  if(focus){
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:'instant'});
  }
  if(state.actor?.terms===false&&page!=='terms')askTerms();
}
function askTerms(){
  dialog('Our terms have changed',`<p>Read the <a class="text-link" href="#terms" target="_blank">terms</a> before you book or take work again.</p><p class="error" role="alert" hidden></p><div class="dialog-buttons"><button class="btn secondary" data-act="logout">Sign out</button><button class="btn" data-act="accept-terms">Accept terms</button></div>`);
}
function interacting(){
  return document.querySelector('dialog[open],.offer[data-held]')||document.activeElement?.matches('input,textarea,select');
}
async function refresh(forced=false){
  const ticket=++refreshSeq;
  const data=await api('state');
  if(ticket!==refreshSeq)return;
  const first=!state, identity=state&&data.csrf!==state.csrf;
  if(!first&&JSON.stringify(state)===JSON.stringify(data))return;
  if(!first&&!forced&&!identity&&interacting())return;
  if(identity)clearDrafts();
  const [page,key]=route();
  const current=state?.bookings.find(b=>b.id===key);
  const fresh=data.bookings.find(b=>b.id===key);
  const changed=JSON.stringify(current)!==JSON.stringify(fresh);
  const directory=JSON.stringify(state?.workers)!==JSON.stringify(data.workers);
  if(!forced&&!identity&&current&&current.revision===fresh?.revision&&document.querySelector('.bk-messages textarea')?.value)return;
  if(!forced&&!identity&&fresh?.stage==='BIDDING'&&document.querySelector('#bid-form[data-dirty]'))return;
  state=data;
  // The kitchen keeps running when a booking moves on in the background. Only the line about it changes.
  if(!first&&!identity&&page==='home'&&state.actor?.role!=='worker'&&main.querySelector('.hero')){
    main.querySelector('.resume')?.remove();
    main.querySelector('.pitch').insertAdjacentHTML('afterbegin',resume(state));
    return;
  }
  if(first||identity||forced||page==='bookings'||page==='home'||(page==='booking'&&(changed||directory))){
    const openThread=!identity&&document.querySelector('.bk-messages[open]');
    draw(false);
    const thread=main.querySelector('.bk-messages');
    if(openThread&&thread)thread.open=true;
    if(identity)notice('Your session changed. Review this page before continuing.');
    else if(!first&&page==='booking'&&changed)notice((fresh?.messages?.length||0)>(current?.messages?.length||0)?'New message in Visit messages.':'Your booking has been updated.');
  }
}
function autoRefresh(){
  if(!state||busy||document.hidden||interacting())return;
  refresh().catch(()=>notice('Connection lost. Rechecking shortly.'));
}
function start(){
  refresh().catch(error=>{
    main.innerHTML=message({title:'Unable to open LocalWorks',text:esc(error.message),art:'signal',action:'<button class="btn" data-act="retry">Try again</button>'});
  });
}
window.addEventListener('hashchange',()=>{
  $('#toast').hidden=true;
  filter=history.state?.filter||'all';
  draw();
});
window.addEventListener('pageshow',event=>{if(event.persisted)autoRefresh()});
window.addEventListener('focus',autoRefresh);
document.addEventListener('visibilitychange',autoRefresh);
setInterval(()=>{if(state?.actor)autoRefresh()},9000);

function dialog(title,body){
  modal.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button data-act="close" aria-label="Close" class="close bare">${icon('x',24)}</button></div><div class="dialog-body">${body}</div>`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
  const heading=modal.querySelector('h2');
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
}
modal.addEventListener('click',e=>{
  if(e.target.closest('a:not([target])'))modal.close();
  if(e.target!==modal)return;
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
});

document.addEventListener('click',async event=>{
  const el=event.target.closest('button[data-act],button[data-filter],button[data-again],button[data-photo],button[data-remove-photo],button[data-bring-back]');
  if(!el||busy)return;
  if(el.dataset.photo)return dialog('Photo of the problem',`<img class="photo-full" src="${esc(el.dataset.photo)}" alt="The customer’s photo of the problem">`);
  const here=state.bookings.find(b=>b.id===(el.dataset.bringBack||route()[1]));
  if(el.dataset.bringBack)return command({type:'unpass',id:here.id,revision:here.revision}).catch(error=>notice(error.message));
  if(el.dataset.removePhoto){
    try{await mutate('attach',{id:here.id,remove:el.dataset.removePhoto});draw(false)}catch(error){notice(error.message)}
    return;
  }
  if(el.dataset.again){
    const b=state.bookings.find(b=>b.id===el.dataset.again&&b.stage==='COMPLETED');
    if(!b||state.actor.role!=='customer')return;
    const index=catalogue.findIndex(item=>item.trade===b.trade&&item.task===b.task);
    return go('request/'+b.trade+(index>=0?'/'+index:''),false,{actor:state.actor.id,again:true,attemptId:crypto.randomUUID(),other:index<0?b.task:undefined});
  }
  if(el.dataset.filter){filter=el.dataset.filter;history.replaceState({filter},'');main.innerHTML=historyView(state,filter);main.querySelector('[aria-pressed=true]').focus();return}
  try{

    switch(el.dataset.act){
      case 'retry':return document.addEventListener('change',async event=>{
  // Adding a photo to a request that already exists.
  const input=event.target.closest('[data-add-photo]');
  if(!input||busy)return;
  const [file]=input.files;input.value='';
  if(!file)return;
  try{notice('Adding your photo…');await mutate('attach',{id:input.dataset.addPhoto,photo:await shrink(file)});draw(false);notice('Photo added.')}
  catch(error){notice(error.message)}
});
start();
      case 'accept-terms':await mutate('terms',{accept:true});modal.close();return notice('Thanks. You can carry on.');
      case 'profile':return profile(ui);
      case 'edit-profile':return editProfile(ui);
      case 'close':return modal.close();
      case 'login':return auth(ui,'customer');
      case 'worker-login':return auth(ui,'worker');
      case 'worker-join':return auth(ui,'worker',true);
      case 'logout':await mutate('logout',{});filter='all';go('home',true);return notice('Signed out.');
      case 'availability':{
        const w=state.workers.find(w=>w.id===state.actor.id);
        if(w.optedIn&&state.bookings.some(b=>b.offerId===w.id||b.stage==='BIDDING'&&b.bids?.length))return dialog('Stop receiving offers?',`<p>Your pending invitations and bids will be released. Accepted visits won’t change.</p><div class="dialog-buttons"><button class="btn secondary" data-act="close">Stay available</button><button class="btn" data-act="withdraw">Turn off offers</button></div>`);
        return await command({type:'availability',optedIn:!w.optedIn});
      }
      case 'withdraw': return await command({type:'availability',optedIn:false});
      case 'help':return dialog('Booking help',`<h3>What does a visit cost?</h3><p>The visit is free. Approve an itemised quote before work starts. Arrange payment directly with the worker.</p>
       <h3>Need to stop work?</h3><p>Report an issue from your booking. This pauses the job for both people. The person who paused it can resume it after resolving the issue.</p>
       <h3>What can others see?</h3><p>Keep private details out of public requests and reviews. Worker phone numbers appear only when shared.</p><a class="text-link" href="#guide">How it works</a>`);
    }
  }catch(error){if(modal.open)modal.close();notice(error.message)}
});
document.addEventListener('change',async event=>{
  // Adding a photo to a request that already exists.
  const input=event.target.closest('[data-add-photo]');
  if(!input||busy)return;
  const [file]=input.files;input.value='';
  if(!file)return;
  try{notice('Adding your photo…');await mutate('attach',{id:input.dataset.addPhoto,photo:await shrink(file)});draw(false);notice('Photo added.')}
  catch(error){notice(error.message)}
});
start();
