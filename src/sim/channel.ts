import {dist,type Region,type Point,point} from '../world/map'
import type {Way} from './stones'
import {MOVE,CHANNEL} from '../tuning'
export type Recovery={heaps:Point[],index:number,dig:number,held:boolean,hold:number,drop:number,returned:number}
// One flood fill per destination, shared by all boats. Each edge is sampled at
// sub-metre intervals so diagonal steps cannot cut across a bend.
export class Channel{
 ox:number;oz:number;cols:number;rows:number
 water:Uint8Array
 directions=new Map<number,Int32Array>()
 constructor(public region:Region,points:Point[]){
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z),margin=CHANNEL.marginM
 this.ox=Math.min(...xs)-margin;this.oz=Math.min(...zs)-margin
 this.cols=1+Math.ceil((Math.max(...xs)+margin-this.ox)/CHANNEL.cellM)
 this.rows=1+Math.ceil((Math.max(...zs)+margin-this.oz)/CHANNEL.cellM)
 this.water=new Uint8Array(this.cols*this.rows)
 for(let i=0;i<this.water.length;i++)if(this.wet(this.at(i)))this.water[i]=1
 }
 wet(a:Point){return !this.region.out(a.x,a.z)&&this.region.edge(a.x,a.z)>MOVE.shoalM}
 at(i:number){return {x:this.ox+i%this.cols*CHANNEL.cellM,z:this.oz+Math.floor(i/this.cols)*CHANNEL.cellM}}
 index(a:Point){return Math.round((a.x-this.ox)/CHANNEL.cellM)+this.cols*Math.round((a.z-this.oz)/CHANNEL.cellM)}
 clear(a:Point,b:Point){
 const n=Math.ceil(dist(a,b)*2)
 for(let j=1;j<=n;j++)if(!this.wet({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n}))return false
 return true
 }
 field(target:Point){
 const goal=this.index(target),cached=this.directions.get(goal)
 if(cached)return cached
 const n=this.water.length,next=new Int32Array(n).fill(-1),queue=new Int32Array(n)
 next[goal]=goal;queue[0]=goal
 const c=this.cols,dirs=[1,-1,c,-c,c+1,c-1,1-c,-1-c]
 for(let i=0,end=1;i<end;i++){
 const j=queue[i],a=this.at(j)
 for(const d of dirs){
 const k=j+d
 if(!this.water[k]||next[k]!==-1||Math.abs(k%c-j%c)>1)continue
 const b=this.at(k)
 if(this.region.edge(a.x,a.z)<8&&!this.clear(a,b))continue
 next[k]=j;queue[end++]=k
 }}
 this.directions.set(goal,next);return next
 }
 path(a:Point,b:Point){
 const next=this.field(b),points=[[a.x,a.z]]
 let k=this.index(a)
 if(!(next[k]>=0)){
 let best=Infinity
 for(let i=0;i<next.length;i++)if(next[i]>=0&&dist(a,this.at(i))<best&&this.clear(a,this.at(i))){best=dist(a,this.at(i));k=i}
 }
 for(let n=0;n<next.length&&next[k]>=0&&next[k]!==k;n++){
 const p=this.at(k);points.push([p.x,p.z]);k=next[k]
 }
 points.push([b.x,b.z]);return points
 }
 tracks=new Map<number,{x:number,z:number,path:number[][],i:number}>()
 move:Way=(a,to,m)=>{
 let track=this.tracks.get(a.id)
 if(!track||track.x!==to[0]||track.z!==to[1]){
 track={...point(to),path:this.path(a,point(to)),i:1};this.tracks.set(a.id,track)
 }
 while(track.i<track.path.length-1&&dist(a,point(track.path[track.i]))<.3)track.i++
 const b=point(track.path[track.i]),k=Math.min(1,m/(dist(a,b)||1))
 const n={x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k}
 return this.wet(n)?[n.x,n.z]:[a.x,a.z]
 }
 heaps(start:Point,count:number){
 const next=this.field(start),banks:Point[]=[]
 for(let i=0;i<next.length;i++){
 if(next[i]<0)continue
 const b=this.at(i),s=this.region.edge(b.x,b.z)
 if(s<1||s>4||dist(start,b)>CHANNEL.heapRangeM||this.region.out(b.x,b.z))continue
 banks.push(b)
 }
 banks.sort((a,b)=>dist(a,start)-dist(b,start))
 const result:Point[]=[]
 for(const b of banks)if(result.every(q=>dist(q,b)>CHANNEL.heapGapM)){result.push(b);if(result.length===count)break}
 while(result.length<count)result.push(banks[result.length]||start)
 return result
 }
}
