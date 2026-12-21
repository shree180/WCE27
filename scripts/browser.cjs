// Run from the repository root with Playwright and Chrome available.
// Each run uses a new in-memory server. Only the screenshot files persist.
const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs');
const out=process.env.LOCALWORKS_SCREENSHOT_PATH||'docs/screens';fs.mkdirSync(out,{recursive:true});
(async()=>{
  const {createApp}=await import('../server/index.mjs');
  const app=createApp({databasePath:':memory:',publicOrigin:''});
  app.listen(0,'127.0.0.1');await require('node:events').once(app,'listening');
  const url='http://127.0.0.1:'+app.address().port+'/';
  let browser;const pages=[],errors=[];
  try{
    browser=await chromium.launch({channel:'chrome',headless:true});
    async function make(){
      const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
      pages.push(page);
      page.setDefaultTimeout(3500);
      page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
      page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
      await page.goto(url);await page.waitForSelector('#query');
      return page;
    }
    const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();
    const wait=(p,sel)=>p.locator(sel).first().waitFor();
    const refresh=async(p,sel)=>{await p.reload();await wait(p,sel)};
    const fill=(p,name,v)=>p.locator('[name="'+name+'"]:visible').fill(v);
    async function snap(p,name,widths=[390,320,1440]){
      for(const width of widths){
        const height=width===320?568:width===390?844:960;
        await p.setViewportSize({width,height});
        await p.emulateMedia({reducedMotion:width===320?'reduce':'no-preference'});
        if(p===pages[0]&&name==='revision')await p.evaluate(w=>document.querySelector('.bk-visit-info').open=w>=896,width);
        await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));scrollTo(0,0)});
        await p.screenshot({path:out+'/'+name+'-'+width+'.png',animations:'disabled',fullPage:!['catalogue','tap','profile','login','search'].includes(name)});
        if(name==='directory'){
          const button=p.getByRole('button',{name:'Hire Asha Rao'});
          const bounds=await button.boundingBox();
          assert.ok(bounds.y+bounds.height<=height,'Hire visible at '+width);
          assert.ok(await p.getByRole('button',{name:'Invite bids'}).isVisible());
        }
        if(name==='offer'||name==='invitation'){
          const target=p.locator(name==='offer'?'.job-ticket':'[data-offer]');
          assert.equal(await target.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(18, 35, 65)');
        }
        const problems=await p.evaluate(()=>[...document.querySelectorAll('main,header,footer,dialog[open],.mk-layout,.bk-paper,.bk-prices,.mk-worker,.rq-fields,.mast,.bk-grid,.bk-actions,.mk-content')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className));
        if(problems.length)errors.push(name+' '+width+' overflow '+problems);
        if(name==='revision'){
          const rect=await p.locator('[data-action=reject]').boundingBox();
          const hold=await p.locator('.bk-notice').boundingBox();
          console.log('hold ends',hold.y+hold.height,'actions start',rect.y);
          assert.ok(hold.y+hold.height<=rect.y,'Hold text clear of actions at '+width);
          assert.ok(rect.y+rect.height<=height,'Both decisions at '+width);console.log('revision',width,'bottom',rect.y+rect.height,'of',height);
        }
      }
      await p.setViewportSize({width:390,height:844});
      console.log('OK '+name);
    }
    const password='sample-length-21954';
    async function signup(p,name,worker=false){
      if(worker)await click(p,'For workers');
      await click(p,'Create '+(worker?'worker':'customer')+' account');
      await fill(p,'name',name);await fill(p,'email',name.split(' ')[0]+'@example.test');await fill(p,'password',password);
      if(worker){
        await p.selectOption('#trade','Plumbing');
        await fill(p,'experience',name.startsWith('Ravi')?'9':'6');
        await p.check('input[name=optedIn]');
      }
      await p.click('#auth [type=submit]');
      if(!worker)return;
      await wait(p,'#worker-profile');
      await fill(p,'bio','Taps, leaking pipes and kitchen fittings. I bring replacement washers and seals.');
      if(name.startsWith('Ravi')){
        await fill(p,'phone','+91 00000 00000');await p.check('[name=sharePhone]');
      }
      const img=await p.evaluate(n=>{
        const c=document.createElement('canvas');c.width=480;c.height=400;const ctx=c.getContext('2d');
        ctx.fillStyle=n==='R'?'#ffde84':'#cdedfa';ctx.fillRect(0,0,480,400);ctx.font='255px "Segoe UI Emoji"';ctx.textAlign='center';ctx.fillText(n==='R'?'👨🏽‍🔧':'👩🏽‍🔧',240,290);return c.toDataURL();
      },name[0]);
      await p.setInputFiles('#file',{name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(img.split(',')[1],'base64')});
      await wait(p,'.portrait img');
      await click(p,'Save profile');await p.waitForSelector('#overlay',{state:'hidden'});
    }
    const c=await make(),a=await make(),r=await make();
    await snap(c,'home');
    assert.equal(await c.locator('.home-intro').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(243, 247, 254)');
    await click(c,'Sign in');await snap(c,'login',[390]);await c.keyboard.press('Escape');
    await signup(a,'Asha Rao',true);await signup(r,'Ravi Patil',true);
    await c.click('[data-trade=Plumbing]');await wait(c,'.lw-sheet .all-trade');await snap(c,'catalogue',[390]);
    assert.match(await c.getAttribute('.all-trade','href'),/custom$/);
    await c.keyboard.press('Escape');await c.waitForSelector('.lw-sheet',{state:'hidden'});
    await c.fill('#query','kitchen faucet');await wait(c,'#matches a');await snap(c,'search',[390]);await c.keyboard.press('ArrowDown');await c.keyboard.press('Enter');
    await wait(c,'#request-form');
    await snap(c,'request');
    await c.click('#tap-help button');await c.click('.tap-choices label:first-child');await snap(c,'tap',[390]);await c.click('.tap-add');
    await c.click('#rq-description summary');await fill(c,'description','Water drips from the kitchen tap, even when turned off.');
    await click(c,'Find workers');await signup(c,'Priya Shah');
    await wait(c,'.mk-worker');assert.equal(await c.locator('.mk-worker').count(),2);
    assert.ok(await c.locator('.portrait img').evaluateAll(imgs=>imgs.length===2&&imgs.every(img=>img.src.includes('/api/photos/'))));await snap(c,'directory');
    await c.locator('.mk-disclosure summary').click();
    assert.match(await c.innerText('.mk-description'),/Water drips/);
    await c.locator('.mk-disclosure summary').click();assert.ok(await c.locator('.portrait img').evaluateAll(imgs=>imgs.every(img=>img.naturalWidth===300)));
    await c.locator('.mk-overview').first().click();await click(c.locator('#overlay'),'Hire Asha Rao');await click(c,'Send invitation');await wait(c,'[data-stage=REQUESTED]');
    await refresh(a,'.job-ticket');await snap(a,'offer');
    await a.click('.job-ticket a');await wait(a,'[data-action=decline]');await snap(a,'invitation');await click(a,'Decline offer');await wait(a,'.worker-page');
    await refresh(c,'.mk-worker');assert.equal(await c.locator('.mk-worker').count(),1);
    await c.click('.mk-overview');await wait(c,'a[href^="tel:"]');await snap(c,'profile',[390]);
    await click(c.locator('#overlay'),'Hire Ravi Patil');await click(c,'Send invitation');await wait(c,'[data-stage=REQUESTED]');
    await refresh(r,'.job-ticket');await r.click('.job-ticket a');await click(r,'Accept visit');await wait(r,'.bk-quote');
    await r.click('.bk-messages summary');await fill(r,'body','I will bring a new washer.');await click(r,'Send message');await wait(r,'.bk-messages li');
    await refresh(c,'[data-stage=ACCEPTED]');await c.click('.bk-messages summary');assert.match(await c.innerText('.bk-messages li'),/bring a new washer/);
    await fill(r,'scope','Replace tap washer');await fill(r,'labour','500');await fill(r,'parts','150');await click(r,'Send quote');
    await wait(r,'[data-stage=QUOTED]');await refresh(c,'[data-action=approve]');await click(c,'Approve ₹650');
    await wait(c,'[data-stage=APPROVED]');await refresh(r,'[data-action=done]');await click(r,'Change quote');await fill(r,'parts','200');await fill(r,'reason','New washer kit');await click(r,'Send revision');
    await wait(r,'[data-stage=QUOTED]');await refresh(c,'[data-action=approve]');await snap(c,'revision');
    await click(c,'Approve ₹700');await wait(c,'[data-stage=APPROVED]');await refresh(r,'[data-action=done]');await click(r,'Mark work done');await wait(r,'[data-stage=WORK_REPORTED]');
    await refresh(c,'[data-action=confirm]');await click(c,'Confirm completion');await wait(c,'.bk-receipt');await refresh(r,'.bk-receipt');
    assert.equal(await c.innerText('.bk-receipt'),await r.innerText('.bk-receipt'));
    await c.locator('[name=score][value="5"]').check();await fill(c,'comment','Prompt visit and a clear quote.');await click(c,'Publish review');await wait(c,'.bk-rating');
    await c.reload();await c.click('.history-link');await wait(c,'.booking-row');await snap(c,'history',[320,390]);await c.click('.booking-row');await wait(c,'.bk-receipt');
    await snap(c,'receipt');await c.pdf({path:out+'/receipt.pdf',format:'A4'});
    await click(c,'Book again');await c.locator('.rq-days label').nth(1).click();await c.locator('#times label').first().click();await click(c,'Find workers');await wait(c,'.mk-worker');await snap(c,'returning',[390,1440]);
    await click(c,'Invite bids');await click(c,'Open for bids');await wait(c,'.mk-empty');
    for(const p of [a,r]){
      await p.goto(url+'#home');await refresh(p,'.worker-page .booking-row');await p.locator('.booking-row').first().click();await wait(p,'#bid-form');
      await fill(p,'labour',p===a?'450':'500');await fill(p,'parts','150');if(p===a)await snap(p,'bid-form',[390]);
    }
    await Promise.all([a,r].map(async p=>{await click(p,'Send bid');await wait(p,'.bid-lines')}));
    await refresh(c,'.mk-worker');assert.equal(await c.locator('.bid-lines').count(),2);await snap(c,'bids');
    await c.locator('.mk-worker').filter({hasText:'Ravi'}).locator('[data-do=acceptBid]').click();await click(c,'Choose & review');await click(c,'Approve ₹650');await wait(c,'[data-stage=APPROVED]');
    await refresh(r,'[data-action=done]');await click(r,'Change quote');await fill(r,'parts','200');await fill(r,'reason','New washer kit');await click(r,'Send revision');await wait(r,'[data-stage=QUOTED]');
    await refresh(c,'[data-action=reject]');await click(c,'Decline revision');await c.click('.bk-dialog button[type=submit]');await wait(c,'[data-stage=TERMS_DECLINED]');await snap(c,'declined',[390]);
    await refresh(r,'[data-stage=TERMS_DECLINED]');assert.equal(await r.locator('[data-action=done]').count(),0);
    await click(c,'Pause booking');await c.click('.bk-dialog button[type=submit]');await wait(c,'[data-stage=PAUSED]');
    assert.match(await c.innerText('.bk-decision tfoot'),/Declined quote\s+₹700/);await snap(c,'paused',[390,320]);await click(c,'Resume booking');await wait(c,'[data-stage=TERMS_DECLINED]');
    await click(c,'Profile and settings');await click(c,'Sign out');await wait(c,'#query');
    await click(c,'Sign in');await fill(c,'email','Priya@example.test');await fill(c,'password',password);await c.click('#auth button[type=submit]');await wait(c,'.resume');
    await c.click('[data-trade=Electrical]');await c.click('.all-trade');await fill(c,'other','Kitchen exhaust fan');await click(c,'Find workers');await wait(c,'.mk-empty');
    await snap(c,'empty',[320,390]);await click(c,'Change time');await click(c,'Update time');await c.waitForSelector('#overlay',{state:'hidden'});
    await click(c,'Cancel request');await c.click('.mk-confirm [type=submit]');await wait(c,'[data-stage=CANCELLED]');await snap(c,'cancelled',[390]);
    await click(r,'Profile and settings');await click(r,'Sign out');await wait(r,'#query');await click(r,'For workers');
    await fill(r,'email','Ravi@example.test');await fill(r,'password',password);await r.click('#auth button[type=submit]');await wait(r,'.worker-page');
    assert.deepEqual(errors,[]);console.log('PASS Direct + bids, approval/rejection, pause/resume, print, profile, reviews, login.');
  }catch(e){
    for(const p of pages)console.log(p.url(),(await p.locator('body').innerText()).slice(-500));
    throw e;
  }finally{await browser?.close();app.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
