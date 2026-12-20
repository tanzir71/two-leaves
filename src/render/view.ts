import * as T from 'three'
import { initModels, terrain, disposeScene, person, TEA } from './terrain.js'
import { MOOD, U } from './look.js'

import { type Shift, stateOf } from '../sim/tea'
import type { MapData, Region } from '../world/map'
import { compactPerson } from './lod'
import { propMat } from './look.js'
import { frame } from './framing'
import { FRAMING } from '../tuning'
import { options } from '../ui/options'
import { DETAIL, VIEW } from '../tuning'

import { roadLevel } from '../sim/road'
import type { Nature } from '../sim/outing'
import { dress } from './places'
import { heightAt } from './look.js'
import { hour } from '../sim/weather'
import { WEATHER } from '../tuning'
import type { Watch } from '../sim/stones'
import type { Recovery } from '../sim/channel'
import type { Trip } from '../sim/boat'
export type Frame = Nature & {
  trip?: Trip
  watch?: Watch
  recovery?: Recovery
  lamp?: boolean
  keepers?: number
  visitors?: number
  elapsed?: number
  calm?: number
  season: string
  shift?: Shift
  clock: number
}
export type Prop = [string, number, number, number?, number?, number?]
type Batch = {
  scene: T.Group
  bindings: { b: { age: number }; m: T.InstancedMesh; i: number; state: string }[]
}
export class View {
  renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true })
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900)
  sun = new T.DirectionalLight()
  hemi = new T.HemisphereLight()
  rain = rainLines()
  player!: T.Object3D
  actors = new Map<string, T.Object3D>()
  active = new Set<string>()
  crew(obj: T.Object3D, name: string, count: number) {
    if (!obj.children.length || obj.userData.crew === name + count) return
    obj.userData.crew = name + count
    for (let i = 0; i < count; i++) {
      const socket = obj.getObjectByName('cargo_' + i) || obj.getObjectByName('crew_' + i)
      void person({ who: name, sit: true, s: 1 }).then((o: T.Object3D) => {
        compactPerson(o, name + '-seat', propMat)
        o.position.y = -0.72
        if (!socket) o.position.z = i * 1.4 - count * 0.7
        ;(socket || obj).add(o)
      })
    }
  }
  async actor(key: string, model: string) {
    const obj = await person({ who: model })
    if (key.startsWith('picker')) {
      const arm = obj.getObjectByName('arm_l')
      if (arm) {
        arm.removeFromParent()
        compactPerson(obj, model + '-pluck', propMat)
        obj.add(arm)
      }
    }
    if (key.startsWith('walker')) compactPerson(obj, model, propMat)
    if (!this.active.has(key)) {
      this.actors.delete(key)
      return
    }
    this.actors.set(key, obj)
    this.scene.add(obj)
  }
  show(id: string, model: string, x: number, y: number, z: number, yaw: number, scale = 1.1) {
    const key = id + model
    this.active.add(key)
    if (!this.actors.has(key)) {
      this.actors.set(key, new T.Group())
      void this.actor(key, model)
    }
    const a = this.actors.get(key)!
    a.visible = true
    a.position.set(x, y, z)
    a.scale.setScalar(scale)
    a.rotation.y = yaw
    return a
  }

  region!: Region
  batch?: Batch
  focus = { x: 0, z: 0, height: 1 }
  target = { x: 0, z: 0, height: 1 }
  sampleAt = 0
  lastT = 0
  x = 0
  z = 0
  generation = 0
  busy = false
  lastLeaf = -1
  constructor(public world: MapData) {
    const r = this.renderer
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    this.sun.castShadow = true
    this.sun.shadow.mapSize.setScalar(innerWidth < 900 ? DETAIL.phoneShadowPx : VIEW.shadowPx)
    Object.assign(this.sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 420 })
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.12
    this.scene.add(this.sun, this.sun.target, this.hemi)
    this.scene.add(this.rain)
    this.resize()
    addEventListener('resize', () => this.resize())
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight)
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, options.low || innerWidth < 900 ? DETAIL.phoneRatio : DETAIL.desktopRatio),
    )
  }
  async start() {
    await initModels()
  }
  async picker(who: string) {
    if (this.player) this.scene.remove(this.player)
    this.player = await person({ who: who === 'man' ? 'picker_man' : 'picker_woman' })
    this.scene.add(this.player)
  }
  async rebuild(p: Frame) {
    const id = ++this.generation
    this.busy = true
    const x = Math.round(p.x / 14) * 14,
      z = Math.round(p.z / 14) * 14,
      size = p.mode === 'cng' ? 272 : p.mode === 'boat' ? 196 : 140
    const w = await this.world.region(x, z, 330, p.season, [], p.shallow ? 3 : 0)
    const home = w.near,
      [bx, bz] = home.board
    const props: Prop[] = [
      ['job_board', bx + 3, bz - 3, 45, 1.3],
      ['tea_stall', bx - 8, bz - 6, 35],
      ['cng_pump', bx + 9, bz - 4, 20],
    ]
    dress(home, w, x, z, props)
    if (home.id === 0)
      props.splice(
        0,
        3,
        ['job_board', bx - 8, bz - 4, 45, 1.3],
        ['tea_stall', bx + 18, bz - 13, 50],
        ['cng_pump', bx + 21, bz + 6, 40],
      )
    if (p.shift) props.length = 0
    if (p.walkers)
      props.splice(0, 3, ['job_board', bx - 7, bz - 5, 45, 1.3], ['tea_stall', bx - 17, bz - 9, 35])
    if (home.id === 0)
      props.push(
        ['keane_bridge', home.x + 2, home.z + 4, 0, 0.86, -1.5],
        ['clock_tower', home.x - 9, home.z - 35, 60, 1.25],
        ['market_stalls', home.x + 24, home.z - 44, 30],
      )

    const batch: Batch = await terrain(
      w,
      {
        x,
        z,
        size,
        water:
          home.key === 'lalakhal'
            ? 'lalakhal'
            : home.key === 'niladri'
              ? 'quarry'
              : home.key === 'madhabpur'
                ? 'lake'
                : undefined,
        waves: p.storm ? 1.1 : undefined,
        mood: p.watch ? 'night' : 'day',
        people: [{ x: p.x - x, z: p.z - z }],
        props,
        trail: !!p.walkers,
        clear: props.map(([, a, b]) => [a - x, b - z, 6]),
      },
      p.shift,
    )
    if (id !== this.generation) {
      disposeScene(batch.scene)
      return
    }
    if (this.batch) {
      this.scene.remove(this.batch.scene)
      disposeScene(this.batch.scene)
    }
    this.x = x
    this.z = z
    this.sampleAt = 0
    this.region = w
    this.batch = batch
    this.scene.add(batch.scene)
    this.busy = false
    this.lastLeaf = -1
  }
  draw(p: Frame, x: number, z: number, picking: boolean) {
    if (!this.busy && Math.hypot(x - this.x, z - this.z) > 24) void this.rebuild(p)
    const w = this.region,
      t = p.clock,
      cam = this.camera,
      full =
        p.mode === 'cng'
          ? VIEW.cngM + (VIEW.fastM - VIEW.cngM) * Math.min(1, Math.abs(p.speed) / 15)
          : p.mode === 'boat'
            ? p.trip?.model === 'dingi'
              ? 34
              : p.trip?.model === 'haor_houseboat'
                ? 60
                : VIEW.boatM
            : VIEW.footM,
      k = innerWidth / innerHeight
    if (t >= this.sampleAt) {
      this.target = frame(w, p.mode, p, full, k)
      this.sampleAt = t + FRAMING.sampleS
    }
    const damp = t <= this.lastT ? 1 : 1 - Math.exp(-(t - this.lastT) / FRAMING.smoothS)
    this.lastT = t
    this.focus.x += (this.target.x - this.focus.x) * damp
    this.focus.z += (this.target.z - this.focus.z) * damp
    this.focus.height += (this.target.height - this.focus.height) * damp
    const view = full * this.focus.height,
      cx = x + this.focus.x,
      cz = z + this.focus.z
    const e = w.edge(x, z),
      road = w.road(x, z)[0] < 0,
      base = Math.max(w.height(x, z), road && e > -2 ? 1.5 : -0.35) + (road ? 0.32 : 0)
    this.active.clear()
    if (this.batch)
      for (const a of this.batch.scene.children) {
        const water = (a as T.Mesh<T.BufferGeometry, T.ShaderMaterial>).material?.uniforms
        if (water?.uAmp) water.uAmp.value = p.storm ? 1.1 : 0.06
      }
    const car = p.mode === 'cng' ? p : p.car
    if (!p.shift && Math.abs(car.x - x) < 120 && Math.abs(car.z - z) < 120)
      this.show('my', 'cng', car.x, roadLevel(w, car.x, car.z), car.z, car.yaw, 1.28)
    p.traffic.forEach((q, i) => {
      if (Math.hypot(x - q.x, z - q.z) < 110)
        this.show('traffic' + i, q.model, q.x, roadLevel(w, q.x, q.z), q.z, q.yaw)
    })
    for (const [id, a] of this.actors) if (!this.active.has(id)) a.visible = false
    if (p.mode === 'boat' && p.trip) {
      const b = p.trip
      const hull = this.show(
        'my' + p.keepers + '-' + p.visitors + '-',
        b.model,
        x,
        Math.sin(t * 2) * 0.035,
        z,
        p.yaw,
      )
      if (p.storm && !options.motion) {
        hull.position.y = heightAt(x, z, t, 1.1)
        hull.rotation.z = 0.12 * Math.sin(t * 1.8)
      } else hull.rotation.z = 0
      if (p.keepers || p.visitors)
        this.crew(hull, p.keepers ? 'keeper' : 'tourist_man', Math.min(4, p.keepers || p.visitors || 0))
      b.others.forEach((a, i) => {
        if (Math.hypot(x - a.x, z - a.z) < 90) this.show('river' + i, a.model, a.x, 0, a.z, a.yaw)
      })
    }
    if (p.animal && !p.spooked)
      this.show(
        'watch',
        p.trip?.model === 'dingi' ? 'egret' : 'whistling_duck',
        p.animal.x,
        0,
        p.animal.z,
        1,
        1.8,
      )
    if (p.snake)
      this.show('trail', 'green_snake', p.snake.x, w.height(p.snake.x, p.snake.z) + 0.25, p.snake.z, 1)
    p.walkers?.forEach((q, i) =>
      this.show(
        'walker' + i,
        i % 2 ? 'tourist_man' : 'tourist_woman',
        q.x,
        roadLevel(w, q.x, q.z),
        q.z,
        q.yaw,
      ),
    )
    if (p.watch?.truck?.state === 'loading') {
      const truck = p.watch.beds[p.watch.truck.bed]
      this.show('waiting', 'truck', truck.x + truck.r, 0, truck.z, 2)
    }
    this.rain.visible = !!p.rain
    if (p.rain && !options.motion) this.rain.position.set(x, base + 18 - ((t * 18) % 30), z)
    p.shift?.workers?.forEach((a, i) => {
      const o = this.show(
        'picker' + i,
        i % 2 ? 'picker_man' : 'picker_woman_b',
        a.x,
        w.height(a.x, a.z),
        a.z,
        a.yaw,
        1.2,
      )
      const arm = o.getObjectByName('arm_l')
      if (arm) arm.rotation.x = -1.2 + Math.sin(t * 9 + i) * 0.4
    })

    if (p.watch) {
      for (const a of p.watch.boats)
        if (a.state !== 'gone' && a.state !== 'wait') {
          const dst =
            a.state === 'run' || a.state === 'flee'
              ? { x: p.watch.exits[a.exit][0], z: p.watch.exits[a.exit][1] }
              : p.watch.beds[a.bed]
          const obj = this.show('raid' + a.id, 'barki', a.x, 0, a.z, Math.atan2(dst.x - a.x, dst.z - a.z))
          const load = obj.getObjectByName('load')
          if (load) load.visible = a.load > 2
          this.crew(obj, 'thief', 2)
        }
      p.watch.sunk.forEach((a, i) => this.show('sunken' + i, 'stone_heap', a.x, -0.3, a.z, 0))
    }
    if (p.recovery)
      p.recovery.heaps.forEach((a, i) => {
        if (i >= p.recovery!.index) this.show('heap' + i, 'sand_mound', a.x, 0, a.z, 0)
      })

    const o = this.player
    o.visible = p.mode === 'foot'
    o.position.set(x, base, z)
    o.rotation.y = p.yaw
    const swing = Math.sin(t * 10) * Math.min(1, p.speed) * 0.55
    for (const a of ['l', 'r']) {
      const d = a === 'l' ? 1 : -1
      const leg = o.getObjectByName('leg_' + a),
        arm = o.getObjectByName('arm_' + a)
      if (leg) leg.rotation.x = swing * d
      if (arm) arm.rotation.x = picking ? -1.2 + Math.sin(t * 16) * 0.4 * d : -swing * d
    }
    if (p.shift && (this.lastLeaf < 0 || t - this.lastLeaf > 0.2)) {
      this.lastLeaf = t
      for (const b of this.batch!.bindings) {
        const s = stateOf(b.b.age)
        if (b.state !== s) {
          if (options.safe && (s === 'fresh' || b.state === 'fresh')) {
            const a = b.m.instanceMatrix.array
            for (let i = 4; i < 7; i++) a[b.i * 16 + i] *= s === 'fresh' ? 1.15 : 1 / 1.15
            b.m.instanceMatrix.needsUpdate = true
          }
          b.m.setColorAt(b.i, leafColors[s])
          b.m.instanceColor!.needsUpdate = true
          b.state = s
        }
      }
    }
    U.uSL.value.set(x, z, 0, p.watch && p.lamp ? 1 : 0)
    U.uSLr.value = p.watch?.lampM || 0
    const h = hour(t)
    const M =
        p.watch || p.night
          ? MOOD.night
          : p.rain
            ? MOOD.storm
            : p.fog
              ? MOOD.fogm
              : h < 5 || h > 19
                ? MOOD.night
                : h < 7
                  ? MOOD.dawn
                  : h > 17
                    ? MOOD.dusk
                    : MOOD.day,
      L = this.sun,
      ax = Math.round(x * 10) / 10,
      az = Math.round(z * 10) / 10
    L.color.set(M.sun)
    L.intensity = M.sunI
    L.position.set(ax + M.dir[0] * 160, base + M.dir[1] * 160, az + M.dir[2] * 160)
    L.target.position.set(ax, base, az)
    this.hemi.color.set(M.sky)
    this.hemi.groundColor.set(M.ground)
    this.hemi.intensity = M.hemiI
    U.uTime.value = t
    U.uFocus.value.set(x, 0, z)
    U.uFog.value.set(view * (p.fog ? 0.55 : 1.4), view * (p.fog ? 1.35 : 2))
    U.uFogC.value.set(M.fog)
    U.uTint.value
      .fromArray(M.tint)
      .multiply(p.season === 'winter' ? winter : p.season === 'monsoon' ? monsoon : normal)
    this.scene.background = U.uFogC.value
    cam.left = (-view * k) / 2
    cam.right = -cam.left
    cam.top = view / 2
    cam.bottom = -cam.top
    cam.updateProjectionMatrix()
    cam.position.set(cx + 210, base + 210, cz + 210)
    cam.lookAt(cx, base, cz)
    this.renderer.render(this.scene, cam)
  }
}
const leafColors = {
  fresh: new T.Color(TEA.fresh),
  coarse: new T.Color(TEA.coarse),
  plucked: new T.Color(TEA.plucked),
}
const normal = new T.Vector3(1, 1, 1),
  winter = new T.Vector3(1, 0.96, 0.89),
  monsoon = new T.Vector3(0.95, 1, 0.98)
function rainLines() {
  const pos = []
  for (let j = 0; j < WEATHER.rainDrops; j++) {
    const x = ((j * 37.7) % 94) - 47,
      z = ((j * 53.3) % 96) - 48,
      y = ((j * 17.9) % 60) - 30
    pos.push(x, y, z, x - 0.35, y - 2.1, z - 0.15)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  return new T.LineSegments(
    g,
    new T.LineBasicMaterial({ color: '#dfe9ea', opacity: 0.45, transparent: true }),
  )
}
