import http from 'node:http'
import {randomInt} from 'node:crypto'
import {spawn} from 'node:child_process'
import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'
import {WebSocketServer} from 'ws'
import {advance,newMatch} from './match.mjs'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
const cloud=typeof CLOUD_BUILD!=='undefined'
const js=cloud?readFileSync(root+'app.js'):(await import('./bundle.mjs')).bundleClient()
const assets={
 '/':['text/html; charset=utf-8',readFileSync(root+'index.html')],
 '/app.js':['text/javascript',js],
 '/title.ttf':['font/ttf',readFileSync(root+'title.ttf')],
 '/OFL.txt':['text/plain',readFileSync(root+(cloud?'OFL.txt':'../ink/OFL.txt'))]
}
const port=Number(process.env.PORT||8787)
const ips=Object.values(networkInterfaces()).flat().filter(a=>a.family==='IPv4'&&!a.internal).map(a=>a.address)
const server=http.createServer((req,res)=>{
 const url=new URL('http://localhost'+req.url)
 if(url.pathname==='/lan'){
  res.setHeader('Content-Type','application/json')
  const local=req.socket.remoteAddress==='127.0.0.1'&&/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host)&&!req.headers['x-forwarded-for']&&!req.headers['cf-ray']
  return res.end(JSON.stringify(!cloud&&local?ips:[]))
 }
 const asset=assets[url.pathname]
 if(!asset){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':asset[0],'Cache-Control':'no-cache'})
 res.end(asset[1])
})
const wss=new WebSocketServer({server,maxPayload:1024,path:'/play'})
// 统一大厅：只有一个共享战场，空位由电脑补齐，玩家可随时接管在世的电脑侠客。
const arena={slots:Array(6).fill(null),game:null}
function send(ws,data){
 if(ws.readyState===1&&ws.bufferedAmount<150000)ws.send(JSON.stringify(data))
}
function seatNames(){return arena.slots.map(p=>p?.nick||'')}
function roster(){
 const seats=seatNames(),active=!!(arena.game&&arena.game.winner===null)
 for(const ws of wss.clients)send(ws,{type:'roster',seats,active})
}
function clear(ws){ws.cmd={x:0,z:0,use:[]};ws.last=Date.now();ws.buffer=[]}
function startGame(){
 arena.game=newMatch()
 for(const p of arena.slots)if(p)clear(p)
 const seats=seatNames()
 for(const p of arena.slots)if(p)send(p,{type:'start',seats})
 roster()
}
function leave(ws){
 if(ws.i===undefined)return
 if(arena.slots[ws.i]===ws)arena.slots[ws.i]=null
 ws.i=undefined
 if(arena.slots.every(p=>!p))arena.game=null
 roster()
}
function handle(ws,m){
 if(m.type==='ping')return send(ws,{type:'pong',t:m.t})
 const error=text=>send(ws,{type:'error',text})
 if(m.type==='join'){
  if(ws.i!==undefined)return error('你已经在战场中')
  const slot=Number.isInteger(m.i)&&m.i>=0&&m.i<6?m.i:-1
  if(slot<0)return error('请选择侠客')
  if(arena.slots[slot])return error('该侠客已有玩家，请选择其他侠客')
  const g=arena.game,live=!!(g&&g.winner===null)
  if(live&&g.actors[slot].hp<=0)return error('该侠客本局已倒下，请选择其他侠客或等待下一局')
  ws.nick=(typeof m.nick==='string'?m.nick.trim():'').replace(/[^\p{L}\p{N}_-]/gu,'').slice(0,8)||'侠客'+randomInt(100,999)
  ws.i=slot;arena.slots[slot]=ws;clear(ws)
  if(!live){
   send(ws,{type:'joined',i:slot,seats:seatNames(),mid:false})
   startGame()
  }else{
   send(ws,{type:'joined',i:slot,seats:seatNames(),mid:true})
   roster()
  }
  return
 }
 if(m.type==='leave'){leave(ws);send(ws,{type:'left'});return}
 if(m.type==='restart'){
  if(ws.i===undefined)return error('请先参战')
  if(arena.game&&arena.game.winner===null)return
  startGame();return
 }
 if(ws.i===undefined)return
 if(m.type==='input'&&arena.game&&arena.game.winner===null&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Array.isArray(m.use)){
  const d=Math.max(1,Math.hypot(m.x,m.z))
  const use=m.use.filter(v=>Number.isInteger(v)&&v>=0&&v<=4).slice(0,5)
  // Keep short taps through the next simulation step.
  ws.buffer=[...new Set([...use,...ws.buffer])]
  ws.cmd={x:m.x/d,z:m.z/d,use}
  ws.last=Date.now()
 }
}
wss.on('connection',ws=>{
 ws.on('error',()=>ws.terminate())
 ws.live=true
 ws.on('pong',()=>ws.live=true)
 ws.on('close',()=>leave(ws))
 ws.on('message',raw=>{
  let m
  try{m=JSON.parse(raw)}catch{return}
  if(m&&typeof m.type==='string')handle(ws,m)
 })
 send(ws,{type:'roster',seats:seatNames(),active:!!(arena.game&&arena.game.winner===null)})
})
setInterval(()=>{
 for(const ws of wss.clients){
  if(!ws.live)ws.terminate()
  else{ws.live=false;ws.ping()}
 }
},15000)
setInterval(()=>{
 const g=arena.game
 if(!g||g.winner!==null)return
 advance(g,arena.slots.map(p=>{
  if(!p)return null
  if(Date.now()-p.last>600)clear(p)
  const input={...p.cmd,use:p.buffer.length?p.buffer:p.cmd.use}
  p.buffer=[]
  return input
 }),1/30)
 for(const p of arena.slots)if(p)send(p,{type:'tick',g})
 g.events=[];g.fx=[]
},1000/30)
const host=process.env.HOST||'0.0.0.0'
server.listen(port,host,()=>{
 for(const address of ['127.0.0.1',...ips])console.log(`http://${address}:${port}`)
 if(process.argv.includes('--open'))spawn('explorer.exe',[`http://127.0.0.1:${port}/`])
})
