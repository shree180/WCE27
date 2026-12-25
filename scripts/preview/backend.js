// Stands in for the server in the preview. The rules are the real ones, in domain.js. Accounts are samples, there are
// no passwords, and everything is forgotten when the page is reloaded.
import {apply, makeWorker, project} from './domain.js';

const real=Date.now.bind(Date), today=new Date(real()+330*60000).toISOString().slice(0,10);
let offset=0;
Date.now=()=>real()+offset;
const at=time=>Date.parse(today+'T'+time+':00+05:30');
const ago=days=>new Date(Date.parse(today)-days*86400000).toISOString().slice(0,10);

const people=[
  {id:'priya',name:'Priya Shah',role:'customer'},{id:'neha',name:'Neha Kulkarni',role:'customer'},
  {id:'asha',name:'Asha Rao',role:'worker',trade:'Plumbing'},{id:'ravi',name:'Ravi Patil',role:'worker',trade:'Plumbing'},{id:'imran',name:'Imran Shaikh',role:'worker',trade:'Electrical'},
];
const who=id=>people.find(p=>p.id===id);
const pictures=new Map([['tap','img/tap-800.webp'],['kitchen','img/hour-3-s.webp']]);
globalThis.previewPhoto=id=>pictures.get(id)??'';

let state={workers:[makeWorker('asha','Asha Rao','Plumbing',true,{experience:9,bio:'Taps, drains and kitchen fittings. I bring washers and seals.'}),
  makeWorker('ravi','Ravi Patil','Plumbing',true,{experience:14,bio:'Pipes and bathrooms.'}),makeWorker('imran','Imran Shaikh','Electrical',true,{experience:6})],bookings:[],issues:[]};
{ // A sample morning, made by the same commands the app sends.
  const act=(id,type,fields,now)=>{const b=state.bookings.at(-1);state=apply(state,who(id),{type,...(type==='request'?{}:{id:b.id,revision:b.revision}),...fields},now)};
  const ask=(id,task,date,window,description,now,trade='Plumbing')=>act(id,'request',{mode:'choose',trade,task,date,window,description},now);
  for(const [worker,customer,task,score,comment,days] of [['asha','priya','Tap installation',5,'On time, and the price didn’t change.',6],['ravi','neha','Pipe repair',4,'Good work. Arrived near the end of the window.',4]]){
    const date=ago(days),t=h=>Date.parse(date+'T'+h+':00+05:30');
    ask(customer,task,date,'12:00','',t('09:00'));act(customer,'hire',{workerId:worker},t('09:05'));act(worker,'accept',{},t('09:10'));act(worker,'quote',{labour:600,parts:250},t('12:15'));
    act(customer,'approve',{version:1},t('12:20'));act(worker,'done',{version:1},t('13:20'));act(customer,'confirm',{},t('13:30'));act(customer,'review',{score,comment},t('13:32'));
  }
  const early=at('07:30');
  ask('neha','Leaking tap',today,'09:00','Kitchen tap drips from the spout.',early);act('neha','hire',{workerId:'asha'},early);act('asha','accept',{},early);act('asha','quote',{labour:350,parts:120},at('09:08'));act('neha','approve',{version:1},at('09:10'));
  ask('priya','Blocked drain',today,'09:00','Water stands in the sink and drains very slowly.',at('09:12'));state=apply(state,who('priya'),{type:'attach',id:state.bookings.at(-1).id,photo:'kitchen'},at('09:12'));
  act('priya','openBids',{},at('09:13'));act('ravi','bid',{labour:550,parts:0,scope:'Open the trap and clear the drain',arrive:'09:30',minutes:60},at('09:15'));
  ask('neha','Pipe repair',today,'12:00','A joint under the wash basin leaks.',at('09:14'));act('neha','openBids',{},at('09:14'));
  ask('priya','Tap installation',today,'15:00','New tap is already bought.',at('09:16'));state=apply(state,who('priya'),{type:'attach',id:state.bookings.at(-1).id,photo:'tap'},at('09:16'));act('priya','hire',{workerId:'asha'},at('09:17'));
}
let me='asha',csrf='1';
offset=at('09:20')-real();

