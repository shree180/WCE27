import {calendar, catalogue, escape as esc, trades, windowLabel} from './catalogue.js';
import {icon} from './icons.js';
import {bindPicker, pickerView} from './photos.js';
import {picture} from './wall.js';

const draftPrefix='lw:request:';
// A time picked on the home page before the repair. The next new request starts from it.
export const preferred={date:'',window:''};
const weekday=new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',weekday:'short'});
const month=new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',month:'long',year:'numeric'});

// A catalogue URL always wins over a previous selection. A new Book again
// visit never reads a draft from the previous visit or a service link.
function draftKey(trade,task,{actorId,again,other,attemptId}){
  if(!actorId)return '';
  const source=task&&task!=='other'?task:['trade',other||''];
  if(again)return attemptId?draftPrefix+encodeURIComponent(JSON.stringify([actorId,trade,'again',attemptId,source])):'';
  return draftPrefix+encodeURIComponent(JSON.stringify([actorId,trade,source]));
}

function readDraft(key){
  if(!key)return;
  try{
    const draft=JSON.parse(sessionStorage.getItem(key));
    if(typeof draft?.note==='string'&&draft.note.length<=500&&
      (draft.other===undefined||typeof draft.other==='string'&&draft.other.length<=100))return draft;
  }catch{ /* Storage is optional in private browsing. */ }
}

function writeDraft(key,data){
  if(!key)return;
  try{
    if(data)sessionStorage.setItem(key,JSON.stringify(data));
    else sessionStorage.removeItem(key);
  }catch{ /* The form remains usable without storage. */ }
}

export function clearRequestDrafts(){
  try{
    for(let i=sessionStorage.length-1;i>=0;i--){
      const key=sessionStorage.key(i);
      if(key?.startsWith(draftPrefix))sessionStorage.removeItem(key);
    }
  }catch{ /* Storage unavailable. */ }
}

function listed(trade,task){
  return catalogue.some(item=>item.trade===trade&&item.task===task);
}

export function validateRequest(trade,{task,other,note,description,date,window},now=Date.now()){
  if(task==='other'){
    if(!other?.trim())return {field:'other',message:'Describe the repair so the worker knows what to check.'};
    if(other.length>100)return {field:'other',message:'Keep the repair name within 100 characters.'};
  }else if(!listed(trade,task))return {field:'task',message:'Choose a repair or select Something else.'};
  const day=calendar(now).find(d=>d.value===date);
  if(!day)return {field:'date',message:date?'That day is no longer available. Choose a new day.':'Choose a day for your visit.'};
  if(!day.windows.includes(window))return {field:'window',message:window?'That window has passed. Choose a later time.':'Choose a two-hour visit window.'};
  if(description?.length>300)return {field:'description',message:'Keep the job description within 300 characters.'};
  if(note.length>500)return {field:'note',message:'Keep the details within 500 characters.'};
  return null;
}

const checked=selected=>selected?' checked':'';
const feedback=(name,text='')=>`<p id="rq-${name}-error" class="rq-error" role="alert"${text?'':' hidden'}>${text}</p>`;
const repairName=({task,other})=>task==='other'?other.trim():task;
function when(day,time){
  if(!day)return '<b>Choose a day and time</b>';
  const label=day.windows.includes(time)?windowLabel[time]+' IST':'Choose a time';
  const started=day.windows.includes(time)&&Date.now()>Date.parse(day.value+'T'+time+':00+05:30');
  return `<b>${day.title}, ${day.label}</b> <span>${label}</span>${started?'<small>Already started. A worker can still come before it ends.</small>':''}`;
}

function schedule(days,date,time){
  const day=days.find(d=>d.value===date);
  return {
    day,time,
    dayError:date&&!day?'Your saved day has passed. Choose a new day.':'',
    timeError:day&&time&&!day.windows.includes(time)?'Your saved time has passed. Choose a new time.':''
  };
}

