import * as T from 'three'
import {scene,cam,draw,$,V,mesh,glow,group,maples,pi} from '../ink/world'
import {actor} from '../ink/actor'
import {roles,teams,skill,MATCH_TIME} from './roles.mjs'

const colors=['#7fe1ff','#ff8971']
const glyphs=[
 'M30 4 14 25h10L15 43l14-7-4 17 19-26H33L44 9l-15 9z',
 'M30 5v50M9 18l42 24M9 42l42-24M23 11l7 7 7-7M23 49l7-7 7 7M10 27l9-4-1-9M42 46l-1-9 9-4M10 33l9 4-1 9M42 14l-1 9 9 4',
 'M30 3l4 22 18 5-18 4-4 23-4-23-18-4 18-5zM12 12l9 7m18 22 9 7M12 48l9-7m18-22 9-7',
 'M12 35C3 12 39 2 42 25 44 41 22 38 30 23M48 25c9 23-27 33-30 10-2-16 20-13 12 2M7 31l6 7 4-8M53 29l-6-7-4 8',
 'M30 6 49 14l-3 22-16 17-16-17-3-22zM30 14l9 13-9 17-9-17zM30 15v28',
 'M30 37C10 20 30 5 30 5s20 15 0 32C23 13 7 19 7 19s0 23 23 18C37 13 53 19 53 19s0 23-23 18M10 37q9 17 20 0 11 17 20 0M30 37v16'
]
const fighters=roles.map((role,id)=>actor('hero',{id,robe:role.robe,trim:parseInt(role.color.slice(1),16)}))
let ws,seats=Array(6).fill(''),readyFlags=Array(6).fill(false),active=false,arenaPhase='idle',countdown=0,me=-1,pick=0,locked=-1,phase='home',game=null,clock=0,last=0,timer,ready=false,muted=false,audio,toastTimer,ping=0,fps=60,frameCount=0,fpsAt=0,hitStop=0,shake=0,comboCount=0,comboTimer=0,snapNext=false
const keys=new Set(),held=new Set(),touch={x:0,z:0},dialog=$('dialog'),pred={x:0,z:0,ready:false},floaters=[],clickTarget={x:0,z:0,active:false}
const send=data=>{if(ws?.readyState===1)ws.send(JSON.stringify(data));else toast('正在连接服务器')}
function toast(text){
 $('#toast').textContent=text;$('#toast').hidden=false
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,2400)
}
function note(freq=390){
 if(!window.AudioContext||muted)return
 audio??=new AudioContext()
 const osc=audio.createOscillator(),gain=audio.createGain()
 osc.frequency.value=freq;osc.frequency.exponentialRampToValueAtTime(freq*.24,audio.currentTime+.26)
 gain.gain.value=.086;gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.31)
 osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.35)
}
function clearCombatUI(){
 for(const f of floaters)f.el.remove()
 floaters.length=0
 $('#feed').innerHTML=''
 comboCount=0;comboTimer=0;hitStop=0;shake=0
 $('#combo').style.opacity='0'
}
function floatText(x,z,text,cls='',y0=1.82){
 const el=document.createElement('div')
 el.className='float '+cls;el.textContent=text
 $('#field').append(el)
 floaters.push({el,x,z,y0,rise:0,life:.86,max:.86})
}
function addFeed(text,mine){
 const el=document.createElement('div')
 el.className='feed-item'+(mine?' mine':'');el.textContent=text
 $('#feed').append(el)
 setTimeout(()=>{el.style.transition='opacity .35s';el.style.opacity='0';setTimeout(()=>el.remove(),380)},3200)
}
function handleFx(list){
 if(!list?.length)return
 for(const f of list){
  if(f.k==='hit'){
   const mine=f.by===pick||f.i===pick
   const cls=f.blocked?'block':f.n>=40?'big':f.n<=7?'small':''
   floatText(f.x,f.z,f.blocked?`格挡 -${f.n}`:String(f.n),cls,1.82)
   if(f.blocked)floatText(f.x,f.z,'招架','block',2.24)
   if(f.mirror)floatText(f.x,f.z,'斗转星移','block',2.24)
   if(mine){
    hitStop=Math.max(hitStop,f.n>=35?.07:.04)
    shake=Math.max(shake,f.blocked?.06:Math.min(.3,.07+f.n*.0035))
    note(f.blocked?760:f.n>=35?185:430)
   }
   if(f.ko){
    addFeed(`${roles[f.by].name} 击败了 ${roles[f.i].name}`,f.by===pick||f.i===pick)
    note(f.by===pick?660:220)
   }
   if(f.by===pick&&!f.blocked&&f.n>=12){
    comboCount++;comboTimer=1.35
   }
  }else if(f.k==='heal'){
   floatText(f.x,f.z,`+${f.n}`,'heal',1.86)
  }
 }
}
function updateFloaters(dt){
 for(let i=floaters.length-1;i>=0;i--){
  const f=floaters[i]
  f.life-=dt;f.rise+=dt*.72
  if(f.life<=0){f.el.remove();floaters.splice(i,1);continue}
  const v=new V(f.x,f.y0+f.rise,f.z).project(cam)
  f.el.style.left=Math.min(96,Math.max(4,50+v.x*50))+'%'
  f.el.style.top=Math.min(94,Math.max(8,50-v.y*50))+'%'
  const p=f.life/f.max
  f.el.style.opacity=Math.min(1,p*2.8)
  f.el.style.transform=`translate(-50%,-50%) scale(${p>.82?1+(p-.82)*3:1})`
 }
}
const slots=roles.map((role,i)=>{
 const btn=document.createElement('button')
 btn.className='slot';btn.innerHTML=`<svg viewBox="0 0 60 60" style="color:${role.color}" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round"><circle cx="30" cy="30" r="28" opacity=".33"/><path d="${glyphs[i]}"/></svg><strong>${role.name}<em>${role.job}</em></strong><label></label>`
 btn.onclick=()=>{
  if(me>=0||i===pick)return
  note(320+i*49);pick=i;lobby()
 }
 $(i<3?'#left':'#right').append(btn);return btn
})
function lobby(){
 $('main').hidden=false;$('#field').hidden=$('#result').hidden=true
 $('#leave').hidden=true
 const count=seats.filter(Boolean).length,myReady=me>=0&&!!readyFlags[me]
 const status=arenaPhase==='playing'?'对战中':arenaPhase==='countdown'?`${countdown} 秒后开局`:arenaPhase==='preparing'?(me>=0?(myReady?'你已准备':'等待你准备'):'等待玩家准备'):'等待参战'
 $('#status').textContent=!ready?'正在连接':`共享战场　${count}/6　·　${status}`
 $('#status').style.setProperty('--online',ready?'#70ebbb':'#ee7559')
 $('#join').disabled=!ready||(me>=0&&myReady)
 $('#join').textContent=me>=0?(myReady?'已准备 · 等待其他玩家':'准 备'):'直接参战'
 slots.forEach((btn,i)=>{
  btn.classList.toggle('selected',i===pick)
  btn.setAttribute('aria-pressed',i===pick)
  btn.querySelector('label').textContent=seats[i]?(i===me?'我 · '+seats[i]:'玩家：'+seats[i])+(readyFlags[i]?' ✓':''):(i===pick&&me<0?'首选 · 电脑':'电脑')
 })
 $('#arts').innerHTML=roles[pick].skills.map(([name,cd,,,,desc],i)=>`<div><b><kbd>${'JKL'[i]}</kbd>${name}</b>　<small style="letter-spacing:0">${cd}s</small><p>${desc}</p></div>`).join('')
 $('#tip').textContent=me>=0
  ?(myReady?'已准备，所有真人玩家准备后自动开始 3 秒倒计时':'点击「准备」；电脑角色无需准备，所有真人玩家准备后自动开战')
  :`当前 ${count} 位玩家　·　自动平衡双方人数、优先分配所选侠客，空位由电脑补齐`
 fighters.forEach((a,i)=>{
  a.root.visible=a.shadow.visible=i===pick
  a.root.rotation.x=0;a.action='';a.run=a.hit=0;a.ring.visible=false
  a.p.set(0,0,4);a.yaw=pi-.32
 })
 preview.visible=maples.visible=true
 previewLight.visible=true
 previewLight.color.set(roles[pick].color)
 for(const o of preview.children)o.material.color.set(roles[pick].color)
}
function cancelClick(){clickTarget.active=false;if(moveRing)moveRing.visible=false}
function clearLock(){locked=-1;if(lockRing)lockRing.visible=false}
function setCountdown(n){
 countdown=n
 if(phase==='battle')$('#banner').textContent=n>0?`群雄集结 · ${n} 秒后开战`:''
}
function setHome(){
 phase='home';me=-1;readyFlags=Array(6).fill(false);game=null;arenaPhase='idle';countdown=0;pred.ready=false;cancelClick();clearLock();clearEffects();clearCombatUI();resetKeys();lobby()
}
function returnToLobby(seats,ready){
 phase='home';game=null;arenaPhase='preparing';countdown=0;pred.ready=false
 readyFlags=ready||Array(6).fill(false)
 cancelClick();clearLock();clearEffects();clearCombatUI();resetKeys()
 $('field').hidden=$('#result').hidden=true;$('main').hidden=false;$('#leave').hidden=true
 lobby()
}
const preview=group(scene,0,.025,4)
const previewLight=new T.PointLight(0xffddaa,5,4)
scene.add(previewLight);previewLight.position.set(-1,1.9,5.55)
for(const radius of [1,1.08,1.36]){
 const ring=mesh(preview,new T.RingGeometry(radius,radius+.013,96),new T.MeshBasicMaterial({transparent:true,opacity:.65,side:T.DoubleSide}))
 ring.rotation.x=-pi/2
}
for(let j=0;j<65;j++){
 const a=j*2.4
 glow(preview,Math.sin(a)*1.05,0,Math.cos(a)*1.05,.064,.087,0xffc55c)
}
const moveRing=mesh(scene,new T.RingGeometry(.24,.32,36),new T.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:.88,side:T.DoubleSide,depthWrite:false}))
moveRing.rotation.x=-pi/2;moveRing.position.y=.04;moveRing.visible=false
const lockRing=mesh(scene,new T.RingGeometry(.82,.94,4),new T.MeshBasicMaterial({color:0xffd36c,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
lockRing.rotation.x=-pi/2;lockRing.position.y=.07;lockRing.visible=false
const tags=roles.map(()=>{
 const el=document.createElement('div');el.className='tag'
 el.innerHTML='<span></span><div><i></i></div><b></b>';$('#field').append(el);return el
})
const buttons=['J','K','L','空格','F'].map((key,s)=>{
 const b=document.createElement('button')
 b.innerHTML=`<em>${key}</em><span></span><i></i>`
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);held.add(s);emit()}
 b.onlostpointercapture=()=>{held.delete(s);emit()}
 $('#powers').append(b)
 return b
})
const effects=[]
function clearEffects(){
 while(effects.length)disposeEffect(effects.pop())
}
function disposeEffect({o}){
 o.removeFromParent();o.geometry.dispose();o.material.dispose()
}
function visual(e){
 const a=fighters[e.i]
 if(e.k==='block'){
  a.action='guard';a.time=0;a.dur=.6
  const mat=new T.MeshBasicMaterial({color:0x9bdcff,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false})
  const o=mesh(scene,new T.RingGeometry(.9,1,64),mat,e.x,.12,e.z)
  o.rotation.x=-pi/2
  effects.push({o,beam:false,cloud:false,r:1.75,t:0,d:.58})
  if(e.i===pick)note(585)
  return
 }
 a.action=e.k==='dash'||e.k==='blink'?'roll':e.s?'heavy':'light'
 a.time=0;a.dur=.48
 if(e.i===pick)note([270,490,160,340][e.s])
 const color=e.k==='heal'?0x65ff96:roles[e.i].color
 const beam=['ray','frost','venom','line','rush','blink','dash'].includes(e.k)
 const cloud=e.k==='cloud'
 const mat=new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false})
 const v=new V(e.x,1,e.z),end=new V(e.X,1,e.Z)
 let o
 if(beam){
  o=mesh(scene,new T.CylinderGeometry(.038,e.k==='line'?.22:.074,v.distanceTo(end),8),mat)
  o.position.lerpVectors(v,end,.5)
  o.quaternion.setFromUnitVectors(new V(0,1,0),end.sub(v).normalize())
 }else if(cloud){
  o=mesh(scene,new T.CircleGeometry(3.2,48),mat,e.X,.06,e.Z)
  o.rotation.x=-pi/2
 }else{
  o=mesh(scene,new T.RingGeometry(.92,1,64),mat,e.x,.18,e.z)
  o.rotation.x=-pi/2
 }
 effects.push({o,beam,cloud,r:e.r||2,t:0,d:cloud?5:beam?.29:.58})
}
function enterBattle(){
 phase='battle';pred.ready=false;cancelClick();clearLock();resetKeys();clearEffects();clearCombatUI()
 preview.visible=previewLight.visible=maples.visible=false
 $('main').hidden=$('#result').hidden=true;$('#field').hidden=false;$('#banner').textContent=''
 $('#toast').hidden=true;$('#leave').hidden=false
 buttons.forEach((b,s)=>b.querySelector('span').textContent=skill(pick,s)[0])
}
function start(msg){
 game=null;snapNext=false
 if(me>=0)pick=me
 enterBattle()
 setCountdown(msg?.countdown||0)
 tags.forEach(t=>t.hidden=true)
 $('#score').innerHTML=countdown>0?'<span style="color:#ffdc9f">群雄集结</span>':''
 fighters.forEach((a,i)=>{
  a.p.set((i%3-1)*4,0,i<3?6:-6);a.root.visible=a.shadow.visible=true
  a.root.rotation.x=0;a.ring.visible=true;a.ring.scale.setScalar(i===pick?.99:.68)
  a.action='';a.time=a.dur=0
 })
}
function result(){
 phase='end';setCountdown(0);cancelClick();clearLock();resetKeys()
 $('#field').hidden=true;$('#result').hidden=false;$('#leave').hidden=true
 $('#result h1').textContent=game.winner===2?'平局':game.winner===game.actors[pick].side?'大胜':'惜败'
 $('#result p').textContent=game.winner===2?'双方气血相同':teams[game.winner]+'阵营获胜'
 const table=$('table')
 table.innerHTML='<tr><th>侠客</th><th>玩家</th><th>伤害</th><th>治疗</th><th>剩余气血</th></tr>'
 for(const a of game.actors){
  let row=table.insertRow();row.style.color=colors[a.side]
  for(const val of [roles[a.i].name,seats[a.i]||'电脑',a.damage,a.heal,a.hp])row.insertCell().textContent=val
 }
 $('#again').disabled=false
 $('#again').textContent='再来一局'
}
function connect(){
 const endpoint=new URL('play',location.href)
 endpoint.protocol=location.protocol==='https:'?'wss:':'ws:'
 ws=new WebSocket(endpoint)
 ws.onopen=()=>{ready=true;lobby()}
 ws.onclose=()=>{
  ready=false;seats=Array(6).fill('');readyFlags=Array(6).fill(false);active=false;arenaPhase='idle';countdown=0;setHome();toast('连接中断，正在重连')
  clearTimeout(timer);timer=setTimeout(connect,1800)
 }
 ws.onmessage=({data})=>{
  const msg=JSON.parse(data)
  switch(msg.type){
   case 'error':toast(msg.text);break
   case 'roster':
    seats=msg.seats||seats;readyFlags=msg.ready||readyFlags;active=!!msg.active;arenaPhase=msg.phase||'idle'
    if(msg.countdown!==undefined)countdown=msg.countdown
    if(phase==='home'&&!$('main').hidden)lobby()
    break
   case 'joined':
    seats=msg.seats||seats;me=msg.i;pick=me
    if(msg.mid){enterBattle();snapNext=true}
    else if(phase==='home')lobby()
    break
   case 'left':setHome();break
   case 'pong':ping=Math.max(0,Math.round(performance.now()-msg.t));break
   case 'countdown':
    setCountdown(msg.n)
    if(phase==='home'&&!$('main').hidden)lobby()
    break
   case 'ready':
    if(msg.ok){readyFlags[me]=true;if(phase==='home')lobby()}
    break
   case 'prepare':
    seats=msg.seats||seats;readyFlags=msg.ready||Array(6).fill(false)
    returnToLobby(seats,readyFlags)
    break
   case 'go':
    setCountdown(0);break
   case 'start':
    if(msg.seats)seats=msg.seats
    start(msg);break
   case 'tick':
    game=msg.g
    if(snapNext){
     snapNext=false
     fighters.forEach((a,i)=>{
      const s=game.actors[i]
      a.p.set(s.x,0,s.z);a.root.visible=a.shadow.visible=!!s.hp
      a.root.rotation.x=0;a.ring.visible=true;a.ring.scale.setScalar(i===pick?.99:.68)
      a.action='';a.time=a.dur=0
     })
    }
    handleFx(game.fx)
    for(const e of game.events)visual(e)
    if(game.winner!==null)result()
    break
  }
 }
}
function joinGame(){
 note()
 if(!ready)return toast('正在连接服务器')
 if(me>=0){
  if(readyFlags[me])return
  $('#join').disabled=true
  send({type:'ready'})
  return
 }
 send({type:'join',i:pick,nick:$('#nick').value})
}
$('#join').onclick=joinGame
$('#nick').onkeydown=e=>{if(e.key==='Enter')joinGame()}
$('#again').onclick=()=>{note();send({type:'restart'})}
$('#quit').onclick=$('#leave').onclick=()=>{note();send({type:'leave'})}
function info(title,text){
 $('dialog h3').textContent=title;$('dialog p').textContent=text;dialog.showModal()
}
$('#help').onclick=()=>info('少室山 · 团战规则','所有玩家共用一个战场：在选角界面点击「直接参战」入席，再点击「准备」；所有真人玩家准备后自动开始 3 秒倒计时并进入战场（电脑侠客无需准备）。进入的玩家会自动平衡双方并分配侠客；对局中也依然可以接管尚未倒下的电脑侠客。空位由电脑补齐。\n\n双方各三名侠客，击败对方全队获胜。每局上限 150 秒（2 分 30 秒），时间到后按全队剩余气血判定胜负。\n\nW A S D 移动，也可以直接点击战场地面移动。鼠标右键点击敌人可以锁定目标，右键空地取消锁定。\n\nJ / Z 普攻，K / X 绝技，L / C 大招，空格闪避，F 格挡。按住可连续施放。\n\n闪避和格挡冷却均为 1 秒：闪避短暂无敌；格挡招架 0.6 秒，减免七成伤害并免疫控制。\n\n脚下金圈是你，蓝色为青岚，红色为赤霄。手机用左侧摇杆和右侧招式按钮。对局中打开说明不会暂停。')
$('#share').onclick=async()=>{
 const ips=await fetch(new URL('lan',location.href)).then(r=>r.json()).catch(()=>[])
 const urls=(ips.length?ips:[location.hostname]).map(host=>{
  const link=new URL('./',location.href)
  link.hostname=host
  if(location.port)link.port=location.port
  link.search='';link.hash=''
  return link.href
 })
 let copied=false
 try{await navigator.clipboard.writeText(urls[0]);copied=true}catch{}
 info('邀请好友',`${copied?'已复制游戏链接。':''}朋友打开链接，选择侠客后点击「直接参战」。\n\n${urls.join('\n')}`)
}
$('#confirm').onclick=()=>dialog.close()
$('#mute').onclick=()=>{muted=!muted;$('#mute').textContent='音效 '+(muted?'关':'开');note()}
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
const actions=['KeyJ','KeyK','KeyL','Space','KeyF']
const keyAlias={KeyZ:'KeyJ',KeyX:'KeyK',KeyC:'KeyL'}
function emit(){
 if(phase!=='battle'||countdown>0||ws.readyState!==1)return
 const flip=pick<3?1:-1
 let x=touch.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
 let z=touch.z+Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
 if(x||z)cancelClick()
 else if(clickTarget.active){
  const dx=clickTarget.x-pred.x,dz=clickTarget.z-pred.z,d=Math.hypot(dx,dz)
  if(d<.28)cancelClick()
  else{x=dx/d*flip;z=dz/d*flip}
 }
 const use=[4,3,2,1,0].filter(s=>held.has(s)||keys.has(actions[s]))
 send({type:'input',x:x*flip,z:z*flip,use,target:locked})
}
function resetKeys(){keys.clear();held.clear();touch.x=touch.z=0;cancelClick();emit()}
setInterval(emit,40)
setInterval(()=>{if(phase==='battle'&&ws?.readyState===1)send({type:'ping',t:performance.now()})},1000)
onkeydown=e=>{
 if(phase!=='battle'||e.repeat||dialog.open)return
 const code=keyAlias[e.code]||e.code
 if(actions.includes(code))e.preventDefault()
 if(['KeyW','KeyA','KeyS','KeyD'].includes(code))cancelClick()
 keys.add(code);emit()
}
onkeyup=e=>{keys.delete(keyAlias[e.code]||e.code);emit()}
onblur=resetKeys
const stick=$('#stick')
stick.onpointerdown=e=>{cancelClick();stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return
 const b=stick.getBoundingClientRect()
 touch.x=(e.clientX-b.left-48)/33;touch.z=(e.clientY-b.top-48)/33;emit()
}
stick.onlostpointercapture=()=>{touch.x=touch.z=0;emit()}
const ray=new T.Raycaster(),groundPlane=new T.Plane(new T.Vector3(0,1,0),0),groundPoint=new T.Vector3()
$('#view').addEventListener('contextmenu',ev=>ev.preventDefault())
$('#view').addEventListener('pointerdown',ev=>{
 if(phase!=='battle'||!game||countdown>0||me<0)return
 const player=game.actors[pick]
 if(!player?.hp)return
 const rect=$('#view').getBoundingClientRect()
 if(ev.button===2){
  const radius=Math.max(46,Math.min(rect.width,rect.height)*.075)
  let best=-1,bestD=radius
  for(const a of game.actors){
   if(!a.hp||a.side===player.side)continue
   const v=new V(a.x,1.05,a.z).project(cam)
   const sx=rect.left+(v.x*.5+.5)*rect.width,sy=rect.top+(-v.y*.5+.5)*rect.height
   const d=Math.hypot(ev.clientX-sx,ev.clientY-sy)
   if(d<bestD){bestD=d;best=a.i}
  }
  locked=best===locked?-1:best
  lockRing.visible=false
  note(locked>=0?620:250)
  return
 }
 if(ev.button!==0)return
 ray.setFromCamera({x:((ev.clientX-rect.left)/rect.width)*2-1,y:-((ev.clientY-rect.top)/rect.height)*2+1},cam)
 if(!ray.ray.intersectPlane(groundPlane,groundPoint))return
 clickTarget.x=Math.max(-9.4,Math.min(9.4,groundPoint.x))
 clickTarget.z=Math.max(-9.4,Math.min(9.4,groundPoint.z))
 clickTarget.active=true
 moveRing.position.set(clickTarget.x,.04,clickTarget.z);moveRing.visible=true
 note(310)
})
function battle(dt){
 const me=game.actors[pick],flip=pick<3?1:-1
 if(locked>=0){
  const lt=game.actors[locked]
  if(!lt||!lt.hp||lt.side===me.side)clearLock()
 }
 if(me.hp){
  if(!pred.ready){pred.x=me.x;pred.z=me.z;pred.ready=true}
  const error=Math.hypot(pred.x-me.x,pred.z-me.z)
  if(error>2.4){pred.x=me.x;pred.z=me.z}
  if(countdown<=0&&game.time<=MATCH_TIME&&!me.stun){
   const rawX=touch.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
   const rawZ=touch.z+Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
   let dx=0,dz=0
   if(rawX||rawZ){
    const norm=Math.max(1,Math.hypot(rawX,rawZ));dx=rawX*flip/norm;dz=rawZ*flip/norm
   }else if(clickTarget.active){
    const tx=clickTarget.x-pred.x,tz=clickTarget.z-pred.z,td=Math.hypot(tx,tz)
    if(td>.25){dx=tx/td;dz=tz/td}else cancelClick()
   }
   if(dx||dz){
    const step=dt*5.75*(me.slow>0?.5:1)
    pred.x=Math.max(-9.4,Math.min(9.4,pred.x+dx*step))
    pred.z=Math.max(-9.4,Math.min(9.4,pred.z+dz*step))
   }
  }else if(countdown>0)cancelClick()
  if(error<=2.4&&error>.12){
   const k=Math.min(1,dt*3)*(error-.12)/error
   pred.x+=(me.x-pred.x)*k;pred.z+=(me.z-pred.z)*k
  }
 }else{pred.ready=false;cancelClick()}
 const focus=me.hp?{x:pred.x,z:pred.z}:game.actors.find(a=>a.side===me.side&&a.hp)||me
 const zoom=Math.max(1,Math.min(1.62,1.22/cam.aspect))
 cam.position.set(focus.x*.81,13.5*zoom,focus.z*.81+flip*7.8)
 cam.lookAt(focus.x*.81,0,focus.z*.81)
 if(shake>0){
  cam.position.x+=(Math.random()-.5)*shake*1.8
  cam.position.y+=(Math.random()-.5)*shake*1.8
  cam.position.z+=(Math.random()-.5)*shake
 }
 cam.updateMatrixWorld()
 comboTimer-=dt
 if(comboTimer<=0)comboCount=0
 const comboEl=$('#combo')
 if(comboCount>=2){comboEl.innerHTML=`<b>连 击</b>${comboCount} HIT`;comboEl.style.opacity='1'}else comboEl.style.opacity='0'
 const count=side=>game.actors.filter(a=>a.hp&&a.side===side).length
 $('#score').innerHTML=`<span style="color:${colors[0]}">青岚</span>${count(0)}　${Math.min(MATCH_TIME,Math.ceil(game.time))}s　${count(1)}<span style="color:${colors[1]}">赤霄</span><b>${fps} FPS · ${ping}ms</b>`
 $('#banner').textContent=countdown>0?`群雄集结 · ${countdown} 秒后开战`:me.hp?'':'已倒下 · 观战中'
 for(const a of game.actors){
  const b=fighters[a.i],tag=tags[a.i],mine=a.i===pick
  if(mine&&a.hp)b.p.set(pred.x,0,pred.z)
  else b.p.lerp(new V(a.x,0,a.z),1-Math.exp(-dt*24))
  b.yaw=a.yaw;b.run=a.run?1:0;b.hit=a.hit
  b.time+=dt;if(b.time>=b.dur)b.action=''
  b.root.visible=b.shadow.visible=!!a.hp
  b.ring.material.color.set(mine?'#ffe086':colors[a.side])
  b.eye.visible=a.stun>0||a.mirror>0||a.shield>0||a.block>0
  b.eye.material.color.set(a.stun||a.block?0x78d5ff:0xffcd33)
  const v=b.p.clone().add(new V(0,2.25,0)).project(cam)
  tag.hidden=!a.hp
  tag.style.left=`${Math.min(94,Math.max(6,50+v.x*50))}%`;tag.style.top=`${Math.min(96,Math.max(16,50-v.y*50))}%`
  tag.style.color=mine?'#ffe2a0':colors[a.side]
  tag.firstChild.textContent=`${locked===a.i?'◎ ':mine?'◆ ':''}${roles[a.i].name} · ${seats[a.i]||'电脑'}`
  const hp=tag.querySelector('i')
  hp.style.width=`${100*a.hp/roles[a.i].hp}%`;hp.style.background=colors[a.side]
  tag.lastChild.textContent=a.stun?'定身':a.block?'格挡':a.mirror?'反弹':a.shield?'护甲':a.inv?'闪避':a.slow?'减速':a.toxin?'中毒':''
 }
 if(locked>=0){
  const lb=fighters[locked]
  lockRing.position.set(lb.p.x,.07,lb.p.z)
  lockRing.rotation.z=clock*1.4
  lockRing.scale.setScalar(1+.07*Math.sin(clock*7))
  lockRing.material.opacity=.72+.22*Math.sin(clock*7)
  lockRing.visible=true
 }else lockRing.visible=false
 buttons.forEach((b,s)=>{
  const t=me.cd[s],i=b.querySelector('i')
  i.style.height=`${100*t/skill(pick,s)[1]}%`;i.textContent=t>0?t.toFixed(1):''
 })
 for(let j=effects.length-1;j>=0;j--){
  const fx=effects[j],p=(fx.t+=dt)/fx.d
  if(!fx.beam&&!fx.cloud)fx.o.scale.setScalar(.15+fx.r*Math.sqrt(p))
  fx.o.material.opacity=fx.cloud?.34+.12*Math.sin(clock*6):1-p
  if(p>=1){disposeEffect(fx);effects.splice(j,1)}
 }
}
function frame(ms){
 requestAnimationFrame(frame)
 frameCount++
 if(ms-fpsAt>=500){fps=Math.round(frameCount*1000/(ms-fpsAt));frameCount=0;fpsAt=ms}
 const dt=Math.min(.08,(ms-last)/1000);last=ms;clock+=dt
 shake=Math.max(0,shake-dt*2.4)
 if(phase==='battle'&&game){
  const frozen=hitStop>0
  if(frozen)hitStop=Math.max(0,hitStop-dt)
  battle(frozen?dt*.06:dt)
  updateFloaters(dt)
 }else if(phase==='battle'&&!game){
  const i=pick,x=(i%3-1)*4,z=i<3?6:-6,flip=i<3?1:-1,zoom=Math.max(1,Math.min(1.62,1.22/cam.aspect))
  cam.position.set(x*.81,13.5*zoom,z*.81+flip*7.8)
  cam.lookAt(x*.81,0,z*.81)
  cam.updateMatrixWorld()
 }else if(phase==='home'){
  previewLight.visible=true
  cam.position.set(0,1.42,4+Math.max(5.28,3.56/cam.aspect))
  cam.lookAt(0,.94,4)
  preview.rotation.y=clock*.32
  preview.children.slice(3).forEach((o,i)=>{
   o.position.y=(clock*.4+i*.213)%1.7
   o.material.opacity=(1-o.position.y/1.7)*.95
  })
 }
 if(moveRing.visible){
  const pulse=1+.12*Math.sin(clock*8)
  moveRing.scale.setScalar(pulse);moveRing.material.opacity=.68+.24*Math.sin(clock*8)
 }
 for(const b of fighters)if(b.root.visible)b.pose(clock)
 draw(dt)
}
lobby();connect();requestAnimationFrame(frame)
