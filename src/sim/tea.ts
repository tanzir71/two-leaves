// Plucking. The whole shift as plain data: bushes that grow, a basket that slows you and spoils, a horn at the end. No Three.js, no clock of its own.
// The question it asks, over and over: one more row, or back to the scale?
import { makeRng } from '../jobs/rng.js'
import { TEA } from '../tuning.js'

/** A bush by the age of its shoots: plucked (nothing yet), fresh (two leaves and a bud), coarse (heavy, worth little). */
export const stateOf = (age: number) =>
  age < TEA.freshAt ? 'plucked' : age <= TEA.coarseAt ? 'fresh' : 'coarse'
export function leafOn(age: number) {
  const s = stateOf(age)
  return s === 'plucked'
    ? { fine: 0, coarse: 0 }
    : s === 'fresh'
      ? {
          fine: TEA.freshKg * (0.55 + (0.45 * (age - TEA.freshAt)) / (TEA.coarseAt - TEA.freshAt)),
          coarse: 0,
        }
      : { fine: TEA.freshKg * 0.25, coarse: TEA.coarseKg * Math.min(1, 0.5 + (age - TEA.coarseAt)) }
}

/**
 * One shift. sections: [{x, z, rot}] from places.json. Rows are 2 m apart, bushes 1.5 m, the same grid the look reference draws.
 * opts: target kg, shiftS, crew (pickers with you), capacityKg, rainAtS, twists, steady (CARE.steadyHands after a seven-layer tea: a wider beat)
 */
export function newShift({
  seed,
  sections,
  weigh,
  kg,
  shiftS = TEA.shiftS,
  crew = 0,
  capacityKg = TEA.basketKg,
  rainAtS = null,
  twists = [],
  season = 'monsoon',
  steady = 1,
}: ShiftOptions) {
  const rng = makeRng(seed + ':shift'),
    bushes: Bush[] = []
  const bias =
    ({ spring: 0.02, monsoon: 0.08, autumn: 0, winter: -0.22 } as Record<string, number>)[season] ?? 0
  sections.forEach((s, si) => {
    const a = ((s.rot || 0) * Math.PI) / 180,
      c = Math.cos(a),
      n = Math.sin(a),
      patch = rng.range(0, 9)
    for (let i = -9; i <= 9; i++) {
      if (i === 0) continue
      for (let j = -13; j <= 13; j++) {
        if (j === 0) continue
        const u = j * 1.5,
          v = i * 2
        let age =
          0.78 + bias + 0.3 * Math.sin(i * 0.5 + patch) * Math.cos(j * 0.34 + patch) + rng.range(-0.14, 0.14)
        if (twists.includes('overgrown')) age += 0.16
        if (twists.includes('picked') && Math.sin(j * 0.22 + patch * 2) > 0.1) age = rng.range(0.1, 0.4)
        bushes.push({
          x: s.x + u * c - v * n,
          z: s.z + u * n + v * c,
          s: si,
          row: i,
          age: Math.max(0.05, Math.min(TEA.oldest, age)),
        })
      }
    }
  })
  return {
    t: 0,
    shiftS,
    weigh: { x: weigh[0], z: weigh[1] },
    target: kg,
    crew,
    capacityKg,
    rainAtS,
    wet: false,
    bushes,
    basket: { fine: 0, coarse: 0, ageS: 0, spoiled: 0 },
    weighed: { fine: 0, coarse: 0, spoiled: 0, wetKg: 0, trips: 0 },
    hands: 0,
    steady,
    beat: { last: -9, run: 0 },
    over: false,
  }
}
export const inBasket = (S: Shift) => S.basket.fine + S.basket.coarse
export const weighedKg = (S: Shift) => S.weighed.fine + S.weighed.coarse
/** How fast you can walk with this much on your back. */
export const speedFactor = (S: Shift) => 1 - TEA.fullSlow * Math.min(1, inBasket(S) / S.capacityKg)

/** Call when the pluck key is pressed. On the beat the hands speed up, off it they start again. Returns the current multiplier. */
export function beat(S: Shift) {
  const R = TEA.rhythm,
    d = S.t - S.beat.last,
    off = Math.abs(d - R.beatS)
  if (d < 0.12) return 1 + R.step * S.beat.run
  S.beat.run = off <= R.windowS * S.steady ? S.beat.run + 1 : 0
  S.beat.last = S.t
  return rhythm(S)
}
const rhythm = (S: Shift) =>
  S.t - S.beat.last > TEA.rhythm.beatS * 2 ? 1 : Math.min(TEA.rhythm.cap, 1 + TEA.rhythm.step * S.beat.run)

