import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {once} from 'node:events'
import WebSocket from 'ws'
import {newMatch,advance} from './match.mjs'
import {MATCH_TIME} from './roles.mjs'

const game=newMatch(),skills=new Set()
for(let i=0;i<8000&&game.winner===null;i++){
 advance(game,[],1/30)
 for(const event of game.events)skills.add(`${event.i}:${event.s}`)
 game.events=[];game.fx=[]
}
assert.notEqual(game.winner,null)
assert.equal(skills.size,18)
console.log('Bot match: all 18 arts used and match settled')

const clients=[]
async function until(predicate){
 for(let n=0;n<900;n++){
  if(predicate())return
  await delay(30)
 }
 assert.fail(`Timeout: ${predicate}`)
}
try{
 for(let i=0;i<4;i++){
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
 const [a,b,c,d]=clients
 // 开局前进入的玩家自动分配并平衡队伍
 a.send({type:'join',i:1,nick:'p0'})
 await until(()=>a.joined&&a.roster?.phase==='preparing')
 assert.equal(a.joined.i,1)
 assert.equal(a.start,undefined)
 b.send({type:'join',i:1,nick:'p1'})
 await until(()=>b.joined&&b.roster?.seats.filter(Boolean).length===2)
 assert.equal(b.joined.i,4)
 c.send({type:'join',i:1,nick:'p2'})
 await until(()=>c.joined&&a.roster?.seats.filter(Boolean).length===3)
 assert.equal(c.joined.i,0)
 assert.deepEqual([a.roster.seats[0],a.roster.seats[1],a.roster.seats[4]],['p2','p0','p1'])
 assert.equal(a.roster.ready.filter(Boolean).length,0)
 // 已在战场中的连接不能重复加入
 c.send({type:'join',i:5,nick:'again'})
 await until(()=>c.errors.length>0)
 // 人在选角界面点击准备：全部真人准备后才开始倒计时（未入席电脑无需准备）
 a.send({type:'ready'})
 b.send({type:'ready'})
 await until(()=>a.ready?.ok&&b.ready?.ok)
 await delay(120)
 assert.equal(a.start,undefined)
 assert.equal(a.roster.phase,'preparing')
 c.send({type:'ready'})
 await until(()=>a.start?.countdown>0)
 // 等待集结倒计时结束并自动开战
 await until(()=>a.tick?.g.time<MATCH_TIME-.5&&b.tick?.g.time<MATCH_TIME-.5)
 assert.equal(a.go.seats.length,6)
 // 两名真人客户端同步移动
 const z0=b.tick.g.actors[1].z
 a.send({type:'input',x:0,z:-1,use:[]})
 await until(()=>b.tick.g.actors[1].z<z0-1)
 assert.deepEqual(a.tick.g.actors.map(v=>v.hp),b.tick.g.actors.map(v=>v.hp))
 // 对局进行中仍可接管电脑侠客
 d.send({type:'join',i:5,nick:'p3'})
 await until(()=>d.joined&&d.tick)
 assert.equal(d.joined.mid,true)
 assert.equal(d.joined.i,5)
 // 退出后座位释放，电脑接管该侠客
 a.send({type:'leave'})
 await until(()=>a.left&&b.roster?.seats[1]==='')
 const zLeave=b.tick.g.actors[1].z
 await until(()=>Math.abs(b.tick.g.actors[1].z-zLeave)>.2)
 console.log('Shared arena: ready gate, countdown, auto team balance, mid-game takeover, sync, leave and bot takeover passed')
}finally{
 for(const c of clients)c.socket.close()
}