function dates(days,date){
  const months=[...new Set(days.map(day=>month.format(new Date(day.value))))];
  return `<legend><span>Visit day <small>${months.join(' / ')}</small></span></legend>
    <div class="rq-days">${days.map(day=>{
      const name=weekday.format(new Date(day.value));
      const label=name===day.title?name:`${day.title}, ${name}`;
      return `<label class="rq-option">
        <input type="radio" name="date" value="${day.value}"${checked(day.value===date)} required
          aria-label="${label} ${day.label}" aria-describedby="rq-date-error">
        <span><span>${name}</span>
          <strong>${Number(day.value.slice(-2))}</strong></span>
      </label>`;
    }).join('')}</div>`;
}

// The light in the picture is where the sun is at that hour, on the wall you saw on the home page.
const suns={'09:00':'hour-0-s','12:00':'hour-3-s','15:00':'hour-6-s'};
const sunlight=time=>Object.entries(suns).map(([slot,file])=>
  `<img src="/img/${file}.webp" alt="" width="760" height="555" data-sun="${slot}"${slot===(time||'09:00')?' class="on"':''}>`).join('');

function times(day,selected){
  return (day?.windows??Object.keys(windowLabel)).map(slot=>`
    <label class="rq-option">
      <input type="radio" name="window" value="${slot}"${checked(day&&slot===selected)}
        ${day?'required':'disabled'} aria-describedby="rq-window-error">
      <span>${windowLabel[slot]}</span>
    </label>`).join('');
}

