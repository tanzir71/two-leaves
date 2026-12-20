import type { Point } from '../world/map'
import { DAY, WEATHER, CARE } from '../tuning'
import type { Run } from '../jobs/run'
import type { Shift } from './tea'
export type Weather = {
  shallow?: boolean
  rain?: boolean
  night?: boolean
  fog?: boolean
  leech?: number
  nextLeech?: number
  storm?: boolean
}
export function hour(t: number) {
  return (DAY.startHour + (t * 24) / DAY.durationS) % 24
}
export function clock(t: number) {
  return (
    String(Math.floor(hour(t))).padStart(2, '0') +
    ':' +
    String(Math.floor(hour(t) * 60) % 60).padStart(2, '0')
  )
}
export function conditions(
  w: Weather,
  r: Run,
  t: number,
  dt: number,
  allow: boolean,
  remove: boolean,
  say: (s: string) => void,
) {
  const j = r.job,
    tw = j?.twists || []
  w.night = !!j?.night
  w.fog = tw.includes('fog')
  w.rain = tw.includes('rain') || !!w.storm
  if (tw.includes('heat')) r.needs.energy = Math.max(0, r.needs.energy - dt / CARE.energyS)
  if (!allow || !tw.includes('leeches')) {
    w.leech = 0
    w.nextLeech = 0
    return
  }
  if (!w.nextLeech) w.nextLeech = t + WEATHER.leechS
  if (t >= w.nextLeech) {
    w.leech = WEATHER.leechWarningS
    w.nextLeech += WEATHER.leechS
    say('E · Brush off a leech')
  }
  if (w.leech) {
    if (remove) {
      w.leech = 0
      say('Brushed off')
      return
    }
    w.leech -= dt
    if (w.leech <= 0) {
      w.leech = 0
      r.needs.energy = Math.max(0, r.needs.energy - WEATHER.drain)
      say('Energy −5%')
    }
  }
}
export function moveCrew(s: Shift, p: Point, call: boolean, dt: number) {
  if (!s.crew) return
  if (!s.pick || call) s.pick = { x: p.x, z: p.z }
  s.workers ??= Array.from({ length: s.crew }, () => ({ x: p.x, z: p.z, yaw: 0 }))
  const workers = s.workers
  for (let k = 0; k < workers.length; k++) {
    const a = workers[k],
      angle = k * 2.1
    const x = s.pick.x + Math.cos(angle) * WEATHER.crewRadiusM,
      z = s.pick.z + Math.sin(angle) * WEATHER.crewRadiusM
    const dx = x - a.x,
      dz = z - a.z,
      d = Math.hypot(dx, dz),
      v = Math.min(1, (WEATHER.crewMs * dt) / (d || 1))
    if (d > 0.1) {
      a.x += dx * v
      a.z += dz * v
      a.yaw = Math.atan2(dx, dz)
    }
  }
}
