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
const rooms=new Map()
function send(ws,data){
 if(ws.readyState===1&&ws.bufferedAmount<150000)ws.send(JSON.stringify(data))
}
function roster(room){
 const seats=room.slots.map(ws=>ws?.nick||'')
 for(const ws of room.slots)if(ws)send(ws,{type:'room',seats,code:room.code,me:ws.i,host:room.host.i})
}
function leave(ws){
 const room=ws.room
 if(!room)return
 room.slots[ws.i]=null;ws.room=null
 if(room.host===ws)room.host=room.slots.find(Boolean)
 if(!room.host)rooms.delete(room.code)
 else roster(room)
}
function clear(ws){ws.cmd={x:0,z:0,use:[]};ws.last=Date.now();ws.buffer=[]}
function handle(ws,m){
 if(m.type==='ping')return send(ws,{type:'pong',t:m.t})
 const error=text=>send(ws,{type:'error',text})
 let room=ws.room
 const slot=Number.isInteger(m.i)&&m.i>=0&&m.i<6?m.i:0
 if(!room){
  if(m.type==='create'){
   if(rooms.size>=150)return error('房间已满')
   let code
   do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
   room={code,slots:Array(6).fill(null),host:ws,game:null}
   rooms.set(code,room)
  }else if(m.type==='join'){
   room=rooms.get(m.code)
   if(!room)return error('未找到房间，请检查房间号')
   if(room.game)return error('本局已开始，请等候下一局')
   if(room.slots.every(Boolean))return error('六位侠客均已入席')
  }else return
  ws.nick=(typeof m.nick==='string'?m.nick.trim():'').replace(/[^\p{L}\p{N}_-]/gu,'').slice(0,8)||'侠客'+randomInt(100,999)
  ws.i=room.slots[slot]?room.slots.indexOf(null):slot
  ws.room=room;room.slots[ws.i]=ws;roster(room)
  return
 }
 if(m.type==='leave'){leave(ws);send(ws,{type:'left'});return}
 if(m.type==='pick'&&!room.game){
  if(room.slots[slot])return error('该侠客已被选择')
  room.slots[ws.i]=null;ws.i=slot;room.slots[slot]=ws;roster(room)
 }
 if(m.type==='start'&&ws===room.host&&!room.game){
  room.game=newMatch()
  for(const p of room.slots)if(p){clear(p);send(p,{type:'start'})}
 }
 if(m.type==='lobby'&&room.game?.winner!=null&&ws===room.host){
  room.game=null
  for(const p of room.slots)if(p)send(p,{type:'lobby'})
  roster(room)
 }
 if(m.type==='input'&&room.game&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Array.isArray(m.use)){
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
})
setInterval(()=>{
 for(const ws of wss.clients){
  if(!ws.live)ws.terminate()
  else{ws.live=false;ws.ping()}
 }
},15000)
setInterval(()=>{
 for(const room of rooms.values()){
  const g=room.game
  if(!g||g.winner!==null)continue
  advance(g,room.slots.map(p=>{
   if(!p)return null
   if(Date.now()-p.last>600)clear(p)
   const input={...p.cmd,use:p.buffer.length?p.buffer:p.cmd.use}
   p.buffer=[]
   return input
  }),1/30)
  for(const p of room.slots)if(p)send(p,{type:'tick',g})
  g.events=[];g.fx=[]
 }
},1000/30)
const host=process.env.HOST||'0.0.0.0'
server.listen(port,host,()=>{
 for(const address of ['127.0.0.1',...ips])console.log(`http://${address}:${port}`)
 if(process.argv.includes('--open'))spawn('explorer.exe',[`http://127.0.0.1:${port}/`])
})
