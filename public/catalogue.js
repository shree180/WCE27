export const trades = {
  Plumbing: {person:'plumber', tasks:[
    ['Leaking tap','tap drip dripping leak kitchen basin faucet sink mixer bathroom'],
    ['Blocked drain','clog sink pipe shower blockage clogging'],
    ['Pipe repair','water leakage pipe burst leak joint'],
    ['Toilet repair','bathroom flush tank cistern commode'],
    ['Tap installation','new replace fitting kitchen bathroom basin faucet']
  ]},
  Electrical: {person:'electrician', tasks:[
    ['Switch or socket repair','power outlet switchboard plug point'],
    ['Fan installation','ceiling exhaust mount fit replace'],
    ['Light fitting','lamp light bulb tube led fitting installation'],
    ['Fan repair','noisy ceiling slow speed regulator'],
    ['Doorbell repair','bell button']
  ]},
  Carpentry: {person:'carpenter', tasks:[
    ['Door repair','door hinge lock jammed latch handle'],
    ['Cupboard repair','cupboard wardrobe shelf cabinet drawer sliding'],
    ['Furniture assembly','chair table sofa bed wood desk setup'],
    ['Shelf installation','wooden wall shelves drill mount rack'],
    ['Furniture repair','chair table sofa bed wooden broken leg']
  ]}
};
export const catalogue = Object.entries(trades).flatMap(([trade,info]) => info.tasks.map(
  ([task,keywords]) => ({trade,task,keywords:`${trade} ${info.person} ${task} ${keywords}`.toLowerCase()})
));
export const serviceURL = item => '#request/'+item.trade+(item.all?'':'/'+catalogue.indexOf(item));
export const popular = [0,6,10,1,5,12].map(i=>catalogue[i]);
export function search(input) {
  const words = input.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w=>!['a','the','my','need','for','fix','to','me','an','is','i','and'].includes(w));
  if (!words?.length) return input.trim() ? [] : popular;
  return catalogue.filter(item=>words.every(w=>item.keywords.includes(w)))
    .sort((a,b)=> Number(b.task.toLowerCase()===input.trim().toLowerCase())-Number(a.task.toLowerCase()===input.trim().toLowerCase()));
}
export function suggestions(input) {
  const trade=Object.keys(trades).find(t=>[t.toLowerCase(),trades[t].person].includes(input.trim().toLowerCase()));
  return [...(trade?[{trade,all:true,task:'All '+trade.toLowerCase()+' repairs'}]:[]),...search(input)].slice(0,6);
}
export function resolveRequest(trade,index){
  if(!Object.hasOwn(trades,trade)) return null;
  if(index==='custom') return {trade,custom:true};
  if(index===undefined) return {trade};
  if(!/^(0|[1-9]\d*)$/.test(index)||catalogue[index]?.trade!==trade)return null;
  return {trade,item:catalogue[index]};
}
export function escape(value) {
  return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
}
export const windowLabel = {'09:00':'9–11 am','12:00':'12–2 pm','15:00':'3–5 pm'};
// A window takes new work until 30 minutes before it ends. server/domain.mjs decides; this keeps the page in step.
const LAST_CALL = 90*60000;
export const slotOpen = (date,slot,now=Date.now())=>now<=Date.parse(date+'T'+slot+':00+05:30')+LAST_CALL;
export const tooLate = (b,now=Date.now())=>now>b.startAt+LAST_CALL;
const dateFmt = (opts) => new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',...opts});
const short = dateFmt({weekday:'short'}), stamp=dateFmt({day:'numeric',month:'short'});
export function calendar(now=Date.now()){
  const local = new Date(now + 330*60000);
  return Array.from({length:8},(_,i)=>{
    const date=new Date(local.getTime()+i*86400000);
    return {value:date.toISOString().slice(0,10), title:i===0?'Today':i===1?'Tomorrow':short.format(date),
      label:stamp.format(date), windows:Object.keys(windowLabel).filter(slot=>slotOpen(date.toISOString().slice(0,10),slot,now))};
  }).filter(day=>day.windows.length).slice(0,7);
}
export const dateLabel = date=>stamp.format(new Date(date+'T00:00:00Z'));
const stages={CHOOSING:'Choose a worker',BIDDING:'Open for bids',REQUESTED:'Visit requested',UNMATCHED:'No match',ACCEPTED:'Visit accepted',QUOTED:'Quote ready',APPROVED:'Quote approved',
  TERMS_DECLINED:'Quote declined',WORK_REPORTED:'Awaiting confirmation',COMPLETED:'Completed',CANCELLED:'Cancelled'};
export const stageName = b=> b.paused?'Paused':stages[b.stage]??'View booking';
export const active = b=>!['COMPLETED','CANCELLED'].includes(b.stage);
