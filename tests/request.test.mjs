import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogue, trades} from '../public/catalogue.js';
import {requestView, clearRequestDrafts, validateRequest} from '../public/request.js';

// Tuesday, 29 December 2026 at 11:45 IST, including the month/year boundary.
const now=Date.parse('2026-12-29T06:15:00Z');
const tap=catalogue[0];
const actor={actorId:'c1'};
const fields={task:tap.task, note:'Kitchen sink', date:'2026-12-29', window:'12:00'};

test('the selected repair belongs to the chosen trade and only Leaking tap offers the picker',()=>{
  assert.equal(catalogue.length,15);
  for(const item of catalogue){
    const html=requestView(item.trade,item);
    assert.ok(html.includes(`<option selected>${item.task}</option>`));
    assert.equal(html.includes('id="tap-help">'),item===tap);
    assert.equal(html.includes('type="module"'),false);
    assert.match(html,/Shivaji Nagar/);
    assert.match(html,/Visit fee <strong>₹0/);
    assert.match(html,/You’ll approve the quote before work starts/);
    assert.match(html,/>Find workers<\/button>/);
  }
  for(const trade of Object.keys(trades)){
    assert.match(requestView(trade),/Choose a repair/);
    const wrong=catalogue.find(c=>c.trade!==trade);
    assert.doesNotMatch(requestView(trade,wrong),/request-form/);
  }
});

test('a new visit offers seven days and preselects the next morning in IST',t=>{
  t.mock.method(Date,'now',()=>now);
  const html=requestView(tap.trade,tap);
  assert.equal(html.match(/name="date"/g).length,7);
  assert.match(html,/value="2026-12-30" checked/);
  assert.match(html,/value="2027-01-04"/);
  assert.match(html,/value="09:00" checked/);
  assert.match(html,/Tomorrow, 30 Dec/);
  assert.match(html,/9–11 am IST/);
});

test('a failed search and a custom Book again task remain editable plain text',()=>{
  const task='roof tile <script>"';
  for(const html of [
    requestView('Carpentry',undefined,{other:task}),
    requestView('Carpentry',{task,note:'do not copy',price:8437},{again:true})
  ]){
    assert.match(html,/<option value="other" selected>/);
    assert.match(html,/value="roof tile &lt;script&gt;&quot;"/);
    assert.doesNotMatch(html,/<script>|do not copy|8437|8,437/);
  }
});

test('drafts stay with their actor and task, expired times require reselection and Book again starts fresh',t=>{
  let time=now;
  t.mock.method(Date,'now',()=>time);
  const records=new Map([['unrelated','do not clear']]);
  const storage={
    get length(){return records.size},
    key:i=>[...records.keys()][i],
    getItem:k=>records.get(k),
    removeItem:k=>records.delete(k)
  };
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:storage});
  t.after(()=>{
    if(descriptor)Object.defineProperty(globalThis,'sessionStorage',descriptor);
    else delete globalThis.sessionStorage;
  });
  const render=(item=tap,options=actor)=>requestView(item.trade,item,options);
  const key=render().match(/data-draft="([^"]+)"/)[1];
  records.set(key,JSON.stringify(fields));
  assert.match(render(),/Kitchen sink/);
  assert.match(render(),/value="12:00" checked/);
  assert.doesNotMatch(render(catalogue[1]),/Kitchen sink/);
  assert.doesNotMatch(render(tap,{actorId:'c2'}),/Kitchen sink/);
  assert.doesNotMatch(render(tap,{...actor,again:true}),/Kitchen sink| checked/);
  const repeat={...actor,again:true,attemptId:'one'};
  const againKey=render(tap,repeat).match(/data-draft="([^"]+)"/)[1];
  assert.ok(againKey&&againKey!==key);
  records.set(againKey,JSON.stringify({...fields,note:'Only in this new draft'}));
  assert.match(render(tap,repeat),/Only in this new draft/);
  assert.doesNotMatch(render(tap,{...repeat,attemptId:'two'}),/Only in this new draft| checked/);
  time+=2*3600000;
  assert.match(render(),/Kitchen sink/);
  assert.doesNotMatch(render(),/value="12:00"|name="window"[^>]*checked/);
  records.set(key,'{');
  assert.doesNotThrow(render);
  clearRequestDrafts();
  assert.deepEqual([...records],[['unrelated','do not clear']]);
});

test('reject stale or unlisted times, empty or wrong repairs and out-of-limit input before posting',()=>{
  const validate=changes=>validateRequest(tap.trade,{...fields,...changes},now);
  assert.equal(validate({}),null);
  assert.equal(validate({window:'09:00'}).field,'window');
  assert.equal(validate({window:'12:01'}).field,'window');
  assert.equal(validate({window:''}).field,'window');
  assert.equal(validate({date:'2027-01-30'}).field,'date');
  assert.equal(validate({date:'2026-12-28'}).field,'date');
  assert.equal(validate({task:'Fan installation'}).field,'task');
  assert.equal(validate({task:'other',other:'  '}).field,'other');
  assert.equal(validate({task:'other',other:'a'.repeat(101)}).field,'other');
  assert.equal(validate({task:'other',other:'a'.repeat(100),note:'x'.repeat(500)}),null);
  assert.equal(validate({note:'x'.repeat(501)}).field,'note');
});
