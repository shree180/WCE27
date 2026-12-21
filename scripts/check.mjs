import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const publicRoot = join(root, 'public')
const assets = new Set()
let modules = 0

// Check the working build only. Baseline captures may include an older server and database.
for (const folder of ['public', 'server', 'scripts', 'tests']) {
  for (const file of readdirSync(join(root, folder), { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const path = join(file.parentPath, file.name)
    const ext = extname(path)
    if (['.js', '.mjs', '.cjs'].includes(ext)) {
      execFileSync(process.execPath, ['--check', path], { stdio: 'inherit' })
      modules++
    }
    if (folder !== 'public') continue
    if (!statSync(path).size) throw new Error('Empty public file ' + path)
    assets.add(relative(publicRoot, path).replaceAll('\\', '/'))
  }
}

// Check literal local references in markup, CSS and module imports, including lazy imports.
function requireAsset(name, source) {
  if (!assets.has(name)) throw new Error('Missing public file ' + name + ' referenced by ' + source)
}
requireAsset('index.html', '/')
for (const name of assets) {
  if (!/\.(?:html|css|m?js)$/.test(name)) continue
  const text = readFileSync(join(publicRoot, name), 'utf8')
  const url = new URL(name, 'http://local.invalid/')
  const refs = /(?:["'(\s])((?:\.{0,2}\/)[\w./-]+\.(?:m?js|css|woff2|avif|webp|svg|png|jpe?g|ico))(?=[?#"'\s)])/g
  for (const [, ref] of text.matchAll(refs)) {
    requireAsset(new URL(ref, url).pathname.slice(1), name)
  }
}
console.log('Syntax checked ' + modules + ' modules and verified ' + assets.size + ' public files.')
