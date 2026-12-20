import { MOVE, TEA } from '../tuning'
import { speedFactor, type Shift } from './tea'
import type { Point, Region } from '../world/map'
export type Actor = Point & { yaw: number; speed: number }
export function walk(
  p: Actor,
  w: Region,
  h: number,
  v: number,
  run: boolean,
  pick: boolean,
  dt: number,
  S?: Shift,
) {
  const n = Math.hypot(h, v),
    speed = pick ? TEA.pluckMs : run ? MOVE.runMs : TEA.walkMs
  const road = w.road(p.x, p.z)[0] <= 0
  const target = speed * Math.min(1, n) * (S ? speedFactor(S) : 1) * (!road && w.edge(p.x, p.z) > 0 ? 0.6 : 1)
  p.speed += (target - p.speed) * (1 - Math.exp((-2.303 * dt) / MOVE.walkRampS))
  if (n) p.yaw = Math.atan2(h + v, v - h)
  const x = p.x + Math.sin(p.yaw) * dt * p.speed,
    z = p.z + Math.cos(p.yaw) * dt * p.speed
  if (onFoot(w, x, p.z)) p.x = x
  if (onFoot(w, p.x, z)) p.z = z
}
export const onFoot = (w: Region, x: number, z: number) =>
  !w.out(x, z) && (w.edge(x, z) < MOVE.wadeM || w.road(x, z)[0] <= 0)
