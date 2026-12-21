export const trades = {
  Plumbing: {label:'Taps, pipes & drains', person:'plumber', icon:'droplet', tasks:[
    ['Leaking tap','tap drip dripping leak kitchen basin faucet sink mixer bathroom','droplet'],
    ['Blocked drain','clog sink pipe shower blockage clogging','wrench'],
    ['Pipe repair','water leakage pipe burst leak joint','wrench'],
    ['Toilet repair','bathroom flush tank cistern commode','droplet'],
    ['Tap installation','new replace fitting kitchen bathroom basin faucet','wrench']
  ]},
  Electrical: {label:'Lights, fans & switches', person:'electrician', icon:'zap', tasks:[
    ['Switch or socket repair','power outlet switchboard plug point','plug'],
    ['Fan installation','ceiling exhaust mount fit replace','fan'],
    ['Light fitting','lamp light bulb tube led fitting installation','lightbulb'],
    ['Fan repair','noisy ceiling slow speed regulator','fan'],
    ['Doorbell repair','bell button','bell']
  ]},
  Carpentry: {label:'Doors, furniture & more', person:'carpenter', icon:'hammer', tasks:[
    ['Door repair','door hinge lock jammed latch handle','door-open'],
    ['Cupboard repair','cupboard wardrobe shelf cabinet drawer sliding','panel-top'],
    ['Furniture assembly','chair table sofa bed wood desk setup','sofa'],
    ['Shelf installation','wooden wall shelves drill mount rack','drill'],
    ['Furniture repair','chair table sofa bed wooden broken leg','hammer']
  ]}
};
export const catalogue = Object.entries(trades).flatMap(([trade,info]) => info.tasks.map(
  ([task,keywords,icon]) => ({trade,task,icon,keywords:`${trade} ${info.person} ${task} ${keywords}`.toLowerCase()})
));
export const popular = [0,6,10,1,5,12].map(i=>catalogue[i]);
export function search(input) {
  const words = input.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w=>!['a','the','my','need','for','fix','to','me','an','is','i','and'].includes(w));
  if (!words?.length) return input.trim() ? [] : popular;
  return catalogue.filter(item=>words.every(w=>item.keywords.includes(w)))
    .sort((a,b)=> Number(b.task.toLowerCase()===input.trim().toLowerCase())-Number(a.task.toLowerCase()===input.trim().toLowerCase()));
}
export function suggestions(input) {
  const trade=Object.keys(trades).find(t=>[t.toLowerCase(),trades[t].person].includes(input.trim().toLowerCase()));
  return [...(trade?[{trade,all:true,task:'All '+trade.toLowerCase()+' repairs',icon:trades[trade].icon}]:[]),...search(input)].slice(0,6);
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
const dateFmt = (opts) => new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',...opts});
const short = dateFmt({weekday:'short'}), stamp=dateFmt({day:'numeric',month:'short'});
export function calendar(now=Date.now()){
  const local = new Date(now + 330*60000);
  return Array.from({length:8},(_,i)=>{
    const date=new Date(local.getTime()+i*86400000);
    return {value:date.toISOString().slice(0,10), title:i===0?'Today':i===1?'Tomorrow':short.format(date),
      label:stamp.format(date), windows:Object.keys(windowLabel).filter(slot=>i>0 || Number(slot.slice(0,2))>local.getUTCHours())};
  }).filter(day=>day.windows.length).slice(0,7);
}
export const dateLabel = date=>stamp.format(new Date(date+'T00:00:00Z'));
const stages={CHOOSING:'Choose a worker',BIDDING:'Open for bids',REQUESTED:'Visit requested',UNMATCHED:'No match',ACCEPTED:'Visit accepted',QUOTED:'Quote ready',APPROVED:'Quote approved',
  TERMS_DECLINED:'Quote declined',WORK_REPORTED:'Awaiting confirmation',COMPLETED:'Completed',CANCELLED:'Cancelled'};
export const stageName = b=> b.paused?'Paused':stages[b.stage]??'View booking';
export const active = b=>!['COMPLETED','CANCELLED'].includes(b.stage);
