// The working day, end to end, with the clock set to 9:20 am in Shivaji Nagar for both the server and the pages.
// Photos, swiping, bids, the freed window, sending work back, leaving a job, and the terms. Nothing here is saved.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{once}=require('node:events'),fs=require('node:fs');
const out=process.env.LOCALWORKS_SCREENSHOT_PATH;
const real=Date.now.bind(Date),day=new Date(real()+330*60000+86400000).toISOString().slice(0,10);
let offset=Date.parse(day+'T09:20:00+05:30')-real();
Date.now=()=>real()+offset;
(async()=>{
 const {createApp}=await import('../server/index.mjs');
 const app=createApp({databasePath:':memory:',publicOrigin:''});app.listen(0,'127.0.0.1');await once(app,'listening');
 const url='http://127.0.0.1:'+app.address().port+'/',errors=[];let browser;const pages=[];
 const clock=async time=>{offset=Date.parse(day+'T'+time+':00+05:30')-real();for(const p of pages)await p.clock.setSystemTime(Date.now())};
 try{
  browser=await chromium.launch({channel:process.env.LOCALWORKS_BROWSER_CHANNEL??'chrome',headless:true});
  const make=async(width=390)=>{const p=await browser.newPage({viewport:{width,height:844},hasTouch:width<500});pages.push(p);p.setDefaultTimeout(4000);p.on('pageerror',e=>errors.push(e.message));await p.clock.install({time:Date.now()});await p.goto(url);await p.waitForSelector('#query');return p};
  const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click(),wait=(p,sel)=>p.locator(sel).first().waitFor();
  const go=async(p,hash,sel)=>{await p.goto(url+'#'+hash);await p.reload();await wait(p,sel)};
  const snap=async(p,name,widths=[390,1440])=>{for(const width of [...widths,320]){await p.setViewportSize({width,height:844});await p.waitForTimeout(150);
    assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('main,.finder,.shifts,.mk-content,.rq-fields,dialog[open],.photo-strip,.terms,.bk-grid')].filter(el=>el.scrollWidth>el.clientWidth+2&&getComputedStyle(el).overflowX!=='hidden').map(el=>el.className||el.tagName)),[],name+' at '+width);
    if(out){fs.mkdirSync(out,{recursive:true});await p.screenshot({path:out+'/work-'+name+'-'+width+'.png',fullPage:!await p.locator('dialog[open]').count()})}}await p.setViewportSize({width:390,height:844})};
  const join=async(p,name,worker)=>{if(worker)await click(p,'For workers');await click(p,'Create '+(worker?'worker':'customer')+' account');const f=(n,v)=>p.fill('#auth [name="'+n+'"]',v);
    await f('name',name);await f('email',name.split(' ')[0]+'@example.test');await f('password','sample-length-21954');if(worker){await p.selectOption('#trade','Plumbing');await p.check('[name=optedIn]')}
    await p.click('#auth [type=submit]');assert.ok(await p.locator('#auth').isVisible(),'Terms must be accepted first');await p.check('[name=terms]');await p.click('#auth [type=submit]');if(worker){await wait(p,'#worker-profile');await p.keyboard.press('Escape')}};
  const drag=async(p,dx)=>{const b=await p.locator('.finder .offer').first().boundingBox(),x=b.x+b.width/2,y=b.y+80;await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=8;i++)await p.mouse.move(x+dx*i/8,y);await new Promise(done=>setTimeout(done,150));await p.mouse.up()};
  const priya=await make(),asha=await make(),ravi=await make();
  await join(asha,'Asha Rao',true);await join(ravi,'Ravi Patil',true);
  await wait(asha,'.deck-empty');assert.match(await asha.innerText('.shifts'),/9–11 am\s+Free/);

  // A request with photos, for the window that has already started.
  await go(priya,'request/Plumbing/0','#request-form');
  await priya.setInputFiles('.rq-photos input',['public/img/tap.webp','public/img/sky.webp','public/img/rani.webp','public/img/night-1400.webp']);
  await wait(priya,'.rq-photos li:nth-child(3)');assert.match(await priya.innerText('.rq-photos .rq-error'),/up to 3/);
  await priya.locator('.rq-photos .photo-x').nth(2).click();assert.equal(await priya.locator('.rq-photos li').count(),2);
  await priya.locator('.rq-days label').first().click();await priya.locator('#times label').first().click();assert.match(await priya.innerText('#rq-when'),/Already started/);
  await priya.click('#rq-description summary');await priya.fill('#description','Drips all night from the spout.');await snap(priya,'request');
  await click(priya,'Find workers');await join(priya,'Priya Shah');await wait(priya,'.mk-worker');
  await priya.waitForFunction(()=>document.querySelectorAll('.mk-visit .photo-strip li').length===2);
  assert.ok(await priya.locator('.photo-strip img').evaluateAll(all=>Promise.all(all.map(i=>i.decode().then(()=>i.naturalWidth>300)))).then(x=>x.every(Boolean)),'photos are kept large enough to judge');
  await priya.locator('.photo-strip [data-photo]').first().click();await wait(priya,'.photo-full');await priya.keyboard.press('Escape');
  await click(priya,'Invite bids');await click(priya,'Open for bids');await wait(priya,'.mk-empty');

  // Swipe: a short pull springs back, left passes with undo, right opens the bid.
  await go(asha,'home','.finder .offer');assert.match(await asha.getAttribute('.finder .offer>img','src'),/api\/jobs/);await snap(asha,'deck');
  await asha.locator('.finder').scrollIntoViewIfNeeded();
  await drag(asha,60);await asha.waitForTimeout(900);assert.equal(await asha.locator('.finder .offer').count(),1);
  await drag(asha,-240);await wait(asha,'.deck-empty');await asha.click('[data-undo]');await wait(asha,'.finder .offer');
  await click(asha,'Pass');await wait(asha,'.passed');await asha.click('.passed summary');await click(asha,'Bring back Leaking tap');await wait(asha,'.finder .offer');
  await asha.locator('.finder').scrollIntoViewIfNeeded();await drag(asha,240);await wait(asha,'#bid-form');
  assert.deepEqual(await asha.locator('[name=arrive] option').allInnerTexts(),['9:30 am','10 am','10:30 am'],'only times still ahead');
  await asha.selectOption('[name=arrive]','10:00');assert.deepEqual(await asha.locator('[name=minutes] option').allInnerTexts(),['30 minutes','1 hour']);
  await asha.fill('[name=labour]','500');await asha.fill('[name=parts]','150');await snap(asha,'bid');await click(asha,'Send bid');await wait(asha,'.mk-sent');
  await go(ravi,'home','.finder .offer');assert.match(await ravi.innerText('.offer-kind'),/1 bid so far/);await click(ravi,'Place a bid');await wait(ravi,'#bid-form');
  await ravi.fill('[name=labour]','450');await click(ravi,'Send bid');await wait(ravi,'.mk-sent');
  await click(asha,'Change bid');await asha.fill('[name=labour]','250');await click(asha,'Update bid');await wait(asha,'.mk-sent');assert.match(await asha.innerText('.mk-sent'),/₹400/);
  await go(priya,'bookings','.booking-row');await priya.click('.booking-row');await wait(priya,'.bid-tag');
  assert.match(await priya.locator('.mk-worker').first().innerText(),/Asha/);await click(priya,'Earliest');assert.match(await priya.locator('.mk-worker').first().innerText(),/Ravi/);await snap(priya,'bids');
  assert.equal(await priya.locator('.photo-x').count(),0,'photos stay once priced');
  await click(priya,'Choose bid from Asha Rao');await click(priya,'Choose and review');await click(priya,'Approve ₹400');await wait(priya,'[data-stage=APPROVED]');

  // Finished at 10:00. The same worker takes a second job in the same window.
  await go(asha,'home','.shifts .busy');await clock('10:00');
  await asha.click('.shifts .busy a');await click(asha,'Mark work done');await wait(asha,'[data-stage=WORK_REPORTED]');
  await go(asha,'home','.shifts .freed');await snap(asha,'free-again');
  await go(priya,'request/Plumbing/2','#request-form');await priya.locator('.rq-days label').first().click();await priya.locator('#times label').first().click();await click(priya,'Find workers');
  await click(priya,'Hire Asha Rao');await click(priya,'Send invitation');await wait(priya,'[data-stage=REQUESTED]');
  await go(asha,'home','.finder .offer');await asha.locator('.finder').scrollIntoViewIfNeeded();await drag(asha,240);await click(asha.locator('#overlay'),'Accept visit');await wait(asha,'.bk-quote');
  assert.match(await asha.innerText('h1'),/Prepare quote/);

  // The first job isn't fixed, then the worker leaves the second.
  await go(priya,'booking/LW-1001','[data-action=reopen]');await click(priya,'It isn’t fixed');await priya.fill('.bk-dialog textarea','It still drips.');await priya.click('.bk-dialog [type=submit]');await wait(priya,'.bk-returned');
  await go(asha,'booking/LW-1001','.bk-returned');await snap(asha,'returned');await click(asha,'Mark work done');await wait(asha,'[data-stage=WORK_REPORTED]');
  await go(asha,'booking/LW-1002','[data-action=release]');await click(asha,'I can’t do this job');await asha.fill('.bk-dialog textarea','My van broke down');await asha.click('.bk-dialog [type=submit]');await wait(asha,'.worker-page');
  await go(priya,'booking/LW-1002','.mk-alert');assert.match(await priya.innerText('.mk-alert'),/van broke down/);assert.equal(await priya.locator('.mk-worker').count(),1);

  // 10:31: the window is closed to new work everywhere.
  await clock('10:31');await go(priya,'booking/LW-1002','.mk-lead');assert.match(await priya.innerText('h1'),/another time/);
  await go(priya,'request/Plumbing/1','#request-form');await priya.locator('.rq-days label').first().click();assert.doesNotMatch(await priya.innerText('#times'),/9–11/);
  await go(asha,'home','.shifts');assert.match(await asha.innerText('.shifts'),/1 job done|jobs done/);
  await go(priya,'terms','.terms');await snap(priya,'terms');
  assert.deepEqual(errors,[]);console.log('PASS Photos, swiping, bids, a freed window, sent-back work, leaving a job, closing time and terms');
 }catch(e){for(const p of pages)console.log(p.url(),(await p.locator('body').innerText()).slice(0,500).replace(/\n+/g,' | '));throw e}
 finally{await browser?.close();app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
