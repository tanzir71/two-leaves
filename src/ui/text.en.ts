// All job text in English. Keep strings here, not in the generator, so a Bangla or Sylheti reader can add text.bn.js with the same keys.
import type { Stage, Job } from '../jobs/generator'
const km = (m: number) => (m < 950 ? '' : `${(m / 100).toFixed(0)} km`),
  mins = (s: number) => `${Math.max(1, Math.round(s / 60))} min`
export const SEASONS = { spring: 'Spring', monsoon: 'Monsoon', autumn: 'Autumn', winter: 'Winter' }
export const TWIST: Record<string, string> = {
  night: 'Night',
  fog: 'Fog',
  rain: 'Rain',
  heat: 'Fierce sun',
  leeches: 'Leeches',
  picked: 'Half picked already',
  overgrown: 'Overgrown, sort as you go',
  squall: 'Squall coming',
  flood: 'Hill water rising',
  shallow: 'Low water',
  traffic: 'Roads full',
  hurry: 'In a hurry',
  nervous: 'Easily startled',
  decoy: 'One boat is a decoy',
  twoways: 'Two ways out',
  truck: 'A truck is waiting',
}
export function jobTitle(j: Job) {
  const p = j.p
  switch (j.type) {
    case 'tea':
      return `Pluck at ${p.at}`
    case 'flush':
      return `Big flush, ${p.at}`
    case 'stones':
      return `Put stones back, ${p.at}`
    case 'raid':
      return `Night raid, ${p.at}`
    case 'ferry':
      return `Boat trip, ${p.at}`
    case 'ride':
      return `Fare to ${p.to}`
    case 'swamp':
      return `Quiet row, ${p.at}`
    case 'haor':
      return `Across ${p.at}`
    case 'birds':
      return `Bird count, ${p.at}`
    case 'trail':
      return `Guide to ${p.at}`
    default:
      return j.type
  }
}
export function jobLine(j: Job) {
  const p = j.p,
    t = j.twists.map((k) => TWIST[k]).join('. ')
  let a = ''
  switch (j.type) {
    case 'tea':
      a = `${p.kg} kg before the horn`
      break
    case 'flush':
      a = `${p.kg} kg with ${p.crew} pickers`
      break
    case 'stones':
      a = `${p.n} hidden heaps, ${p.cft} cubic feet`
      break
    case 'raid':
      a = `${p.boats} boats, ${p.beds} beds, ${p.keepers} river keepers`
      break
    case 'ferry':
      a = `${p.n} visitors, there and back`
      break
    case 'ride':
      a = `${p.n} ${p.n > 1 ? 'people' : 'person'}${km(j.metres) ? ', ' + km(j.metres) : ''}`
      break
    case 'swamp':
      a = `${p.n} visitors, ${p.see} animals to find`
      break
    case 'haor':
      a = `${p.n} visitors over open water`
      break
    case 'birds':
      a = `${p.see} kinds to count`
      break
    case 'trail':
      a = `${p.n} walkers, ${p.falls ? 'to the waterfall' : 'through the forest'}`
      break
    default:
      break
  }
  return t ? `${a}. ${t}` : a
}
export function stageText(s: Stage) {
  const p = s.p
  switch (s.kind) {
    case 'drive':
      return `Drive to ${p.at}`
    case 'transfer':
      return `The night bus takes you to ${p.at}`
    case 'board':
      return {
        keepers: `Take ${p.n} river keepers aboard`,
        pickers: `Meet ${p.n} pickers`,
        tourists: `Let ${p.n} visitors aboard`,
        passengers: `Pick up ${p.n}`,
        counters: 'Take the bird counters aboard',
      }[p.who]
    case 'shift':
      return `Pluck ${p.kg} kg before the horn`
    case 'weigh':
      return 'Bring the last basket to the scale'
    case 'gather':
      return `Find ${p.n} hidden heaps`
    case 'putback':
      return p.loose ? 'Put back what you carry' : 'Lay the stones on the bed'
    case 'guard':
      return 'Keep the stones on the river'
    case 'cruise':
      return p.open ? 'Cross before the weather' : 'Take them up the river'
    case 'wait':
      return 'Wait while they take pictures'
    case 'spot':
      return `Find ${p.see}. Row softly`
    case 'lead':
      return `Lead ${p.n} walkers`
    case 'deliver':
      return `Back to ${p.at}`
    default:
      return s.kind
  }
}
export const offerTime = (j: Job) => mins(j.expectedS)
