import http from 'node:http'
import {randomInt} from 'node:crypto'
import {spawn} from 'node:child_process'
import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'
import {WebSocketServer} from 'ws'
import {advance,newMatch} from './match.mjs'
import {MATCH_TIME,COUNTDOWN} from './roles.mjs'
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
// 统一共享战场：开局前有准备倒计时，玩家进入后自动平衡双方并分配侠客；空位由电脑补齐。
const arena={slots:Array(6).fill(null),game:null,phase:'idle',countdown:0,lastCount:0,ready:Array(6).fill(false)}
function send(ws,data){
 if(ws.readyState===1&&ws.bufferedAmount<150000)ws.send(JSON.stringify(data))
}
function seatNames(){return arena.slots.map(p=>p?.nick||'')}
function sideCounts(){
 const counts=[0,0]
 for(let i=0;i<6;i++)if(arena.slots[i])counts[i<3?0:1]++
 return counts
}
function autoSeat(pref){
 const live=arena.phase==='playing'
 const counts=sideCounts(),prefSide=pref<3?0:1,mirror=pref<3?pref+3:pref-3
 const available=i=>!arena.slots[i]&&(!live||arena.game.actors[i].hp>0)
 if(available(pref)&&counts[prefSide]<=counts[1-prefSide])return pref
 if(available(mirror)&&counts[1-prefSide]<=counts[prefSide])return mirror
 const free=[0,1,2,3,4,5].filter(available).sort((a,b)=>{
  const ca=counts[a<3?0:1],cb=counts[b<3?0:1]
  if(ca!==cb)return ca-cb
  const da=Math.abs(a%3-pref%3),db=Math.abs(b%3-pref%3)
  return da-db||a-b
 })
 return free[0]??-1
}
function roster(){
 const seats=seatNames()
 const payload={type:'roster',seats,ready:arena.ready,active:arena.phase==='playing',phase:arena.phase,countdown:Math.max(0,Math.ceil(arena.countdown))}
 for(const ws of wss.clients)send(ws,payload)
}
function clear(ws){ws.cmd={x:0,z:0,use:[],target:ws.target??-1};ws.last=Date.now();ws.buffer=[]}
function allReady(){
 const seated=arena.slots.filter(Boolean)
 return seated.length>0&&arena.slots.every((p,i)=>!p||arena.ready[i])
}
function beginPrepare(){
 arena.game=newMatch()
 arena.phase='preparing';arena.countdown=0;arena.lastCount=0;arena.ready.fill(false)
 for(const p of arena.slots)if(p){clear(p);p.target=-1}
 const seats=seatNames()
 for(const p of arena.slots)if(p)send(p,{type:'start',seats,prepare:true,countdown:0})
 roster()
}
function beginCountdown(){
 if(!arena.game)arena.game=newMatch()
 arena.phase='countdown';arena.countdown=COUNTDOWN;arena.lastCount=COUNTDOWN
 for(const p of arena.slots)if(p){clear(p);p.target=-1}
 const seats=seatNames()
 for(const p of arena.slots)if(p)send(p,{type:'start',seats,prepare:false,countdown:COUNTDOWN})
 roster()
}
function leave(ws){
 if(ws.i===undefined)return
 if(arena.slots[ws.i]===ws)arena.slots[ws.i]=null
 if(ws.i!==undefined)arena.ready[ws.i]=false
 ws.i=undefined
 if(arena.slots.every(p=>!p)){arena.game=null;arena.phase='idle';arena.countdown=0;arena.ready.fill(false)}
 roster()
 if(arena.phase==='preparing'&&allReady())beginCountdown()
}
function handle(ws,m){
 if(m.type==='ping')return send(ws,{type:'pong',t:m.t})
 const error=text=>send(ws,{type:'error',text})
 if(m.type==='join'){
  if(ws.i!==undefined)return error('你已经在战场中')
  if(arena.slots.every(Boolean))return error('六位侠客均有玩家')
  const pref=Number.isInteger(m.i)&&m.i>=0&&m.i<6?m.i:0
  const live=arena.phase==='playing'
  const seat=autoSeat(pref)
  if(seat<0)return error(live?'当前没有可接管的电脑侠客，请等待下一局':'当前没有可用的侠客')
  ws.nick=(typeof m.nick==='string'?m.nick.trim():'').replace(/[^\p{L}\p{N}_-]/gu,'').slice(0,8)||'侠客'+randomInt(100,999)
  ws.i=seat;arena.slots[seat]=ws;clear(ws)
  const seats=seatNames()
  if(live){
   send(ws,{type:'joined',i:seat,seats,mid:true})
   roster()
  }else if(arena.phase==='countdown'){
   arena.ready[seat]=true
   send(ws,{type:'joined',i:seat,seats,mid:false})
   send(ws,{type:'start',seats,prepare:false,countdown:Math.max(1,Math.ceil(arena.countdown))})
   send(ws,{type:'tick',g:arena.game})
   roster()
  }else if(arena.phase==='preparing'){
   arena.ready[seat]=false
   send(ws,{type:'joined',i:seat,seats,mid:false})
   send(ws,{type:'start',seats,prepare:true,countdown:0})
   roster()
  }else{
   send(ws,{type:'joined',i:seat,seats,mid:false})
   beginPrepare()
  }
  return
 }
 if(m.type==='leave'){leave(ws);send(ws,{type:'left'});return}
 if(m.type==='ready'){
  if(ws.i===undefined)return error('请先参战')
  if(arena.phase!=='preparing')return
  arena.ready[ws.i]=true
  send(ws,{type:'ready',ok:true})
  roster()
  if(allReady())beginCountdown()
  return
 }
 if(m.type==='restart'){
  if(ws.i===undefined)return error('请先参战')
  if(arena.phase!=='ended')return
  beginPrepare();return
 }
 if(ws.i===undefined)return
 if(m.type==='input'&&arena.phase==='playing'&&arena.game&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Array.isArray(m.use)){
  const d=Math.max(1,Math.hypot(m.x,m.z))
  const use=m.use.filter(v=>Number.isInteger(v)&&v>=0&&v<=4).slice(0,5)
  // Keep short taps through the next simulation step.
  ws.buffer=[...new Set([...use,...ws.buffer])]
  ws.target=Number.isInteger(m.target)&&m.target>=0&&m.target<6?m.target:-1
  ws.cmd={x:m.x/d,z:m.z/d,use,target:ws.target}
  ws.last=Date.now()
 }
}
wss.on('connection',ws=>{
 ws.on('error',()=>ws.terminate())
 ws.target=-1
 ws.live=true
 ws.on('pong',()=>ws.live=true)
 ws.on('close',()=>leave(ws))
 ws.on('message',raw=>{
  let m
  try{m=JSON.parse(raw)}catch{return}
  if(m&&typeof m.type==='string')handle(ws,m)
 })
 send(ws,{type:'roster',seats:seatNames(),ready:arena.ready,active:arena.phase==='playing',phase:arena.phase,countdown:Math.max(0,Math.ceil(arena.countdown))})
})
setInterval(()=>{
 for(const ws of wss.clients){
  if(!ws.live)ws.terminate()
  else{ws.live=false;ws.ping()}
 }
},15000)
let lastTick=Date.now()
setInterval(()=>{
 const now=Date.now(),dt=Math.min(.05,(now-lastTick)/1000);lastTick=now
 if(arena.phase==='countdown'){
  arena.countdown-=dt
  const left=Math.max(0,Math.ceil(arena.countdown))
  if(left!==arena.lastCount){
   arena.lastCount=left
   for(const ws of wss.clients)send(ws,{type:'countdown',n:left})
  }
  if(arena.countdown<=0){
   arena.phase='playing'
   if(arena.game)arena.game.time=MATCH_TIME
   const seats=seatNames()
   for(const p of arena.slots)if(p)send(p,{type:'go',seats})
   roster()
  }
  return
 }
 if(arena.phase!=='playing')return
 const g=arena.game
 if(!g)return
 if(g.winner!==null){arena.phase='ended';roster();return}
 advance(g,arena.slots.map(p=>{
  if(!p)return null
  if(Date.now()-p.last>600)clear(p)
  const input={...p.cmd,use:p.buffer.length?p.buffer:p.cmd.use}
  p.buffer=[]
  return input
 }),dt)
 for(const p of arena.slots)if(p)send(p,{type:'tick',g})
 g.events=[];g.fx=[]
 if(g.winner!==null){arena.phase='ended';roster()}
},1000/30)
const host=process.env.HOST||'0.0.0.0'
server.listen(port,host,()=>{
 for(const address of ['127.0.0.1',...ips])console.log(`http://${address}:${port}`)
 if(process.argv.includes('--open'))spawn('explorer.exe',[`http://127.0.0.1:${port}/`])
})
