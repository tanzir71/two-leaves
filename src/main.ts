import './ui/style.css'
import {Timer} from 'three'
import {panelCss} from './ui/pixel.js'
import {axis,controls,element,held,tapped,pressed,tone} from './ui/input'
import {teaHud,menu,receipt,button} from './ui/hud'
import {newSeed} from './jobs/rng'
import {loadMap,dist} from './world/map'
import {View,type Frame} from './render/view'
import {walk} from './sim/motion'
import {newShift,tip,beat,stepShift} from './sim/tea'
import {MOVE,TEA,VIEW} from './tuning'
document.head.appendChild(document.createElement('style')).textContent=panelCss()
async function boot(){
 const [world]=await Promise.all([loadMap(),document.fonts.load('700 18px "Anek Bangla"')])
 const view=new View(world);await view.start()
 const timer=new Timer();timer.connect(document)
 const dt=MOVE.tickS
 let p:Frame,ox=0,oz=0,remainder=0,hudAt=0,ready=false,guide=false,msg='',until=0
 function say(t:string){msg=t;until=p.clock+1.5}
 async function begin(){
 ready=false
 const site=world.places[1],start=site.sections![0]
 p={x:start.x+2,z:start.z+2,yaw:1,speed:0,clock:0,season:'spring',shift:newShift({seed:newSeed(),sections:site.sections!,weigh:site.weigh!,season:'spring',kg:MOVE.firstKg})}
 ox=p.x;oz=p.z;guide=false;until=hudAt=0
 await view.rebuild(p);menu();ready=true
 }
 controls(a=>{if(a==='again')void begin()})
 function update(){
 const [h,v]=axis(),S=p.shift!
 p.clock+=dt
 walk(p,view.region,h,v,held('shift')||Math.hypot(h,v)>.96&&!held('w')&&!held('s')&&!held('a')&&!held('d'),held('f'),dt,S)
 if(tapped('t'))guide=!guide
 if(tapped('f'))beat(S)
 if(tapped('e')&&dist(p,S.weigh)<MOVE.scaleM){say('Weighed '+tip(S).toFixed(1)+' kg');guide=false}
 const ev=stepShift(S,dt,{x:p.x,z:p.z,plucking:held('f')||S.t-S.beat.last<.32,pace:p.speed/TEA.walkMs})
 if(ev.horn){tone();menu(receipt(S)+button('again','Again','mustard'))}
 }
 function loop(ms:number){
 requestAnimationFrame(loop)
 timer.update(ms)
 if(!ready||element('menu').childElementCount||document.hidden)return
 remainder+=Math.min(.2,timer.getDelta())
 while(remainder>=dt){ox=p.x;oz=p.z;update();pressed.clear();remainder-=dt;if(element('menu').childElementCount)break}
 view.draw(p,ox+(p.x-ox)*remainder/dt,oz+(p.z-oz)*remainder/dt,held('f'))
 if(p.clock>=hudAt){hudAt=p.clock+1/VIEW.hudHz;element('hud').innerHTML=teaHud(p,p.shift!,view.region,guide,until>p.clock?msg:'')}
 }
 await begin();requestAnimationFrame(loop)
}
boot().catch(e=>{console.error(e);menu('<h1 class="t-head">Two Leaves</h1>Check your connection and WebGL support.<button class="btn p-mustard" onclick="location.reload()">Retry</button>')})

