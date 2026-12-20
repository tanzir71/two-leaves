import { clock } from '../sim/weather'
import type { Run } from '../jobs/run'
import type { Travel } from '../sim/road'
import * as P from './parts.js'
import { C } from './pixel.js'
import { type Point, type Region, dist, closest } from '../world/map'
import { type Shift, slip, inBasket, weighedKg } from '../sim/tea'
import { TEA, MOVE } from '../tuning'
import { pads, element, clearInput } from './input'
export const button = (act: string, label: string, kind = 'ink') =>
  `<button class="btn p-${kind}" data-act="${act}">${label}</button>`
export const time = (s: number) =>
  Math.floor(Math.ceil(Math.max(0, s)) / 60) + ':' + String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')
export const menu = (s = '', kind = 'paper') => {
  clearInput()
  element('menu').innerHTML = s ? `<article class="p-${kind}">${s}</article>` : ''
}
export const notice = (t: string) =>
  t ? `<span class="p-ink abs tip" style="padding:2px 6px">${t}</span>` : ''
export const way = (p: Point, to: Point) => {
  const x = to.x - p.x,
    z = to.z - p.z
  return (
    ['↓', '↘', '→', '↗', '↑', '↖', '←', '↙'][(Math.round((Math.atan2(x - z, x + z) * 4) / Math.PI) + 8) % 8] +
    ' ' +
    Math.ceil(dist(p, to)) +
    ' m'
  )
}
export function mini(p: Point, w: Region, goal: Point, extra = '') {
  const xy = (x: number, z: number) => [
    62 + (x - p.x - (z - p.z)) * 0.177,
    62 + (x - p.x + (z - p.z)) * 0.177,
  ]
  const [gx, gz] = xy(goal.x, goal.z),
    d = Math.max(1, Math.abs(gx - 62) / 54, Math.abs(gz - 62) / 54)
  const lines = w.lines
    .map(
      (l) =>
        `<polyline points="${l.p.map(([x, z]) => xy(x, z).join(',')).join(' ')}" fill="none" stroke="${C.paper}" stroke-width="2"/>`,
    )
    .join('')
  const sections =
    w.near.sections
      ?.map(
        (s) =>
          `<rect x="${xy(s.x, s.z)[0] - 4}" y="${xy(s.x, s.z)[1] - 4}" width="8" height="8" fill="${C.ink}"/>`,
      )
      .join('') || ''
  return P.mini(
    mapLayer(p, w) +
      `<svg class="abs" style="left:0;top:0" width="124" height="124">${sections}${lines}${extra}<rect x="${58 + (gx - 62) / d}" y="${58 + (gz - 62) / d}" width="8" height="8" fill="${C.mustard}"/></svg>`,
  )
}
export function teaHud(p: Point, S: Shift, w: Region, show: boolean, msg: string, r?: Run) {
  const kg = inBasket(S),
    total = weighedKg(S) + kg,
    near = dist(p, S.weigh) < MOVE.scaleM,
    full = kg > S.capacityKg - 0.1
  const weighing = S.over
  const phase = ((S.t - S.beat.last) % TEA.rhythm.beatS) / TEA.rhythm.beatS
  const section = closest(p, w.near.sections || []),
    tip = near && kg > 0
  if (weighing) pads(['e', 'Tip'])
  else pads(...(S.crew ? [['c', 'Call']] : []), [tip ? 'e' : 't', tip ? 'Tip' : 'Scale'], ['f', 'Pluck'])
  return (
    P.place(
      w.near.en,
      section
        ? 'Section ' +
            (w.near.sections!.indexOf(section) + 1) +
            (S.wet ? ' · Rain' : S.crew ? ' · C to call ' + S.crew + ' pickers' : ' · Fresh leaf is pale')
        : 'Return to the garden',
      w.near.bn,
    ) +
    P.score((r?.score || 0) + Math.floor(total * 12), r?.streak.toFixed(1) || '1.0') +
    P.task(
      (r?.jobIndex || 0) + 1,
      weighing ? 'Tip your basket' : 'Pluck ' + S.target + ' kg',
      weighing
        ? 'Scale ' + way(p, S.weigh) + ' · ' + time(20 - ((p as Travel & { elapsed: number }).elapsed || 0))
        : 'Horn in ' + time(S.shiftS - S.t),
      [total.toFixed(1) + ' kg', total / S.target],
    ) +
    P.state({
      meters: [r?.needs.energy ?? 1],
      v: kg.toFixed(1),
      unit: 'of ' + S.capacityKg + ' kg',
      gauge: ['basket', kg / S.capacityKg, C.mint],
      note: S.wet
        ? 'Wet leaf · Scale ' + way(p, S.weigh)
        : kg
          ? 'Scale ' + way(p, S.weigh)
          : 'Hold F beside a pale bush',
    }) +
    (weighing
      ? ''
      : P.beat(
          Math.floor(phase * 5) + 1,
          (S.t - S.beat.last > 1 ? 1 : Math.min(1.5, 1 + 0.04 * S.beat.run)).toFixed(1),
          'left:51%;bottom:58%',
        )) +
    P.keys([['F', 'Hold to pluck or tap on beat'], ['Shift', 'Run'], tip ? ['E', 'Tip'] : ['T', 'Scale']]) +
    mini(p, w, S.weigh) +
    notice(msg || (tip ? 'E · Tip basket' : show || full ? 'Weigh shed  ' + way(p, S.weigh) : ''))
  )
}
export function receipt(S: Shift) {
  const s = slip(S)
  return (
    `<div class="row sp g12"><h2 class="t-head">Weigh slip</h2>${P.body('Target ' + S.target + ' kg', 'mutp')}</div>${P.rule}<div class="row sp"><span class="t-big">${s.kg} kg</span>${P.chip('teal', P.title('Grade ' + s.grade))}</div>${P.rule}` +
    P.row('Two leaves and a bud', s.fine + ' kg') +
    P.row('Coarse leaf', s.coarse + ' kg') +
    P.row('Spoiled', s.spoiled + ' kg') +
    P.row('Rain deduction', s.wet + ' kg') +
    P.row('Trips to the scale', s.trips) +
    P.rule
  )
}

