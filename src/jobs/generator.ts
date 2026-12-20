// Endless jobs. Pure: the same inputs always give the same three offers. No Three.js, no DOM, no Math.random, no Date.
// Seed + job number + place + slot decides everything, so a resumed run, or a friend typing the same seed, meets the same jobs.
import { makeRng } from './rng.js'
import { HEAT, LIMITS, PACE, PAY, SCORE, STONE, TEA, YEAR } from '../tuning.js'

/**
 * Places come straight from public/world/places.json. What a place can host is read from what it has:
 * sections = tea, beds = stones, boat = a boat route, trail = a walk, links = [[placeId, road metres], ...] nearest first.
 * @typedef {{kind:string, site:number, x:number, z:number, radiusM:number, p?:object}} Stage
 */
export const seasonAt = (start: string, jobIndex: number) =>
  YEAR.order[(YEAR.order.indexOf(start) + Math.floor(jobIndex / YEAR.jobsEach)) % YEAR.order.length]

/** w: weight, cost: heat it uses up, and optionally only (job types) and seasons. */
export const TWISTS: Record<string, { w: number; cost: number; only: string[]; seasons?: string[] }> = {
  night: { w: 3, cost: 0.35, only: ['ride', 'ferry', 'stones'] },
  fog: { w: 4, cost: 0.4, seasons: ['winter'], only: ['ride', 'ferry', 'haor', 'birds'] },
  rain: { w: 4, cost: 0.3, seasons: ['spring', 'monsoon'], only: ['tea', 'ride', 'trail', 'stones'] },
  heat: { w: 3, cost: 0.35, seasons: ['spring'], only: ['tea', 'flush'] },
  leeches: { w: 3, cost: 0.35, seasons: ['monsoon'], only: ['tea', 'flush', 'trail'] },
  picked: { w: 3, cost: 0.4, only: ['tea'] },
  overgrown: { w: 3, cost: 0.4, only: ['tea', 'flush'] },
  squall: { w: 5, cost: 0.6, seasons: ['spring', 'monsoon'], only: ['haor', 'ferry'] },
  flood: { w: 4, cost: 0.6, seasons: ['monsoon'], only: ['trail', 'raid', 'ferry'] },
  shallow: { w: 4, cost: 0.35, seasons: ['winter'], only: ['ferry', 'raid', 'haor'] },
  traffic: { w: 4, cost: 0.4, only: ['ride'] },
  hurry: { w: 3, cost: 0.4, only: ['ride', 'ferry'] },
  nervous: { w: 3, cost: 0.4, only: ['swamp', 'birds', 'trail'] },
  decoy: { w: 4, cost: 0.45, only: ['raid'] },
  twoways: { w: 3, cost: 0.5, only: ['raid'] },
  truck: { w: 3, cost: 0.5, only: ['raid'] },
}
const CLASH = [
  ['fog', 'squall'],
  ['fog', 'rain'],
  ['fog', 'night'],
  ['heat', 'rain'],
  ['heat', 'leeches'],
  ['picked', 'overgrown'],
  ['shallow', 'flood'],
  ['rain', 'flood'],
]
/** What each season does to the world, for the game and for the weights below. */
export const SEASON: Record<string, { tea: number; level: string }> = {
  spring: { level: 'spring', tea: 0.8 },
  monsoon: { level: 'monsoon', tea: 1 },
  autumn: { level: 'autumn', tea: 0.75 },
  winter: { level: 'winter', tea: 0.4 },
}
/** from: first job number it may appear at. big: the two jobs the bold slot is kept for. */
export const TYPES: Record<string, JobType> = {
  tea: { w: 6, from: 0, has: (s) => (s.sections?.length ?? 0) >= 3, build: tea },
  ferry: { w: 4, from: 0, has: (s) => s.boat && s.kind !== 'haor' && s.kind !== 'swamp', build: ferry },
  ride: { w: 4, from: 0, has: () => true, build: ride },
  stones: { w: 5, from: 1, has: (s) => (s.beds?.length ?? 0) >= 4, build: stones },
  trail: { w: 4, from: 2, has: (s) => (s.trail?.m ?? 0) >= 200, build: trail },
  swamp: { w: 6, from: 2, seasons: ['monsoon', 'autumn'], has: (s) => s.kind === 'swamp', build: swamp },
  haor: {
    w: 5,
    from: 3,
    seasons: ['spring', 'monsoon', 'autumn'],
    has: (s) => s.kind === 'haor' && s.boat,
    build: haor,
  },
  birds: { w: 7, from: 3, seasons: ['winter'], has: (s) => s.kind === 'haor' && s.boat, build: birds },
  raid: { w: 6, from: 1, big: true, has: (s) => (s.beds?.length ?? 0) >= 6, build: raid },
  flush: {
    w: 5,
    from: 1,
    big: true,
    seasons: ['spring', 'monsoon', 'autumn'],
    has: (s) => (s.sections?.length ?? 0) >= 6,
    build: flush,
  },
}
export const heatAt = (n: number) => HEAT.at(n) * ((n + 1) % HEAT.breatherEvery === 0 ? HEAT.breather : 1)

