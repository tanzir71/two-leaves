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
import {line,board,chart} from './ui/jobs'
import {stageText,jobTitle} from './ui/text.en'
import {way,time} from './ui/hud'
import * as P from './ui/parts'
import {pads} from './ui/input'
import {slip} from './sim/tea'
import {offersFor,seasonOf,toolAdds} from './jobs/run'
import {launch,sample,sail,routeAhead} from './sim/boat'
import type {Job} from './jobs/generator'
import {JOB,PACE,MOVE,TEA,VIEW,CARE,ROADWAY} from './tuning'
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
 this.routes=await (await fetch('./world/routes.json')).json()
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
 this.route();await this.view.picker(r.who)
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
 if(a==='jobs'||a==='reroll'){if(a==='reroll')act.reroll(r);this.jobs();return}
 if(a.startsWith('take-')){act.take(r,this.offers[+a.slice(5)]);p.calm=1;this.stage();return}
 if(a==='chart'){chart(this.map.places,p,this.path,this.stageNow||this.view.region.near);return}
 if(a==='abandon'){this.complete(false);return}
 if(a==='stage'){this.advance();return}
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
 routes:Record<string,number[][]>={}
 path:number[][]=[]
 offers:Job[]=[]
 get stageNow(){return this.r?.job?.stages[this.r.stage]}
 jobs(){
 const r=this.r
 if(!r.job){
 r.siteId=this.view.region.near.id
 const list=offersFor(this.map.places,r)
 for(let i=1;i<=12;i++)list.push(...offersFor(this.map.places,{...r,reroll:r.reroll+i}))
 this.offers=[]
 for(const j of list)if(['tea','ride','ferry'].includes(j.type)&&!this.offers.some(o=>o.type===j.type))this.offers.push(j)
 }
 board(r,this.offers)
 }
 route(){
 const s=this.stageNow,r=this.r
 this.path=[]
 if(!s)return
 const site=this.map.places[s.site]
 if(s.kind==='drive'){
 const i=r.siteId,j=site.id,k=Math.min(i,j)+'-'+Math.max(i,j)
 this.path=(this.routes[k]||[]).slice();if(i>j)this.path.reverse()
 }else if(this.p.mode==='boat'&&site.boat){this.path=site.boat.p.slice();if(s.kind==='deliver')this.path.reverse()}
 }
 stage(){
 const s=this.stageNow!,r=this.r,p=this.p,j=r.job!,site=this.map.places[s.site],q=s.p
 p.elapsed=0;p.speed=0
 if(s.kind==='shift'){
 const sections=q.sections.map(n=>site.sections![n]),a=sections[0]
 Object.assign(p,{mode:'foot',x:a.x+2,z:a.z+2,traffic:[]})
 p.shift=newShift({seed:j.id,sections,weigh:site.weigh!,season:p.season,kg:q.kg,shiftS:q.shiftS,twists:j.twists,capacityKg:TEA.basketKg+toolAdds(r,'basket'),steady:p.steady?CARE.steadyHands:1})
 }else if(s.kind==='drive'){
 Object.assign(p,p.car,{mode:'cng'})
 }else if(s.kind==='board'&&site.ghat&&j.type!=='ride'&&j.type!=='trail'&&j.type!=='flush'){
 p.mode='boat';p.trip=launch(site,j.type);p.traffic=[]
 Object.assign(p,sample(p.trip.path,0))
 }else if(s.kind==='board'){
 Object.assign(p,point(site.board),{mode:'foot'})
 }
 this.route()
 if(['board','shift','drive'].includes(s.kind))void this.enter()
 else{menu();this.save()}
 }
 advance(){
 const r=this.r,s=this.stageNow!,site=this.map.places[s.site]
 if(s.kind==='transfer'){
 const pos=point(site.road)
 Object.assign(this.p,pos,{mode:'foot',traffic:[],car:{...pos,speed:0,yaw:1}})
 }
 if(act.stageDone(r)==='done')this.complete(true)
 else this.stage()
 }
 complete(win:boolean){
 const p=this.p,r=this.r,j=r.job!,S=p.shift,site=this.map.places[win?j.site:this.view.region.near.id]
 const data=S?slip(S):{result:p.calm??1}
 const reward=win?act.complete(r,data):null
 if(!win)act.fail(r)
 if(r.over){this.end();return}
 r.siteId=site.id
 Object.assign(p,point(site.board),{speed:0,mode:'foot',traffic:[],trip:undefined,shift:undefined,season:seasonOf(r)})
 Object.assign(p.car,point(site.road),{speed:0})
 this.path=[]
 this.save()
 const summary=(S?receipt(S):screens.head(win?'Job complete':'Job lost')+P.title(jobTitle(j)))+(reward?P.row('Taka earned',reward.pay)+P.row('Points','+'+reward.score):P.row('Good name',r.lives+' / 3'))
 void this.enter().then(()=>menu(summary+screens.group(button('jobs','Next job','mustard'),button('play','Explore'))))
 }
 stepStage(){
 const p=this.p,r=this.r,s=this.stageNow
 if(!s)return false
 p.elapsed=(p.elapsed||0)+dt;r.jobClockS+=dt
 const d=dist(p,s),inRange=d<s.radiusM
 const interact=tapped('e')
 if(s.kind==='transfer'){if(p.elapsed>=PACE.transferS)this.advance();return true}
 if(s.kind==='board'){if(interact&&inRange)this.advance();return true}
 if(s.kind==='drive'&&inRange&&Math.abs(p.speed)<JOB.arrivalMs){this.advance();return true}
 if(s.kind==='cruise'&&inRange){this.advance();return true}
 if(s.kind==='wait'&&inRange){r.stageProgress+=dt;if(r.stageProgress>=s.p.s){this.advance();return true}}
 if(s.kind==='deliver'&&inRange&&interact){this.advance();return true}
 if(s.kind==='weigh'){
 if(interact&&d<MOVE.scaleM){tip(p.shift!);this.advance();return true}
 if(p.elapsed>JOB.weighS){this.advance();return true}
 }
 return false
 }
 jobHud(msg:string){
 const p=this.p,r=this.r,w=this.view.region,s=this.stageNow,j=r.job
 const extra=shortcuts(this.quick?'':button('jobs','Jobs')+button('chart','Map'))
 if(p.shift)return teaHud(p,p.shift,w,this.guide,msg,r)+extra
 const goal=s||w.near,close=dist(p,p.car)<=ROADWAY.enterM
 let strip='',hint=''
 if(s&&j){
 const active=dist(p,s)<s.radiusM
 const eta=j.timeLimitS?' · '+time(j.timeLimitS-r.jobClockS):''
 let info=way(p,goal)+eta
 if(s.kind==='drive'||s.kind==='cruise')hint=dist(p,goal)<14?'Release gas to stop':'Hold T to follow the route'
 if(s.kind==='transfer')info='Arrive in '+time(PACE.transferS-(p.elapsed||0))
 if(s.kind==='wait')info=active?'Wait '+time(s.p.s-r.stageProgress):info
 if(['board','deliver'].includes(s.kind)&&active)hint='E · '+(s.kind==='board'?'Board':'Finish')
 strip=P.task(r.jobIndex+1,stageText(s),info,null)
 }else hint='J · Choose a job'
 const html=driveHud(p,r,w,msg||hint,close,this.nearShop(),goal,strip,line(p,this.path))
 if(p.mode==='boat'||s?.kind==='drive'||s?.kind==='board')pads(...s?.kind==='board'?[['e','Board']]:[...[s?.kind==='deliver'?['e','Finish']:['t','Route']],['w','Go']])
 return html+extra
 }
 nearShop(){return dist(this.p,point(this.view.region.near.board))<ROADWAY.serviceM}
 update(){
 const [h,v]=axis(),p=this.p,r=this.r,w=this.view.region,S=p.shift
 p.clock+=dt
 if(!this.quick){
 if(tapped('j')){this.jobs();return}
 if(tapped('m')){this.action('chart');return}
 if(this.stepStage())return
 }
 let steer=h,gas=-v
 if(held('t')&&this.path.length>1&&!S){
 const dest=routeAhead(p,this.path,p.mode==='boat'?8:6)
 const diff=Math.atan2(dest.x-p.x,dest.z-p.z)-p.yaw
 const turn=Math.atan2(Math.sin(diff),Math.cos(diff))
 steer=Math.max(-1,Math.min(1,-turn*2.5))
 gas=dist(p,this.stageNow!)<6?0:Math.abs(turn)>.6?.25:.85
 }
 if(p.mode==='boat'&&p.trip){
 needs(r,p,dt,false)
 if(r.needs.vehicle>0)sail(p,p.trip,w,r,steer,gas,held('shift'),dt,this.say)
 return
 }
 const run=(held('shift')||stickRun())&&r.needs.energy>0
 needs(r,p,dt,run&&p.mode==='foot',!!S||Math.abs(p.speed)>.1)
 if(p.mode==='foot')walk(p,w,h,v,run,!!S&&held('f'),dt,S)
 if(!S){
 if(p.mode==='boat')return
 if(tapped('e')){if(switchCar(p,w))void this.view.rebuild(p);else this.say('Walk up to your CNG')}
 if(tapped('r')&&this.nearShop()){screens.stall(r);return}
 if(p.mode==='cng'){
 if(tapped(' ')){tone(390,.3);if(!r.needs.fuel)r.needs.fuel=ROADWAY.assistM/CARE.fuelM}
 if(r.needs.vehicle>0)drive(p,w,r,steer,gas,dt,r.job?.twists.includes('rain')||false)
 }
 traffic(r,p,w,dt,this.say)
 return
 }
 if(S.over)return
 if(tapped('t'))this.guide=!this.guide
 if(tapped('f'))beat(S)
 if(tapped('e')&&dist(p,S.weigh)<MOVE.scaleM){this.say('Weighed '+tip(S).toFixed(1)+' kg');this.guide=false}
 const ev=stepShift(S,dt,{x:p.x,z:p.z,plucking:held('f')||S.t-S.beat.last<.32,pace:p.speed/TEA.walkMs})
 if(ev.horn){tone();if(r.job){this.advance();return}menu(receipt(S)+screens.group(button('again','Again','mustard'),button('title','Title')))}
 }
 hud(){
 const p=this.p,r=this.r,w=this.view.region,m=this.until>p.clock?this.msg:''
 return this.jobHud(m)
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

