import {test} from 'node:test'
import assert from 'node:assert/strict'
import {apply, makeWorker, project} from '../server/domain.mjs'
import {directory} from '../public/market.js'
import {home,header,workerView} from '../public/views.js'
import {profileImage} from '../server/photo.mjs'
import {resolveRequest} from '../public/catalogue.js'

const owner={id:'h1',role:'customer',name:'Priya'}
const stranger={id:'h2',role:'customer',name:'Other'}
const one={id:'a',role:'worker',name:'Asha'}
const two={id:'r',role:'worker',name:'Ravi'}
const off={id:'off',role:'worker',name:'Kamal'}
const now=Date.parse('2026-12-24T12:00:00Z')
const visit={type:'request',mode:'choose',trade:'Plumbing',task:'Leaking tap',date:'2026-12-27',
  window:'12:00',note:'Private note',description:'Kitchen sink'}
const bid={scope:'New seal',parts:130,labour:510}
function enquiry(){
  const workers=[
    makeWorker('a','Asha','Plumbing',true,{phone:'123 111 1111',experience:0}),
    makeWorker('r','Ravi','Plumbing',true,{phone:'+910000000000',sharePhone:true,experience:8,bio:'A <b>bold</b> tag'}),
    makeWorker('off','Kamal','Plumbing',false),
    makeWorker('e','Lakshmi','Electrical',true)]
  return apply({workers,bookings:[],issues:[]},owner,visit,now)
}
const see=(state,actor)=>project(state,actor,false,now)
function doAs(state,actor,type,fields={}){
  const {id,revision}=state.bookings[0]
  return apply(state,actor,{type,id,revision,...fields},now)
}
function twoBids(){
  const open=doAs(enquiry(),owner,'openBids')
  const first=doAs(open,one,'bid',bid)
  return doAs(first,two,'bid',{...bid,parts:140,revision:open.bookings[0].revision})
}
test('account navigation, custom repair links and pre-invitation directory are role specific',()=>{
  const state=enquiry()
  const customer=see(state,owner)
  assert.deepEqual(customer.bookings[0].eligibleIds,['a','r'])
  assert.deepEqual(customer.workers.map(w=>[w.id,w.phone,w.rating]),[['a','',null],['r','+910000000000',null]])
  assert.deepEqual(see(state,one).bookings,[])
  assert.deepEqual(see(state,stranger).workers,[])
  assert.match(directory(customer.bookings[0],customer.workers),/Invite bids/)
  assert.match(directory(customer.bookings[0],customer.workers),/No reviews yet/)
  assert.doesNotMatch(home(customer)+header({actor:owner},'home'),/fictional|test workspace|switch to|reset demo/i)
  assert.doesNotMatch(workerView({...see(state,one),actor:one}),/Change worker|Switch to/)
  assert.equal(resolveRequest('Electrical','custom').custom,true)
  assert.equal(resolveRequest('constructor','custom'),null)
})
test('a direct offer has one eligible recipient, who can decline without passing it to another person',()=>{
  const state=enquiry()
  assert.throws(()=>doAs(state,owner,'hire',{workerId:'e'}))
  assert.throws(()=>doAs(state,owner,'hire',{workerId:'off'}))
  const invite=doAs(state,owner,'hire',{workerId:one.id})
  assert.equal(see(invite,one).bookings[0].note,undefined)
  assert.equal(see(invite,one).bookings[0].description,visit.description)
  assert.throws(()=>doAs(invite,two,'accept'))
  const declined=doAs(invite,one,'decline')
  assert.deepEqual(see(declined,owner).bookings[0].eligibleIds,['r'])
  assert.equal(declined.bookings[0].stage,'CHOOSING')
  assert.equal(see(declined,two).bookings.length,0)
  const withdrawn=doAs(invite,owner,'withdrawInvite')
  assert.equal(withdrawn.bookings[0].offerId,null)
  assert.throws(()=>doAs(withdrawn,one,'accept'))
  const rescheduled=doAs(invite,owner,'reschedule',{date:visit.date,window:'15:00'})
  assert.equal(rescheduled.bookings[0].stage,'CHOOSING')
  assert.equal(rescheduled.bookings[0].note,visit.note)
})
test('bids from the same round are independent and rival identities, prices and customer details are private',()=>{
  const state=twoBids()
  assert.deepEqual(see(state,owner).bookings[0].bids.map(b=>b.total),[640,650])
  assert.deepEqual(see(state,two).bookings[0].bids.map(b=>b.total),[650])
  assert.doesNotMatch(JSON.stringify(see(state,two)),/Asha|Priya|Private note|customerName|customerId/)
  assert.equal(see(state,off).bookings.length,0)
  assert.throws(()=>doAs(state,off,'bid',bid))
  assert.throws(()=>doAs(state,one,'bid',bid))
  assert.throws(()=>doAs(state,one,'acceptBid',{workerId:one.id}))
  assert.throws(()=>doAs(state,stranger,'acceptBid',{workerId:two.id}))
  const without=doAs(state,two,'availability',{optedIn:false})
  assert.equal(without.bookings[0].bids.length,1)
  assert.throws(()=>doAs(without,owner,'acceptBid',{workerId:two.id}))
  const withdrew=doAs(state,two,'withdrawBid')
  assert.equal(withdrew.bookings[0].bids.length,1)
  const reopened=doAs(doAs(state,owner,'closeBids'),owner,'openBids')
  assert.throws(()=>doAs(reopened,two,'bid',{...bid,revision:state.bookings[0].revision}))
  assert.equal(reopened.bookings[0].bids.length,0)
})
test('selecting a bid requires a separate price approval and reviews follow both completion decisions',()=>{
  const chosen=doAs(twoBids(),owner,'acceptBid',{workerId:'r'})
  const job=chosen.bookings[0]
  assert.equal(job.stage,'QUOTED')
  assert.equal(job.approvedVersion,null)
  assert.equal(job.quotes[0].total,650)
  assert.equal(job.quotes[0].visit,0)
  assert.equal(see(chosen,one).bookings.length,0)
  assert.equal(see(chosen,two).bookings[0].note,visit.note)
  assert.throws(()=>doAs(chosen,two,'done'))
  const approved=doAs(chosen,owner,'approve',{version:1})
  const changed=doAs(approved,two,'quote',{...bid,parts:140,scope:'Fit a second seal',reason:'Added seal'})
  assert.equal(changed.bookings[0].approvedVersion,null)
  assert.throws(()=>doAs(changed,two,'done'))
  const confirmed=doAs(changed,owner,'approve',{version:2})
  const work=doAs(confirmed,two,'done')
  assert.throws(()=>doAs(work,owner,'review',{score:5}))
  const done=doAs(work,owner,'confirm')
  assert.throws(()=>doAs(done,two,'review',{score:5}))
  assert.throws(()=>doAs(done,owner,'review',{score:6}))
  const reviewed=doAs(done,owner,'review',{score:4,comment:'Very good'})
  assert.throws(()=>doAs(reviewed,owner,'review',{score:5}))
  const w=see(reviewed,owner).workers.find(w=>w.id==='r')
  assert.deepEqual([w.rating,w.reviewCount,w.completed],[4,1,1])
  assert.deepEqual(see(reviewed,two).bookings[0].receipt,see(reviewed,owner).bookings[0].receipt)
})
test('only the assigned pair can coordinate, and a message does not invalidate a quote',()=>{
  const state=twoBids()
  assert.throws(()=>doAs(state,two,'message',{body:'Before assignment'}))
  const chosen=doAs(state,owner,'acceptBid',{workerId:'r'})
  const sent=doAs(chosen,two,'message',{body:'See you tomorrow'})
  assert.equal(sent.bookings[0].revision,chosen.bookings[0].revision)
  assert.equal(see(sent,owner).bookings[0].messages[0].role,'worker')
  assert.throws(()=>doAs(sent,one,'message',{body:'Wrong worker'}))
  assert.throws(()=>doAs(sent,stranger,'message',{body:'Wrong customer'}))
  assert.throws(()=>doAs(sent,owner,'message',{body:' '.repeat(3)}))
  assert.throws(()=>doAs(sent,owner,'message',{body:'x'.repeat(501)}))
  const paused=doAs(sent,owner,'issue',{reason:'Resolve a concern'})
  assert.equal(see(paused,two).bookings[0].canResume,false)
  assert.throws(()=>doAs(paused,two,'resume'))
  assert.equal(doAs(paused,owner,'resume').bookings[0].paused,false)
  assert.throws(()=>doAs(doAs(sent,owner,'cancel'),two,'message',{body:'Closed'}))
})
test('worker profile edits obey consent, input limits and role checks',()=>{
  const state=enquiry()
  assert.throws(()=>doAs(state,owner,'profile',{bio:'Other'}))
  assert.throws(()=>doAs(state,two,'profile',{experience:61}))
  assert.throws(()=>doAs(state,two,'profile',{phone:'',sharePhone:true}))
  const next=doAs(state,two,'profile',{experience:15,sharePhone:false})
  assert.equal(see(next,two).workers[0].experience,15)
  assert.equal(see(next,owner).workers.find(w=>w.id==='r').phone,'')
  assert.equal(see(next,two).workers[0].phone,'+910000000000')
  for(const data of ['data:image/png;base64,abcd','data:image/jpeg;base64,/9j/2Q==','',null])
    assert.throws(()=>profileImage(data))
})

test('the worker directory keeps bidding secondary and identifies row actions by worker',()=>{
  const worker={id:'w1',name:'Asha & Ravi',experience:8}
  const booking={trade:'Plumbing',stage:'CHOOSING',eligibleIds:['w1'],events:[],startAt:Date.now()+86400000,bids:[]}
  const direct=directory(booking,[worker])
  assert.match(direct,/aria-label="Hire Asha &amp; Ravi"/)
  assert.match(direct,/class="text-link" data-do="openBids"/)
  const bids=directory({...booking,stage:'BIDDING',bids:[{workerId:'w1',scope:'Fix tap',labour:500,parts:150,total:650}]},[worker])
  assert.match(bids,/aria-label="Choose bid from Asha &amp; Ravi"/)
  const empty=directory({...booking,eligibleIds:[]},[])
  assert.match(empty,/No workers available/)
  assert.match(empty,/class="btn" data-do="openBids"/)
})
