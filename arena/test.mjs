import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import WebSocket from 'ws'
import {newMatch,advance} from './match.mjs'

const game=newMatch(),skills=new Set()
for(let i=0;i<3800&&game.winner===null;i++){
 advance(game,[],1/30)
 for(const event of game.events)skills.add(`${event.i}:${event.s}`)
 game.events=[]
}
assert.notEqual(game.winner,null)
assert.equal(skills.size,18)
console.log('Bot match: all 18 arts used and match settled')

const clients=[]
async function until(predicate){
 for(let n=0;n<300;n++){
  if(predicate())return
  await delay(30)
 }
 assert.fail(`Timeout: ${predicate}`)
}
try{
 for(let i=0;i<7;i++){
  const socket=new WebSocket(`ws://127.0.0.1:${process.env.PORT||8787}/play`)
  const client={socket,send:m=>socket.send(JSON.stringify(m))}
  clients.push(client)
  socket.on('message',data=>{
   const msg=JSON.parse(data)
   client[msg.type]=msg
  })
  await once(socket,'open')
 }
 const [a,b]=clients
 a.send({type:'create',i:0,nick:'p0'})
 await until(()=>a.room)
 for(let i=1;i<7;i++){
  clients[i].send({type:'join',code:a.room.code,i:i%6,nick:'p'+i})
  await until(()=>clients[i].room||clients[i].error)
 }
 assert(clients[6].error)
 assert.equal(a.room.seats.filter(Boolean).length,6)
 b.send({type:'pick',i:0})
 await until(()=>b.error)
 assert.equal(b.room.me,1)
 a.send({type:'start'})
 await until(()=>clients.slice(0,6).every(c=>c.start&&c.tick?.g.time<120))
 a.send({type:'input',x:0,z:-1,use:[]})
 await until(()=>a.tick.g.actors[0].z<5&&b.tick.g.actors[0].z<5)
 a.socket.close()
 await until(()=>b.room.host===1&&!b.room.seats[0])
 await until(()=>b.tick.g.actors[0].z<1)
 console.log('6 clients: seat exclusion, full room, sync, host transfer, bot takeover passed')
}finally{
 for(const c of clients)c.socket.close()
}
