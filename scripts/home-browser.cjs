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
   browser=await chromium.launch({channel:process.env.LOCALWORKS_BROWSER_CHANNEL??'chrome',headless:true});
   const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'no-preference'});
   const errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.setDefaultTimeout(4000);
   await page.goto(url);
   await page.waitForSelector('#query');
   await page.evaluate(()=>document.fonts.ready);
   const fonts=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name).filter(name=>/woff2/.test(name)));
   assert.ok(fonts.length&&fonts.every(name=>/familjen-latin/.test(name)),'Devanagari and Vietnamese fonts wait until they are needed');

   // Search by keyboard, clear, and dismiss.
   await page.focus('#query');
   await page.fill('#query','tap');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.className),'bare clear');
   await page.keyboard.press('Enter');
   assert.equal(await page.inputValue('#query'),'');
   await page.keyboard.press('Escape');
   assert.ok(await page.locator('#results').isHidden());
   await page.fill('#query','roof tile');
   assert.ok(await page.locator('#no-match').isVisible());
   assert.equal(await page.locator('#matches a').count(),3);
   await page.keyboard.press('Escape');

   const links=page.locator('.trade-row a:not(.other)');
   assert.equal(await links.count(),15);
   await links.first().focus();
   for(let index=1;index<6;index++)await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Another plumbing repair');
   console.log('Search, no-match state and all 15 repairs passed');

   // The example must answer like a real quote, keep focus and reset.
   const status=page.locator('.slip-status');
   await page.getByRole('button',{name:'Approve ₹700'}).focus();
   await page.keyboard.press('Enter');
   assert.match(await status.innerText(),/^Approved/);
   assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Reset example');
   await page.keyboard.press('Enter');
   assert.match(await status.innerText(),/on hold until you decide/);
   await page.getByRole('button',{name:'Decline revision'}).click();
   assert.match(await status.innerText(),/^Declined/);
   await page.getByRole('button',{name:'Reset example'}).click();
   console.log('Example quote approve, decline and reset passed');

   await page.locator('.answers summary').first().click();
   assert.equal(await page.locator('.answers details[open]').count(),1);
   await page.click('[data-act=worker-join]');
   await page.waitForSelector('#auth #trade');
   await page.keyboard.press('Escape');

   for(const width of [320,390,580,760,761,768,900,1024,1200,1366,1600,1920]){
     await page.setViewportSize({width,height:880});
     const bad=await page.evaluate(()=>[...document.querySelectorAll('main,.mast,.pitch,.search,.dock,.trade-row,.trade-row li,.steps,.slip,.slip table,.when-copy,.people li,.answers,.foot')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className||el.tagName));
     assert.deepEqual(bad,[],'Layout at '+width+': '+bad);
   }
   const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   await phone.goto(url);
   await phone.waitForSelector('#query');
   assert.equal(await phone.evaluate(()=>document.getAnimations().length),0,'Nothing moves when reduced motion is on');
   const search=await phone.locator('.search').boundingBox();
   assert.ok(search.y+search.height<500,'Search is in the first screen on a phone');
   const small=await phone.evaluate(()=>[...document.querySelectorAll('.mast a,.mast button,.dock button,.trade-row a,.pick button,.people button,.slip button:not([hidden]),.answers summary,.foot a,.foot button')].filter(el=>el.checkVisibility()&&el.getBoundingClientRect().height<43.5).map(el=>el.textContent));
   assert.deepEqual(small,[],'Touch targets');
   for(const [trade,title] of [['Plumbing','Leaking tap'],['Electrical','Fan installation'],['Carpentry','Cupboard repair']]){
     await phone.locator('[data-trade='+trade+']').getByText(title,{exact:true}).tap();
     await phone.waitForSelector('#rq-repair');
     assert.equal(await phone.innerText('#rq-repair'),title);
     await phone.goBack();
   }
   assert.deepEqual(errors,[]);
   console.log('PASS Responsive layout, touch targets, repair links and example quote');
 }finally{
   await browser?.close();
   server.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1});
