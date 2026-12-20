import type { Prop } from './view'
import type { Place, Region } from '../world/map'
import { sample } from '../sim/boat'
const landmarks: Record<string, string[]> = {
  sylhet: ['market_stalls', 'clock_tower'],
  malnicherra: ['tea_factory', 'shade_tree'],
  khadimnagar: ['bamboo_clump', 'forest_tree'],
  ratargul: ['koroch_tree', 'hijal_tree', 'lily_patch'],
  sada_pathor: ['stone_patch_a', 'umbrella_blue', 'umbrella_red'],
  utmachhara: ['boulder_dark', 'stone_patch_b'],
  bichnakandi: ['stone_patch_a', 'stone_patch_b'],
  panthumai: ['waterfall', 'waterfall_small'],
  jaflong: ['hanging_bridge', 'stone_patch_a'],
  rangpani: ['stone_patch_b', 'boulder_dark'],
  lalakhal: ['tea_boat', 'bamboo_stakes'],
  lobhachhara: ['ghat_steps', 'house_thatch'],
  hakaluki: ['whistling_duck', 'hijal_tree'],
  madhabkunda: ['waterfall', 'boulder_dark', 'fern_clump'],
  madhabpur: ['lily_patch', 'shade_tree'],
  lawachara: ['rail_track', 'gibbon', 'forest_tree'],
  sreemangal: ['tea_stall', 'item_tea_seven', 'pineapple_row'],
  baikka_beel: ['watchtower', 'lily_patch', 'egret'],
  hum_hum: ['waterfall_small', 'boulder_dark', 'fern_clump'],
  satchari: ['trail_sign', 'boulder_dark'],
  sunamganj: ['haor_houseboat', 'stilt_house'],
  tanguar: ['watchtower', 'koroch_tree', 'hijal_tree'],
  niladri: ['dingi', 'hijal_tree'],
  shimul_bagan: ['shimul_tree'],
}
export function dress(p: Place, w: Region, x: number, z: number, props: Prop[]) {
  const [a, b] = p.trail && p.kind === 'falls' ? p.trail.p.at(-1)! : [p.x, p.z]
  const list = landmarks[p.key] || []
  if (p.id !== 0)
    list.forEach((k, i) => {
      const X = a - 12 + i * 9,
        Z = b - 11 - (i % 2) * 5
      const y = w.edge(X, Z) > 0 ? 0 : w.height(X, Z)
      props.push([k, X, Z, 45, k.startsWith('waterfall') ? 1.4 : 1.15, y])
    })
  if (p.key === 'shimul_bagan')
    for (let i = 0; i < 49; i++)
      props.push(['shimul_tree', a - 39 + (i % 7) * 13, b - 39 + Math.floor(i / 7) * 13, 0, 1])
  if (p.trail)
    for (let k = 20; k < p.trail.m; k += 42) {
      const t = sample(p.trail.p, k)
      props.push([k % 3 ? 'trail_sign' : 'boulder_dark', t.x + 3, t.z - 3, 30])
    }
  if (p.ghat) {
    props.push(['dingi', p.ghat.x + 6, p.ghat.z + 4, 40, 1, 0])
  }
  // Match the movement boundary in the baked ground plane.
  for (let i = Math.floor((x - 146) / 8) * 8; i < x + 146; i += 8)
    for (let j = Math.floor((z - 146) / 8) * 8; j < z + 146; j += 8) {
      if (w.out(i + 4, j + 4)) continue
      for (const [dx, dz] of [
        [4, 0],
        [-4, 0],
        [0, 4],
        [0, -4],
      ]) {
        if (!w.out(i + 4 + 2 * dx, j + 4 + 2 * dz)) continue
        const X = i + 4 + dx,
          Z = j + 4 + dz,
          water = w.edge(X, Z) > 0
        props.push([
          water ? 'rope_floats' : 'border_pillar',
          X,
          Z,
          dx ? 90 : 0,
          1,
          water ? 0 : w.height(X, Z),
        ])
      }
    }
}