/** The first board is the same for everyone: the two jobs the game is about, and the boat that takes you to see why. */
const FIRST = [
  ['tea', 'malnicherra'],
  ['ferry', 'sada_pathor'],
  ['stones', 'sada_pathor'],
]

/** Three offers for where the player is. Always three, always playable. */
export function makeOffers(sites: Place[], ctx: Context) {
  const season = seasonAt(ctx.season, ctx.jobIndex),
    base = `${ctx.seed}:${ctx.jobIndex}:${ctx.siteId}:${ctx.reroll || 0}`,
    heat = heatAt(ctx.jobIndex),
    out = [],
    used = new Set(),
    spots = new Set<string>()
  for (let slot = 0; slot < 3; slot++) {
    let job = null
    for (let t = 0; t < 40 && !job; t++) {
      const rng = makeRng(`${base}:${slot}:${t}`),
        loose = t > 14 // after a few failed tries, allow what was seen lately
      const first = ctx.jobIndex === 0 && !ctx.reroll && FIRST[slot],
        type = first
          ? first[0]
          : rng.weighted(Object.keys(TYPES), (k) => {
              const T = TYPES[k]
              if (ctx.jobIndex < T.from || used.has(k) || (T.seasons && !T.seasons.includes(season))) return 0
              if (slot < 2 && T.big) return 0
              if (slot === 2 && !T.big && t < 30 && ctx.jobIndex > 0) return 0
              return (
                T.w *
                (k === 'tea' ? SEASON[season].tea : 1) *
                (ctx.recent.types.includes(k) && !loose && !T.big ? 0.25 : 1)
              )
            })
      const b = type && {
          sites,
          ctx,
          rng,
          loose,
          season,
          heat: heat * HEAT.offers[slot],
          here: sites[ctx.siteId],
          slot,
        },
        at = b && type && (first ? sites.find((s) => s.key === first[1]) : pickPlace(b, TYPES[type], spots)),
        draft = at && type && b && TYPES[type].build({ ...b, at })
      if (draft && type && at)
        job = finish(ctx, rng, type, draft, heat * HEAT.offers[slot], slot, base, season, at)
    }
    job ||= fallback(sites, ctx, base, slot, heat * HEAT.offers[slot], season)
    used.add(job.type)
    spots.add(job.area)
    out.push(job)
  }
  return out
}
/** Where the job is. Near places are likelier, places with no postcard yet are twice as likely, and the two big jobs may be anywhere in the division. */
function pickPlace(b: Base, T: JobType, spots: Set<string>) {
  const roadM = (s: Place) =>
      s.id === b.here.id ? 0 : (b.here.links.find(([id]) => id === s.id)?.[1] ?? 1e9),
    seen = b.ctx.cards || [],
    recent = T.big ? b.ctx.recent.areas : b.ctx.recent.sites
  return b.rng.weighted(b.sites, (s) => {
    if (!T.has(s) || spots.has(s.key)) return 0
    const m = roadM(s)
    let w = T.big ? 1 : 1 / (600 + m)
    if (!T.big && m > 9000) w *= 0.25
    if (recent.includes(s.id)) w *= b.loose ? 0.1 : 0
    if (!seen.includes(s.key)) w *= 2
    return w
  })
}

// ---------------------------------------------------------------- job shapes. Each returns a draft, or null if this place cannot host one.
const st = (s: Place, kind: string, p: Record<string, unknown> = {}, xz = s.board, radiusM = 8): Stage => ({
  kind,
  site: s.id,
  x: xz[0],
  z: xz[1],
  radiusM,
  p: { at: s.en, ...p } as Params,
})
const G = (s: Place) => [s.ghat!.x, s.ghat!.z]
/** Getting there: nothing if you are there, your own CNG if it is near, a night bus if it is far. */
function go(b: Build) {
  const m = b.here.id === b.at.id ? 0 : b.here.links.find(([id]) => id === b.at.id)![1]
  return !m
    ? { stages: [], s: 0, m: 0 }
    : m <= LIMITS.maxDriveM
      ? { stages: [st(b.at, 'drive', { m })], s: m / PACE.cng, m }
      : { stages: [st(b.at, 'transfer', { m })], s: PACE.transferS, m: 0 }
}

