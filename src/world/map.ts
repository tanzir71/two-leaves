import { openWorld } from './world.js'
export type Point = { x: number; z: number }
export type Path = { p: number[][]; m: number }
export type Place = Point & {
  key: string
  id: number
  kind: string
  r: number
  en: string
  bn: string
  spot: string
  board: number[]
  road: number[]
  sections?: (Point & { rot: number })[]
  weigh?: number[]
  trail?: Path
  boat?: Path
  ghat?: Point & { en: string; winter: boolean }
  beds?: (Point & { r: number })[]
  exits?: number[][]
  exitM?: number[]
  links: number[][]
}
export type Road = { c: string; p: number[][] }
export type Region = {
  edge: (x: number, z: number) => number
  out: (x: number, z: number) => boolean
  ground: (x: number, z: number) => number
  height: (x: number, z: number) => number
  road: (x: number, z: number) => [number, string]
  near: Place
  level: number
  lines: Road[]
  trail?: Path
}
export type MapData = {
  places: Place[]
  roads: Road[]
  border: number[][][]
  region: (
    x: number,
    z: number,
    r: number,
    season: string,
    pads?: number[][],
    shoalM?: number,
  ) => Promise<Region>
}
export const loadMap = () => openWorld('./world/') as unknown as Promise<MapData>
export const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export const point = (a: number[]) => ({ x: a[0], z: a[1] })
export function closest<T extends Point>(p: Point, items: T[]) {
  let best = items[0],
    d = Infinity
  for (const a of items) {
    const r = dist(p, a)
    if (r < d) {
      best = a
      d = r
    }
  }
  return best
}

// A named landmark (including a waterfall seen over the border) may lie
// outside the playable cells. Stand on the nearest legal side of the view.
export function viewpoint(w: Region, p: Point) {
  for (let d = 0; d <= 360; d += 2) {
    const samples = Math.max(1, Math.ceil(Math.PI * d))
    for (let i = 0; i < samples; i++) {
      const a = (i * Math.PI * 2) / samples,
        x = p.x + Math.sin(a) * d,
        z = p.z + Math.cos(a) * d
      if (!w.out(x, z) && !w.out(x + 1, z) && !w.out(x - 1, z) && !w.out(x, z - 1) && !w.out(x, z + 1))
        return { x, z }
    }
  }
  throw Error('No viewpoint inside the border')
}
