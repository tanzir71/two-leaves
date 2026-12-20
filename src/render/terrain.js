import { detail, distantTea } from './lod'
import { options } from '../ui/options'
import { DETAIL } from '../tuning'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { BIOME, WATER, MOOD, U, C, propMat, grade, waterMaterial, heightAt } from './look.js'
import { openWorld, hash, noise, step, ROAD } from '../world/world.js'
const MODELS = './models/'
let files
export async function initModels() {
  files = Object.fromEntries(
    (await (await fetch(MODELS + 'manifest.json')).json()).map((m) => [m.name, m.file]),
  )
}
const loader = new GLTFLoader(),
  cache = {}
export async function load(name) {
  return (cache[name] ??= (async () => {
    const root = (await loader.loadAsync(MODELS + files[name])).scene
    root.traverse((o) => {
      if (o.isMesh) {
        o.material = propMat
        o.castShadow = o.receiveShadow = true
        o.geometry.userData.shared = true
      }
    })
    root.updateMatrixWorld(true)
    return root
  })())
}
const rad = Math.PI / 180
export const TEA = { fresh: '#93ae6e', plucked: '#5c7b55', coarse: '#8a8e66', far: '#7c9a62' }
const ALT = ['lower_sit', 'hat_mathal', 'hat_gamcha', 'leaf', 'load'] // parts that are off unless asked for
const pose = (o, p = {}) => {
  for (const [k, r] of Object.entries(p)) {
    const e = o.getObjectByName(k)
    if (e) e.rotation.set(...r.map((v) => v * rad))
  }
}
export async function person(c) {
  const o = (await load(c.who)).clone(true)
  o.traverse((m) => {
    if (ALT.includes(m.name)) m.visible = false
  })
  for (const n of [c.hat, ...(c.show || [])])
    if (n) {
      const e = o.getObjectByName(n)
      if (e) e.visible = true
    }
  if (c.sit) {
    o.traverse((m) => {
      if (m.name === 'lower_sit') m.visible = true
      if (['lower_stand', 'leg_l', 'leg_r'].includes(m.name)) m.visible = false
    })
  }
  for (const n of c.hide || []) {
    const e = o.getObjectByName(n)
    if (e) e.visible = false
  }
  pose(o, c.pose)
  o.scale.setScalar(c.s || 1.2)
  return o
}

