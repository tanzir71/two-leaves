// Guarding the stones. Boats slip in, load from a bed, and run for the way out. You cannot be everywhere, so the question is which one first.
// Plain data, stepped by the game. Distances on water come from the caller, so the same code runs on the real river and in the test.
import { makeRng } from '../jobs/rng.js'
import { STONE } from '../tuning.js'

/**
 * beds: [{x, z, r}] the ones in this job. exits: [[x, z], ...] where a laden boat is gone for good.
 * twists: decoy (the first boat only pretends), twoways (both exits used), truck (one load goes by road).
 */
export function newWatch({
  seed,
  beds,
  exits,
  boats,
  watchS,
  stock = STONE.bedCft,
  twists = [],
  whistleM = STONE.whistleM,
  lampM = STONE.lampM,
}: Options) {
  const rng = makeRng(seed + ':watch'),
    start = beds.length * stock,
    gap = Math.max(9, ((watchS - 60) / boats) * 0.55),
    list = []
  for (let i = 0; i < boats; i++) {
    const e = twists.includes('twoways') ? i % exits.length : 0
    list.push({
      id: i,
      at: i ? Math.round(4 + gap * i + rng.range(-5, 5)) : 4,
      state: 'wait',
      exit: e,
      x: exits[e][0],
      z: exits[e][1],
      bed: rng.int(0, beds.length - 1),
      load: 0,
      tries: 0,
      decoy: twists.includes('decoy') && i === 0,
      blocked: 0,
      hooked: 0,
      t: 0,
    })
  }
  return {
    t: 0,
    watchS,
    beds: beds.map((b) => ({ ...b, cft: stock })),
    exits,
    start,
    boats: list,
    sunk: [] as Sunk[],
    hold: 0,
    lost: 0,
    taken: 0,
    returned: 0,
    whistle: 0,
    whistleM,
    lampM,
    truck: twists.includes('truck')
      ? { load: 0, at: Math.round(watchS * 0.45), bed: rng.int(0, beds.length - 1), state: 'wait' }
      : null,
    over: false,
  }
}
export const onBeds = (S: Watch) => S.beds.reduce((a, b) => a + b.cft, 0)
/** The number on the screen: stones still on the beds, with what you carry counted as saved. */
export const share = (S: Watch) => Math.min(1, (onBeds(S) + S.hold) / S.start)
export const boatSpeed = (S: Watch, engine = 0) =>
  STONE.boatMs * (1 + engine) * (1 - STONE.fullSlow * Math.min(1, S.hold / STONE.holdCft))

const far = (a: Point, x: number, z: number) => Math.hypot(a.x - x, a.z - z)
/**
 * you: { x, z, keepers, whistle, hook, lift, drop, still } one press or hold per verb.
 * way: (from, to, metres) => [x, z] moves a boat along the water. The default is a straight line.
 */
