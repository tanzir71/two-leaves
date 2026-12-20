export const down=new Set<string>(),pressed=new Set<string>()
let sx=0,sy=0,stickId=-1
export const axis=()=>[sx+Number(down.has('d'))-Number(down.has('a')),sy+Number(down.has('s'))-Number(down.has('w'))]
export const stickRun=()=>Math.hypot(sx,sy)>.95
export const held=(key:string)=>down.has(key)
export const tapped=(key:string)=>pressed.has(key)
export function clearInput(){sx=sy=0;down.clear();pressed.clear();stickId=-1}
const keys:Record<string,string>={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'}
let audio:AudioContext|undefined
function start(){audio??=new AudioContext();if(audio.state==='suspended')void audio.resume()}
export function tone(hz=260,s=.55){
 if(!audio)return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='triangle';o.frequency.value=hz;g.gain.value=.14;g.gain.exponentialRampToValueAtTime(.001,t+s)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+s)
}
export const element=(id:string)=>document.getElementById(id)!
export function controls(action:(key:string)=>void){
 const stick=element('touch')
 stick.innerHTML='<div id="stick" class="p-slot"><span id="thumb" class="p-paper"></span></div><div id="pads"></div>'
 const key=(e:KeyboardEvent)=>keys[e.key.toLowerCase()]||e.key.toLowerCase()
 addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target instanceof HTMLInputElement)return
 start();if(element('menu').childElementCount||key(e)==='escape'){if(key(e)==='escape')action('escape');return}
 if(key(e)===' '||key(e)==='enter')e.preventDefault()
 down.add(key(e));pressed.add(key(e))})
 addEventListener('keyup',e=>down.delete(key(e)))
 addEventListener('blur',clearInput)
 document.addEventListener('click',e=>{const a=(e.target as Element).closest<HTMLElement>('[data-act]');if(a){start();action(a.dataset.act!)}})
 const move=(e:PointerEvent)=>{
 if(e.pointerId!==stickId)return
 const b=element('stick').getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,m=Math.max(36,Math.hypot(x,y))
 sx=x/m;sy=y/m;element('thumb').style.transform=`translate(${sx*36}px,${sy*36}px)`
 }
 const active=new Map<number,string>()
 stick.onpointerdown=e=>{
 const b=(e.target as Element).closest<HTMLElement>('[data-key],#stick');if(!b)return
 start();b.setPointerCapture(e.pointerId)
 if(b.id==='stick'){stickId=e.pointerId;move(e)}
 else{const k=b.dataset.key!;active.set(e.pointerId,k);pressed.add(k);down.add(k)}
 }
 stick.onpointermove=e=>{move(e)
 const key=active.get(e.pointerId)
 if(key==='w'||key==='s'){
 const v=e.clientY>element('pads').getBoundingClientRect().bottom-12?'s':'w'
 if(key!==v){down.delete(key);down.add(v);active.set(e.pointerId,v)}
 }
 }
 stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
 if(e.pointerId===stickId){stickId=-1;sx=sy=0;element('thumb').style.transform=''}
 const k=active.get(e.pointerId);if(k)down.delete(k);active.delete(e.pointerId)
 }
}
let last=''
export function pads(...buttons:string[][]){
 const html=buttons.map(([k,t],i)=>`<button class="p-${i===buttons.length-1?'mustard':'ink'} t-body" data-key="${k}">${t}</button>`).join('')
 if(last!==html){element('pads').innerHTML=html;last=html}
}
