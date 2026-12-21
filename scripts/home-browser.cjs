// Headless, isolated and read-only. No credentials or normal workspace data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {once}=require('node:events');

(async()=>{
 const {createApp}=await import('../server/index.mjs');
 const server=createApp({databasePath:':memory:',publicOrigin:''});
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port+'/';
 let browser;
 try {
   browser=await chromium.launch({channel:'chrome',headless:true});
   const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'no-preference'});
   const errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.setDefaultTimeout(4000);
   await page.goto(url);
   const track=page.locator('.repair-track');
   await track.waitFor();
   const left=()=>track.evaluate(e=>e.getBoundingClientRect().left);
   const wait=ms=>page.waitForTimeout(ms);
   const word=()=>page.locator('.word-roll b').evaluateAll(words=>
     words.find(w=>Number(getComputedStyle(w).opacity)>.95)?.textContent);
   await page.evaluate(()=>document.fonts.ready);
   const intro=await page.locator('.intro-search').boundingBox();
   assert.ok(await page.evaluate(()=>!performance.getEntriesByType('resource').some(r=>r.name.includes('trade-picker'))));
   await page.focus('#query');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineColor),'rgb(16, 35, 66)');
   await page.fill('#query','tap');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>getComputedStyle(document.activeElement).outlineColor),'rgb(16, 35, 66)');
   await page.keyboard.press('Enter');
   await page.keyboard.press('Escape');
   const sequence=[];
   // Sample the browser's running CSS timeline through the second full cycle.
   for (let i=0;i<7;i++) {
     await page.evaluate(async target=>{
       const animation=document.querySelector('.word-roll b').getAnimations()[0];
       if(!animation||animation.effect.getTiming().iterations!==Infinity)throw Error('Headline is not looping');
       while(animation.currentTime<target)await new Promise(resolve=>requestAnimationFrame(resolve));
     },i*2800+650);
     sequence.push(await word());
     assert.deepEqual(await page.locator('.intro-search').boundingBox(),intro);
   }
   assert.deepEqual(sequence,['fixing?','fitting?','mending?','fixing?','fitting?','mending?','fixing?']);
   console.log('Headline',sequence.join(' / '),'without search position changes');
   const rail=page.locator('.repair-rail');
   await rail.scrollIntoViewIfNeeded();
   const x=await left();await wait(320);assert.ok(await left()<x-3);
   await rail.hover();await wait(130);
   const stopped=await left();await wait(500);assert.ok(Math.abs(await left()-stopped)<.5,'strip paused over a link');
   await page.mouse.move(10,10);await wait(350);
   const resumed=await left();assert.ok(resumed<stopped-4&&resumed>stopped-40,'strip continues from paused position');
   await page.locator('.repairs .motion-switch').click();await wait(80);
   assert.equal(await page.getByRole('button',{name:'Resume animations'}).count(),2);
   const frozen=await left();await wait(330);assert.equal(await left(),frozen);
   assert.equal(await word(),'fixing?');
   await page.locator('.home-intro .motion-switch').click();await wait(350);
   assert.equal(await page.getByRole('button',{name:'Pause animations'}).count(),2);assert.ok(await left()<frozen-2);
   console.log('Hover, leave and explicit pause/resume passed');
   await page.locator('.repairs-heading [data-act=catalogue]').focus();
   const links=page.locator('.repair-group:first-child a');
   assert.equal(await links.count(),15);
   for(let index=0;index<15;index++){
     await page.keyboard.press('Tab');
     assert.ok(await links.nth(index).evaluate(el=>{
       const clip=el.closest('.repair-rail').getBoundingClientRect(),r=el.getBoundingClientRect();
       return document.activeElement===el&&r.left>=clip.left-1&&r.right<=clip.right+1;
     }),'Visible keyboard selection '+index);
   }
   await page.keyboard.press('Tab');
   assert.equal(await page.locator('.repair-group[aria-hidden] :focus').count(),0);
   const afterFocus=await left();await wait(350);assert.ok(await left()<afterFocus-2,'continuous motion after Tab');
   await page.locator('.back-search').click();
   assert.ok(await page.locator('#query').evaluate(el=>el===document.activeElement));
   await page.locator('.answers summary').first().click();
   assert.equal(await page.locator('.answers details[open]').count(),1);
   await page.click('[data-act=worker-join]');
   await page.waitForSelector('#auth #trade');
   await page.keyboard.press('Escape');
   console.log('All repair destinations have keyboard access, FAQ opens and back to search moves focus');
   await page.evaluate(()=>scrollTo(0,0));
   for(const width of [320,390,580,680,681,768,900,1024,1200,1366,1600]){
     await page.setViewportSize({width,height:880});
     const bad=await page.evaluate(()=>[...document.querySelectorAll('.mast,.intro-grid,.services,.work-invite,.home-feature,.repair-point,.estimate-example,.word-roll')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className));
     const pause=await page.locator('.home-intro .motion-switch').boundingBox();
     assert.ok(pause.y>=0 && pause.y+pause.height<568,'Motion control visible at '+width);
     assert.deepEqual(bad,[],'Layout at '+width+': '+bad);
   }
   const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   await phone.goto(url);
   await phone.waitForSelector('.workroom');
   assert.equal(await phone.locator('.motion-switch:visible').count(),0);
   assert.equal(await phone.locator('.repair-group:visible a').count(),15);
   assert.equal(await phone.locator('.word-roll b,.repair-track').evaluateAll(els=>els.flatMap(el=>el.getAnimations()).length),0);
   await phone.emulateMedia({reducedMotion:'no-preference'});
   for(const [position,title] of [['cupboard','Cupboard repair'],['pendant','Light fitting'],['sink','Leaking tap']]){
     await phone.tap('.repair-point.'+position);
     await phone.waitForSelector('#rq-repair');
     assert.equal(await phone.innerText('#rq-repair'),title);
     await phone.goBack();
   }
   await phone.tap('.home-intro .motion-switch');
   await phone.tap('.repair-group:first-child a:nth-child(2)');
   await phone.waitForSelector('#rq-repair');
   assert.equal(await phone.innerText('#rq-repair'),'Fan installation');
   assert.deepEqual(errors,[]);
   console.log('PASS Responsive layout, reduced motion, touch shortcuts and repair strip');
 }finally{
   await browser?.close();
   server.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1});
