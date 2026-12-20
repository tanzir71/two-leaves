import * as P from './parts'
import { button as btn, menu } from './hud'
import { GAME } from './game'
import { bangla } from './pixel'
import { type Run, type Row } from '../jobs/run'
import { YEAR, CARE } from '../tuning'
import { element } from './input'
export const head = (t: string) => `<h2 class="t-head">${t}</h2>`
export const group = (...items: string[]) => '<div class="row g8 wrap">' + items.join('') + '</div>'
export const esc = (s: unknown) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function title(saved: Run | null, persist: boolean) {
  menu(`<div class="cover">${P.ground('title')}<img class="px abs dither" src="./img/dither.png" alt=""><div class="brand col g16"><div class="must">${bangla(GAME.native, 20, 3)}</div><h1 aria-label="Two Leaves">${P.logo(innerHeight < 550 ? 4 : innerWidth < 550 ? 6 : 8)}</h1>
 <div class="col g6 start">${saved ? btn('resume', 'Resume · ' + saved.stats.jobs + ' jobs', 'mustard') : ''}${btn('new', 'New run', saved ? 'ink' : 'mustard')}${btn('quick', 'Tea shift at Malnicherra')}${group(btn('past', 'Past runs'), btn('album', 'Album'), btn('data', 'Saves'), btn('options', 'Settings'), btn('credits', 'Credits'))}
 ${persist ? '' : P.body('Storage unavailable. This visit cannot be saved.', 'must')}</div></div>
 <span class="credit mut">${GAME.credit}</span></div>`)
}
export function fresh(season: string, who: string, seed: string, saved: boolean, wild = true) {
  menu(
    head('New run') +
      P.body('Start by Keane Bridge in Sylhet.', 'mutp') +
      group(
        ...['woman', 'man'].map((k) =>
          btn('who-' + k, k === 'woman' ? 'Sari' : 'Lungi', who === k ? 'teal' : 'ink'),
        ),
      ) +
      group(
        ...YEAR.order.map((k) =>
          btn('season-' + k, k[0].toUpperCase() + k.slice(1), season === k ? 'teal' : 'ink'),
        ),
      ) +
      `<label class="col g4">Seed <input id="seed" maxlength="36" class="p-slot t-title" value="${esc(seed)}"></label>` +
      (saved ? P.body('Starting archives the current run.', 'mutp') : '') +
      btn('wild', 'Leeches and snakes · ' + (wild ? 'On' : 'Off')) +
      group(btn('start', 'Begin', 'mustard'), btn('title', 'Back')),
  )
}
export function paused(r: Run, persistent: boolean, wild = true) {
  menu(
    head('Paused') +
      P.body(persistent ? 'Saved on this device.' : 'Storage unavailable. Export before leaving.') +
      P.row('Good name', r.lives + ' / 3') +
      P.row('Taka', r.money) +
      P.row('Seed', esc(r.seed)) +
      group(btn('play', 'Keep playing', 'mustard'), btn('quit', 'Save and quit')) +
      btn('wild', 'Leeches and snakes · ' + (wild ? 'On' : 'Off')) +
      group(
        btn('album', 'Album'),
        btn('tools', 'Tools'),
        btn('options', 'Settings'),
        btn('data', 'Saves'),
        btn('end', 'End run'),
      ),
  )
}
export function stall(r: Run, note = '') {
  menu(
    head('Tea stall & pump') +
      P.row('Taka', r.money) +
      P.body(note || 'One cup gives you steady hands for three minutes.', 'mutp') +
      group(
        ...(['tea', 'meal', 'water', 'gasPerFill', 'repair'] as const).map((k, i) =>
          btn('care-' + k, ['Tea', 'Meal', 'Water', 'Gas', 'Repair'][i] + ' · ' + CARE[k]),
        ),
      ) +
      btn('play', 'Back', 'mustard'),
  )
}
export function share(row: Row, ended = false) {
  menu(
    head(ended ? 'Run ended' : 'Past run') +
      `<div id="card" class="col g12 p-ink"><span class="t-title must">Two Leaves · Sylhet</span>${P.bigScore(row.score)}${P.body(esc(row.seed) + ' · ' + esc(row.season))}${P.body(row.jobs + ' jobs · ' + row.kg + ' kg · ' + row.cft + ' ft³')}${P.body(row.cards + ' postcards · ' + row.near + ' close passes')}<span class="mut" style="text-align:right">tanziro.com</span></div>` +
      group(
        btn('png', 'Save PNG', 'mustard'),
        btn('replay', 'Replay this seed'),
        btn('title', 'Title'),
        btn('data', 'Export'),
      ),
  )
}
export function history(rows: Row[]) {
  menu(
    head('Past runs') +
      (!rows.length
        ? P.body('Completed runs will appear here.')
        : rows.map((r, i) => btn('row-' + i, esc(r.seed) + ' · ' + r.score + ' points')).join('')) +
      btn('title', 'Back', 'mustard'),
  )
}
export function files(note = '') {
  menu(
    head('Local saves') +
      P.body(
        note || 'Safari may clear saves after seven days without a visit. Export a copy to keep.',
        'mutp',
      ) +
      btn('export', 'Export file', 'mustard') +
      `<label class="col g8">Import a backup<input id="import" type="file" accept=".txt,text/plain"></label>` +
      P.body('Imports add runs and postcards. An active save is kept.', 'mutp') +
      btn('back', 'Back'),
  )
}
export function download(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

import { options, actionNames, labels, label, type Option } from './options'
import creditText from '../../handover/credits.md?raw'
export function credits() {
  const list = creditText
    .split('\n')
    .filter((s) => s.startsWith('- ') || s.startsWith('The music'))
    .map(
      (s) =>
        '<p>' +
        esc(s.replace(/^- /, '')).replace(
          /https:\/\/[^ ]+/g,
          (m) => '<a href="' + m + '" rel="noopener" target="_blank">' + m + '</a>',
        ) +
        '</p>',
    )
    .join('')
  menu(head('Credits') + btn('title', 'Back', 'mustard') + P.title('Two Leaves by Tanzir Rahman') + list)
}
export function settings() {
  menu(
    head('Settings') +
      group(btn('back', 'Back', 'mustard'), btn('controls', 'Change keys')) +
      Object.entries(labels)
        .map(([k, name]) => btn('toggle-' + k, name + ' · ' + (options[k as Option] ? 'On' : 'Off')))
        .join(''),
  )
}
export function remap() {
  menu(
    head('Controls') +
      btn('options', 'Back', 'mustard') +
      group(...Object.entries(actionNames).map(([k, t]) => btn('key-' + k, t + ' · ' + esc(label(k))))),
  )
}
