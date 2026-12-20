import * as T from 'three'
// Cluster vertices on an object-relative grid. Preserve the original triangle
// colours and recompute face normals after dropping collapsed triangles.
const cache=new WeakMap<T.BufferGeometry,T.BufferGeometry[]>()
export function detail(g:T.BufferGeometry,level:number){
 if(!level)return g
 const row=cache.get(g)||[]
 if(row[level])return row[level]
 cache.set(g,row)
 g.computeBoundingBox()
 const min=g.boundingBox!.min,size=g.boundingBox!.getSize(new T.Vector3())
 const bins=level===1?6:3,position=g.getAttribute('position'),colors=g.getAttribute('color')
 const group=new Map<number,T.Vector4>(),ids:number[]=[]
 for(let i=0;i<position.count;i++){
 const u=Math.round((position.getX(i)-min.x)*bins/(size.x||1)),v=Math.round((position.getY(i)-min.y)*bins/(size.y||1)),w=Math.round((position.getZ(i)-min.z)*bins/(size.z||1))
 const id=u+v*16+w*256
 const cell=group.get(id)||new T.Vector4(0,0,0,0)
 cell.x+=position.getX(i);cell.y+=position.getY(i);cell.z+=position.getZ(i);cell.w++
 group.set(id,cell);ids.push(id)
 }
 const P:number[]=[],C:number[]=[],used=new Set<string>(),index=g.index
 for(let i=0;i<(index?.count||position.count);i+=3){
 const corners=[0,1,2].map(n=>index?index.getX(i+n):i+n)
 const bins=corners.map(j=>ids[j]),key=bins.slice().sort().join(',')
 if(new Set(bins).size<3||used.has(key))continue
 used.add(key)
 for(const j of corners){
 const c=group.get(ids[j])!
 P.push(c.x/c.w,c.y/c.w,c.z/c.w)
 C.push(colors.getX(j),colors.getY(j),colors.getZ(j))
 }
 }
 if(P.length<36)return row[level]=g
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('color',new T.Float32BufferAttribute(C,3));geo.computeVertexNormals();geo.userData.shared=true
 return row[level]=geo
}