export const shortcuts = (more = '') => `<div class="shortcuts">${more}${button('pause', 'Ⅱ')}</div>`
export function driveHud(
  p: Travel,
  r: Run,
  w: Region,
  msg: string,
  close: boolean,
  service: boolean,
  goal: Point = point(w.near.board),
  task = '',
  more = '',
) {
  const boat = p.mode === 'boat'
  const car = p.mode === 'cng',
    n = r.needs,
    can = close || car
  const prompt = car ? 'Step out' : close ? 'Drive' : 'CNG ' + way(p, p.car)
  const note = r.aboard.keepers
    ? 'Space · Whistle   E · Lift   G · Return'
    : boat
      ? 'W · Throttle   S · Brake'
      : n.vehicle <= 0
        ? 'Repair · ' + Math.ceil(15 - p.repair) + ' s'
        : n.fuel <= 0
          ? 'Space · Ask for fuel'
          : service
            ? 'R · Tea stall & pump'
            : prompt
  if (!boat && !task)
    pads(
      ...(service ? [['r', 'Stall']] : []),
      ...(can ? [['e', car ? 'Exit' : 'Drive']] : []),
      ...(car
        ? [
            [' ', 'Horn'],
            ['w', 'Gas'],
          ]
        : []),
    )
  return (
    P.place(
      w.near.en,
      p.season + ' · ' + (r.aboard.keepers ? 'Night' : clock(p.clock)) + ' · ' + r.money + ' taka',
      w.near.bn,
    ) +
    P.score(r.score, r.streak.toFixed(1)) +
    task +
    P.state({
      meters: [n.energy, n.fuel, n.vehicle],
      v: Math.round(Math.abs(p.speed) * 3.6),
      unit: 'km/h',
      speed: Math.abs(p.speed) * 6,
      note,
      low: Math.min(n.vehicle, n.energy, n.fuel) < 0.2,
    }) +
    P.keys(
      r.aboard.keepers
        ? [
            ['F', 'Hook'],
            ['E', 'Lift'],
            ['G', 'Return'],
          ]
        : boat
          ? [
              ['A D', 'Steer'],
              ['T', 'Follow route'],
              ['M', 'Map'],
            ]
          : [
              car ? ['W S', 'Gas / brake'] : ['WASD', 'Walk'],
              can ? ['E', prompt] : ['Shift', 'Run'],
              service ? ['R', 'Stall'] : ['Esc', 'Pause'],
            ],
    ) +
    mini(p, w, goal, more) +
    notice(msg)
  )
}
import { point } from '../world/map'

// Draw the seasonal shoreline once per loaded region. Move the chart
// underneath its fixed centre arrow between refreshes.
let mapRegion: Region | undefined,
  tex = '',
  mx = 0,
  mz = 0
function mapLayer(p: Point, w: Region) {
  if (w !== mapRegion) {
    mapRegion = w
    mx = p.x
    mz = p.z
    const c = document.createElement('canvas')
    c.width = c.height = 80
    const g = c.getContext('2d')!
    for (let j = 0; j < 80; j++)
      for (let i = 0; i < 80; i++) {
        const x = mx + (i + j - 80) * Math.SQRT1_2 * 8,
          z = mz + (j - i) * Math.SQRT1_2 * 8
        g.fillStyle = w.out(x, z) ? C.ink : w.edge(x, z) > 0 ? C.teal : C.mint
        g.fillRect(i, j, 1, 1)
      }
    tex = c.toDataURL()
  }
  const dx = p.x - mx,
    dz = p.z - mz
  return `<img class="abs px" alt="" src="${tex}" style="width:160px;height:160px;left:${-18 - Math.round((dx - dz) * 0.177)}px;top:${-18 - Math.round((dx + dz) * 0.177)}px">`
}
