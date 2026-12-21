// Isolated layout and first-open checks. No worker accounts or existing records required.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { once } = require('node:events')

async function check() {
  const { createApp } = await import('../server/index.mjs')
  const app = createApp({databasePath: ':memory:', publicOrigin: ''})
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const url = 'http://127.0.0.1:' + app.address().port + '/'
  let browser
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true })
    const page = await browser.newPage({ viewport: {width:320, height:568}, reducedMotion:'reduce' })
    page.setDefaultTimeout(5000)
    await page.goto(url)
    await page.waitForSelector('.trade-tile')
    await page.evaluate(() => document.fonts.ready)
    const findings = []
    async function fit(name) {
      const overflow = await page.evaluate(() => {
        const selectors = 'main,header,footer,dialog[open],.intro-grid,.trade-tile,.word-roll,.mast,.bk-prices,.bk-actions,.mk-worker,.mk-list-heading,.mk-content,.lw-sheet,.rq-option,.rq-fields,.estimate-example,.repair-group,.bk-paper,.bk-record'
        return [...document.querySelectorAll(selectors)].filter(e => e.scrollWidth > e.clientWidth + 2)
          .map(e => (e.className || e.tagName) + ': ' + e.scrollWidth + ' / ' + e.clientWidth)
      })
      if (overflow.length) findings.push({name, overflow})
    }
    const size = process.env.LOCALWORKS_LARGE_TEXT === '1' ? 200 : 125
    await page.addStyleTag({content: 'html {font-size:'+size+'% !important}'})
    await fit('customer home')
    // Hold the first module request until a visible and announced loading state appears.
    let release
    const gate = new Promise(resolve => { release=resolve })
    await page.route('**/assets/trade-picker.js', async route => {
      await gate
      await route.continue()
    })
    const trigger = page.locator('[data-trade=Plumbing]')
    await trigger.focus()
    await page.keyboard.press('Enter')
    try {
      await page.locator('.trade-tile[aria-busy=true]').waitFor()
      assert.match(await trigger.innerText(), /Opening/)
      assert.match(await page.locator('#search-status').textContent(), /Opening Plumbing/)
    } finally { release() }
    await page.locator('.lw-sheet').waitFor()
    const picker = await page.evaluate(() => performance.getEntriesByType('resource')
      .find(e => e.name.endsWith('/trade-picker.js'))?.toJSON())
    assert.ok(picker.encodedBodySize < picker.decodedBodySize/2)
    console.log('Catalogue bytes',picker.encodedBodySize,'of',picker.decodedBodySize)
    await fit('catalogue')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.activeElement?.dataset.trade === 'Plumbing')
    await page.fill('#query','kitchen faucet')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.waitForSelector('#request-form')
    await fit('visit request')
    await page.emulateMedia({ forcedColors:'active', reducedMotion:'reduce' })
    const ring = await page.locator('.rq-days input:checked+span').evaluate(el=>getComputedStyle(el).outlineStyle)
    assert.notEqual(ring,'none')
    await page.emulateMedia({ forcedColors:'none', reducedMotion:'reduce' })
    // Exercise real renderers with long unbroken names and a five-digit price.
    for (const name of ['directory','revision']) {
      await page.evaluate(async scene => {
        const {directory} = await import('/market.js')
        const {bookingContent} = await import('/booking.js')
        const {icon} = await import('/icons.js')
        const {escape} = await import('/catalogue.js')
        const actor={id:'owner',role:'customer',name:'Customer'}
        const workers=[{id:'w1',name:'R'.repeat(60),trade:'Plumbing',experience:17,reviewCount:0}]
        const booking={id:'LW-1010',task:'Leaking tap',trade:'Plumbing',area:'Shivaji Nagar',
          date:'2027-12-21',window:'09:00',startAt:Date.now()+86400000,events:[],bids:[],eligibleIds:['w1']}
        const main=document.querySelector('main')
        if(scene==='directory'){
          main.innerHTML='<section class="mk-content">'+directory({...booking,stage:'CHOOSING'},workers)+'</section>'
        } else {
          const first={at:Date.now(),version:1,labour:50000,parts:41000,total:91000,visit:0,scope:'Washer',approved:true}
          const change={...first,version:2,parts:49999,total:99999,approved:false,reason:'R'.repeat(120)}
          main.innerHTML='<section class="bk-page">'+bookingContent({...booking,stage:'QUOTED',
            quotes:[first,change],assignedId:'w1',lastApprovedVersion:1},{actor,workers},{icon,escape})+'</section>'
        }
      },name)
      await fit(name)
    }
    assert.deepEqual(findings,[])
    console.log('PASS 320 px with '+size+'% text, long names, keyboard return, delayed loading, forced-colour selection')
  } finally {
    await browser?.close()
    app.close()
  }
}
check().catch(e=>{console.error(e);process.exitCode=1})