const view=()=>{const p=who(me);return {actor:p?{id:p.id,name:p.name,role:p.role,terms:true}:null,demo:false,csrf,...(p?project(state,p):{workers:[],bookings:[]})}};
const no=(status,message)=>{throw Object.assign(new Error(message),{status})};
const become=id=>{me=id;csrf=String(Number(csrf)+1);people_.value=id??''};
async function answer(route,body){
  if(route==='state')return view();
  if(route==='login')no(401,'This preview has no passwords. Use “You are” at the top to switch person.');
  if(route==='logout')become(null);
  else if(route==='register'){
    if(body.terms!==true)no(400,'Read and accept the terms to create an account.');
    const p={id:crypto.randomUUID(),name:body.name.trim(),role:body.role,trade:body.trade};
    if(p.role==='worker')state={...state,workers:[...state.workers,makeWorker(p.id,p.name,p.trade,!!body.optedIn,body)]};
    people.push(p);fill();become(p.id);
  }else if(!who(me))no(401,'Sign in to manage bookings.');
  else if(route==='photo')state={...state,workers:state.workers.map(w=>w.id===me?{...w,photo:body.photo}:w)};
  else if(route==='attach'){
    const id=body.remove??[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.photo)))].slice(0,16).map(n=>n.toString(16).padStart(2,'0')).join('');
    state=apply(state,who(me),{type:body.remove?'detach':'attach',id:body.id,photo:id});
    if(body.photo)pictures.set(id,body.photo);
  }else state=apply(state,who(me),body);
  return view();
}
const send=globalThis.fetch.bind(globalThis);
globalThis.fetch=async(url,options={})=>{
  const route=/^\/api\/(\w+)$/.exec(url)?.[1];
  if(!route)return send(url,options);
  await new Promise(done=>setTimeout(done,60));
  try{return Response.json(await answer(route,options.body&&JSON.parse(options.body)))}
  catch(error){if(!error.status)console.error(error);return Response.json({error:error.status?error.message:'Could not complete this action.'},{status:error.status??500})}
};

/* ---------- the bar ---------- */
const bar=document.createElement('div');
bar.className='preview-bar';bar.setAttribute('role','region');bar.setAttribute('aria-label','Preview controls');
bar.innerHTML=`<strong>Preview</strong><label>You are <select id="pv-who"></select></label><label>Time <select id="pv-time">${[['09:20','9:20 am'],['10:00','10:00 am'],['10:31','10:31 am'],['12:10','12:10 pm'],['15:10','3:10 pm'],['','Real time']].map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>`;
document.head.insertAdjacentHTML('beforeend',`<style>.preview-bar{position:sticky;top:0;z-index:60;display:flex;flex-wrap:wrap;align-items:center;gap:4px 18px;padding:6px 14px;background:#02161f;color:#fff;font-size:.9375rem;line-height:1.3}.preview-bar label{display:flex;align-items:center;gap:8px}.preview-bar select{width:auto;max-width:15rem;min-height:44px;padding:4px 30px 4px 10px;font-size:1rem;color:#04282c;background-color:#fff;border-radius:10px}.preview-page{position:relative}@media(max-width:620px){.preview-bar strong{display:none}.preview-bar{flex-wrap:nowrap;gap:10px;padding:5px 8px}.preview-bar label{gap:6px;flex:1.7;min-width:0;white-space:nowrap}.preview-bar label:last-child{flex:1}.preview-bar select{flex:1;min-width:0;padding-left:8px}}</style>`);
const page=document.createElement('div');page.className='preview-page';page.style.cssText='display:flex;flex-direction:column;flex:1';
page.append(...[...document.body.childNodes].filter(n=>n.nodeName!=='SCRIPT'));document.body.prepend(bar,page);
const people_=bar.querySelector('#pv-who');
function fill(){people_.innerHTML=people.map(p=>`<option value="${p.id}"></option>`).join('')+'<option value="">Signed out</option>';people.forEach((p,i)=>{people_.options[i].textContent=p.name+', '+(p.role==='customer'?'customer':{Plumbing:'plumber',Electrical:'electrician',Carpentry:'carpenter'}[p.trade])})}
fill();people_.value=me;
const quiet=()=>setTimeout(()=>{document.querySelector('#toast').hidden=true},150);
people_.onchange=()=>{become(people_.value||null);people_.blur();if(location.hash!=='#home')location.hash='home';dispatchEvent(new Event('focus'));quiet();setTimeout(()=>scrollTo(0,0),150)};
bar.querySelector('#pv-time').onchange=e=>{offset=e.target.value?at(e.target.value)-real():0;e.target.blur();dispatchEvent(new Event('focus'));setTimeout(()=>dispatchEvent(new Event('hashchange')),150)};
await import('./app.js');
