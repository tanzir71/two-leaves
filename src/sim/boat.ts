import { BOATS, SAIL, MOVE } from '../tuning'
import { type Place, type Point, type Region, dist, point } from '../world/map'
import { type Travel, turnBack, hit } from './road'
import { act, toolAdds, type Run } from '../jobs/run'
export type Trip = {
  model: keyof typeof BOATS
  dx: number
  dz: number
  others: (Point & { model: string; yaw: number; s: number; gap: number; done: boolean })[]
  path: number[][]
  length: number
}
export function sample(path: number[][], at: number) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz)
    if (at <= l || i === path.length - 1) {
      const u = Math.min(1, at / (l || 1))
      return { x: a[0] + dx * u, z: a[1] + dz * u, yaw: Math.atan2(dx, dz) }
    }
    at -= l
  }
  return { ...point(path[0]), yaw: 0 }
}
export function routeAhead(p: Point, path: number[][], look = SAIL.routeLookM) {
  let at = 0,
    travel = 0,
    best = Infinity
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 0.01
    const u = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (l * l)))
    const d = Math.hypot(a[0] + dx * u - p.x, a[1] + dz * u - p.z)
    if (d < best) {
      at = travel + u * l
      best = d
    }
    travel += l
  }
  return sample(path, at + look)
}
export function launch(site: Place, type: string): Trip {
  const path = site.boat?.p || [[site.ghat!.x, site.ghat!.z]],
    length = site.boat?.m || 0
  const trip: Trip = {
    model:
      type === 'swamp'
        ? 'dingi'
        : type === 'birds'
          ? 'engine_nouka'
          : type === 'haor'
            ? 'haor_houseboat'
            : 'tourist_nouka',
    dx: 0,
    dz: 0,
    path,
    length,
    others: [],
  }
  if (type === 'haor' || type === 'birds' || type === 'swamp')
    for (let s = 55; s < length; s += 95) {
      const a = sample(path, s),
        model = type === 'swamp' ? 'hyacinth_mat' : s % 2 ? 'net_floats' : 'bamboo_stakes'
      trip.others.push({ ...a, s, model, done: false, gap: 99 })
    }
  if (type === 'ferry')
    for (let s = 45; s < length; s += 44) {
      const a = sample(path, s),
        rock = site.kind === 'stone' && s % 3 === 0
      trip.others.push({ ...a, s, model: rock ? 'stone_b' : 'dingi', done: false, gap: 99 })
    }
  return trip
}
export function sail(
  p: Travel,
  b: Trip,
  w: Region,
  r: Run,
  h: number,
  gas: number,
  glide: boolean,
  dt: number,
  say: (s: string) => void,
  factor = 1,
) {
  const [max, turn, ramp] = BOATS[b.model],
    boat = !!r.needs.fuel || b.model === 'dingi'
  if (p.border > 0) gas = 1
  p.yaw -= ((h * turn * Math.PI) / 180) * dt * Math.min(1, 0.46 + Math.abs(p.speed) / 3)
  const e = w.edge(p.x, p.z),
    target =
      (boat ? max * (1 + toolAdds(r, 'engine')) : 1.5) *
      factor *
      (gas < 0 ? 0.5 : 1) *
      gas *
      (e < SAIL.groundM ? 0.5 : 1)
  p.speed += ((glide ? 0 : target) - p.speed) * (1 - Math.exp(-dt * (glide ? 0.405 : 2.303 / ramp)))
  const k = Math.min(1, dt * SAIL.sideDrag)
  b.dx += (Math.sin(p.yaw) * p.speed - b.dx) * k
  b.dz += (Math.cos(p.yaw) * p.speed - b.dz) * k
  const x = p.x + b.dx * dt,
    z = p.z + b.dz * dt
  if (w.out(x, z)) {
    turnBack(p)
    b.dx = b.dz = 0
    say('Border · Turning back')
  } else if (w.edge(x, z) > MOVE.shoalM) {
    p.x = x
    p.z = z
  } else {
    p.speed = b.dx = b.dz = 0
    say('Shallows · Turn or reverse')
  }
  for (const q of b.others) {
    const rock = q.model !== 'dingi'
    if (!rock) q.s = (q.s + dt * 2.1) % b.length
    const a = sample(b.path, q.s),
      off = rock ? 6 : 4
    const X = a.x - Math.cos(a.yaw) * off,
      Z = a.z + Math.sin(a.yaw) * off
    if (w.edge(X, Z) > MOVE.shoalM && !w.out(X, Z)) {
      q.x = X
      q.z = Z
      q.yaw = a.yaw
    }
    const gap = dist(q, p) - 2.35
    if (q.model === 'hyacinth_mat' && gap < 1) {
      p.speed *= Math.pow(0.5, dt)
      continue
    }
    if (q.model === 'net_floats' && !q.done && gap < 0) {
      p.foul = 4
      q.done = true
      say('Net · Hold E to clear')
      continue
    }
    if (!q.done && gap < 0) {
      hit(r, p, false)
      say(rock ? 'Boulder' : 'Knock')
      q.done = true
    }
    if (!q.done && !rock && gap > q.gap && q.gap < 1.5 && Math.abs(p.speed) > 3) {
      say('+' + act.near(r, 1 - q.gap / 1.5) + ' Close pass')
      q.done = true
    }
    q.gap = Math.min(q.gap, gap)
  }
}
