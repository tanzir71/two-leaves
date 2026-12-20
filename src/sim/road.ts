import { type Actor, onFoot } from './motion'
import { type Point, type Region, dist, point } from '../world/map'
import { type Run, act } from '../jobs/run'
import { CARE, ROADWAY as R } from '../tuning'
import { hash } from '../world/world'
export type Traffic = Actor & {
  line: number[][]
  idx: number
  dir: number
  model: string
  gap: number
  done: boolean
  age: number
}
export type Travel = Actor & {
  foul?: number
  season: string
  calm?: number
  car: Actor
  mode: 'foot' | 'cng' | 'boat'
  traffic: Traffic[]
  cool: number
  repair: number
  steady: number
  border: number
  clock: number
}
export const roadLevel = (w: Region, x: number, z: number) =>
  Math.max(w.height(x, z), w.edge(x, z) > -2 ? 1.5 : -0.35) + (w.road(x, z)[0] < 0 ? 0.32 : 0)
export function canDrive(w: Region, x: number, z: number) {
  const [d, c] = w.road(x, z)
  return (
    !w.out(x, z) &&
    ((d <= 0.6 && c !== 'trail') || (w.edge(x, z) <= 0 && ![3, 4, 9].includes(w.ground(x, z))))
  )
}
export function switchCar(p: Travel, w: Region) {
  if (p.mode === 'cng') {
    for (let i = 0; i < 8; i++) {
      const x = p.x + 2 * Math.cos(p.yaw + (i * Math.PI) / 4),
        z = p.z - 2 * Math.sin(p.yaw + (i * Math.PI) / 4)
      if (onFoot(w, x, z)) {
        p.x = x
        p.z = z
        p.mode = 'foot'
        p.speed = 0
        return true
      }
    }
  } else if (p.mode === 'foot' && dist(p, p.car) <= R.enterM) {
    Object.assign(p, p.car, { speed: 0, mode: 'cng' })
    return true
  }
  return false
}
export function needs(run: Run, p: Travel, dt: number, running: boolean, work = true) {
  const n = run.needs
  if (work) n.energy = Math.max(0, n.energy - (dt * (running ? 2 : 1)) / CARE.energyS)
  if (p.mode !== 'foot') n.fuel = Math.max(0, n.fuel - (Math.abs(p.speed) * dt) / CARE.fuelM)
  p.steady = Math.max(0, p.steady - dt)
  p.cool = Math.max(0, p.cool - dt)
  p.border = Math.max(0, p.border - dt)
  if (p.mode !== 'foot' && n.vehicle <= 0) {
    p.speed = 0
    p.repair += dt
    if (p.repair >= R.repairS) {
      p.repair = 0
      n.vehicle = 0.25
    }
  }
}
export function hit(r: Run, p: Travel, scrape: boolean) {
  if (p.cool > 0) return
  if (r.job) p.calm = Math.max(0.1, (p.calm ?? 1) - 0.18)
  p.cool = R.safeS
  p.speed *= scrape ? 0.25 : -0.12
  r.streak = 1
  r.needs.vehicle = Math.max(0, r.needs.vehicle - (scrape ? 0.25 : 1) / CARE.vehicleHits)
}
export function turnBack(p: Travel) {
  p.yaw += Math.PI
  p.speed = 0
  p.border = 1.5
}
export function drive(p: Travel, w: Region, r: Run, steer: number, gas: number, dt: number, wet: boolean) {
  const road = w.road(p.x, p.z)[0] < 0
  const max = !r.needs.fuel ? R.pushMs : R.maxMs * (road ? 1 : R.offroadFactor)
  if (p.border > 0) gas = 1
  const target = gas * (gas < 0 ? Math.min(max, R.reverseMs) : max)
  if (gas * p.speed < 0)
    p.speed -= Math.sign(p.speed) * Math.min(Math.abs(p.speed), R.brakeMs2 * dt * (wet ? 0.5 : 1))
  else p.speed += (target - p.speed) * (1 - Math.exp((-2.303 * dt) / (gas ? R.rampS : 1.3)))
  const speed = Math.abs(p.speed)
  p.yaw -=
    ((steer *
      Math.sign(p.speed) *
      Math.min(1, speed / 2) *
      (R.steerDegS - (R.steerDegS - R.fastSteerDegS) * Math.max(0, (speed - 4) / (R.maxMs - 4))) *
      Math.PI) /
      180) *
    dt
  const x = p.x + Math.sin(p.yaw) * p.speed * dt,
    z = p.z + Math.cos(p.yaw) * p.speed * dt
  if (w.out(x, z)) turnBack(p)
  else if (canDrive(w, x, z)) {
    p.x = x
    p.z = z
  } else if (canDrive(w, x, p.z)) p.x = x
  else if (canDrive(w, p.x, z)) p.z = z
  else p.speed = 0
  Object.assign(p.car, { x: p.x, z: p.z, yaw: p.yaw, speed: 0 })
}
function populate(p: Travel, w: Region, busy: boolean) {
  const town = w.near.kind === 'town',
    cap = busy ? 16 : town ? 12 : 6
  for (const l of w.lines) {
    if (p.traffic.length >= cap) break
    for (let i = 1; i < l.p.length; i++) {
      const a = point(l.p[i - 1]),
        b = point(l.p[i]),
        d = dist(p, a)
      if (d < R.spawnM * 0.85 || d > R.spawnM * 1.2 || p.traffic.some((q) => dist(q, a) < 28)) continue
      const dir = dist(p, b) < d ? 1 : -1,
        idx = dir === 1 ? i - 1 : i
      const v = hash(a.x, a.z, Math.floor(p.clock / 15)),
        cow = l.c === 'lane' && v < 0.45
      const model = cow
        ? 'cow'
        : l.c === 'main'
          ? v < 0.4
            ? 'bus'
            : 'truck'
          : v < 0.4
            ? 'rickshaw'
            : v < 0.7
              ? 'laguna'
              : 'cng'
      for (let j = 0; j < (cow ? 2 : 1); j++)
        p.traffic.push({
          ...point(l.p[idx]),
          model,
          idx,
          line: l.p,
          dir,
          yaw: 0,
          speed: cow ? 1 + j * 0.35 : town ? 6 : 9,
          gap: 99,
          done: false,
          age: 0,
        })
      break
    }
  }
}
export function traffic(r: Run, p: Travel, w: Region, dt: number, say: (s: string) => void) {
  if (Math.floor(p.clock * 2) !== Math.floor((p.clock - dt) * 2))
    populate(p, w, !!r.job?.twists.includes('traffic'))
  for (let i = p.traffic.length - 1; i >= 0; i--) {
    const q = p.traffic[i],
      next = q.line[q.idx + q.dir]
    if (!next || dist(q, p) > R.despawnM) {
      p.traffic.splice(i, 1)
      continue
    }
    q.age += dt
    const a = q.line[q.idx],
      yaw = Math.atan2(next[0] - a[0], next[1] - a[1]),
      lane = q.model === 'cow' ? 0.65 : 1.35
    const x = next[0] + Math.cos(yaw) * lane,
      z = next[1] - Math.sin(yaw) * lane
    q.yaw = Math.atan2(x - q.x, z - q.z)
    q.x += Math.sin(q.yaw) * q.speed * dt
    q.z += Math.cos(q.yaw) * q.speed * dt
    if (Math.hypot(x - q.x, z - q.z) < 0.35) q.idx += q.dir
    if (p.mode !== 'cng' || q.done) continue
    const gap = dist(p, q) - (q.model === 'bus' || q.model === 'truck' ? 2.4 : 1.45)
    if (gap < 70 && q.age < 3 && q.age + dt >= 3) say(q.model + ' ahead')
    if (q.age < 3) continue
    if (gap < 0) {
      hit(r, p, Math.abs(p.speed) < 9 || Math.abs(Math.sin((q.yaw - p.yaw) / 2)) < 0.26)
      say('Knock · Streak reset')
      q.done = true
    } else if (gap > q.gap && q.gap < R.closeM && Math.abs(p.speed) > 5) {
      say('+' + act.near(r, 1 - q.gap / R.closeM) + ' Close pass')
      q.done = true
    }
    q.gap = Math.min(q.gap, gap)
  }
}
