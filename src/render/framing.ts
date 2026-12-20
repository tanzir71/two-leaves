import { type Point, type Region } from '../world/map'
import { FRAMING as F } from '../tuning'
type Mode = 'boat' | 'foot' | 'cng'
export type Focus = Point & { height: number }
export function passable(w: Region, x: number, z: number, mode: Mode) {
  if (w.out(x, z)) return false
  const e = w.edge(x, z)
  return mode === 'boat' ? e > 0.6 : e < 4 || w.road(x, z)[0] <= 0
}
// Orthographic rays projected onto the ground plane. Limit the offset so
// the player stays in the central part of the screen.
export function coverage(w: Region, mode: Mode, x: number, z: number, height: number, aspect: number, n = 9) {
  let hits = 0
  const dx = (height * aspect * Math.SQRT1_2) / n,
    dz = (height * Math.sqrt(1.5)) / n,
    mid = (n - 1) / 2
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = (i - mid) * dx,
        b = (j - mid) * dz
      if (passable(w, x + a + b, z - a + b, mode)) hits++
    }
  return hits / (n * n)
}
export function frame(w: Region, mode: Mode, p: Point, height: number, aspect: number): Focus {
  let x = 0,
    z = 0,
    view = height,
    best = coverage(w, mode, p.x, p.z, height, aspect)
  if (best < F.goal) {
    for (const scale of [1, 0.86, 0.73, 0.61, 0.51]) {
      if (best >= F.goal || (mode === 'cng' && scale < 0.86)) break
      const h = height * scale
      for (const [dx, dz] of shifts) {
        const q = coverage(w, mode, p.x + dx * h, p.z + dz * h, h, aspect) - 0.025 * Math.hypot(dx, dz)
        if (q > best) {
          x = dx * h
          z = dz * h
          view = h
          best = q
        }
      }
    }
  }
  return { x, z, height: view / height }
}
const shifts = [
  [0, 0],
  [0.2, 0],
  [0, 0.2],
  [-0.2, 0],
  [0, -0.2],
  [0.16, 0.16],
  [0.16, -0.16],
  [-0.16, -0.16],
  [-0.16, 0.16],
]
