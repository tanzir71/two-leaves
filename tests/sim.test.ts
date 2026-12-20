import { test } from 'node:test'
import assert from 'node:assert/strict'
import { walk } from '../src/sim/motion'
import { hit, needs, drive, switchCar, type Travel } from '../src/sim/road'
import { launch, sail } from '../src/sim/boat'
import { Channel } from '../src/sim/channel'
import { newShift, stepShift } from '../src/sim/tea'
import { stepWatch, newWatch } from '../src/sim/stones'
import { makeSaves } from '../src/jobs/save'
import { newRun, act, can } from '../src/jobs/run'
import { CARE, MOVE, SAVE, YEAR } from '../src/tuning'
import { world } from './map'
import { dist, point, type Region } from '../src/world/map'
const map = await world(),
  dt = MOVE.tickS
function player(): Travel {
  return {
    x: 0,
    z: 0,
    mode: 'foot',
    season: 'spring',
    speed: 0,
    yaw: 0,
    car: { x: 0, z: 0, yaw: 0, speed: 0 },
    cool: 0,
    border: 0,
    steady: 0,
    repair: 0,
    clock: 0,
    traffic: [],
  }
}
const run = () => newRun({ seed: 'test', season: 'spring' })
const w = {
  road: () => [-1, 'main'],
  out: (x: number, z: number) => z > 6,
  edge: () => -8,
  ground: () => 1,
} as unknown as Region
test('movement, road entry, border and reverse', () => {
  const a = player(),
    r = run()
  for (let i = 0; i < 60; i++) walk(a, w, 1, 0, false, false, dt)
  assert(a.x > 2 && a.z < -2)
  assert(switchCar(a, w))
  for (let i = 0; i < 180; i++) {
    needs(r, a, dt, false)
    drive(a, w, r, 0, 1, dt, false)
    assert(a.z <= 6)
  }
  assert(a.z < 0)
  assert(switchCar(a, w))
  for (let i = 0; i < 1200; i++) walk(a, w, 0, 1, true, false, dt)
  assert(a.z <= 6)
})
test('boat cannot cross a bank or the border', () => {
  const a = player(),
    r = run(),
    b = launch(map.places[4], 'raid')
  for (const state of [w, { ...w, out: () => false, edge: (_: number, z: number) => 6 - z }]) {
    a.z = 0
    a.yaw = 0
    a.speed = 0
    a.border = 0
    b.dx = b.dz = 0
    for (let i = 0; i < 400; i++) {
      sail(a, b, { ...state, edge: state === w ? () => 10 : state.edge }, r, 0, 1, false, dt, () => {})
      assert(a.z <= 6)
    }
  }
})
test('collisions, invulnerability, repair and need depletion', () => {
  const a = player(),
    r = run()
  a.mode = 'cng'
  a.speed = 10
  needs(r, a, 1, true)
  assert.equal(r.needs.energy, 1 - 2 / CARE.energyS)
  assert.equal(r.needs.fuel, 1 - 10 / CARE.fuelM)
  hit(r, a, true)
  const v = r.needs.vehicle
  hit(r, a, false)
  assert.equal(v, r.needs.vehicle)
  for (let i = 0; i < 8; i++) {
    needs(r, a, 1, false)
    hit(r, a, false)
  }
  assert.equal(r.needs.vehicle, 0)
  needs(r, a, 16, false)
  assert.equal(r.needs.vehicle, 0.25)
})
test('backup slot, export of full garden, mid-watch resume, hook and marks', () => {
  const m = new Map<string, string>(),
    st = {
      getItem: (k: string) => m.get(k) || null,
      setItem: (k: string, v: string) => m.set(k, v),
      removeItem: (k: string) => m.delete(k),
    }
  const api = makeSaves(st),
    r = run(),
    t = map.places[1],
    site = map.places[4]
  r.sim = newShift({ seed: 'all', sections: t.sections!, weigh: t.weigh!, kg: 13 })
  for (let i = 0; i < 100; i++) stepShift(r.sim, dt, { ...r.sim.bushes[0], pace: 0, plucking: true })
  r.score = 120
  api.saveRun(r)
  const text = api.exportAll()
  r.score = 140
  api.saveRun(r)
  m.set(SAVE.key + '.run.b', 'bad')
  assert.deepEqual(api.loadRun()?.sim, r.sim)
  assert.equal(api.loadRun()?.score, 120)
  api.clearRun()
  assert(api.importAll(text, true).ok)
  assert.equal(api.loadRun()?.score, 120)
  r.sim = newWatch({ seed: 'mid', beds: site.beds!, exits: site.exits!, boats: 3, watchS: 180 })
  for (let i = 0; i < 360; i++)
    stepWatch(r.sim, dt, {
      ...site.ghat!,
      keepers: 0,
      whistle: false,
      hook: false,
      lift: false,
      drop: false,
      still: true,
    })
  api.saveRun(r)
  assert.deepEqual(api.loadRun()?.sim, r.sim)
  assert(!can(r).hook)
  r.aboard.keepers = 2
  assert(can(r).hook)
  for (let i = 0; i < 3; i++) act.loseMark(r)
  assert(r.over)
  assert(
    !makeSaves({
      ...st,
      setItem() {
        throw Error('blocked')
      },
    }).persistent,
  )
})
test('all playable channels use the seasonal edge including wobble', async () => {
  let routes = 0
  for (const s of map.places)
    for (const season of YEAR.order) {
      if (!s.boat || (s.kind === 'swamp' && !['monsoon', 'autumn'].includes(season))) continue
      const w = await map.region(s.x, s.z, 2100, season)
      for (let i = 1; i < s.boat.p.length; i++) {
        const a = point(s.boat.p[i - 1]),
          b = point(s.boat.p[i])
        for (let j = 0; j < 1; j += 0.5 / dist(a, b)) {
          const x = a.x + (b.x - a.x) * j,
            z = a.z + (b.z - a.z) * j
          assert(!w.out(x, z) && w.edge(x, z) > MOVE.shoalM, s.key + ' ' + season)
        }
      }
      routes++
    }
  console.log('seasonal routes', routes)
})
test('both exits and all stone beds connected by actual wet channels', async () => {
  for (const s of map.places.filter((p) => p.beds))
    for (const season of YEAR.order) {
      const w = await map.region(s.x, s.z, 1100, season)
      const channel = new Channel(w, [...s.beds!, ...s.exits!.map(point), s.ghat!])
      channel.connect(s.ghat!, s.beds!)
      for (const e of [...s.exits!.map(point), s.ghat!].map((a) => channel.approach(a)))
        for (const b of s.beds!.map((a) => channel.approach(a))) {
          assert(channel.wet(e) && channel.wet(b))
          const path = channel.path(b, e)
          for (let i = 1; i < path.length; i++)
            assert(
              channel.clear(point(path[i - 1]), point(path[i])),
              s.key + ' ' + season + ' ' + JSON.stringify([b, e]),
            )
        }
    }
})

