import { world } from './map'
import { frame, coverage } from '../src/render/framing'
import { sample } from '../src/sim/boat'
import { point } from '../src/world/map'
import assert from 'node:assert/strict'
const map = await world()
for (const id of [0, 1, 3, 4, 6, 8, 10, 12, 15, 21]) {
  const site = map.places[id],
    region = await map.region(site.x, site.z, 2000, 'monsoon')
  const path = site.boat || site.trail,
    mode = site.boat ? 'boat' : 'foot'
  const height = mode === 'foot' ? 30 : site.kind === 'swamp' ? 34 : site.kind === 'haor' ? 60 : 46
  let total = 0
  for (let i = 0; i < 300; i++) {
    const a = path ? sample(path.p, path.m * (1 - Math.abs(i / 150 - 1))) : point(site.board)
    const q = frame(region, mode, a, height, 16 / 9)
    total += coverage(region, mode, a.x + q.x, a.z + q.z, height * q.height, 16 / 9, 24)
  }
  console.log(site.en, Math.round(total / 3) + '% enterable')
  if (total / 300 < 0.7) process.exitCode = 1
}
