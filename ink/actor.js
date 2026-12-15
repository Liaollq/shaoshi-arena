import * as T from 'three'
import {scene,group,mesh,cyl,beam,box,ball,glow,soft,pi,V,batch,tex} from './world'
const coal=0x111620,metal=0x343847,gilt=0xc49658,cloth=0x202735,red=0x961417
const pattern=tex(512,(c,n)=>{
 c.fillStyle='#605344';c.fillRect(0,0,n,n)
 for(let i=0;i<140;i++){
  c.fillStyle=i%3?'#221a17':'#887353';c.fillRect(0,i*4,n,2)
  c.fillStyle='#100c08a0';c.fillRect(i*4,0,1,n)
 }
})
// Parametric fabric panels deform with wind and stride.
function fabric(root,color,rows,cols,fn){
 let geo=new T.PlaneGeometry(1,1,cols,rows),attr=geo.attributes.position
 let panel=mesh(root,geo,new T.MeshStandardMaterial({color,side:T.DoubleSide}))
 panel.frustumCulled=false
 return (t,run)=>{
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)
   attr.setXYZ(i*(cols+1)+j,...fn(i/rows,j/cols,t,run))
  attr.needsUpdate=true;geo.computeVertexNormals()
 }
}
export function actor(type,style=null){
 const hero=type==='hero',boss=type==='boss',root=group(scene),body=group(root),top=group(body,0,1.01,0)
 const torso=group(top),hat=group(top,0,.766,0),limbs=[],panels=[]
 const ink=style?.robe??(hero?coal:boss?0x521620:0x39424b),trim=style?style.trim:boss?gilt:metal
 cyl(torso,0,.282,0,.285,.188,.55,ink).scale.z=.69
 ball(torso,0,.636,0,.143,.187,.154,0x101219)
 box(torso,0,.63,-.145,.185,.029,.013,new T.MeshBasicMaterial({color:hero?0xf2dca1:0xff4211}))
 cyl(torso,0,.004,0,.225,.255,.146,0x301c19).scale.z=.81
 for(let j of [-1,1]){
  cyl(torso,0,j*.054,0,.241,.241,.013,gilt).scale.z=.83
  box(torso,j*.12,.31,-.146,.1,.49,.041,metal).rotation.z=j*.53
  for(let k=0;k<4;k++){
   let pad=cyl(torso,j*(.28+.012*k),.5-k*.044,0,.121,.157,.069,trim)
   pad.rotation.z=j*.31;pad.scale.z=1.21
   ball(torso,j*(.307+k*.013),.493-k*.044,.156,.014,.014,.012,gilt)
  }
  const leg=group(body,j*.13,.875,0),arm=group(top,j*.312,.41,0)
  cyl(leg,0,-.206,0,.126,.115,.42,ink)
  cyl(leg,0,-.584,0,.118,.074,.39,coal)
  for(let k=0;k<5;k++)cyl(leg,0,-.46-.064*k,0,.117-k*.008,.117-k*.008,.032,metal)
  ball(leg,0,-.789,-.037,.091,.089,.185,0x100e13)
  cyl(arm,0,-.185,0,.112,.14,.32,ink)
  cyl(arm,0,-.433,0,.099,.077,.256,metal)
  for(let k=0;k<4;k++)cyl(arm,0,-.35-.058*k,0,.103-k*.005,.104-k*.005,.017,k===3?gilt:coal)
  ball(arm,0,-.606,0,.084,.106,.081,coal)
  limbs.push({leg,arm,j})
  batch(leg);batch(arm)
 }
 for(let j=0;j<6;j++)cyl(torso,0,.536+j*.015,0,.231-.009*j,.224,.052,style?.robe??(hero?red:coal)).rotation.z=Math.sin(j*2)*.105
 if(style){
  const {id,trim,robe}=style
  for(let j of [-1,1]){
   for(let i=0;i<5;i++){
    let plate=box(torso,j*(.078+.014*i),.113+i*.062,-.16,.147+i*.011,.053,.051,i%2?metal:coal)
    plate.rotation.z=j*.23
    ball(torso,j*(.114+.015*i),.11+i*.062,-.195,.011,.011,.011,trim)
   }
   beam(torso,[j*.021,.266,-.216],[j*.24,.53,-.17],.017,trim)
   for(let k=0;k<3;k++)beam(torso,[j*.28,.44,.04*k],[j*(.52-.046*k),.61+.021*k,.04*k],.058,trim,.004)
  }
  box(torso,0,.022,-.21,.102,.102,.031,trim).rotation.z=.785
  cyl(torso,0,-.066,0,.26,.25,.043,trim).scale.z=.84
  // 原著特征配件：虚竹佛珠袈裟、段誉折扇玉佩、慕容复佩剑、游坦之铁面具、丁春秋白发长须、乔峰短须
  if(id===1){
   for(let k=-3;k<=3;k++)ball(torso,k*.052,.49-Math.abs(k)*.058,-.235+Math.abs(k)*.014,.034,.034,.034,k===0?0xb77a32:0x8a5526)
   beam(torso,[-.22,.55,-.185],[.2,.1,-.205],.064,0xc27a2b,.014)
  }else if(id===2){
   for(let k=-2;k<=2;k++)beam(torso,[.16,-.08,-.24],[.16+k*.072,.075+Math.abs(k)*.006,-.24],.03,0xf1e4c6,.008)
   cyl(torso,.16,-.085,-.244,.036,.036,.028,trim)
   ball(torso,.115,-.105,-.255,.026,.042,.02,0x75e3bd)
   beam(torso,[.115,-.145,-.255],[.115,-.3,-.25],.009,0x9d2f33)
  }else if(id===4){
   beam(torso,[-.33,.19,.105],[.29,-.07,.165],.035,0x2a1c1d,.02)
   beam(torso,[.29,-.07,.165],[.43,-.13,.18],.027,trim,.014)
   beam(torso,[.27,-.035,.155],[.35,-.07,.17],.07,trim,.022)
   box(torso,.115,.53,-.212,.115,.085,.035,gilt).rotation.z=.785
  }else if(id===0){
   ball(hat,0,-.128,-.12,.082,.058,.052,0x171522)
  }else if(id===5){
   ball(hat,0,-.112,-.13,.088,.07,.075,0xe9e5d9)
   beam(hat,[0,-.13,-.155],[.012,-.46,-.075],.05,0xe9e5d9,.022)
   cyl(hat,0,.1,0,.082,.082,.034,trim)
  }else if(id===3){
   ball(hat,0,-.032,-.125,.137,.16,.072,0xaeb8c5)
   for(const k of [-1,1])box(hat,k*.047,-.014,-.198,.06,.018,.016,0x090c13)
   for(let k=-1;k<=1;k++)box(hat,k*.03,-.087,-.194,.011,.048,.014,0x232b38)
  }
  if(id!==0){
   let hair=id===3?0x8c96a4:id===5?0xe9e5d9:0x171522
   if(id!==1){
    ball(hat,0,-.024,0,.162,.134,.159,hair)
    for(let j of [-1,1]){
     beam(hat,[j*.14,0,-.04],[j*.165,-.43,.126],.055,hair,.007)
     beam(hat,[j*.14,-.04,-.085],[0,-.13,-.172],.036,trim,.011)
     if(id===3)beam(hat,[j*.09,.02,0],[j*.226,.272,.06],.059,trim,.004)
    }
   }
   cyl(hat,0,.1,0,.067,.087,.091,trim)
   ball(hat,0,.162,0,.097,.09,.084,id===4?0x2c2633:hair)
   if(id===4)for(const k of [-1,1])beam(hat,[k*.065,.17,0],[k*.12,.245,.01],.023,trim,.006)
   beam(hat,[-.16,.14,0],[.16,.14,0],.012,trim)
  }
 }
 if(!boss&&(!style||style.id===0)){
  const rad=hero?.57:.43
  cyl(hat,0,.102,0,.061,rad,.281,new T.MeshStandardMaterial({map:pattern,roughness:.97}),56)
  cyl(hat,0,-.041,0,rad,rad-.018,.022,0x372216,56)
  cyl(hat,0,-.039,0,rad+.003,rad,.006,0xb59a66,56)
  for(let j=0;j<42;j++){
   let a=j*pi/21
   beam(hat,[0,.276,0],[Math.sin(a)*rad,-.038,Math.cos(a)*rad],.004,j%3?0x241b13:0x997546)
  }
  cyl(hat,0,.24,0,.04,.075,.052,0x282423)
 }else if(boss){
  cyl(hat,0,.025,0,.109,.23,.24,metal)
  for(let j of [-1,1])beam(hat,[.14*j,0,0],[.34*j,.34,0],.067,gilt,.006)
  for(let i=0;i<5;i++)cyl(torso,0,.19+i*.069,0,.257+i*.013,.267+i*.013,.06,gilt).scale.z=.72
 }
 batch(torso);batch(hat)
 panels.push(fabric(body,ink,16,46,(u,v,t,m)=>{
  let a=.27+v*(pi*2-.54),d=.23+u*(.205+.033*Math.cos(v*76)+m*.076)
  return [Math.sin(a)*d,1-u*(.78+Math.sin(v*50)*.053),-Math.cos(a)*d*.86+u*u*(.13+m*.32+.049*Math.sin(t*4+v*8))]
 }))
 if(hero||boss){
  panels.push(fabric(top,style?.robe??(boss?red:0x101720),24,36,(u,v,t,m)=>{
   let w=(v-.5)*2
   return [w*(.41+.18*u)+u*u*.14*Math.sin(2*t-u*4),.536-u*(1.22-.31*w*w+.06*Math.sin(v*52)),.13+.56*u+.04*Math.cos(v*42)+.11*u*Math.sin(4*u-t*3+v*6)+m*u*.49]
  }))
  for(let k=0;k<2;k++)panels.push(fabric(top,style?.trim??(hero?0xb31116:coal),36,4,(u,v,t,m)=>{
   let d=u*(k?1.27:1.96),a=d*5-t*3+k
   return [d*(.76-m*.28)+.08*Math.sin(a),.555-.15*d+.14*d*Math.sin(a*.77)+(.14-.044*k)*(v-.5)+.08*u*Math.cos(a*2),.21+d*(.42+m*.47)+.12*Math.sin(a)+.076*v*Math.cos(a)]
  }))
 }
 const shadow=mesh(scene,new T.PlaneGeometry(2.6,1.7),new T.MeshBasicMaterial({map:soft,color:0x00040a,transparent:true,opacity:.92,depthWrite:false}))
 shadow.rotation.x=-pi/2
 const ring=mesh(root,new T.RingGeometry(1,1.038,60),new T.MeshBasicMaterial({color:0xff4d21,side:T.DoubleSide,transparent:true,opacity:.89}))
 ring.rotation.x=-pi/2;ring.position.y=.037;ring.visible=false
 const eye=glow(top,0,.64,-.27,1,.68,0xff3800);eye.visible=false
 const trailGroup=group(body,0,1,0)
 const arc=mesh(trailGroup,new T.RingGeometry(.91,1,48,1,0,pi*1.22),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,color:hero?0xffecc2:0xff572d,blending:T.AdditiveBlending,depthWrite:false}))
 arc.rotation.x=-pi/2
 const hp=boss?260:hero?120:64
 if(boss)root.scale.setScalar(1.42)
 const a={root,shadow,ring,eye,p:root.position,hp,max:hp,boss,hero,yaw:0,run:0,action:'',time:0,dur:0,cd:0,inv:0,hit:0,side:1,dir:new V(),done:false}
 a.pose=t=>{
  let f=a.dur?Math.min(1,a.time/a.dur):0,roll=a.action==='roll',swing=['strike','heavy','light'].includes(a.action)
  let k=Math.sin(f*pi),wind=swing?Math.sin(Math.min(1,f/.64)*pi):0
  const phase=Math.sin(t*12)*a.run
  root.rotation.y=a.yaw;shadow.position.set(a.p.x,.016,a.p.z)
  body.position.y=.032*Math.abs(phase)+.009*Math.sin(t*3)-(roll?.51*k:0)
  top.rotation.x=-.062-.21*a.run-(roll?.97*k:0)-a.hit*1.5
  top.rotation.y=swing?a.side*(wind*.86-1.58*Math.sin(Math.max(0,f-.38)*pi/.62)):0
  hat.rotation.x=-.079+.034*Math.sin(t*1.87)
  for(let {arm,leg,j} of limbs){
   leg.rotation.x=j*phase*.72-.07;leg.rotation.z=j*.13
   arm.rotation.x=-j*phase*.49+.21+(swing?k*(1.9+j*a.side*.78):a.action==='guard'?1.76:0)
   arm.rotation.z=j*(.22+.12*a.run+(swing?.87*k:0))
  }
  panels.forEach(fn=>fn(t,a.run))
  let q=(f-(a.hero?.23:.59))/(a.hero?.65:.38)
  arc.visible=swing&&q>=0&&q<1
  if(arc.visible){
   arc.material.opacity=.92*(1-q);trailGroup.rotation.set(.15,a.side*(q*3-1.3),a.side*.21)
   trailGroup.scale.setScalar((a.action==='heavy'?3.35:2.63)*(.5+.55*q))
  }
 }
 return a
}
