import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogue, search, resolveRequest, suggestions, stageName} from '../public/catalogue.js';
import {home, historyView, workerView, catalogueView} from '../public/views.js';
const actor={id:'customer',role:'customer',name:'Test'};
const workers=[{id:'ravi',name:'Ravi',trade:'Plumbing',optedIn:true}];
const base={id:'LW-1001',task:'Leaking tap',trade:'Plumbing',date:'2026-12-29',window:'12:00',assignedId:'ravi',updatedAt:30,stage:'APPROVED',quotes:[]};
const changed={...base,id:'LW-1002',updatedAt:20,stage:'QUOTED',quotes:[{version:1,total:650,approved:true},{version:2,total:700}]};
const state={actor,workers,demo:true,bookings:[base,changed]};
test('all 15 services have unique valid deep links, other paths never select a fallback',()=>{
 assert.equal(catalogue.length,15);
 for(const [index,item] of catalogue.entries()){
   assert.equal(resolveRequest(item.trade,String(index)).item,item);
   assert.ok(catalogueView().includes('#request/'+item.trade+'/'+index+'"'));
   assert.equal(search(item.task)[0],item);
 }
 for(const idx of ['6','-1','01','0x0','constructor','','99']) assert.equal(resolveRequest('Plumbing',idx),null);
 assert.equal(resolveRequest('__proto__','1'),null);
 assert.equal(resolveRequest('Electrical').trade,'Electrical');
});
test('specific tasks, trades, ambiguous and empty queries offer independent choices',()=>{
 assert.deepEqual(suggestions('kitchen faucet').map(t=>t.task),['Leaking tap','Tap installation']);
 assert.equal(suggestions('Install a tap')[0].task,'Tap installation');
 assert.equal(suggestions('PLUMBER')[0].all,true);
 assert.equal(suggestions('switch')[0].trade,'Electrical');
 assert.equal(suggestions('roof tile').length,0);
 assert.equal(suggestions('').length,6);
 assert.equal(stageName({...base,stage:'REQUESTED'}),'Visit requested');
});
test('customer home exposes each trade once and keeps the visit terms beside search',()=>{
 const html=home({...state,bookings:[]});
 assert.deepEqual([...html.matchAll(/data-trade="([^"]+)"/g)].map(match=>match[1]),
   [...new Set(catalogue.map(item=>item.trade))]);
 assert.match(html,/aria-label="Search repairs"[\s\S]*₹0 visit fee[\s\S]*approve the repair price first/i);
 assert.doesNotMatch(html,/<canvas|three\.module|tap-model/);
});
test('worker home explains only the open offer and removes the decision after a pause',()=>{
 const actor={...workers[0],role:'worker'};
 const offers=[
   {workerId:'ravi',status:'declined',reason:'Previous round'},
   {workerId:'ravi',status:'open',reason:'Next among available workers.'}
 ];
 const visit={...base,area:'Shivaji Nagar',assignedId:null,stage:'REQUESTED',offerId:actor.id,offers};
 const render=booking=>workerView({...state,actor,bookings:[booking]});
 const html=render(visit);
 assert.match(html,/Next visit offer[\s\S]*Leaking tap[\s\S]*Shivaji Nagar[\s\S]*12–2 pm IST[\s\S]*Next among available workers\.[\s\S]*Review offer/);
 assert.doesNotMatch(html,/Previous round/);
 assert.doesNotMatch(render({...visit,paused:true}),/Next visit offer|Review offer/);
});
test('the next decision takes precedence and a pause always hides the decision',()=>{
 assert.match(home(state),/Ravi updated your quote to ₹700/);
 assert.match(home(state),/Review changes/);
 assert.ok(historyView(state,'all').indexOf('LW-1002')<historyView(state,'all').indexOf('LW-1001'));
 assert.doesNotMatch(home({...state,bookings:[{...changed,paused:true}]}),/Review changes/);
 assert.doesNotMatch(historyView(state,'past'),/LW-1001/);
});
test('only customers see rebooking, no note is embedded, HTML is escaped',()=>{
 const bookings=[{...base,stage:'COMPLETED',task:'<img>',note:'private'}];
 const html=historyView({...state,bookings},'past');
 assert.match(html,/data-again="LW-1001"/);
 assert.doesNotMatch(html,/private|<img>/);
 const w={...state,bookings,actor:{...workers[0],role:'worker'},demo:false};
 assert.doesNotMatch(historyView(w,'all'),/data-again/);
 assert.doesNotMatch(workerView(w),/Change worker/);
});

test('the illustrated kitchen and moving repair links use real catalogue routes',()=>{
 const content=home({actor:null,workers:[],bookings:[]});
 const rows=content.split('class="repair-group"').slice(1);
 assert.equal(rows.length,2);
 const destinations=row=>Array.from(row.split('</div>')[0].matchAll(/href="(#request\/[^"]+)"/g),m=>m[1]).sort();
 assert.deepEqual(destinations(rows[0]),catalogue.map((item,index)=>'#request/'+item.trade+'/'+index).sort());
 assert.deepEqual(destinations(rows[0]),destinations(rows[1]));
 assert.ok(rows[1].startsWith(' aria-hidden="true"'));
 assert.equal(rows[1].split('</div>')[0].match(/tabindex="-1"/g).length,catalogue.length);
 const shortcuts=[...content.matchAll(/class="repair-point \w+" aria-label="([^"]+)" href="#request\/(\w+)\/(\d+)"/g)];
 assert.equal(shortcuts.length,3);
 for(const [,label,trade,index] of shortcuts)assert.equal(resolveRequest(trade,index).item.task,label);
 assert.match(content,/aria-controls="repair-title repair-strip"/);
 assert.match(content,/Example quote/);
 assert.match(content,/data-act="worker-join"/);
 assert.doesNotMatch(home(state),/data-act="worker-join"/);
});
