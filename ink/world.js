import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import stones from './temple.glb'
export const $=s=>document.querySelector(s),r=Math.random,pi=Math.PI,V=T.Vector3
export const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.08,130)
const renderer=new T.WebGLRenderer({canvas:$('#view'),antialias:true,alpha:true})
scene.fog=new T.FogExp2(0x426073,.032)
export function group(parent,x=0,y=0,z=0){
 const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o
}
const mats=new Map(),cube=new T.BoxGeometry()
export function mesh(p,geo,color,x=0,y=0,z=0){
 if(typeof color==='number'){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.76}))
  color=mats.get(color)
 }
 const o=new T.Mesh(geo,color);p.add(o);o.position.set(x,y,z);return o
}
export function box(p,x,y,z,w,h,d,c){
 const o=mesh(p,cube,c,x,y,z);o.scale.set(w,h,d);return o
}
export function cyl(p,x,y,z,a,b,l,c,n=12){return mesh(p,new T.CylinderGeometry(a,b,l,n),c,x,y,z)}
export function ball(p,x,y,z,a,b,d,c){
 const o=mesh(p,new T.SphereGeometry(1,16,10),c,x,y,z);o.scale.set(a,b,d);return o
}
export function beam(p,a,b,w,c,v=w){
 const u=new V(...a),d=new V(...b).sub(u)
 const o=cyl(p,...u.addScaledVector(d,.5).toArray(),v,w,d.length(),c,7)
 o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize());return o
}
export function tex(n,fn){
 let el=document.createElement('canvas');el.width=el.height=n;fn(el.getContext('2d'),n)
 let t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;return t
}
export const soft=tex(128,c=>{
 let g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#fff');g.addColorStop(.27,'#ffffff70');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
})
export function glow(p,x,y,z,w,h,col,opacity=1){
 let o=new T.Sprite(new T.SpriteMaterial({map:soft,color:col,depthWrite:false,blending:T.AdditiveBlending,opacity}))
 o.position.set(x,y,z);o.scale.set(w,h,1);p.add(o);return o
}
export function batch(root){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),sets=new Map(),remove=[]
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent)return
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(!sets.has(o.material))sets.set(o.material,[])
  sets.get(o.material).push(g);remove.push(o)
 })
 remove.forEach(o=>o.removeFromParent())
 sets.forEach((list,mat)=>mesh(root,mergeGeometries(list),mat))
}
function sky(){
 const el=$('#sky'),w=el.width=1600,h=el.height=Math.min(2400,Math.round(w/cam.aspect)),c=el.getContext('2d')
 const x=w*.785,y=h*.194,R=Math.min(h*.076,w*.11)
 let g=c.createRadialGradient(x,y,0,x,y,h*.73)
 g.addColorStop(0,'#c9f2f3');g.addColorStop(.24,'#5e899d');g.addColorStop(.69,'#1d394f');g.addColorStop(1,'#081523');c.fillStyle=g;c.fillRect(0,0,w,h)
 c.fillStyle='#e4f8ee';c.shadowColor='#c3fcff';c.shadowBlur=32;c.beginPath();c.arc(x,y,R,0,pi*2);c.fill();c.shadowBlur=0
 for(let j=0;j<7;j++){
  let noise=document.createElement('canvas'),s=noise.width=12*2**j
  noise.height=s*1.5
  let ctx=noise.getContext('2d'),im=ctx.createImageData(s,noise.height)
  for(let k=0;k<im.data.length;k+=4){im.data[k]=5;im.data[k+1]=19;im.data[k+2]=34;im.data[k+3]=r()**3*250}
  ctx.putImageData(im,0,0);c.globalAlpha=.51/(j+1)**.8;c.drawImage(noise,0,0,w,h)
 }
 c.globalAlpha=1
 for(let j=0;j<4;j++){
  c.fillStyle=['#34506288','#304c60af','#263f51','#1c3344'][j]
  c.beginPath();c.moveTo(0,h)
  let offset=0
  for(let i=0;i<=w;i+=2){offset=offset*.982+r()*6-3;c.lineTo(i,h*(.33+j*.055+.077*Math.sin(i*.009+j)+.026*Math.sin(i*.029+j))+offset)}
  c.lineTo(w,h);c.fill()
 }
}
function resize(){
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.25,1280/innerWidth));renderer.setSize(innerWidth,innerHeight);sky()
}
onresize=resize;resize()
scene.add(new T.HemisphereLight(0xc6e8ff,0x66576b,1.18))
const moon=new T.DirectionalLight(0xbceeff,2.65);moon.position.set(6,9,-9);scene.add(moon)
const amber=new T.DirectionalLight(0xff8352,1.12);amber.position.set(-9,2,-2);scene.add(amber)
const temple=group(scene),wood=0x321617,black=0x101620,red=0x75211a,gold=0xb88a4d,stone=0x434951
const lit=c=>new T.MeshBasicMaterial({color:c}),fire=lit(0xff5925),warm=lit(0xffba57),slate=0x192532
const lampSpots=[]
function lantern(p,x,y,z,s=1){
 let a=group(p,x,y,z);a.scale.setScalar(s)
 cyl(a,0,.69,0,.018,.018,.86,black)
 ball(a,0,0,0,.31,.439,.31,fire)
 for(let j=-3;j<=3;j++)cyl(a,0,j*.098,0,.316*Math.sqrt(1-(j*.21)**2),.316*Math.sqrt(1-(j*.21)**2),.014,red)
 for(let d of [-1,1])cyl(a,0,d*.4,0,.176,.176,.09,gold)
 cyl(a,0,-.67,0,.044,.085,.47,red)
 glow(a,0,0,.22,2.25,2.25,0xff4314,.78);glow(a,0,0,.31,.54,.81,0xffb038)
 lampSpots.push(a)
}
function roof(p,y,w,d,h){
 const H=(u,v)=>y+h*(1-Math.abs(v))**1.75+(.19+.66*Math.abs(v))*Math.abs(u)**5
 for(let sign of [-1,1]){
  const points=[],uv=[],idx=[],n=32,m=6
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   let u=i/n*2-1,v=j/m*sign
   points.push(u*w*(.79+.21*Math.abs(v)),H(u,v),v*d);uv.push(u,v)
   let k=i*(m+1)+j
   if(i*j)idx.push(k,k-1,k-m-1,k-1,k-m-2,k-m-1)
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals()
  mesh(p,g,new T.MeshStandardMaterial({color:slate,side:T.DoubleSide}))
  for(let j=0;j<32;j++){
   let u=j/16-1,v=u+.0625
   for(let k of [0,.17])beam(p,[u*w,H(u,1)-k,d*sign],[v*w,H(v,1)-k,d*sign],k?.068:.095,k?gold:black)
  }
  for(let i=-w;i<=w;i+=.3){
   let u=i/w
   for(let j=0;j<4;j++){
    let a=j/4,b=a+.25
    beam(p,[i*(.79+.21*a),H(u,a),d*a*sign],[i*(.79+.21*b),H(u,b),d*b*sign],.046,0x364654)
   }
  }
  for(let s of [-1,1])beam(p,[w*s,y+.82,d*sign],[s*(w+.38),y+1.39,sign*(d+.16)],.14,black,.012)
 }
 box(p,0,y+h,0,w*1.65,.22,.25,black)
}
const gate=group(temple,0,0,-13)
for(let i=0;i<5;i++)box(gate,0,i*.17,.4,12-i*.42,.32,5.3-i*.54,stone)
for(let level=0;level<2;level++){
 const a=group(gate,0,level?5.3:.85,0)
 a.scale.setScalar(level?.72:1)
 box(a,0,1.83,0,9.8,3.84,2.4,wood)
 for(let j=-4;j<=4;j++){
  box(a,j,1.95,1.23,.84,2.8,.1,Math.abs(j)<2&&!level?red:warm)
  for(let i=-2;i<=2;i++)box(a,j+i*.16,2,1.3,.046,2.9,.06,wood)
  for(let i=0;i<7;i++)box(a,j,.6+i*.41,1.31,.91,.07,.07,wood)
 }
 for(let j of [-4.68,-2,2,4.68]){
  cyl(a,j,2,1.74,.18,.22,4.3,red)
  for(let y of [.2,3.45,3.72])cyl(a,j,y,1.74,.235,.235,.12,gold)
  for(let i=0;i<3;i++)box(a,j,3.45+i*.22,1.74,.58+i*.38,.19,.6+i*.37,wood)
 }
 box(a,0,3.52,1.76,10.8,.39,.31,red)
 roof(a,4.16,6.33,2.7,1.64)
 for(let s of [-1,1]){lantern(a,s*5.4,3.54,2.53);lantern(a,s*2.66,3,2.26,.87)}
}
const plaque=tex(512,(c,n)=>{
 c.fillStyle='#1c1717';c.fillRect(0,0,n,n);c.strokeStyle='#d7a859';c.lineWidth=10;c.strokeRect(8,12,496,488)
 c.fillStyle='#ffdc8d';c.font='150px serif';c.scale(1,2.6);c.fillText(typeof ARENA!=='undefined'?'少室山':'无相寺',30,150)
})
box(gate,0,4.24,2.49,3.22,1.03,.14,new T.MeshBasicMaterial({map:plaque}))
for(let j=0;j<4;j++){
 const wall=group(temple);wall.rotation.y=j*pi/2
 for(let x=-13;x<=13;x+=2){
  if(j===0&&Math.abs(x)<6)continue
  box(wall,x,1.46,-13.6,2.05,3,.58,0x394451)
  box(wall,x,2.9,-13.53,2.05,.26,1.36,black)
  box(wall,x,3.12,-13.53,2.05,.17,.84,slate)
  cyl(wall,x+1,1.5,-13.13,.136,.168,3.05,wood)
  if((x+13)%6===0)lantern(wall,x,2,-12.72,.79)
 }
}
for(let s of [-1,1]){
 for(let z of [-8,0,8]){
  let p=group(temple,s*11.8,0,z)
  box(p,0,1.95,0,.21,3.9,.22,wood);box(p,0,3.91,0,1.8,.16,.27,wood)
  lantern(p,s*-.66,3,0,1.12)
  box(p,s*.44,2.32,0,.67,2.92,.05,red)
  box(p,s*.44,2.5,.033,.37,.37,.02,gold).rotation.z=pi/4
 }
 for(let i=0;i<3;i++){
  let p=group(temple,s*(10+i*7),0,-26-r()*10)
  let n=3+Math.round(r()*3)
  for(let k=0;k<n;k++){
   let a=group(p,0,4*k,0);a.scale.setScalar(1-k*.08)
   box(a,0,2.2,0,5,5,4,black)
   for(let q=-2;q<=2;q++)box(a,q,3,2.02,.39,1,.1,warm)
   roof(a,4,4.55,3,1.4)
  }
  cyl(p,0,n*4+1,0,.02,.24,4,black)
 }
}
// Ink-dark branches and clusters of crimson maple leaves
const leafGeo=new T.OctahedronGeometry(1),leaves=[0x7e1519,0xbd3120,0x571922,0xd55325]
function branch(p,start,len,angle,depth){
 let end=[start[0]+Math.sin(angle)*len,start[1]+Math.cos(angle)*len,start[2]+(r()-.5)*len]
 beam(p,start,end,len*.085,0x161219,len*.043)
 if(depth)for(let i=-1;i<=1;i++)branch(p,end,len*(.55+.24*r()),angle+i*.74+(r()-.5)*.57,depth-1)
 else for(let i=0;i<15;i++){
  let a=mesh(p,leafGeo,leaves[i%4],end[0]+r()*2.2-1.1,end[1]+r()-.5,end[2]+r()*1.6-.8)
  a.scale.set(.18+r()*.24,.075,.22);a.rotation.set(r(),r()*4,r()-.5)
 }
}
export const maples=group(scene)
for(let s of [-1,1])for(let z of [-10,8])branch(group(maples,s*12,0,z),[0,0,0],4,-s*.32,4)
batch(maples)
for(let j=0;j<460;j++){
 let a=mesh(temple,leafGeo,leaves[j%4],(r()-.5)*25,.023,(r()-.5)*24);a.scale.set(.04+r()*.08,.013,.047);a.rotation.y=r()*pi
}
lampSpots.forEach(o=>{
 let v=o.getWorldPosition(new V())
 glow(scene,v.x,.055,v.z+1,.84,.24,0xff561c,.7)
 for(let i=0;i<24;i++)glow(scene,v.x+r()*.28-.14,.04,v.z+r()*4,.24+r()*.93,.035,0xff6421,.36)
})
batch(temple)
box(scene,0,-.155,0,32,.18,32,0x0f181d)
const floorTex=tex(256,(c,n)=>{
 c.fillStyle='#78868e';c.fillRect(0,0,n,n)
 for(let i=0;i<18000;i++){c.fillStyle=r()<.55?'#00041020':'#b8d7e126';c.fillRect(r()*n,r()*n,2+r()*10,1+r()*2)}
})
new GLTFLoader().parse(stones.slice().buffer,'',g=>{
 const tile=new T.InstancedMesh(g.scene.getObjectByName('slab').geometry,new T.MeshStandardMaterial({map:floorTex,roughness:.32,metalness:.47,bumpMap:floorTex,bumpScale:.06}),360)
 scene.add(tile)
 let i=0
 for(let j=-10;j<10;j++)for(let k=-9;k<9;k++){
  tile.setMatrixAt(i,new T.Matrix4().makeTranslation(k*2+j%2,-.106,j*1.5))
  tile.setColorAt(i++,new T.Color(0xabb9c1).multiplyScalar(.48+r()*.4))
 }
 for(let s of [-1,1])for(let z of [-8,0,8])for(let part of ['base','foot'])mesh(scene,g.scene.getObjectByName(part).geometry,stone,11.8*s,part==='base'?.2:.52,z)
})
for(let s of [-1,1]){
 let l=new T.PointLight(0xff6b23,44,10);l.position.set(s*4,2,-9);scene.add(l)
}
const drops=new Float32Array(1650*6),rainGeo=new T.BufferGeometry()
for(let i=0;i<drops.length;i+=6){drops[i]=(r()-.5)*29;drops[i+1]=r()*15;drops[i+2]=(r()-.5)*27}
rainGeo.setAttribute('position',new T.BufferAttribute(drops,3))
const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xbddeff,transparent:true,opacity:.19,depthWrite:false}))
rain.frustumCulled=false;scene.add(rain)
const floating=Array.from({length:55},(_,i)=>{
 const a=mesh(scene,leafGeo,leaves[i%4],r()*24-12,r()*12,r()*22-11);a.scale.set(.09,.014,.045);return a
})
export function draw(dt){
 for(let i=0;i<drops.length;i+=6){
  drops[i+1]-=dt*14;drops[i]+=dt*2
  if(drops[i+1]<0){drops[i+1]+=15;drops[i]=r()*29-14.5}
  drops[i+3]=drops[i]+.046;drops[i+4]=drops[i+1]-.32;drops[i+5]=drops[i+2]
 }
 rainGeo.attributes.position.needsUpdate=true
 for(let a of floating){a.position.x+=dt*1.5;a.position.y-=dt*1.1;a.rotation.x+=dt*4;a.rotation.y+=dt*2;if(a.position.y<0){a.position.y=12;a.position.x=r()*24-18}}
 renderer.render(scene,cam)
}
