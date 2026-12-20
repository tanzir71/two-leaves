import * as T from 'three'
import {initModels,terrain,disposeScene,person,TEA} from './terrain.js'
import {MOOD,U} from './look.js'
import type {Actor} from '../sim/motion'
import {type Shift,stateOf} from '../sim/tea'
import type {MapData,Region} from '../world/map'
import {VIEW} from '../tuning'
export type Frame=Actor&{season:string,shift?:Shift,clock:number}
export type Prop=[string,number,number,number?,number?,number?]
type Batch={scene:T.Group,bindings:{b:{age:number},m:T.InstancedMesh,i:number,state:string}[]}
export class View{
 renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')!,antialias:true})
 scene=new T.Scene()
 camera=new T.OrthographicCamera(-1,1,1,-1,1,900)
 sun=new T.DirectionalLight()
 hemi=new T.HemisphereLight()
 player!:T.Object3D
 region!:Region
 batch?:Batch
 x=0;z=0;generation=0;busy=false;lastLeaf=-1
 constructor(public world:MapData){
 const r=this.renderer;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 this.sun.castShadow=true;this.sun.shadow.mapSize.setScalar(VIEW.shadowPx)
 Object.assign(this.sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:1,far:420})
 this.sun.shadow.bias=-.0006;this.sun.shadow.normalBias=.12
 this.scene.add(this.sun,this.sun.target,this.hemi)
 this.resize();addEventListener('resize',()=>this.resize())
 }
 resize(){this.renderer.setSize(innerWidth,innerHeight);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))}
 async start(){
 await initModels();this.player=await person({who:'picker_woman'});this.scene.add(this.player)
 }
 async rebuild(p:Frame){
 const id=++this.generation;this.busy=true
 const x=Math.round(p.x/14)*14,z=Math.round(p.z/14)*14,size=140
 const w=await this.world.region(x,z,330,p.season)
 const props:Prop[]=[]
 const batch:Batch=await terrain(w,{x,z,size,mood:'day',people:[{x:p.x-x,z:p.z-z}],props},p.shift)
 if(id!==this.generation){disposeScene(batch.scene);return}
 if(this.batch){this.scene.remove(this.batch.scene);disposeScene(this.batch.scene)}
 this.x=x;this.z=z;this.region=w;this.batch=batch;this.scene.add(batch.scene);this.busy=false;this.lastLeaf=-1
 }
 draw(p:Frame,x:number,z:number,picking:boolean){
 if(!this.busy&&Math.hypot(x-this.x,z-this.z)>24)void this.rebuild(p)
 const w=this.region,t=p.clock,cam=this.camera,view=VIEW.footM,k=innerWidth/innerHeight
 const e=w.edge(x,z),road=w.road(x,z)[0]<0,base=Math.max(w.height(x,z),road&&e>-2?1.5:-.35)+(road?.32:0)
 const o=this.player;o.position.set(x,base,z);o.rotation.y=p.yaw
 const swing=Math.sin(t*10)*Math.min(1,p.speed)*.55
 for(const a of ['l','r']){
 const d=a==='l'?1:-1
 const leg=o.getObjectByName('leg_'+a),arm=o.getObjectByName('arm_'+a)
 if(leg)leg.rotation.x=swing*d
 if(arm)arm.rotation.x=picking?-1.2+Math.sin(t*16)*.4*d:-swing*d
 }
 if(p.shift&&(this.lastLeaf<0||t-this.lastLeaf>.2)){
 this.lastLeaf=t
 for(const b of this.batch!.bindings){const s=stateOf(b.b.age);if(b.state!==s){
 b.m.setColorAt(b.i,leafColors[s]); b.m.instanceColor!.needsUpdate=true;b.state=s}}
 }
 const M=MOOD.day,L=this.sun,ax=Math.round(x*10)/10,az=Math.round(z*10)/10
 L.color.set(M.sun);L.intensity=M.sunI;L.position.set(ax+M.dir[0]*160,base+M.dir[1]*160,az+M.dir[2]*160);L.target.position.set(ax,base,az)
 this.hemi.color.set(M.sky);this.hemi.groundColor.set(M.ground);this.hemi.intensity=M.hemiI
 U.uTime.value=t;U.uFocus.value.set(x,0,z);U.uFog.value.set(view*1.4,view*2);U.uFogC.value.set(M.fog);U.uTint.value.fromArray(M.tint);this.scene.background=U.uFogC.value
 cam.left=-view*k/2;cam.right=-cam.left;cam.top=view/2;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 cam.position.set(x+210,base+210,z+210);cam.lookAt(x,base,z)
 this.renderer.render(this.scene,cam)
 }
}
const leafColors={fresh:new T.Color(TEA.fresh),coarse:new T.Color(TEA.coarse),plucked:new T.Color(TEA.plucked)}
