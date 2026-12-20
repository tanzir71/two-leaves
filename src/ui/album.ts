import { TOOLS } from '../tuning'
import { type Run } from '../jobs/run'
import { type Place } from '../world/map'
import { head, group } from './screens'
import { button, menu } from './hud'
import { bangla } from './pixel'
import * as P from './parts'
export function album(list: Place[], cards: string[], playing: boolean, travel: boolean) {
  menu(
    head('Postcards · ' + cards.length + ' of 24') +
      group(button(playing ? 'play' : 'title', 'Back', 'mustard')) +
      P.body(
        travel
          ? 'Choose a place for the night bus. Hold E at the view to collect its card.'
          : 'A card records your first visit to the view.',
      ) +
      '<div class="album">' +
      list
        .map(
          (p) =>
            `<button class="col g4 p-${cards.includes(p.key) ? 'mint' : 'line'}" data-act="view-${p.id}">${cards.includes(p.key) ? P.spr('card_' + p.key, 192, 120) : ''}${P.title(p.en)}${bangla(p.bn, 14)}</button>`,
        )
        .join('') +
      '</div>',
  )
}
export function postcard(p: Place, stamp: string, have: boolean, travel: boolean, points = 0) {
  menu(
    head(p.en) +
      bangla(p.bn, 14) +
      (have ? P.spr('card_' + p.key, 192, 120) : '') +
      P.title(p.spot) +
      P.body(stamp) +
      (points ? P.title('+' + points + ' points', 'teal') : '') +
      group(
        button(points ? 'play' : 'album', points ? 'Keep going' : 'Album', 'mustard'),
        travel && !points ? button('travel-' + p.id, 'Night bus') : '',
      ),
  )
}
export function tools(r: Run, note = '') {
  menu(
    head('Tools · ' + r.money + ' taka') +
      P.body(note || 'Each upgrade lasts for this run.') +
      (Object.keys(TOOLS) as (keyof typeof TOOLS)[])
        .map((k) => {
          const t = TOOLS[k],
            n = r.tools[k],
            next = t.adds[n]
          return `<div class="row sp g12">${P.spr('i_item_' + k, 50, 52)}<span class="col">${P.title(t.name + ' · ' + n + '/3')}${P.body(next ? '+ ' + (next < 1 ? Math.round(next * 100) + '%' : next + ' ' + t.unit) : 'Fully upgraded')}</span>${next ? button('buy-' + k, t.price[n] + ' taka') : ''}</div>`
        })
        .join('') +
      button('play', 'Back', 'mustard'),
  )
}