export function requestView(trade,item,options={}){
  const {again,other}=options;
  const standard=listed(trade,item?.task);
  if(!Object.hasOwn(trades,trade)||(item?.trade&&item.trade!==trade)||(item&&!standard&&!again)){
    return `<div class="band"><div class="wrap"></div></div><section class="page over"><div class="sheet"><div class="state">${icon('door',92)}<h1>Repair unavailable</h1><a class="btn" href="#home">Choose another repair</a></div></div></section>`;
  }
  const task=standard?item.task:(item||other||options.custom?'other':'');
  const key=draftKey(trade,task,options);
  const draft=readDraft(key);
  const custom=task==='other';
  const customText=custom?draft?.other??item?.task??other??'':'';
  const description=typeof draft?.description==='string'?draft.description:'';
  const note=draft?.note??'';
  const days=calendar();
  const wanted=days.find(d=>d.value===preferred.date&&d.windows.includes(preferred.window));
  const initial=again?null:wanted??days.find(d=>d.title==='Tomorrow')??days[0];
  const {day,time,dayError,timeError}=schedule(days,draft?draft.date:initial?.value,draft?draft.window:wanted&&initial===wanted?preferred.window:initial?.windows[0]);
  const tasks=catalogue.filter(t=>t.trade===trade);
  return `<form id="request-form" class="request-page" novalidate autocomplete="off" data-draft="${esc(key)}">
    <div class="band rq-band">${picture(trade,{cls:'band-pic',eager:true})}<div class="wrap">
      <a class="back" href="#${again?'bookings':'home'}">${icon('back',20)}${again?'My bookings':'Repairs'}</a>
      <header class="rq-intro">
        <h1 id="rq-repair">${standard?esc(task):trade+' repair'}</h1>
        <div class="rq-chooser">
          <span id="rq-trade"${standard?'':' hidden'}>${trade}</span>
          <label for="task">
            <span id="rq-change">${task?'Change repair':'Choose a repair'}</span>${icon('down',20)}
            <select name="task" id="task" required aria-labelledby="rq-change" aria-describedby="rq-task-error">
              <option value="" disabled${task?'':' selected'}>Choose a repair</option>
              ${tasks.map(t=>`<option${t.task===task?' selected':''}>${esc(t.task)}</option>`).join('')}
              <option value="other"${custom?' selected':''}>Something else</option>
            </select>
          </label>
        </div>
        ${feedback('task')}
        <div id="other-row"${custom?'':' hidden'}>
          <label for="other">Describe your repair</label>
          <input name="other" id="other" maxlength="100" value="${esc(customText)}" aria-describedby="rq-other-advice rq-other-error"${custom?' required':''}>
          <small id="rq-other-advice">Leave out your address and contact details.</small>
          ${feedback('other')}
        </div>
      </header>
    </div></div>
    <div class="rq-body wrap">
    <div class="rq-fields sheet">
      <div>
        <fieldset id="rq-calendar">${dates(days,day?.value)}</fieldset>
        ${feedback('date',dayError)}
      </div>
      <fieldset>
        <legend><span>Time <small>IST</small></span></legend>
        <div class="rq-sun" aria-hidden="true">${sunlight(time)}</div>
        <div class="rq-times" id="times">${times(day,time)}</div>
        ${feedback('window',timeError)}
      </fieldset>
      ${pickerView()}
      <div class="rq-details">
        <div id="tap-help"${task==='Leaking tap'?'':' hidden'}>
          <button type="button" aria-haspopup="dialog">${icon('tap',34)}<span>Where is it leaking?</span><small>Optional</small></button>
          <p role="status" hidden></p>
        </div>
        <details id="rq-description"${description?' open':''}>
          <summary>${icon('chat',24)}<span>Describe the job</span><small>Optional</small></summary>
          <label class="visually-hidden" for="description">Job description</label>
          <textarea name="description" id="description" rows="3" maxlength="300" aria-describedby="description-hint">
${esc(description)}</textarea>
          ${feedback('description')}
          <div class="rq-hint" id="description-hint">Shared with invited workers and bidders. Leave out your address and contact details.</div>
        </details>
        <details id="rq-notes"${note?' open':''}>
          <summary>${icon('lock',24)}<span id="rq-note-toggle">${note?'Private note':'Add a private note'}</span><small>Optional</small></summary>
          <label class="visually-hidden" for="note">Details for the worker</label>
          <textarea name="note" id="note" rows="3" maxlength="500" aria-describedby="rq-advice rq-count rq-note-error">
${esc(note)}</textarea>
          ${feedback('note')}
          <div class="rq-hint">
            <span id="rq-advice">Only the booked worker will see this note.</span>
            <span id="rq-count">${note.length}/500</span>
          </div>
        </details>
      </div>
    </div>
    <section class="rq-review" aria-label="Visit summary">
      <div class="rq-summary">
        <h2>Your visit</h2>
        <p id="rq-when" aria-live="polite">${when(day,time)}</p>
        <p class="rq-area">${icon('pin',20)}Shivaji Nagar</p>
      </div>
      <div class="rq-fee">Visit fee <strong>₹0</strong></div>
      <p>You’ll approve the quote before work starts.</p>
      <p class="error" role="alert" hidden></p>
      <button class="btn" type="submit" aria-describedby="rq-next">Find workers</button>
      <p id="rq-next">Choose a worker or invite bids next. The <a href="#terms" target="_blank">terms</a> apply.</p>
    </section>
    </div>
  </form>`;
}