function tea(b: Build) {
  const g = go(b),
    s = b.at,
    k = Math.min(s.sections!.length, b.rng.int(1, 2) + (b.heat > 2.4 ? 1 : 0)),
    from = b.rng.int(0, s.sections!.length - k),
    target = Math.round(TEA.markKg * (0.56 + 0.1 * b.heat) * SEASON[b.season].tea ** 0.5)
  return {
    stages: [
      ...g.stages,
      st(
        s,
        'shift',
        { n: k, sections: Array.from({ length: k }, (_, i) => from + i), kg: target, shiftS: TEA.shiftS },
        s.weigh,
      ),
      st(s, 'weigh', { kg: target }, s.weigh, 4),
    ],
    s: g.s + TEA.shiftS,
    metres: g.m,
    kg: target,
    p: { kg: target, sections: k },
  }
}
/** One of the two big ones. After rain every bush is ready at once. Other pickers join you: while they are with you, they pluck beside you. */
function flush(b: Build) {
  const g = go(b),
    s = b.at,
    crew = b.rng.int(3, 5),
    k = Math.min(s.sections!.length, 3 + Math.round(b.heat / 2)),
    kg = Math.round(TEA.markKg * (1.5 + 0.28 * b.heat)),
    shiftS = 270
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n: crew, who: 'pickers' }, s.board),
      st(
        s,
        'shift',
        {
          n: k,
          sections: Array.from({ length: k }, (_, i) => i),
          kg,
          shiftS,
          crew,
          rainAtS: b.rng.int(130, 190),
        },
        s.weigh,
      ),
      st(s, 'weigh', { kg }, s.weigh, 4),
    ],
    s: g.s + shiftS + 20,
    metres: g.m,
    kg,
    p: { kg, crew, sections: k },
  }
}
/** Gather what thieves have hidden or dropped and lay it back on the bed. */
function stones(b: Build) {
  const g = go(b),
    s = b.at,
    n = b.rng.int(3, 4 + (b.heat > 2 ? 1 : 0)),
    cft = n * b.rng.int(16, 24),
    beds = b.rng.shuffle(s.beds!.map((_, i) => i)).slice(0, 2)
  return {
    stages: [
      ...g.stages,
      st(s, 'gather', { n, cft }, G(s), 12),
      st(s, 'putback', { cft, beds }, [s.beds![beds[0]].x, s.beds![beds[0]].z], s.beds![beds[0]].r),
      st(s, 'deliver', {}, G(s)),
    ],
    s: g.s + n * 26 + 70,
    metres: g.m + 500,
    cft,
    p: { n, cft },
  }
}
/** The other big one. Pick up river keepers on the way: while they are aboard you can hook a boat and take the stones back. */
function raid(b: Build) {
  const g = go(b),
    s = b.at,
    keepers = b.rng.int(2, 3),
    boats = Math.min(LIMITS.boatsAtOnce, 2 + Math.round(b.heat * 0.8)),
    watchS = Math.round(150 + 18 * b.heat),
    beds = b.rng
      .shuffle(s.beds!.map((_, i) => i))
      .slice(0, Math.min(s.beds!.length, 4 + (b.heat > 2.5 ? 1 : 0)))
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n: keepers, who: 'keepers' }, G(s)),
      st(
        s,
        'guard',
        { beds, boats, watchS, stock: STONE.bedCft },
        [s.beds![beds[0]].x, s.beds![beds[0]].z],
        260,
      ),
      st(s, 'putback', { beds, loose: true }, [s.beds![beds[0]].x, s.beds![beds[0]].z], 40),
      st(s, 'deliver', { who: 'keepers', n: keepers }, G(s)),
    ],
    s: g.s + watchS + 90,
    metres: g.m,
    people: 0,
    p: { keepers, boats, watchS, beds: beds.length },
  }
}
function ferry(b: Build) {
  const g = go(b),
    s = b.at,
    n = b.rng.int(3, 8),
    end = s.boat!.p.at(-1)!,
    short = s.boat!.m < 160 ? 2 : 1
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n, who: 'tourists' }, G(s)),
      st(s, 'cruise', { m: s.boat!.m * short, laps: short }, end, 16),
      st(s, 'wait', { s: 14 }, end, 16),
      st(s, 'deliver', { n }, G(s)),
    ],
    s: g.s + (2 * s.boat!.m * short) / PACE.boat + 34,
    metres: g.m + 2 * s.boat!.m * short,
    people: n,
    timed: b.rng.chance(0.3),
    p: { n, spot: s.spot },
  }
}
function ride(b: Build) {
  const from = b.here,
    l = b.rng.weighted(
      from.links.filter(
        ([id, m]) =>
          m >= LIMITS.minLegM && m <= LIMITS.maxDriveM * 1.5 && (b.loose || !b.ctx.recent.sites.includes(id)),
      ),
      ([id, m]) => (b.ctx.cards?.includes(b.sites[id].key) ? 1 : 2) / (500 + m),
    )
  if (!l) return null
  const to = b.sites[l[0]],
    n = b.rng.int(1, 3)
  return {
    at: to,
    stages: [
      st(from, 'board', { n, who: 'passengers' }),
      st(to, 'drive', { m: l[1] }),
      st(to, 'deliver', { n }),
    ],
    s: l[1] / PACE.cng + 18,
    metres: l[1],
    people: n,
    timed: b.rng.chance(0.45),
    p: { n, to: to.en },
  }
}
function swamp(b: Build) {
  const g = go(b),
    s = b.at,
    n = b.rng.int(2, 4),
    see = b.rng.int(2, 3) + (b.heat > 2.2 ? 1 : 0),
    end = s.boat!.p.at(-1)!
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n, who: 'tourists' }, G(s)),
      st(
        s,
        'spot',
        { see, kinds: pickKinds(b, ['monkey', 'kingfisher', 'egret', 'snake', 'owl'], see), quiet: true },
        end,
        150,
      ),
      st(s, 'deliver', { n }, G(s)),
    ],
    s: g.s + (1.6 * s.boat!.m) / PACE.row + see * 22,
    metres: g.m + 2 * s.boat!.m,
    people: n,
    p: { n, see },
  }
}
function haor(b: Build) {
  const g = go(b),
    s = b.at,
    n = b.rng.int(6, 12),
    end = s.boat!.p.at(-1)!
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n, who: 'tourists' }, G(s)),
      st(s, 'cruise', { m: s.boat!.m, open: true }, end, 24),
      st(s, 'wait', { s: 14 }, end, 24),
      st(s, 'deliver', { n }, G(s)),
    ],
    s: g.s + (2 * s.boat!.m) / (PACE.boat * 0.9) + 40,
    metres: g.m + 2 * s.boat!.m,
    people: n,
    p: { n, spot: s.spot },
  }
}
function birds(b: Build) {
  const g = go(b),
    s = b.at,
    see = b.rng.int(3, 5),
    end = s.boat!.p.at(-1)!
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n: 2, who: 'counters' }, G(s)),
      st(
        s,
        'spot',
        {
          see,
          kinds: pickKinds(b, ['whistling duck', 'pintail', 'egret', 'heron', 'fish eagle', 'coot'], see),
          quiet: true,
        },
        end,
        260,
      ),
      st(s, 'deliver', { n: 2 }, G(s)),
    ],
    s: g.s + (1.8 * s.boat!.m) / PACE.boat + see * 26,
    metres: g.m + 2 * s.boat!.m,
    people: 2,
    p: { see },
  }
}
function trail(b: Build) {
  const g = go(b),
    s = b.at,
    n = b.rng.int(3, 6),
    end = s.trail!.p.at(-1)!,
    falls = s.kind === 'falls'
  return {
    stages: [
      ...g.stages,
      st(s, 'board', { n, who: 'tourists' }),
      st(s, 'lead', { m: s.trail!.m, n }, end, 10),
      st(s, 'wait', { s: 16 }, end, 10),
      st(s, 'deliver', { n, m: s.trail!.m }),
    ],
    s: g.s + (2 * s.trail!.m) / PACE.walk + 40,
    metres: g.m + 2 * s.trail!.m,
    people: n,
    p: { n, spot: s.spot, falls },
  }
}
const pickKinds = (b: Build, list: string[], n: number) => b.rng.shuffle(list).slice(0, n)

