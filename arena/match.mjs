import {roles,skill,MATCH_TIME} from './roles.mjs'
const clamp=x=>Math.max(-9.4,Math.min(9.4,x))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function aim(a,b){
 const d=distance(a,b)||1
 return [(b.x-a.x)/d,(b.z-a.z)/d]
}
function move(a,x,z,n){
 a.x=clamp(a.x+x*n)
 a.z=clamp(a.z+z*n)
}
export function newMatch(){
 const actors=roles.map((role,i)=>({
  i,side:i<3?0:1,x:(i%3-1)*4,z:i<3?6:-6,yaw:i<3?0:Math.PI,
  hp:role.hp,cd:[0,0,0,0,0],stun:0,slow:0,shield:0,mirror:0,inv:0,block:0,
  toxin:0,heal:0,damage:0,busy:0,run:false,hit:0
 }))
 return {actors,events:[],fx:[],zones:[],time:MATCH_TIME,winner:null}
}
function deal(g,a,b,n,reflectable=true){
 if(!a.hp||!b.hp||b.inv>0)return 0
 const reflect=reflectable&&b.mirror>0
 const blocked=b.block>0
 const loss=Math.min(b.hp,Math.round(n*(b.shield>0?.4:1)*(blocked?.3:1)*(reflect?.3:1)))
 b.hp-=loss;a.damage+=loss;b.hit=.15
 if(loss>0)g.fx.push({k:'hit',i:b.i,by:a.i,n:loss,x:b.x,z:b.z,blocked,mirror:reflect,ko:b.hp<=0})
 if(reflect){
  g.events.push({i:b.i,s:1,k:'ray',x:b.x,z:b.z,X:a.x,Z:a.z,r:1})
  deal(g,b,a,n*.55,false)
 }
 return loss
}
function restore(g,a,b,n){
 if(!b.hp)return
 const amount=Math.min(roles[b.i].hp-b.hp,n)
 if(amount>0){
  b.hp+=amount;a.heal+=amount
  g.fx.push({k:'heal',i:b.i,by:a.i,n:amount,x:b.x,z:b.z})
 }
}
const targeted=['wave','ray','frost','venom','line','rush','cloud']
function cast(g,a,s,targets,dx,dz){
 const [,cd,r,n,k]=skill(a.i,s)
 if(a.cd[s]>0||a.busy>0||a.stun>0||!a.hp)return false
 let t=targets[0]
 if(targeted.includes(k)){
  t=targets.find(b=>distance(a,b)<=r)
  if(!t)return false
 }
 const [ux,uz]=t?aim(a,t):[0,-1]
 if(t)a.yaw=Math.atan2(-ux,-uz)
 a.cd[s]=cd
 const event={i:a.i,s,k,x:a.x,z:a.z,X:t?.x??a.x,Z:t?.z??a.z,r}
 if(k==='block'){
  a.block=.6;a.busy=.08
  g.events.push(event)
  return true
 }
 a.busy=s===3?.16:.32
 if(k==='dash'||k==='blink'){
  if(!dx&&!dz){dx=-ux;dz=-uz}
  move(a,dx,dz,r);a.inv=k==='blink'?.75:.42
  event.X=a.x;event.Z=a.z
 }else if(k==='rush'){
  move(a,ux,uz,Math.max(0,distance(a,t)-1.35))
  const guarded=t.block>0
  if(deal(g,a,t,n)&&!guarded)t.stun=.7
 }else if(k==='cloud'){
  g.zones.push({x:t.x,z:t.z,i:a.i,life:5,tick:0})
 }else if(k==='heal'){
  for(const ally of g.actors)if(ally.side===a.side&&distance(a,ally)<=r)restore(g,a,ally,n)
 }else if(k==='north'){
  let absorbed=0
  for(const b of targets)if(distance(a,b)<=r)absorbed+=deal(g,a,b,n)
  for(const ally of g.actors)if(ally.side===a.side&&ally.hp&&distance(a,ally)<=r+1)restore(g,a,ally,55+Math.round(absorbed*.42))
 }else if(k==='burst'){
  for(const b of targets){
   if(distance(a,b)>r)continue
   const guarded=b.block>0
   if(deal(g,a,b,n)&&!guarded){
    const [x,z]=aim(a,b)
    move(b,x,z,3.2)
    if(!b.toxin)b.tick=1
    b.toxin=3;b.source=a.i
   }
  }
 }else if(k==='reflect')a.mirror=1.5
 else{
  if(k==='armor')a.shield=5
  if(k==='line'){event.X=a.x+ux*r;event.Z=a.z+uz*r}
  for(const b of targets){
   const d=distance(a,b)
   if(d>r||!a.hp)continue
   const [x,z]=aim(a,b)
   if(k==='wave'&&ux*x+uz*z<.05)continue
   if(k==='line'&&(ux*x+uz*z<0||Math.abs(ux*z-uz*x)*d>1.2))continue
   if(['frost','ray','venom'].includes(k)&&b!==t)continue
   const guarded=b.block>0
   const loss=deal(g,a,b,n)
   if(!loss)continue
   if(!guarded){
    if(k==='frost')b.slow=1.35
    if(k==='venom'){if(!b.toxin)b.tick=1;b.toxin=3;b.source=a.i}
    if(k==='blast')move(b,x,z,3.4)
    if(k==='ice'||k==='armor')b.stun=k==='ice'?1.5:1
    if(k==='pull'){move(b,x,z,Math.min(0,1.4-d));b.stun=.75}
   }
   if(k==='drain')restore(g,a,a,Math.round(loss*.55))
  }
 }
 g.events.push(event)
 return true
}
function bot(g,a,t){
 const d=distance(a,t),[x,z]=aim(a,t),r=skill(a.i,0)[2]
 const pace=d>r*.86?1:r>5&&d<4?-.75:0
 const use=[]
 const needHeal=g.actors.some(b=>b.hp&&b.side===a.side&&roles[b.i].hp-b.hp>60&&distance(a,b)<7)
 if(a.i===1?(needHeal||d<skill(a.i,2)[2]-.25):d<skill(a.i,2)[2]-.25)use.push(2)
 if(a.i===2?d<5.2:a.i===4?d<4.5:d<skill(a.i,1)[2])use.push(1)
 if(d<r)use.push(0)
 return {x:x*pace,z:z*pace,use}
}
export function advance(g,inputs,dt){
 if(g.winner!==null)return
 g.time=Math.max(0,g.time-dt)
 if(g.time>MATCH_TIME)return
 for(const z of g.zones){
  z.life-=dt;z.tick-=dt
  if(z.tick<=0){
   z.tick+=1
   const a=g.actors[z.i]
   for(const b of g.actors)if(a.side!==b.side&&distance(z,b)<3.2)deal(g,a,b,12)
  }
 }
 g.zones=g.zones.filter(z=>z.life>0)
 // Alternate initiative between the factions.
 const order=Math.floor(g.time*30)%2?[0,3,1,4,2,5]:[5,2,4,1,3,0]
 for(const i of order){
  const a=g.actors[i]
  if(!a.hp)continue
  a.run=false
  for(const key of ['stun','slow','inv','busy','mirror','shield','block','hit'])a[key]=Math.max(0,a[key]-dt)
  a.cd=a.cd.map(t=>Math.max(0,t-dt))
  if(a.toxin>0){
   a.tick-=dt;a.toxin=Math.max(0,a.toxin-dt)
   if(a.tick<=.001){a.tick+=1;deal(g,g.actors[a.source],a,4)}
  }
  if(a.stun||!a.hp)continue
  const targets=g.actors.filter(b=>b.hp&&a.side!==b.side).sort((b,c)=>distance(a,b)-distance(a,c))
  if(!targets.length)break
  const player=inputs[i]||null
  const cmd=player||bot(g,a,targets[0])
  const {x,z,use}=cmd
  if(x||z){
   a.run=true
   if(!a.busy)a.yaw=Math.atan2(-x,-z)
   move(a,x,z,dt*(player?5.75:3.55)*(a.slow?.5:1))
  }
  if(!a.busy){
   let ordered=targets
   if(player&&Number.isInteger(player.target)&&player.target>=0){
    const preferred=g.actors[player.target]
    if(preferred&&targets.includes(preferred))ordered=[preferred,...targets.filter(b=>b!==preferred)]
   }
   for(const s of use)if(cast(g,a,s,ordered,x,z))break
  }
  for(const b of g.actors)if(a!==b&&b.hp){
   const d=distance(a,b)
   if(d<1.18){
    const [u,v]=d?aim(b,a):[1,0]
    move(a,u,v,(1.18-d)*.5)
   }
  }
 }
 const health=[0,0]
 for(const a of g.actors)health[a.side]+=a.hp
 if(!g.time||!health[0]||!health[1])g.winner=health[0]===health[1]?2:health[0]>health[1]?0:1
}
