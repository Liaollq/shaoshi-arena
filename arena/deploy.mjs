import {bundleClient} from './bundle.mjs'
import {buildSync} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {mkdirSync,copyFileSync,writeFileSync,readFileSync} from 'node:fs'

const root=fileURLToPath(new URL('.',import.meta.url))
const out=root+'render/'
mkdirSync(out,{recursive:true})
for(const file of ['index.html','title.ttf'])copyFileSync(root+file,out+file)
copyFileSync(root+'../render.yaml',out+'render.yaml')
copyFileSync(root+'../ink/OFL.txt',out+'OFL.txt')
const license=readFileSync(root+'../node_modules/three/LICENSE','utf8')
writeFileSync(out+'app.js',`/*! ${license} */\n`)
writeFileSync(out+'app.js',bundleClient(),{flag:'a'})
buildSync({
 absWorkingDir:root,entryPoints:['server.mjs'],platform:'node',format:'esm',
 define:{CLOUD_BUILD:'true'},external:['ws','./bundle.mjs'],bundle:true,
 minifySyntax:true,outfile:out+'server.mjs'
})
const ws=JSON.parse(readFileSync(root+'../node_modules/ws/package.json')).version
writeFileSync(out+'package.json',JSON.stringify({
 name:'shaoshi-arena',private:true,engines:{node:'>=20'},
 scripts:{start:'node server.mjs'},dependencies:{ws}
},null,2))
