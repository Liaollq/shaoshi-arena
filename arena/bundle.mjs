import {buildSync} from 'esbuild'
import {fileURLToPath} from 'node:url'
export function bundleClient(){
 return buildSync({
  absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),
  entryPoints:['client.js'],define:{ARENA:'true'},write:false,
  bundle:true,minify:true,loader:{'.glb':'binary'}
 }).outputFiles[0].contents
}