export function stepWatch(S: Watch, dt: number, you: Helm, way: Way = straight) {
  const ev: Event[] = []
  if (S.over) return ev
  S.t += dt
  S.whistle = Math.max(0, S.whistle - dt)
  if (you.whistle && S.whistle === 0) {
    S.whistle = STONE.whistleS
    ev.push({ k: 'whistle' })
    for (const b of S.boats)
      if (['load', 'come'].includes(b.state) && far(b, you.x, you.z) < S.whistleM) {
        b.state = 'bolt'
        b.t = STONE.boltS
      }
  }
  for (const b of S.boats) {
    const d = far(b, you.x, you.z)
    if (b.state === 'wait') {
      if (S.t >= b.at) {
        b.state = 'come'
        pickBed(S, b)
        ev.push({ k: 'seen', boat: b.id })
      }
    } else if (b.state === 'come') {
      const q = S.beds[b.bed]
      go(b, [q.x, q.z], STONE.thiefMs * dt, way)
      if (far(b, q.x, q.z) < 3) b.state = b.decoy ? 'bolt' : 'load'
      if (b.decoy && d < 40) {
        b.state = 'bolt'
        b.t = 1
      }
    } else if (b.state === 'load') {
      const q = S.beds[b.bed],
        n = Math.min(STONE.loadPerS * dt, q.cft, STONE.barkiCft - b.load)
      b.load += n
      q.cft -= n
      if (b.load >= STONE.barkiCft - 0.01 || q.cft <= 0) {
        b.state = 'run'
        ev.push({ k: 'laden', boat: b.id })
      }
      if (d < 12) {
        b.state = 'bolt'
        b.t = STONE.boltS * 0.6
      }
    } else if (b.state === 'bolt') {
      b.t -= dt
      if (b.t <= 0) b.state = b.load > 4 ? 'run' : 'flee'
    }
    if (b.state === 'run' || b.state === 'flee') {
      const e = S.exits[b.exit],
        v =
          b.state === 'run'
            ? STONE.ladenMs + (STONE.thiefMs - STONE.ladenMs) * (1 - b.load / STONE.barkiCft)
            : STONE.thiefMs,
        held = b.state === 'run' && you.hook && you.keepers > 0 && d < STONE.hookM
      go(b, e, (held ? 0.25 : 1) * v * dt, way)
      if (b.state === 'run') {
        if (held) {
          b.hooked += dt
          if (b.hooked >= STONE.hookS) {
            const n = Math.min(b.load, STONE.holdCft - S.hold)
            S.hold += n
            b.load -= n
            S.taken += n
            ev.push({ k: 'taken', boat: b.id, cft: n })
            if (b.load > 1) sink(S, b)
            b.load = 0
            b.state = 'flee'
          }
        } else b.hooked = Math.max(0, b.hooked - dt)
        if (b.state === 'run' && d < STONE.blockM && !held) {
          b.blocked += dt
          if (b.blocked >= STONE.blockS) {
            ev.push({ k: 'dumped', boat: b.id, cft: b.load })
            sink(S, b)
            b.load = 0
            b.state = 'flee'
          }
        } else b.blocked = Math.max(0, b.blocked - dt * 0.5)
      }
      if (far(b, e[0], e[1]) < 6) {
        if (b.load > 0) {
          S.lost += b.load
          ev.push({ k: 'lost', boat: b.id, cft: b.load })
          b.load = 0
        }
        b.tries++
        b.state = S.t < S.watchS - 45 && b.tries < 5 && !b.decoy ? 'wait' : 'gone'
        b.at = S.t + STONE.backAfterS
        b.blocked = b.hooked = 0
        b.decoy = false
      }
    }
  }
  if (S.truck && S.truck.state === 'wait' && S.t >= S.truck.at) {
    S.truck.state = 'loading'
    ev.push({ k: 'truck', bed: S.truck.bed })
  }
  if (S.truck?.state === 'loading') {
    const q = S.beds[S.truck.bed],
      n = Math.min(q.cft, STONE.loadPerS * 1.4 * dt)
    q.cft -= n
    S.truck.load = (S.truck.load || 0) + n
    if (far(q, you.x, you.z) < q.r + 10) {
      q.cft += S.truck.load
      S.truck.state = 'gone'
      ev.push({ k: 'truckLeft' })
    } else if (S.truck.load >= 70) {
      S.lost += S.truck.load
      S.truck.state = 'gone'
      ev.push({ k: 'lost', truck: true, cft: S.truck.load })
    }
  }
  for (const p of S.sunk) {
    p.s -= dt
    if (you.lift && S.hold < STONE.holdCft && far(p, you.x, you.z) < 8) {
      p.lift = (p.lift || 0) + dt
      if (p.lift >= STONE.liftS) {
        const n = Math.min(p.cft, STONE.holdCft - S.hold)
        S.hold += n
        p.cft -= n
        ev.push({ k: 'lifted', cft: n })
        p.lift = 0
      }
    }
    if (p.s <= 0 && p.cft > 0) {
      S.lost += p.cft
      ev.push({ k: 'lost', sunk: true, cft: p.cft })
      p.cft = 0
    }
  }
  S.sunk = S.sunk.filter((p) => p.cft > 0.5)
  if (you.drop && S.hold > 0) {
    const q = S.beds.find((b) => far(b, you.x, you.z) < b.r + 4)
    if (q) {
      S.dropping = (S.dropping || 0) + dt
      if (S.dropping >= STONE.dropS) {
        q.cft += S.hold
        S.returned += S.hold
        ev.push({ k: 'returned', cft: S.hold })
        S.hold = 0
        S.dropping = 0
      }
    }
  }
  if (S.t >= S.watchS && S.boats.every((b) => ['gone', 'wait'].includes(b.state))) S.over = true
  if (S.t > S.watchS + 75) S.over = true
  return ev
}
function straight(a: Point, b: number[], m: number) {
  const d = Math.hypot(b[0] - a.x, b[1] - a.z) || 1,
    k = Math.min(1, m / d)
  return [a.x + (b[0] - a.x) * k, a.z + (b[1] - a.z) * k]
}
function go(b: Boat, to: number[], m: number, way: Way) {
  const [x, z] = way(b, to, m)
  b.x = x
  b.z = z
}
function sink(S: Watch, b: Boat) {
  S.sunk.push({ x: b.x, z: b.z, cft: b.load, s: STONE.sunkS })
}
/** They go for the bed with the most on it that you are not near, not a random one. */
function pickBed(S: Watch, b: Boat) {
  let best = b.bed,
    w = -1
  S.beds.forEach((q, i) => {
    const k = q.cft * (0.8 + 0.4 * (((i * 7 + b.id * 13 + b.tries * 5) % 10) / 10))
    if (k > w) {
      w = k
      best = i
    }
  })
  b.bed = best
}
export function report(S: Watch) {
  const s = share(S)
  return {
    share: +s.toFixed(3),
    result: Math.min(1, s / STONE.goodShare),
    saved: Math.round(onBeds(S) + S.hold),
    start: S.start,
    lost: Math.round(S.lost),
    cft: Math.round(S.returned + S.hold),
    taken: Math.round(S.taken),
    won: s >= STONE.winShare,
  }
}
import type { Point } from '../world/map'
type Options = {
  seed: string
  beds: (Point & { r: number })[]
  exits: number[][]
  boats: number
  watchS: number
  stock?: number
  twists?: string[]
  whistleM?: number
  lampM?: number
}
type Sunk = Point & { lift?: number; cft: number; s: number }
type Helm = Point & {
  keepers: number
  whistle: boolean
  hook: boolean
  lift: boolean
  drop: boolean
  still: boolean
}
export type Watch = ReturnType<typeof newWatch> & { dropping?: number; engaged?: boolean }
export type Boat = Watch['boats'][number]
export type Way = (from: Boat, to: number[], metres: number) => number[]
type Event = { k: string; boat?: number; cft?: number; bed?: number; truck?: boolean; sunk?: boolean }
