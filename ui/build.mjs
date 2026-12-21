import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import './icons.mjs'

const folder = fileURLToPath(new URL('.', import.meta.url))
// Ship just the trade picker in the main app. Its catalogue comes from the
// running app so service IDs and links always reflect the current booking data.
await build({
  absWorkingDir: folder,
  entryPoints: ['catalogue.jsx'],
  outfile: '../public/assets/trade-picker.js',
  bundle: true,
  jsx: 'automatic',
  format: 'esm',
  target: 'es2022',
  minify: true,
  legalComments: 'eof',
  plugins: [{
    name: 'reuse-catalogue',
    setup(builder) {
      builder.onResolve({filter: /public\/catalogue\.js$/}, () => ({path:'/catalogue.js', external:true}))
    }
  }]
})
