import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import WebSocket from 'ws'
import {newMatch,advance} from './match.mjs'

const game=newMatch(),skills=new Set()
for(let i=0;i<3800&&game.winner===null;i++){
 advance(game,[],1/30)
 for(const event of game.events)skills.add(`${event.i}:${event.s}`)
 game.events=[];game.fx=[]
}
assert.notEqual(game.winner,null)
assert.equal(skills.size,18)
console.log('Bot match: all 18 arts used and match settled')

const clients=[]
async function until(predicate){
 for(let n=0;n<400;n++){
  if(predicate())return
  await delay(30)
 }
 assert.fail(`Timeout: ${predicate}`)
}
try{
 for(let i=0;i<3;i++){
  const socket=new WebSocket(`ws://127.0.0.1:${process.env.PORT||8787}/play`)
  const client={socket,send:m=>socket.send(JSON.stringify(m)),errors:[]}
  clients.push(client)
  socket.on('message',data=>{
   const msg=JSON.parse(data)
   if(msg.type==='error')client.errors.push(msg.text)
   client[msg.type]=msg
  })
  await once(socket,'open')
 }
 const [a,b,c]=clients
 // 第一名玩家参战后直接开局，无需创建房间
 a.send({type:'join',i:1,nick:'p0'})
 await until(()=>a.joined&&a.start&&a.tick?.g.time<123)
 assert.equal(a.joined.mid,false)
 // 对局进行中，其他玩家可以随时接管尚未倒下的电脑侠客
 b.send({type:'join',i:4,nick:'p1'})
 await until(()=>b.joined&&b.tick)
 assert.equal(b.joined.mid,true)
 await until(()=>a.roster?.seats[4]==='p1')
 // 已被占用的侠客不能重复选择
 c.send({type:'join',i:1,nick:'p2'})
 await until(()=>c.errors.length>0)
 assert.equal(c.seats?.[1],undefined)
 // 两名真人客户端同步移动
 await until(()=>a.tick?.g.time<120&&b.tick?.g.time<120)
 const z0=b.tick.g.actors[1].z
 a.send({type:'input',x:0,z:-1,use:[]})
 await until(()=>b.tick.g.actors[1].z<z0-1)
 assert.deepEqual(a.tick.g.actors.map(v=>v.hp),b.tick.g.actors.map(v=>v.hp))
 // 退出后座位释放，电脑接管该侠客
 a.send({type:'leave'})
 await until(()=>a.left)
 await until(()=>b.roster?.seats[1]==='')
 const zLeave=b.tick.g.actors[1].z
 await until(()=>Math.abs(b.tick.g.actors[1].z-zLeave)>.2)
 console.log('Shared arena: instant start, mid-game takeover, seat exclusion, sync, leave and bot takeover passed')
}finally{
 for(const c of clients)c.socket.close()
}
