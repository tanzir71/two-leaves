import './ui/style.css'
import {Timer} from 'three'
import {panelCss} from './ui/pixel'
import {axis,controls,element,held,tapped,pressed,tone,stickRun} from './ui/input'
import {teaHud,menu,receipt,button,driveHud,shortcuts} from './ui/hud'
import * as screens from './ui/screens'
import {newSeed} from './jobs/rng'
import {act,newRun,summary,type Run,type Row} from './jobs/run'
import {makeSaves,autosave} from './jobs/save'
import {loadMap,dist,point,type MapData} from './world/map'
import {View,type Frame} from './render/view'
import {walk} from './sim/motion'
import {switchCar,needs,traffic,drive} from './sim/road'
import {newShift,tip,beat,stepShift} from './sim/tea'
import {MOVE,TEA,VIEW,CARE,ROADWAY} from './tuning'
const dt=MOVE.tickS
class Game{
 view:View
 timer=new Timer()
 store=makeSaves()
 p!:Frame
 r!:Run
 ready=false;quick=false;live=false
 ox=0;oz=0;remainder=0;hudAt=0;guide=false;msg='';until=0
 who='woman';season='spring';seed=newSeed();row!:Row;persist=this.store.persistent
 constructor(public map:MapData){this.view=new View(map)}
 async start(){
 await this.view.start();this.timer.connect(document)
 controls(a=>this.action(a))
 autosave(this.store,()=>this.capture())
 this.title();requestAnimationFrame(this.loop)
 }
 get playing(){return this.ready&&!element('menu').childElementCount}
 title(){this.ready=this.live=false;screens.title(this.store.loadRun(),this.persist)}
 say=(t:string)=>{this.msg=t;this.until=this.p.clock+1.8}
 capture(){
 if(!this.live||this.quick)return null
 const {shift,...pose}=this.p
 this.r.pose=pose;this.r.sim=shift||null
 if(!this.p.border)this.r.safePose={...pose,traffic:[]}
 return this.r
 }
 save(){const r=this.capture();if(r&&!this.store.saveRun(r))this.persist=false}
 async enter(){
 this.ready=false
 const p=this.p;this.ox=p.x;this.oz=p.z;this.remainder=this.until=this.hudAt=0;this.guide=false
 menu(screens.head('Sylhet')+'Loading the local map…')
 await this.view.rebuild(p);this.view.draw(p,p.x,p.z,false)
 menu();this.ready=this.live=true;this.save()
 }
 async begin(quick=false,resume=false){
 this.quick=quick
 const r=this.r=resume?this.store.loadRun()!:newRun({seed:quick?newSeed():this.seed,season:this.season,who:this.who,cards:this.store.cards()})
 if(!resume&&!quick){const old=this.store.loadRun();if(old)this.store.addRun(summary(old,Date.now()));this.store.clearRun()}
 const site=this.map.places[quick?1:0],pos=point(site.road),start=site.sections?.[0]
 const saved=r.pose?.border?r.safePose:r.pose
 this.p=saved?{...saved,shift:r.sim||undefined}:{x:pos.x+2,z:pos.z,yaw:1,speed:0,clock:0,season:r.season,mode:'foot',traffic:[],car:{...pos,yaw:-2.75,speed:0},cool:0,repair:0,border:0,steady:0}
 if(quick&&start)Object.assign(this.p,{x:start.x+2,z:start.z+2,season:'spring',shift:newShift({seed:r.seed,sections:site.sections!,weigh:site.weigh!,season:'spring',kg:MOVE.firstKg})})
 await this.view.picker(r.who)
 await this.enter()
 }
 pause(){this.save();if(this.quick)menu(screens.head('Practice paused')+button('play','Keep playing','mustard')+button('title','Title'))
 else screens.paused(this.r,this.persist)}
 end(){
 this.row=summary(this.r,Date.now());this.store.addRun(this.row);this.store.clearRun()
 this.live=this.ready=false;screens.share(this.row,true)
 }
 action(a:string){
 const r=this.r,p=this.p
 if(a==='escape'){if(this.playing)this.pause();else if(this.live&&this.ready&&!p.shift?.over)menu();else if(!this.live)this.title();return}
 if(a==='new'||a.startsWith('season-')||a.startsWith('who-')||a==='replay'){
 if(a==='new')this.seed=newSeed()
 else if(a==='replay'){this.seed=this.row.seed;this.season=this.row.season}
 else{this.seed=(element('seed') as HTMLInputElement).value
 if(a.startsWith('season-'))this.season=a.slice(7);else this.who=a.slice(4)}
 screens.fresh(this.season,this.who,this.seed,!!this.store.loadRun());return
 }
 if(a.startsWith('row-')){this.row=this.store.runs()[+a.slice(4)];screens.share(this.row);return}
 if(a.startsWith('care-')){
 const key=a.slice(5) as 'tea'|'meal'|'water'|'gasPerFill'|'repair',n=r.needs
 if(!act.spend(r,CARE[key]))return screens.stall(r,'Not enough taka.')
 if(key==='repair')n.vehicle=1
 else if(key==='gasPerFill')n.fuel=1
 else{n.energy=Math.min(1,n.energy+CARE[(key+'Energy') as 'teaEnergy']);if(key==='tea')p.steady=CARE.steadyS}
 this.save();screens.stall(r,'All set.');return
 }
 switch(a){
 case 'again':case 'quick':void this.begin(true);break
 case 'start':this.seed=(element('seed') as HTMLInputElement).value.trim()||newSeed();void this.begin();break
 case 'resume':void this.begin(false,true);break
 case 'pause':this.pause();break
 case 'play':menu();break
 case 'title':this.title();break
 case 'quit':this.save();this.title();break
 case 'back':if(this.live)this.pause();else this.title();break
 case 'end':menu(screens.head('End this run?')+button('play','Keep playing','mustard')+button('finish','End and archive'));break
 case 'finish':this.end();break
 case 'past':screens.history(this.store.runs());break
 case 'data':screens.files();(element('import') as HTMLInputElement).onchange=async e=>{
 const file=(e.target as HTMLInputElement).files?.[0];if(!file)return
 try{const result=this.store.importAll(await file.text(),!this.store.loadRun());screens.files(result.ok?'Added '+result.added+' past runs.':'Could not read this backup.')}catch{screens.files('Could not read this backup.')}
 };break
 case 'export':screens.download(URL.createObjectURL(new Blob([this.store.exportAll()],{type:'text/plain'})),'two-leaves.txt');break
 }
 }
 nearShop(){return dist(this.p,point(this.view.region.near.board))<ROADWAY.serviceM}
 update(){
 const [h,v]=axis(),p=this.p,r=this.r,w=this.view.region,S=p.shift
 p.clock+=dt
 const run=(held('shift')||stickRun())&&r.needs.energy>0
 needs(r,p,dt,run&&p.mode==='foot',!!S||Math.abs(p.speed)>.1)
 if(p.mode==='foot')walk(p,w,h,v,run,!!S&&held('f'),dt,S)
 if(!S){
 if(tapped('e')){if(switchCar(p,w))void this.view.rebuild(p);else this.say('Walk up to your CNG')}
 if(tapped('r')&&this.nearShop()){screens.stall(r);return}
 if(p.mode==='cng'){
 if(tapped(' ')){tone(390,.3);if(!r.needs.fuel)r.needs.fuel=ROADWAY.assistM/CARE.fuelM}
 if(r.needs.vehicle>0)drive(p,w,r,h,-v,dt,false)
 }
 traffic(r,p,w,dt,this.say)
 return
 }
 if(tapped('t'))this.guide=!this.guide
 if(tapped('f'))beat(S)
 if(tapped('e')&&dist(p,S.weigh)<MOVE.scaleM){this.say('Weighed '+tip(S).toFixed(1)+' kg');this.guide=false}
 const ev=stepShift(S,dt,{x:p.x,z:p.z,plucking:held('f')||S.t-S.beat.last<.32,pace:p.speed/TEA.walkMs})
 if(ev.horn){tone();menu(receipt(S)+screens.group(button('again','Again','mustard'),button('title','Title')))}
 }
 hud(){
 const p=this.p,r=this.r,w=this.view.region,m=this.until>p.clock?this.msg:''
 return (p.shift?teaHud(p,p.shift,w,this.guide,m,r):driveHud(p,r,w,m,dist(p,p.car)<=ROADWAY.enterM,this.nearShop()))+shortcuts()
 }
 loop=(ms:number)=>{
 requestAnimationFrame(this.loop);this.timer.update(ms)
 if(!this.playing||document.hidden)return
 const p=this.p
 this.remainder+=Math.min(.2,this.timer.getDelta())
 while(this.remainder>=dt){this.ox=p.x;this.oz=p.z;this.update();pressed.clear();this.remainder-=dt;if(!this.playing)return}
 this.view.draw(p,this.ox+(p.x-this.ox)*this.remainder/dt,this.oz+(p.z-this.oz)*this.remainder/dt,held('f'))
 if(p.clock>=this.hudAt){this.hudAt=p.clock+1/VIEW.hudHz;element('hud').innerHTML=this.hud()}
 }
}
document.head.appendChild(document.createElement('style')).textContent=panelCss()
async function boot(){
 const [map]=await Promise.all([loadMap(),document.fonts.load('700 18px "Anek Bangla"')])
 await new Game(map).start()
}
boot().catch(e=>{console.error(e);menu('<h1 class="t-head">Two Leaves</h1>Check your connection and WebGL support.<button class="btn p-mustard" onclick="location.reload()">Retry</button>')})

