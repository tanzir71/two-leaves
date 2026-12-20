import { type Point, dist, type Place, type Region } from '../world/map'
import { type Run } from '../jobs/run'
import { type Travel } from './road'
import { sample, type Trip } from './boat'
import { type Weather } from './weather'
import { SAIL, OUTING as O, WEATHER } from '../tuning'
type Walker = Point & { yaw: number }
export type Nature = Travel &
  Weather & {
    trip?: Trip
    noise?: number
    spooked?: number
    seen?: number
    animal?: Point
    water?: number
    crest?: number
    wave?: number
    walkers?: Walker[]
    slip?: number
    lag?: boolean
    photo?: number
    viewing?: number
    viewpoint?: Point
    snake?: Point
    detour?: Point
  }
export function spot(p: Nature, r: Run, dt: number, quiet: boolean) {
  const s = r.job!.stages[r.stage],
    b = p.trip!,
    n = p.seen || 0
  p.animal = sample(b.path, (b.length * (n + 1)) / (s.p.see + 1))
  const d = dist(p, p.animal)
  const power = quiet
    ? 0.1
    : Math.abs(p.speed) < 0.4
      ? 0
      : b.model === 'dingi'
        ? Math.abs(p.speed) < 1.7
          ? 0.25
          : 0.45
        : 1
  p.noise = Math.max(power, (p.noise || 0) * Math.pow(0.5, dt))
  if (d < SAIL.noiseM && p.noise * (r.job!.twists.includes('nervous') ? 1.5 : 1) > O.fleeAt)
    p.spooked = O.returnS
  p.spooked = Math.max(0, (p.spooked || 0) - dt)
  if (d < SAIL.spotM && p.noise < O.noiseLimit && !p.spooked && Math.abs(p.speed) < 0.65)
    r.stageProgress += dt
  else r.stageProgress = 0
  if (r.stageProgress >= SAIL.quietS) {
    p.seen = n + 1
    r.stageProgress = 0
    p.animal = undefined
  }
  return (p.seen || 0) >= s.p.see
}
export function weatherAtSea(p: Nature, r: Run, dt: number, bail: boolean, say: (t: string) => void) {
  const time = r.jobClockS - WEATHER.stormStartS
  p.storm = !!r.job?.twists.includes('squall') && time >= 0 && time < WEATHER.stormDurationS
  if (p.storm) {
    p.crest = (p.crest ?? O.crestS) - dt
    if (p.crest <= 0) {
      p.wave = (p.wave || 0) + 1
      p.crest = O.crestS
      if (Math.cos(p.yaw - 0.95) < Math.SQRT1_2) {
        p.water = (p.water || 0) + (p.wave % 3 === 0 ? O.waterRatio : 0.08)
        say('Taking water · Slow down and hold B')
      }
    }
  }
  if (bail && Math.abs(p.speed) < 1.5) p.water = Math.max(0, (p.water || 0) - O.bailPerS * dt)
  return (p.water || 0) >= 1
}
export function follow(
  p: Nature,
  w: Region,
  site: Place,
  r: Run,
  rest: boolean,
  help: boolean,
  dt: number,
  wild: boolean,
) {
  const line = p.walkers!
  const last = line.at(-1)!
  const t = r.job!.twists
  if (!wild) p.snake = undefined
  if (!p.snake && wild && p.season === 'monsoon') p.snake = sample(site.trail!.p, site.trail!.m * 0.32)
  if (t.includes('flood') && !p.detour && r.jobClockS > 45) {
    const a = sample(site.trail!.p, site.trail!.m * 0.65)
    p.detour = { x: a.x + 3, z: a.z - 3 }
  }
  p.lag = dist(last, p) > O.waitM
  if (p.lag && !rest && !(help && dist(last, p) < O.waitM + 2)) return
  if (p.slip && p.slip > 0) {
    p.slip -= dt
    return
  }
  let prev: Point = p
  for (const a of line) {
    const d = dist(a, prev)
    if (d > O.spaceM) {
      a.yaw = Math.atan2(prev.x - a.x, prev.z - a.z)
      const speed = Math.min(d - O.spaceM, O.walkMs * dt * (help ? 1.5 : 1))
      const x = a.x + Math.sin(a.yaw) * speed,
        z = a.z + Math.cos(a.yaw) * speed
      if (!w.out(x, z)) {
        a.x = x
        a.z = z
      }
    }
    prev = a
  }
  if (t.includes('rain') && Math.floor(p.clock / 32) !== Math.floor((p.clock - dt) / 32)) p.slip = O.slipS
}
