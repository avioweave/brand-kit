import * as T from 'three'
import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
const $=id=>document.getElementById(id), val=id=>$(id).value,num=id=>Number(val(id)), card=document.body.dataset.mode==='1'
const canvas=$('preview'), c=canvas.getContext('2d'), imgs={}, scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2000), lamp=new T.DirectionalLight(0xffffff,1.95)
let renderer,group,cache='',queued=false
camera.position.z=800
scene.add(lamp,new T.HemisphereLight(0xdefaff,0x418cdc,.8))
function load(s){return new Promise((ok,no)=>{let im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=s})}
function init(){
 try{
 renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(new RoomEnvironment(),0.04).texture
 }catch{renderer=null}
}
function subject(w,h){
 const id=val('model'), finish=val('finish')
 if(!renderer||!window.shapes[id])return
 let key=[id,finish,num('depth')].join()
 if(cache!==key){
 if(group){scene.remove(group);group.children.forEach(m=>{m.geometry.dispose();m.material.forEach(mat=>mat.dispose())})}
 group=new T.Group()
 const svg=new SVGLoader().parse(window.shapes[id]), max=svg.xml.viewBox.baseVal.width
 const d=num('depth')*max/(id==='Jet'||id==='Symbol'?165:540)
 svg.paths.forEach((p,i)=>{
 let color=p.color.clone()
 if(finish==='Cobalt')color.setHex(0x008fff)
 if(finish==='Graphite')color.setHex(0x344760)
 if(finish==='Chrome')color.setHex(0xdce5ee)
 const geo=new T.ExtrudeGeometry(SVGLoader.createShapes(p),{depth:d,bevelSize:max*(id==='Jet'?.006:.001),bevelThickness:max*.003,bevelSegments:4,curveSegments:20})
 geo.rotateX(Math.PI);geo.translate(0,0,i*max*.00035)
 const m=new T.MeshStandardMaterial({color,metalness:finish==='Chrome'?.97:finish==='Porcelain'?.12:.6,roughness:finish==='Chrome'?.2:.35,side:T.DoubleSide})
 group.add(new T.Mesh(geo,[m,new T.MeshStandardMaterial({color:finish==='Chrome'?0x6e8ea8:0x0a68a4,metalness:.62,roughness:.28,side:T.DoubleSide})]))
 })
 const box=new T.Box3().setFromObject(group),ctr=box.getCenter(new T.Vector3())
 group.children.forEach(o=>o.position.sub(ctr));scene.add(group);cache=key
 }
 const rad=Math.PI/180
 lamp.position.set(Math.sin(num('light')*rad),Math.cos(num('light')*rad),1.3)
 group.rotation.set(num('pitch')*rad,num('yaw')*rad,0)
 const size=new T.Box3().setFromObject(group).getSize(new T.Vector3()),k=Math.max(size.x/w,size.y/h)*.56
 camera.left=-w*k;camera.right=w*k;camera.top=h*k;camera.bottom=-h*k;camera.updateProjectionMatrix()
 if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
 renderer.render(scene,camera)
 return renderer.domElement
}
function render(){
 queued=false
 const [W,H]=val('res').split(' × ').map(Number);canvas.width=W;canvas.height=H
 const w=card?1280:1024,h=w*H/W;c.scale(W/w,W/w)
 const bg=val('bg'),m=val('model'),lines=val('lines')
 $('bgfile').hidden=bg!=='Custom';$('upfile').hidden=m!=='Upload';$('effects').hidden=!renderer||!window.shapes[m]
 if(bg!=='Transparent'){
 c.fillStyle='#031325';c.fillRect(0,0,w,h)
 let b=imgs[bg.toLowerCase()]
 if(b){const s=Math.max(w/b.width,h/b.height);c.drawImage(b,(w-b.width*s)/2,(h-b.height*s)/2,b.width*s,b.height*s)}
 if(card){const fade=c.createLinearGradient(0,0,850,0);fade.addColorStop(0,'#011022');fade.addColorStop(.5,'#021325f5');fade.addColorStop(1,'#03132500');c.fillStyle=fade;c.fillRect(0,0,850,h)}
 if(lines!=='Off'){c.globalAlpha=num('alpha')/100;c.drawImage(imgs['contours-'+lines.toLowerCase()],0,0,w,h);if(card)c.drawImage(imgs.routes,0,0,w,h);c.globalAlpha=1}
 }
 const factor=num('size')/100,sw=card?640:w
 let ob=renderer?subject(card?W/2:W,H):imgs[m]
 if(m==='Upload')ob=imgs.upload
 if(ob){const scale=Math.min(sw/ob.width,h/ob.height)*factor,dx=scale*ob.width,dy=scale*ob.height;c.drawImage(ob,(card?944:w/2)+w*num('x')/100-dx/2,h*(.5+num('y')/100)-dy/2,dx,dy)}
 if(card){
 c.drawImage(imgs['aw-signature-reverse'],0,16,500,206)
 c.drawImage(imgs['aw-wordmark-reverse'],45,236,438,83)
 for(let [s,y,sz,clr] of [[val('title'),369,51,'white'],[val('tag'),420,28,'#00D9FA']]){
 do{c.font='700 '+sz--+'px Inter,Arial'}while(c.measureText(s).width>510&&sz>10)
 c.fillStyle=clr;c.fillText(s,48,y,510)
 }}
 $('info').textContent=val('res')+' px  /  PNG'+(!renderer?' · Flat mode (WebGL unavailable)':'')+(m==='Upload'&&!ob?' · Choose an image':'')
}
function request(){if(!queued){queued=true;requestAnimationFrame(render)}}
async function start(){
 const entries=Object.entries({...window.art,...Object.fromEntries(Object.entries(window.shapes).map(([k,v])=>[k,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(v)]))})
 await Promise.all(entries.map(async([k,v])=>imgs[k]=await load(v)))
 await document.fonts.load('700 51px Inter');init()
 document.querySelectorAll('select,input').forEach(u=>{
 if(u.type==='file'){u.onchange=async()=>{if(!u.files.length)return;const url=URL.createObjectURL(u.files[0]);try{imgs[u.id==='file'?'upload':'custom']=await load(url);request()}catch{$('info').textContent='Choose a valid image file.'}finally{URL.revokeObjectURL(url)}};return}
 u.oninput=()=>{if(u.type==='range')u.previousElementSibling.value=u.value;request()};u.oninput()
 })
 $('save').onclick=()=>{render();let a=document.createElement('a');a.href=canvas.toDataURL();a.download='AvioWeave-'+(card?val('title'):val('model')).replace(/[^a-z0-9-]/gi,'-')+'.png';a.click()}
 $('reset').onclick=()=>location.reload()
 render()
}
start().catch(e=>{$('info').textContent='Cannot load studio. Keep the extracted folders together.';console.error(e)})