/** input: { x, z, plucking, pace } pace is 0 standing, 1 at a full walk. Returns what happened this step, for sound and the small numbers. */
export function stepShift(
  S: Shift,
  dt: number,
  input: { x: number; z: number; plucking: boolean; pace: number; tired?: boolean },
) {
  const ev = { crew: 0, plucked: 0, kg: 0, horn: false, rain: false, full: false }
  if (S.over) return ev
  S.t += dt
  if (S.rainAtS && !S.wet && S.t >= S.rainAtS) {
    S.wet = true
    ev.rain = true
  }
  const grow = (dt / TEA.growS) * (S.wet ? TEA.rainGrow : 1)
  for (const b of S.bushes) b.age = Math.min(TEA.oldest, b.age + grow)
  const B = S.basket,
    room = S.capacityKg - inBasket(S)
  if (input.plucking && room > 0.02) {
    S.hands += dt * TEA.perSecond * rhythm(S) * (input.tired ? 0.75 : 1)
    while (S.hands >= 1) {
      S.hands -= 1
      const b = nearest(S, input.x, input.z, TEA.reachM, (q) => q.age >= TEA.freshAt)
      if (!b) {
        S.hands = 0
        break
      }
      const l = leafOn(b.age),
        keep = 1 - TEA.miss * Math.min(1, input.pace || 0)
      B.fine += l.fine * keep
      B.coarse += l.coarse * keep
      b.age = 0.05 + (1 - keep) * 0.5
      ev.plucked++
      ev.kg += (l.fine + l.coarse) * keep
      if (inBasket(S) >= S.capacityKg) {
        ev.full = true
        break
      }
    }
  }
  if (S.crew)
    for (let k = 0; k < S.crew; k++) {
      const c = (S.crewHands ||= Array(S.crew).fill(0))
      c[k] += dt * 0.55
      if (c[k] >= 1) {
        c[k] -= 1
        const b = nearest(
          S,
          S.workers?.[k]?.x ?? input.x + Math.cos(k * 2.1) * 6,
          S.workers?.[k]?.z ?? input.z + Math.sin(k * 2.1) * 6,
          5,
          (q) => q.age >= TEA.freshAt && q.age <= TEA.coarseAt + 0.1,
        )
        if (b) {
          const l = leafOn(b.age)
          S.weighed.fine += l.fine
          S.weighed.coarse += l.coarse
          b.age = 0.05
          ev.crew = (ev.crew || 0) + l.fine + l.coarse
        }
      }
    } // the crew carry their own leaf to the scale
  if (inBasket(S) > 0.05) {
    B.ageS += dt
    if (B.ageS > TEA.wiltAfterS) B.spoiled = Math.min(0.5, B.spoiled + TEA.wiltPerS * dt)
  }
  if (S.t >= S.shiftS) {
    S.over = true
    ev.horn = true
  }
  return ev
}
function nearest(S: Shift, x: number, z: number, r: number, ok: (b: Bush) => boolean) {
  let best = null,
    bd = r * r
  for (const b of S.bushes) {
    const dx = b.x - x,
      dz = b.z - z,
      d = dx * dx + dz * dz
    if (!b.hidden && d < bd && ok(b)) {
      bd = d
      best = b
    }
  }
  return best
}

/** At the scale. Empties the basket. */
export function tip(S: Shift) {
  const B = S.basket,
    kg = inBasket(S),
    W = S.weighed
  W.fine += B.fine * (1 - B.spoiled)
  W.coarse += B.coarse * (1 - B.spoiled)
  W.spoiled += kg * B.spoiled
  if (S.wet) W.wetKg += kg
  W.trips += kg > 0.05 ? 1 : 0
  S.basket = { fine: 0, coarse: 0, ageS: 0, spoiled: 0 }
  return kg
}
/** The slip you are paid on. Leaf still in the basket at the horn counts at half. */
export function slip(S: Shift) {
  const late = inBasket(S) * 0.5,
    W = S.weighed,
    total = W.fine + W.coarse,
    share = total ? W.coarse / total : 0,
    grade = share <= TEA.gradeA ? 'A' : share <= TEA.gradeB ? 'B' : 'C',
    dock = W.wetKg * TEA.wetDock,
    paidKg = Math.max(0, W.fine + W.coarse * TEA.coarsePays + late - dock)
  return {
    kg: +(total + late).toFixed(1),
    paidKg: +paidKg.toFixed(1),
    fine: +W.fine.toFixed(1),
    coarse: +W.coarse.toFixed(1),
    spoiled: +W.spoiled.toFixed(1),
    wet: +dock.toFixed(1),
    grade,
    gradePay: TEA.gradePay[grade],
    result: Math.min(1, (total + late) / S.target),
    trips: W.trips,
  }
}
type Bush = { x: number; z: number; s: number; row: number; age: number; hidden?: boolean }
type ShiftOptions = {
  seed: string
  sections: { x: number; z: number; rot: number }[]
  weigh: number[]
  kg: number
  shiftS?: number
  crew?: number
  capacityKg?: number
  rainAtS?: number | null
  twists?: string[]
  season?: string
  steady?: number
}
export type Shift = ReturnType<typeof newShift> & {
  crewHands?: number[]
  pick?: { x: number; z: number }
  workers?: { x: number; z: number; yaw: number }[]
}
