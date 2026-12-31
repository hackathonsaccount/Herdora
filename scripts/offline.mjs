import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>readFileSync(path,'utf8')
const {outputFiles}=await build({
  entryPoints:['scripts/offline.tsx'],bundle:true,format:'iife',platform:'browser',
  minify:true,target:'es2022',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},
  outfile:'offline.js',write:false,legalComments:'inline'
})
const get=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text
const html=read('scripts/offline.html')
  .replace('V14_CAPTIONS',()=>read('public/HERDORA-V14-Devpost.vtt'))
  .replace('/* V14_CSS */',()=>get('.css'))
  .replace('/* V14_JS */',()=>get('.js').replace(/<\/script/gi,'<\\/script'))
writeFileSync('START-HERE.html',html)
