// Builds a copy of the app that needs no server: node scripts/preview.mjs <empty folder>
// The pages and the booking rules are the real ones. Only accounts and storage are replaced, by preview/backend.js.
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url)), out = process.argv[2]
if (!out) throw new Error('Name a folder for the preview.')
mkdirSync(out, { recursive: true })
for (const folder of ['img', 'fonts']) cpSync(join(root, 'public', folder), join(out, folder), { recursive: true })
const relative = text => text.replace(/(["'(`\s])\/(img|fonts)\//g, '$1$2/').replace(/(href|src)="\/([\w-]+\.\w+)"/g, '$1="$2"')
for (const name of readdirSync(join(root, 'public')).filter(name => /\.(js|css|svg|html)$/.test(name))) {
  let text = relative(readFileSync(join(root, 'public', name), 'utf8'))
  if (name === 'photos.js') text = text.replace(/export const photoURL=.*;/, 'export const photoURL=(b,id)=>globalThis.previewPhoto(id);')
  if (name === 'index.html') {
    text = text.replace(/<title>[^<]*<\/title>/, `<title>LocalWorks preview</title>
  <meta name="claude:search" content="A working preview of LocalWorks, a home repair booking app for one neighbourhood. Switch between customer and worker, move the clock, request a visit with photos, swipe through jobs, send bids, approve a price and finish a repair. A teal kitchen with marigold buttons. All people, prices and bookings are samples.">`)
      .replace(/<script type="module" src="app\.js"><\/script>/, '<script type="module" src="backend.js"></script>')
    if (!text.includes('backend.js')) throw new Error('app.js was not found in index.html')
  }
  writeFileSync(join(out, name), text)
}
writeFileSync(join(out, 'domain.js'), readFileSync(join(root, 'server/domain.mjs')))
writeFileSync(join(out, 'backend.js'), readFileSync(join(root, 'scripts/preview/backend.js')))