import { viewpoint } from '../src/world/map'
import { conditions } from '../src/sim/weather'
import { routeAhead } from '../src/sim/boat'
import { readFileSync } from 'node:fs'
import { offersFor } from '../src/jobs/run'
test('every view has an in-bounds postcard position', async () => {
  for (const s of map.places) {
    const w = await map.region(s.x, s.z, 410, 'spring')
    const at = viewpoint(w, s)
    assert(!w.out(at.x, at.z))
    assert(dist(at, s) < 100, s.en)
  }
})
test('weather setting stays off over twenty jobs', () => {
  const r = run()
  let count = 0
  for (let i = 3; count < 20 && i < 300; i++) {
    r.jobIndex = i
    const j = offersFor(map.places, r).find((j) => ['tea', 'trail'].includes(j.type))
    if (!j) continue
    count++
    act.take(r, j)
    j.twists.push('leeches')
    const w = { leech: 0, nextLeech: 1 }
    conditions(w, r, 80, 1, false, false, assert.fail)
    assert.equal(w.leech, 0)
    assert.equal(r.needs.energy, 1)
  }
  assert.equal(count, 20)
})
test('the first assisted drive reaches the board and comes to a stop', async () => {
  const w = await map.region(9200, 3900, 900, 'spring')
  const path = JSON.parse(readFileSync('public/world/routes.json', 'utf8'))['0-1']
  const p = Object.assign(player(), point(map.places[0].road), { yaw: -2.75 })
  p.z -= 4
  const r = run(),
    goal = point(map.places[1].board)
  for (let i = 0; i < 60 * 120; i++) {
    const dest = routeAhead(p, path, 6),
      angle = Math.atan2(dest.x - p.x, dest.z - p.z) - p.yaw
    const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
    drive(
      p,
      w,
      r,
      Math.max(-1, Math.min(1, -turn * 2.5)),
      dist(p, goal) < 6 ? 0 : Math.abs(turn) > 0.6 ? 0.25 : 0.85,
      dt,
      false,
    )
    if (dist(p, goal) < 8 && Math.abs(p.speed) < 2.2) return
  }
  assert.fail('failed to stop near the board')
})
