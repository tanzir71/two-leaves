import * as T from 'three'
// Cluster vertices on an object-relative grid. Preserve the original triangle
// colours and recompute face normals after dropping collapsed triangles.
const cache = new WeakMap<T.BufferGeometry, T.BufferGeometry[]>()
export function detail(g: T.BufferGeometry, level: number) {
  if (!level) return g
  const row = cache.get(g) || []
  if (row[level]) return row[level]
  cache.set(g, row)
  g.computeBoundingBox()
  const min = g.boundingBox!.min,
    size = g.boundingBox!.getSize(new T.Vector3())
  const bins = level === 1 ? 6 : 3,
    position = g.getAttribute('position'),
    colors = g.getAttribute('color')
  const group = new Map<number, T.Vector4>(),
    ids: number[] = []
  for (let i = 0; i < position.count; i++) {
    const u = Math.round(((position.getX(i) - min.x) * bins) / (size.x || 1)),
      v = Math.round(((position.getY(i) - min.y) * bins) / (size.y || 1)),
      w = Math.round(((position.getZ(i) - min.z) * bins) / (size.z || 1))
    const id = u + v * 16 + w * 256
    const cell = group.get(id) || new T.Vector4(0, 0, 0, 0)
    cell.x += position.getX(i)
    cell.y += position.getY(i)
    cell.z += position.getZ(i)
    cell.w++
    group.set(id, cell)
    ids.push(id)
  }
  const P: number[] = [],
    C: number[] = [],
    used = new Set<string>(),
    index = g.index
  for (let i = 0; i < (index?.count || position.count); i += 3) {
    const corners = [0, 1, 2].map((n) => (index ? index.getX(i + n) : i + n))
    const bins = corners.map((j) => ids[j]),
      key = bins.slice().sort().join(',')
    if (new Set(bins).size < 3 || used.has(key)) continue
    used.add(key)
    for (const j of corners) {
      const c = group.get(ids[j])!
      P.push(c.x / c.w, c.y / c.w, c.z / c.w)
      C.push(colors.getX(j), colors.getY(j), colors.getZ(j))
    }
  }
  if (P.length < 36) return (row[level] = g)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(P, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(C, 3))
  geo.computeVertexNormals()
  geo.userData.shared = true
  return (row[level] = geo)
}

const staticParts = new Map<string, T.BufferGeometry>()
// Collapse posed clothing, limbs and equipment into one coloured mesh.
// The player and moving arms keep their individual joints.
export function compactPerson(root: T.Object3D, key: string, material: T.Material) {
  let geo = staticParts.get(key)
  if (!geo) {
    const pos: number[] = [],
      colors: number[] = []
    const v = new T.Vector3()
    root.updateMatrixWorld(true)
    const local = root.matrixWorld.clone().invert()
    root.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh)) return
      const m = new T.Matrix4().multiplyMatrices(local, obj.matrixWorld)
      const g = obj.geometry,
        a = g.attributes.position,
        c = g.attributes.color
      for (let j = 0; j < (g.index?.count || a.count); j++) {
        const index = g.index ? g.index.getX(j) : j
        v.fromBufferAttribute(a, index).applyMatrix4(m)
        pos.push(v.x, v.y, v.z)
        colors.push(c.getX(index), c.getY(index), c.getZ(index))
      }
    })
    geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    geo.userData.shared = true
    staticParts.set(key, geo)
  }
  const m = new T.Mesh(geo, material)
  m.receiveShadow = true
  m.castShadow = true
  root.clear()
  root.add(m)
}
const foliage: T.BufferGeometry[] = []
export function distantTea(source: T.BufferGeometry, level: number) {
  if (!level) return source
  if (foliage[level]) return foliage[level]
  source.computeBoundingBox()
  const box = source.boundingBox!,
    size = box.getSize(new T.Vector3()),
    center = box.getCenter(new T.Vector3())
  const g = level === 1 ? new T.IcosahedronGeometry(0.5) : new T.OctahedronGeometry(0.55)
  g.scale(size.x, size.y, size.z).translate(center.x, center.y, center.z)
  const c = source.getAttribute('color'),
    out = new Float32Array(g.getAttribute('position').count * 3)
  for (let j = 0; j < out.length; j += 3) {
    const k = (j * 13) % c.count
    out[j] = c.getX(k)
    out[j + 1] = c.getY(k)
    out[j + 2] = c.getZ(k)
  }
  g.setAttribute('color', new T.BufferAttribute(out, 3))
  g.userData.shared = true
  return (foliage[level] = g)
}
