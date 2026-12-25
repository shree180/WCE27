// Awkward but realistic records, created through the real API and checked on every screen.
// Set LOCALWORKS_SCREENSHOT_PATH to keep the captures.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{once}=require('node:events'),fs=require('node:fs');
const out=process.env.LOCALWORKS_SCREENSHOT_PATH;
const names=['Aleksandra Wiśniewska-Kowalczyk Oberhauser-Wettstein','J','प्रतीक ज्ञानेश्वर क्षीरसागर','VenkatanarasimharajuvaripetaRajagopalachari','Đặng Thị Ngọc Hân',"Seán O'Brien-Ó Súilleabháin",'نور الهدى عبد الرحمن','🦊 Fox & Sons'];
const customer='Christopher Alexander Montgomery-Fitzgerald III';
const sentence='The bathroom tap has dripped since Monday & the stopcock is stuck; see https://example.com/photos/9f8e7d6c5b4a3c2d1e0f9f8e7d6c5b4a3c2d1e0f?tab=all ';
const long=n=>sentence.repeat(5).slice(0,n).trim();
(async()=>{
 const {createApp}=await import('../server/index.mjs');
 const app=createApp({databasePath:':memory:',publicOrigin:''});app.listen(0,'127.0.0.1');await once(app,'listening');
 const url='http://127.0.0.1:'+app.address().port,password='sample-length-21954';let browser,n=0;
 async function api(route,body,who={}){
  const res=await fetch(url+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:url,...(who.cookie?{Cookie:who.cookie,'X-CSRF-Token':who.csrf,'Idempotency-Key':'worst-case-'+ ++n}:{})},body:JSON.stringify(body)});
  const data=await res.json();assert.ok(res.ok,route+' '+JSON.stringify(body).slice(0,90)+' '+data.error);
  return {...data,cookie:res.headers.get('set-cookie')?.split(';')[0]??who.cookie};
 }
 try{
  const join=async body=>{
   const guest=await fetch(url+'/api/state');
   return api('register',{password,terms:true,...body},{...await guest.json(),cookie:guest.headers.get("set-cookie").split(';')[0]});
  };
  const workers=[];
  for(const [i,name] of names.entries())workers.push(await join({role:'worker',name,email:'worker'+i+'.bartholomew@northwind-industries-holdings.example.com',trade:'Plumbing',optedIn:true,experience:i===1?1:i*7,bio:i===1?'':long(500)}));
  const me=await join({role:'customer',name:customer,email:'christopher@example.com'});
  const date=add=>new Date(Date.now()+330*6e4+add*864e5).toISOString().slice(0,10);
  const run=async(who,body)=>{const r=await api('command',body,who);who.csrf=r.csrf;who.bookings=r.bookings;return r};
  const booking=async(who,id)=>(await (await fetch(url+'/api/state',{headers:{Cookie:who.cookie}})).json()).bookings.find(b=>b.id===id);
  const act=async(who,id,body)=>run(who,{id,revision:(await booking(who,id)).revision,...body});
  const ask=async(task,day,extra={})=>{const r=await run(me,{type:'request',trade:'Plumbing',task,date:date(day),window:'09:00',...extra});return r.bookings.reduce((a,b)=>a.createdAt>=b.createdAt&&a.id>b.id?a:b).id};
  const visit=async(task,day,worker,extra)=>{const id=await ask(task,day,extra);await act(me,id,{type:'hire',workerId:worker.actor.id});await act(worker,id,{type:'accept'});return id};
  const longTask='Replace the concealed cistern flush valve and re-seal the wall-hung toilet in the second bathroom';
  const choosing=await ask(longTask,1,{description:long(300),note:long(500)});
  const bids=await ask(longTask,2);await act(me,bids,{type:'openBids'});
  for(const [i,w] of workers.entries())await act(w,bids,{type:'bid',labour:i===1?1:49999,parts:i===1?0:50000-i,scope:i===1?'Fix':long(200)});
  const revision=await visit('Tap',3,workers[0],{note:long(500)});
  await act(workers[0],revision,{type:'quote',labour:1,parts:0,scope:'Fix'});
  await act(me,revision,{type:'approve',version:1});
  await act(workers[0],revision,{type:'quote',labour:49999,parts:50000,scope:long(200),reason:long(500)});
  const receipt=await visit(longTask,4,workers[3]);
  await act(workers[3],receipt,{type:'quote',labour:49999,parts:50000,scope:long(200)});
  await act(me,receipt,{type:'approve',version:1});await act(workers[3],receipt,{type:'done'});await act(me,receipt,{type:'confirm'});
  await act(me,receipt,{type:'review',score:1,comment:long(500)});
  const invited=await ask(longTask,5,{description:long(300)});await act(me,invited,{type:'hire',workerId:workers[0].actor.id});
  for(let i=0;i<24;i++)await act(me,await ask(i%2?'Tap':longTask,6),{type:'cancel',reason:long(500)});
  browser=await chromium.launch({channel:process.env.LOCALWORKS_BROWSER_CHANNEL??'chrome'});
  const findings=[];if(out)fs.mkdirSync(out,{recursive:true});
  async function open(who){
   const context=await browser.newContext({reducedMotion:'reduce'}),[name,value]=who.cookie.split(/=(.*)/s);
   await context.addCookies([{name,value,url}]);const page=await context.newPage();page.setDefaultTimeout(5000);
   page.on('pageerror',e=>findings.push(e.message));return page;
  }
  async function look(page,name,hash,ready,prepare){
   for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:844});await page.goto('about:blank');await page.goto(url+'/#'+hash);await page.locator(ready).first().waitFor();
    if(prepare)await prepare(page);
    await page.evaluate(()=>{for(const d of document.querySelectorAll('details'))d.open=true;return document.fonts.ready});
    const bad=await page.evaluate(()=>{
     const shown=el=>el.checkVisibility({visibilityProperty:true})&&!el.closest('.visually-hidden')&&el.getBoundingClientRect().width>1;
     const root=document.querySelector('dialog[open]')||document.body,all=[...root.querySelectorAll('*')].filter(shown),edge=root.getBoundingClientRect().right;
     const say=(why,el)=>why+' <'+el.tagName.toLowerCase()+' '+(el.className.baseVal??el.className)+'> '+el.textContent.trim().slice(0,28);
     const list=[];
     if(document.documentElement.scrollWidth>innerWidth)list.push('page scrolls sideways '+document.documentElement.scrollWidth);
     // The hero photo and the dialog close button are meant to sit in the gutter.
     const bleeds='.dialog-head,.intro-grid,:has(>.intro-grid)';
     for(const el of all){
      const box=el.getBoundingClientRect(),style=getComputedStyle(el);
      if(box.right>edge+1&&!el.closest('svg'))list.push(say('past edge',el));
      if(!el.matches(bleeds)&&el.scrollWidth>el.clientWidth+2&&el.clientWidth&&style.display!=='inline'&&!['auto','scroll'].includes(style.overflowX)&&style.textOverflow!=='ellipsis')list.push(say('overflow '+el.scrollWidth+'/'+el.clientWidth,el));
      if(el.matches('img,.portrait')&&Math.abs(box.width-box.height)>1&&el.closest('.portrait'))list.push(say('squashed',el));
      if(el.matches('button,.btn,[role=switch]')&&box.height<43.5)list.push(say('small target',el));
     }
     if(/undefined|NaN|\[object|\bnull\b/.test(root.innerText))list.push('raw value: '+root.innerText.match(/.{0,20}(undefined|NaN|\[object|\bnull\b).{0,20}/)[0]);
     return [...new Set(list)].slice(0,8);
    });
    if(bad.length)findings.push(name+' '+width+'\n   '+bad.join('\n   '));
    if(out)await page.screenshot({path:out+'/worst-'+name+'-'+width+'.png',fullPage:true});
   }
  }
  const page=await open(me),worker=await open(workers[0]);
  await look(page,'directory','booking/'+choosing,'.mk-worker');
  await look(page,'profile','booking/'+choosing,'.mk-worker',async p=>{await p.getByRole('button',{name:/View .*profile|profile/i}).nth(1).click();await p.locator('dialog[open]').waitFor()});
  await look(page,'bids','booking/'+bids,'.mk-worker');
  await look(page,'revision','booking/'+revision,'.bk-paper');
  await look(page,'receipt','booking/'+receipt,'.bk-paper');
  await look(page,'history','bookings','.booking-item');
  await look(page,'home','home','.booking-row,.trade-row');
  await look(worker,'worker-home','home','.finder .offer');
  await look(worker,'invitation','booking/'+invited,'[data-offer]');
  assert.deepEqual(findings,[],findings.join('\n'));
  console.log('PASS Worst-case names, prices, notes and a full history at 320, 390, 820 and 1440 px');
 }finally{await browser?.close();app.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