// ---------------------------------------------------------------- twists, time, pay
function finish(
  ctx: Context,
  rng: Base['rng'],
  type: string,
  d: Draft,
  heat: number,
  slot: number,
  base: string,
  season: string,
  at: Place,
) {
  const twists: string[] = []
  let room = heat - 1 + (TYPES[type].big ? 0.5 : 0)
  for (let i = 0; i < HEAT.maxTwists && room > 0.25; i++) {
    const k = rng.weighted(Object.keys(TWISTS), (q) => {
      const T = TWISTS[q]
      return twists.includes(q) ||
        T.cost > room ||
        !T.only.includes(type) ||
        (T.seasons && !T.seasons.includes(season)) ||
        CLASH.some((c) => c.includes(q) && twists.some((m) => c.includes(m)))
        ? 0
        : T.w
    })
    if (!k || rng.chance(0.25)) break
    twists.push(k)
    room -= TWISTS[k].cost
  }
  const place = d.at || at,
    expectedS = Math.round(d.s + d.stages.length * PACE.dwellS),
    timed = d.timed || twists.includes('hurry')
  if (expectedS > LIMITS.maxJobS) return null
  const slack = Math.max(LIMITS.slackMin, LIMITS.slackMax - 0.15 * heat),
    round = (v: number, q: number) => Math.round(v / q) * q,
    dark = type === 'raid' || twists.includes('night')
  return {
    id: `${base}:${slot}`,
    slot,
    type,
    big: !!TYPES[type].big,
    site: place.id,
    area: place.key,
    season,
    night: dark,
    stages: d.stages,
    metres: Math.round(d.metres),
    people: d.people || 0,
    kg: d.kg || 0,
    cft: d.cft || 0,
    twists,
    heat: +heat.toFixed(2),
    expectedS,
    timeLimitS: timed ? Math.ceil(expectedS * slack) : null,
    pay: Math.max(
      PAY.round,
      round(
        (expectedS / 60) * PAY.perMinute * (1 + PAY.heatBonus * heat) * (TYPES[type].big ? 1.5 : 1),
        PAY.round,
      ),
    ),
    score: Math.round(
      (expectedS / 60) * SCORE.perMinute * (1 + SCORE.heatBonus * heat) * (TYPES[type].big ? 1.5 : 1),
    ),
    p: { at: place.en, ...d.p } as Params,
  }
}
/** So no place is ever empty: a fare to the nearest place, whatever was seen lately. */
function fallback(sites: Place[], ctx: Context, base: string, slot: number, heat: number, season: string) {
  const here = sites[ctx.siteId],
    [id, m] = here.links[slot],
    to = sites[id],
    far = m > LIMITS.maxDriveM * 1.6
  const j = finish(
    ctx,
    makeRng(`${base}:${slot}:last`),
    'ride',
    {
      stages: [
        st(here, 'board', { n: 2, who: 'passengers' }),
        st(to, far ? 'transfer' : 'drive', { m }),
        st(to, 'deliver', { n: 2 }),
      ],
      s: far ? PACE.transferS + 18 : m / PACE.cng + 18,
      metres: far ? 0 : m,
      people: 2,
      p: { n: 2, to: to.en },
    },
    heat,
    slot,
    base,
    season,
    to,
  )
  if (!j) throw new Error(`no job at all from ${here.en}`) // the bot test proves this never happens
  return j
}
import type { Place } from '../world/map'
export type Context = {
  season: string
  jobIndex: number
  siteId: number
  seed: string
  reroll?: number
  cards?: string[]
  recent: { sites: number[]; types: string[]; areas: number[] }
}
type Base = {
  sites: Place[]
  ctx: Context
  rng: ReturnType<typeof makeRng>
  loose: boolean
  season: string
  heat: number
  here: Place
  slot: number
}
type Build = Base & { at: Place }
type JobType = {
  w: number
  from: number
  has: (s: Place) => unknown
  build: (b: Build) => Draft | null
  big?: boolean
  seasons?: string[]
}
type Params = {
  at: string
  who: 'keepers' | 'pickers' | 'tourists' | 'passengers' | 'counters'
  n: number
  kg: number
  crew: number
  keepers: number
  shiftS: number
  rainAtS: number
  sections: number[]
  beds: number[]
  boats: number
  watchS: number
  stock: number
  cft: number
  loose: boolean
  s: number
  open: boolean
  see: number
  kinds: string[]
  laps: number
  to: string
  falls: boolean
}
export type Stage = { kind: string; site: number; x: number; z: number; radiusM: number; p: Params }
type Draft = {
  at?: Place
  stages: Stage[]
  s: number
  metres: number
  people?: number
  timed?: boolean
  kg?: number
  cft?: number
  p: Record<string, unknown>
}
export type Job = NonNullable<ReturnType<typeof finish>>