export function bindRequest(main,trade,perform,options={}){
  const form=main.querySelector('#request-form');
  if(!form)return;
  const find=selector=>form.querySelector(selector);
  const {task,other,note,description}=form.elements;
  const tap=find('#tap-help'), trigger=tap.querySelector('button');
  const notes=find('#rq-notes');
  const drafts=new Map();
  const photos=[];
  bindPicker(find('.rq-photos'),photos);
  let saving=false;
  const selected=name=>find(`input[name="${name}"]:checked`)?.value??'';
  const read=()=>({task:task.value,other:task.value==='other'?other.value:'',note:note.value,description:description.value,date:selected('date'),window:selected('window')});
  if(options.custom&&task.value==='other')queueMicrotask(()=>other.focus());

  function message(field,text=''){
    const line=find(`#rq-${field}-error`);
    line.hidden=!text;
    line.textContent=text;
    for(const el of form.querySelectorAll(`[name="${field}"]`)){
      if(text)el.setAttribute('aria-invalid','true');
      else el.removeAttribute('aria-invalid');
    }
  }

  function changeTask(){
    const custom=task.value==='other';
    const key=draftKey(trade,task.value,options);
    const draft=drafts.get(task.value)??readDraft(key);
    form.dataset.draft=key;
    find('#other-row').hidden=!custom;
    find('#rq-trade').hidden=custom;
    find('#rq-change').textContent='Change repair';
    find('#rq-repair').textContent=custom?trade+' repair':task.value;
    document.title=find('#rq-repair').textContent+' · LocalWorks';
    other.value=custom?draft?.other??options.other??'':'';
    other.required=custom;
    description.value=draft?.description??'';
    find('#rq-description').open=!!description.value;
    note.value=draft?.note??'';
    notes.open=!!note.value;
    tap.hidden=task.value!=='Leaking tap';
    tap.querySelector('[role="status"]').hidden=true;
    message('other');
    message('note');
    const days=calendar();
    const {date,window}=draft??read();
    const {day,time,dayError,timeError}=schedule(days,date,window);
    find('#rq-calendar').innerHTML=dates(days,day?.value);
    find('#times').innerHTML=times(day,time);
    message('date',dayError);
    message('window',timeError);
    const index=catalogue.findIndex(t=>t.trade===trade&&t.task===task.value);
    const path='#request/'+trade+'/'+(custom?'custom':index);
    if(location.hash!==path)history.replaceState(history.state,'',path);
  }

  function update(event){
    const field=event.target.name;
    if(field==='task')changeTask();
    if(field==='date'){
      const day=calendar().find(d=>d.value===selected('date'));
      find('#times').innerHTML=times(day,selected('window'));
      message('window');
    }
    message(field);
    const data=read();
    if(field==='task'||field==='note'){
      if(data.note)notes.open=true;
      find('#rq-note-toggle').textContent=data.note?'Private note':'Add a private note';
      find('#rq-count').textContent=`${data.note.length}/500`;
    }
    if(field==='date'||field==='window'||field==='task'){
      const day=calendar().find(d=>d.value===data.date);
      find('#rq-when').innerHTML=when(day,data.window);
      if(data.window)for(const img of form.querySelectorAll('[data-sun]'))img.classList.toggle('on',img.dataset.sun===data.window);
    }
    drafts.set(data.task,data);
    writeDraft(form.dataset.draft,data);
  }
  form.addEventListener('change',event=>{
    if(event.target.name&&event.target!==other&&event.target!==note&&event.target!==description)update(event);
  });
  form.addEventListener('input',event=>{
    if(event.target===other||event.target===note||event.target===description)update(event);
  });

  trigger.addEventListener('click',async()=>{
    if(trigger.hasAttribute('aria-busy'))return;
    trigger.setAttribute('aria-busy','true');
    const status=tap.querySelector('[role="status"]');
    status.hidden=true;
    try{
      const {openTap}=await import('./tap.js');
      if(form.isConnected&&!tap.hidden&&!saving)await openTap(note,trigger);
    }catch{
      status.textContent='The tap guide is unavailable. Add a note below to describe the leak.';
      status.hidden=false;
    }finally{trigger.removeAttribute('aria-busy')}
  });

  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(saving)return;
    const data=read();
    const error=find('.error');
    error.hidden=true;
    const invalid=validateRequest(trade,data);
    if(invalid){
      const {field}=invalid;
      if(field==='window'||field==='date'){
        const days=calendar();
        const day=days.find(d=>d.value===data.date);
        find('#rq-calendar').innerHTML=dates(days,day?.value);
        find('#times').innerHTML=times(day,data.window);
        find('#rq-when').innerHTML=when(day,data.window);
      }
      message(field,invalid.message);
      if(field==='note')notes.open=true;
      find(`[name="${field}"]`).focus();
      return;
    }
    const cmd={type:'request',mode:'choose',trade,task:repairName(data),note:data.note,description:data.description,date:data.date,window:data.window};
    writeDraft(form.dataset.draft,data);
    saving=true;
    find('.rq-fields').inert=find('.rq-intro').inert=true;
    try{
      if(await perform(form,cmd,photos))writeDraft(form.dataset.draft,null);
    }finally{
      find('.rq-fields').inert=find('.rq-intro').inert=false;
      saving=false;
    }
  });
}
