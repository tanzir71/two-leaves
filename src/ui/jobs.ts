import type { Run } from '../jobs/run'
import type { Job } from '../jobs/generator'
import type { Place, Point } from '../world/map'
import { menu, button } from './hud'
import { head, group } from './screens'
import { jobLine, jobTitle, offerTime, stageText } from './text.en'
import * as P from './parts'
import { C } from './pixel'
const pictures: Record<string, string> = {
  tea: 'v_weigh_shed',
  flush: 'face_picker_woman',
  stones: 'i_item_stones',
  raid: 'v_barki',
  ferry: 'v_tourist_nouka',
  ride: 'v_cng',
  trail: 'v_waterfall',
  swamp: 'v_koroch_tree',
  haor: 'v_haor_houseboat',
  birds: 'v_whistling_duck',
}
export function board(r: Run, jobs: Job[]) {
  if (r.job) {
    menu(
      head(jobTitle(r.job)) +
        P.body(stageText(r.job.stages[r.stage])) +
        P.body(jobLine(r.job)) +
        button('play', 'Continue', 'mustard') +
        button('abandon', 'Leave this job'),
    )
    return
  }
  menu(
    `<div class="row sp">${head('Jobs')}${P.title(r.money + ' taka', 'teal')}</div>` +
      jobs
        .map(
          (j, i) =>
            `<button class="offer row g12 p-${i ? 'line' : 'pick'}" data-act="take-${i}">${P.spr(pictures[j.type], 84, 60)}<span class="col g4">${P.title(jobTitle(j))}${P.body(jobLine(j), 'mutp')}${P.body(offerTime(j) + ' · ' + j.pay + ' taka + bonus', 'teal')}</span></button>`,
        )
        .join('') +
      group(
        button('take-0', 'Take job 1', 'mustard'),
        button('reroll', 'Other offers'),
        button('play', 'Back'),
      ),
  )
}
export function chart(places: Place[], p: Point, route: number[][], goal: Point) {
  const pos = (a: Point) => [(a.x / 15360) * 600, (a.z / 13312) * 520]
  const path = route.map(([x, z]) => pos({ x, z }).join(',')).join(' ')
  const dot = (q: Point, c: string, r: number) =>
    `<circle cx="${pos(q)[0]}" cy="${pos(q)[1]}" fill="${c}" stroke="${C.ink}" stroke-width="2" r="${r}"/>`
  menu(
    head('Sylhet Division') +
      `<div class="map"><img class="px" src="img/chart_2x.png" alt="Map of Sylhet Division"><svg viewBox="0 0 600 520">${places.map((q) => dot(q, C.paper, 4)).join('')}<polyline points="${path}" fill="none" stroke="${C.mustard}" stroke-width="4"/>${dot(goal, C.mustard, 8)}${dot(p, C.sky, 6)}</svg></div>` +
      P.body('Blue · You      Gold · Destination') +
      group(button('play', 'Back', 'mustard'), button('jobs', 'Jobs')),
  )
}
export function line(p: Point, path: number[][]) {
  return `<polyline points="${path.map(([x, z]) => [62 + (x - p.x - z + p.z) * 0.177, 62 + (x - p.x + z - p.z) * 0.177].join(',')).join(' ')}" fill="none" stroke-width="3" stroke="${C.mustard}"/>`
}