export async function terrain(w, S, shift) {
  const scene = new THREE.Group(),
    M = MOOD[S.mood],
    size = S.size,
    n = size / 2 + 1,
    ox = S.x - size / 2,
    oz = S.z - size / 2,
    stone = w.near.kind === 'stone'
  const bindings = []
  const bed = C(stone ? '#c9c4ae' : '#a08e6f'),
    sand = C(stone ? '#dcd7c6' : '#c4b796'),
    soil = C('#8f8a68'),
    wet = C('#7d7358'),
    biome = Object.fromEntries(Object.entries(BIOME).map(([k, v]) => [k, C(v)]))
  {
    // ground: 2 m facets
    const g = new THREE.PlaneGeometry(size, size, n - 1, n - 1).rotateX(-Math.PI / 2).translate(S.x, 0, S.z),
      p = g.attributes.position,
      col = new Float32Array(p.count * 3),
      c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + (hash(p.getX(i), p.getZ(i), 1) - 0.5) * 0.9,
        z = p.getZ(i) + (hash(p.getX(i), p.getZ(i), 2) - 0.5) * 0.9,
        s = w.edge(x, z),
        b = w.ground(x, z)
      p.setXYZ(i, x, w.height(x, z), z)
      c.copy(s > 0 ? bed : b === 4 ? soil : biome[b] || biome[1])
      if (s <= 0) c.lerp(sand, (1 - step(0, 7, -s)) * (b === 9 ? 0.2 : 1))
      if (s > -1.2 && s < 1 && !stone) c.lerp(wet, 0.5)
      const y = p.getY(i)
      if (b === 3 && y > 14) c.lerp(C('#4f6a52'), step(14, 45, y))
      c.multiplyScalar(0.95 + 0.1 * hash(i, 3))
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(
      g,
      grade(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })),
    )
    m.receiveShadow = true
    scene.add(m)
  }
  if (w.edge(S.x, S.z) > -size * 0.8) {
    // water, coloured by place
    const sd = new Float32Array(n * n)
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) sd[r * n + c] = w.edge(ox + c * 2, oz + r * 2)
    const tex = (d, k, f) => {
      const x = new THREE.DataTexture(d, k, k, f, THREE.FloatType)
      x.minFilter = x.magFilter = THREE.LinearFilter
      x.needsUpdate = true
      return x
    }
    const [hex, clear] =
        WATER[
          S.water || { stone: 'hill', haor: 'haor', swamp: 'swamp', town: 'surma' }[w.near.kind] || 'river'
        ],
      k = C(hex),
      tint = new Float32Array(16).map((_, i) => [k.r, k.g, k.b, 1][i % 4]),
      g = new THREE.PlaneGeometry(size, size, S.waves ? 90 : 44, S.waves ? 90 : 44).rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(
      g,
      waterMaterial({
        sdf: tex(sd, n, THREE.RedFormat),
        tint: tex(tint, 2, THREE.RGBAFormat),
        origin: new THREE.Vector2(ox, oz),
        size,
        amp: S.waves ?? 0.06,
        sun: new THREE.Vector3(...M.dir).normalize(),
        sunC: C(M.sun).multiplyScalar(M.sunI / 2.7),
        hemi: C(M.sky).multiplyScalar(M.hemiI / 1.75),
        clear,
      }),
    )
    m.position.set(S.x, 0, S.z)
    scene.add(m)
  }
  {
    // roads and the trail: ribbons that follow the ground and become bridges over water
    const strip = (pts, width, col, lift, edgeCol) => {
      const P = [],
        K = [],
        c = C(col),
        L = []
      let acc = 0
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]),
          k = Math.max(1, Math.round(d / 2))
        for (let j = i === 1 ? 0 : 1; j <= k; j++)
          L.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k])
        acc += d
      }
      const cut = S.noRoad || []
      const inside = ([x, z]) =>
        cut.every(([a, b, r]) => Math.hypot(x - S.x - a, z - S.z - b) > r) &&
        Math.abs(x - S.x) < size / 2 &&
        Math.abs(z - S.z) < size / 2
      let prev = null
      L.forEach((p, i) => {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz) || 1,
          nx = ((-dz / l) * width) / 2,
          nz = ((dx / l) * width) / 2
        if (!inside(p)) {
          prev = null
          return
        }
        const e = w.edge(...p),
          hy = Math.max(w.height(...p), w.height(p[0] + nx, p[1] + nz), w.height(p[0] - nx, p[1] - nz)),
          y = (e > -2 ? Math.max(1.5, hy) : hy) + lift,
          cur = [[p[0] - nx, y, p[1] - nz], [p[0] + nx, y, p[1] + nz], e > -1]
        if (prev) {
          const q_ = [prev[0], cur[0], prev[1], prev[1], cur[0], cur[1]]
          for (const v of q_) {
            P.push(...v)
            const s = 0.97 + 0.06 * hash(i, 4)
            K.push(c.r * s, c.g * s, c.b * s)
          }
          for (const [a0, b0] of [
            [prev[0], cur[0]],
            [cur[1], prev[1]],
          ]) {
            const dn = cur[2] ? 1.1 : 0.9,
              ec = C(cur[2] ? '#b9b7ac' : edgeCol)
            for (const v of [
              a0,
              [a0[0], a0[1] - dn, a0[2]],
              b0,
              b0,
              [a0[0], a0[1] - dn, a0[2]],
              [b0[0], b0[1] - dn, b0[2]],
            ]) {
              P.push(...v)
              K.push(ec.r, ec.g, ec.b)
            }
            if (cur[2])
              for (const v of [
                a0,
                b0,
                [a0[0], a0[1] + 0.7, a0[2]],
                [a0[0], a0[1] + 0.7, a0[2]],
                b0,
                [b0[0], b0[1] + 0.7, b0[2]],
              ]) {
                P.push(...v)
                K.push(ec.r, ec.g, ec.b)
              }
          }
        }
        prev = cur
      })
      if (!P.length) return
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3))
      g.computeVertexNormals()
      const m = new THREE.Mesh(g, propMat)
      m.receiveShadow = true
      scene.add(m)
    }
    const LOOK = { main: ['#75797a', '#a59c84'], road: ['#8a8a82', '#a59c84'], lane: ['#b39c78', '#a08a69'] }
    for (const r of w.lines) strip(r.p, ROAD[r.c], LOOK[r.c][0], r.c === 'lane' ? 0.16 : 0.3, LOOK[r.c][1])
    if (w.trail) strip(w.trail.p, 1.8, '#a98f69', 0.14, '#8d7858')
    for (const r of w.lines)
      if (r.c === 'main') {
        let k = 0
        const D = []
        for (let i = 1; i < r.p.length; i++) {
          const a = r.p[i - 1],
            b = r.p[i],
            d = Math.hypot(b[0] - a[0], b[1] - a[1])
          for (let s = -k; s < d; s += 7)
            if (s >= 0) {
              const f = s / d,
                x = a[0] + (b[0] - a[0]) * f,
                z = a[1] + (b[1] - a[1]) * f
              if (Math.abs(x - S.x) < size / 2 && Math.abs(z - S.z) < size / 2)
                D.push([x, z, Math.atan2(b[0] - a[0], b[1] - a[1])])
            }
          k = (k + d) % 7
        }
        const m = new THREE.InstancedMesh(
            new THREE.BoxGeometry(0.22, 0.04, 2.4),
            grade(new THREE.MeshLambertMaterial({ color: '#e8e4d6' })),
            D.length,
          ),
          o = new THREE.Object3D()
        D.forEach(([x, z, ry], i) => {
          const e = w.edge(x, z),
            hy = w.height(x, z)
          o.position.set(x, (e > -2 ? Math.max(1.5, hy) : hy) + 0.36, z)
          o.rotation.y = ry
          o.updateMatrix()
          m.setMatrixAt(i, o.matrix)
        })
        m.frustumCulled = false
        scene.add(m)
      }
  }
  // ---------- what grows and stands on each kind of ground, from a hash of the cell. Nothing here is stored.
  const inst = {},
    put = (k, x, z, ry = 0, s = 1, y = null, tint = null) =>
      (inst[k] ||= []).push([x, y ?? w.height(x, z), z, ry, s, tint])
  const focus = [...(S.people || []), ...(S.cars || []), ...(S.boats || [])].map((o) => [
      S.x + (o.x || 0),
      S.z + (o.z || 0),
      o.keep || 5,
    ]),
    clear = (S.clear || []).map(([a, b, r]) => [S.x + a, S.z + b, r])
  // The camera looks toward -x, -z. A tall thing on its side of a person, a road, a trail or open water hides it, so it is not placed there.
  const hides = (x, z, h, r = 2.5) => {
    for (const [a, b] of focus) {
      const d = (x - a + (z - b)) * 0.7071,
        side = Math.abs(x - a - (z - b)) * 0.7071
      if (d > -r && d < h * 1.5 + 2 && side < r + 2) return true
    }
    if (clear.some(([a, b, R]) => Math.hypot(x - a, z - b) < R)) return true
    for (let d = 2; d < h * 1.3; d += 3) {
      const a = x - d * 0.707,
        b = z - d * 0.707
      if (w.road(a, b)[0] < -0.4 || (w.ground(x, z) !== 9 && w.edge(a, b) > 1.5)) return true
    }
    return false
  }
  const DR = S.dense ?? 1
  for (let z = Math.ceil(oz / 7) * 7; z < oz + size - 4; z += 7)
    for (let x = Math.ceil(ox / 7) * 7; x < ox + size - 4; x += 7) {
      const a = Math.floor(x / 7),
        b = Math.floor(z / 7),
        r = hash(a, b, 9),
        r2 = hash(a, b, 10),
        X = x + (hash(a, b, 11) - 0.5) * 4,
        Z = z + (hash(a, b, 12) - 0.5) * 4,
        s = w.edge(X, Z),
        B = w.ground(X, Z),
        ry = r2 * 6.283,
        sc = 0.85 + 0.35 * hash(a, b, 13),
        [rd] = w.road(X, Z)
      if (clear.some(([p, o, R]) => Math.hypot(X - p, Z - o) < R)) continue
      if ((stone && Math.abs(s) < 26 && s > -18 && !w.out(X, Z) && B === 6) || (stone && s > -2 && s < 15)) {
        if (rd > 1) {
          if (r < 0.5)
            put(
              r2 < 0.45 ? 'stone_patch_a' : r2 < 0.8 ? 'stone_patch_b' : 'pebble_patch',
              X,
              Z,
              ry,
              sc,
              w.height(X, Z) + 0.02,
            )
          if (r > 0.82 && s < 9)
            put(['stone_a', 'stone_b', 'stone_c'][Math.floor(r2 * 3)], X + 2, Z - 2, ry, sc * 0.8)
        }
        continue
      }
      if (B === 9 && s > -1) {
        const lane = noise(X * 0.035 + 3, Z * 0.035)
        if (lane > 0.4 && r < 0.82 * DR && !hides(X, Z, 5.5, 2))
          put(r2 < 0.4 ? 'hijal_tree' : r2 < 0.75 ? 'koroch_tree' : 'koroch_tree_b', X, Z, ry, sc * 1.05, 0)
        else if (r > 0.95) put('hyacinth_mat', X, Z, ry, 0.7, 0)
        continue
      }
      if (s > 0) {
        if (w.near.kind === 'haor' && s < 22 && r < 0.16)
          put(r2 < 0.5 ? 'hyacinth_mat' : 'lily_patch', X, Z, ry, sc, 0)
        else if (s < 5 && r < 0.12 && !stone) put('hyacinth_mat', X, Z, ry, 0.8, 0)
        continue
      }
      if (rd < 2.2) continue
      if (s > -2.4) {
        if (r < 0.22 && !stone) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (B === 4) {
        if (r < 0.2 * DR && !hides(X, Z, 8, 3)) put('shade_tree', X, Z, ry, sc)
        continue
      }
      if (B === 3) {
        const tall = !hides(X, Z, 9, 3)
        if (r < 0.5 * DR && tall) put(r2 < 0.5 ? 'forest_tree' : 'forest_tree_b', X, Z, ry, sc)
        else if (r < 0.62 * DR && tall) put('bamboo_clump', X, Z, ry, sc)
        else if (r < 0.9) put('fern_clump', X, Z, ry, sc * 1.2)
        if (hash(a, b, 21) < 0.5) put('fern_clump', X + 3, Z + 2.5, ry + 2, sc)
        continue
      }
      if (B === 1) {
        if (r < 0.8 && rd > 5 && s < -7) put('paddy_plot', x, z, 0, 0.86, w.height(x, z) + 0.02)
        else if (r < 0.86 && !hides(X, Z, 7)) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.92) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (B === 2) {
        if (hides(X, Z, 6)) {
          if (r < 0.45) put('banana_clump', X, Z, ry, sc * 0.9)
          continue
        }
        if (r < 0.14 && rd > 4)
          put(r2 < 0.6 ? 'house_tin' : 'house_thatch', X, Z, (Math.floor(r2 * 8) * Math.PI) / 4)
        else if (r < 0.44) put('mango_tree', X, Z, ry, sc)
        else if (r < 0.58) put('rain_tree', X, Z, ry, sc * 1.1)
        else if (r < 0.7) put('coconut_palm', X, Z, ry, sc)
        else if (r < 0.82) put('bamboo_clump', X, Z, ry, sc * 0.9)
        else if (r < 0.9) put('banana_clump', X, Z, ry, sc)
        continue
      }
      if (B === 7) {
        if ((a + b) % 2 && rd > 4.5) {
          let k =
            r2 < 0.4 ? 'town_block_a' : r2 < 0.58 ? 'town_block_b' : r2 < 0.84 ? 'town_block_c' : 'house_tin'
          if (k === 'town_block_b' && hides(X, Z, 14, 4)) k = 'town_block_a'
          if (k === 'town_block_a' && hides(X, Z, 9, 4)) k = 'town_block_c'
          if (k === 'town_block_c' && hides(X, Z, 6, 4)) k = hides(X, Z, 3.5, 4) ? null : 'house_tin'
          if (k) put(k, X, Z, ((r < 0.5 ? 0 : 1) * Math.PI) / 2, 0.95)
        } else if (r < 0.3 && !hides(X, Z, 5)) put('mango_tree', X, Z, ry, sc * 0.8)
        continue
      }
      if (B === 6) {
        if (r < 0.08) put('kash_reeds', X, Z, ry, sc)
        continue
      }
      if (r < 0.34) put('kash_reeds', X, Z, ry, sc)
      else if (r < 0.37 && !hides(X, Z, 5)) put('rain_tree', X, Z, ry, sc)
      else if (r > 0.97) put('cow', X, Z, ry, 1.15)
    }
  for (const b of w.near.beds || []) {
    if (Math.abs(b.x - S.x) > size / 2 || Math.abs(b.z - S.z) > size / 2) continue
    const k = Math.round(b.r * b.r * 0.16 * (S.stock ?? 1))
    for (let i = 0; i < k; i++) {
      const a = hash(b.x, i, 41) * 6.283,
        d_ = b.r * Math.sqrt(hash(b.z, i, 42)),
        x = b.x + Math.cos(a) * d_,
        z = b.z + Math.sin(a) * d_
      if (w.out(x, z) || focus.some(([p, o]) => Math.hypot(x - p, z - o) < 4.5)) continue
      const r = hash(i, b.x, 43)
      put(
        r < 0.62 ? 'stone_patch_a' : r < 0.8 ? 'stone_a' : r < 0.93 ? 'stone_b' : 'stone_c',
        x,
        z,
        r * 40,
        (r < 0.62 ? 0.75 : 0.7) + 0.4 * hash(i, b.z, 44),
        w.height(x, z) + (r < 0.62 ? 0.1 : 0.16),
      )
    }
  } // the stone beds the job is about
  const inRange = (x, z, r = 0) => Math.abs(x - S.x) < size / 2 + r && Math.abs(z - S.z) < size / 2 + r
  const local = (w.near.sections || [])
    .filter((p) => inRange(p.x, p.z, 30))
    .map((p) => ({ ...p, c: Math.cos(p.rot * rad), s: Math.sin(p.rot * rad) }))
  const scale = w.near.weigh
  if (scale && inRange(...scale, 6) && !S.trail) {
    const [x, z] = scale
    put('weigh_shed', x - 3, z - 4, 0.78, 1.2)
    put('item_sack', x + 3, z - 3, 0.2, 1.4)
    put('item_basket', x + 4, z - 2, 0, 1.3)
  }
  const free = (x, z) =>
    !(scale && Math.hypot(x - scale[0] + 2, z - scale[1] + 3) < 4) &&
    w.edge(x, z) < 0 &&
    w.road(x, z)[0] > 0.2
  if (shift)
    for (const b of shift.bushes) {
      if (!inRange(b.x, b.z)) continue
      b.hidden = !free(b.x, b.z)
      if (b.hidden) continue
      put('tea_bush', b.x, b.z, hash(b.x, b.z) * 6.28, 1.12, null, TEA.fresh)
      inst.tea_bush.at(-1).push(b)
    }
  const offset = Math.floor(S.x / 1.5)
  for (let i = Math.floor(oz / 2); i < (oz + size) / 2; i++)
    for (let j = offset - Math.ceil(size / 3); j < offset + size / 3; j++) {
      if (i % 11 === 0 || j % 33 === 0) continue
      const x = j * 1.5,
        z = i * 2
      if (w.ground(x, z) !== 4 || !free(x, z)) continue
      if (
        shift &&
        local.some(
          (p) =>
            Math.abs((x - p.x) * p.c + (z - p.z) * p.s) < 21 &&
            Math.abs((z - p.z) * p.c - (x - p.x) * p.s) < 20,
        )
      )
        continue
      put('tea_bush', x, z, hash(i, j, 33) * 6.28, 1.05, null, TEA.far)
    }
  for (const [k, x, z, ry = 0, s = 1, y = null] of S.props || [])
    if (inRange(x, z, 12)) put(k, x, z, ry * rad, s, y)
  const d = new THREE.Object3D(),
    tc = new THREE.Color()
  await Promise.all(
    Object.entries(inst).map(async ([name, list]) => {
      const root = await load(name)
      root.traverse((o) => {
        if (!o.isMesh || ALT.includes(o.name)) return
        const mobile = options.low || innerWidth < 900 || matchMedia('(pointer: coarse)').matches
        const groups = [[], [], []]
        for (const row of list) {
          const d = Math.hypot(row[0] - S.x, row[2] - S.z)
          const grade =
            name.includes('bridge') || name === 'clock_tower' || name === 'weigh_shed'
              ? 0
              : d < (mobile ? DETAIL.phoneNearM : DETAIL.nearM)
                ? 0
                : d < (mobile ? DETAIL.phoneMidM : DETAIL.midM)
                  ? 1
                  : 2
          if (d < S.size * 0.58) groups[grade].push(row)
        }
        groups.forEach((list, level) => {
          if (!list.length) return
          const m = new THREE.InstancedMesh(
            name === 'tea_bush' ? distantTea(o.geometry, level) : detail(o.geometry, level),
            propMat,
            list.length,
          )
          m.castShadow = level === 0
          m.receiveShadow = level < 2
          list.forEach(([x, y, z, ry, s, tint, b], i) => {
            d.position.set(x, y, z)
            d.rotation.y = ry
            d.scale.setScalar(s)
            d.updateMatrix()
            m.setMatrixAt(i, d.matrix.multiply(o.matrixWorld))
            if (tint) m.setColorAt(i, tc.set(tint).multiplyScalar(0.94 + 0.12 * hash(i, 7)))
            if (b) bindings.push({ m, b, i, state: '' })
          })
          scene.add(m)
        })
      })
    }),
  )
  return { scene, bindings }
}
export function disposeScene(root) {
  root.traverse((m) => {
    if (!m.isMesh) return
    if (m.isInstancedMesh) m.dispose()
    if (!m.geometry.userData.shared) m.geometry.dispose()
    if (m.material !== propMat) {
      const u = m.material.uniforms
      u?.uS?.value.dispose()
      u?.uT?.value.dispose()
      m.material.dispose()
    }
  })
}
