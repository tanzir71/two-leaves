// node test.mjs [places.json]   Careless bots play thousands of jobs on the real map. Codex runs it only in the last milestone.
import fs from 'fs'
import zlib from 'zlib'
import { heatAt, seasonAt, TWISTS, TYPES } from '../src/jobs/generator.ts'
import { newRun, offersFor, act, summary, can } from '../src/jobs/run.ts'
import { makeSaves } from '../src/jobs/save.ts'
import { makeRng, newSeed } from '../src/jobs/rng.ts'
import { LIMITS, SAVE, YEAR, STONE } from '../src/tuning.ts'
import { jobLine, jobTitle, stageText } from '../src/ui/text.en.ts'
import { playShift, playWatch } from './bots.js'
import { newShift, stepShift, tip, inBasket } from '../src/sim/tea.ts'
import { newWatch, stepWatch, onBeds, share } from '../src/sim/stones.ts'
let bad = 0
const ok = (c, m, x) => {
    if (!c && bad++ < 15) console.log('FAIL', m, x ?? '')
  },
  avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
const file = process.argv[2] || new URL('../public/world/places.json', import.meta.url),
  P = JSON.parse(fs.readFileSync(file)),
  key = (k) => P.find((p) => p.key === k)
const check = (offers, run) => {
  const season = seasonAt(run.season, run.jobIndex)
  ok(offers.length === 3, 'three offers')
  ok(
    new Set(offers.map((j) => j.type)).size >= 2,
    'offers differ',
    offers.map((j) => j.type),
  )
  for (const j of offers) {
    ok(
      j.stages.length > 1 && j.stages.every((s) => Number.isFinite(s.x) && Number.isFinite(s.z)),
      'stages',
      j.id,
    )
    ok(j.expectedS <= LIMITS.maxJobS, 'too long', j.expectedS)
    ok(!j.timeLimitS || j.timeLimitS >= j.expectedS * LIMITS.slackMin - 1, 'time', j.id)
    ok(j.pay > 0 && j.score > 0, 'reward', j.id)
    ok(!TYPES[j.type].seasons || TYPES[j.type].seasons.includes(season), 'job out of season', [
      j.type,
      season,
    ])
    ok(
      j.twists.every(
        (t) => TWISTS[t].only.includes(j.type) && (!TWISTS[t].seasons || TWISTS[t].seasons.includes(season)),
      ),
      'twist does not fit',
      j.twists,
    )
    const txt = [jobTitle(j), jobLine(j), ...j.stages.map(stageText)].join('|')
    ok(!/undefined|NaN|null/.test(txt), 'text', txt)
    if (j.type === 'raid') {
      const g = j.stages.find((s) => s.kind === 'guard').p
      ok(g.boats <= LIMITS.boatsAtOnce && g.beds.length >= 4, 'raid size', g)
    }
  }
}
// 1. every place, every season, shallow to very deep
let n = 0
for (const b of P)
  for (const season of YEAR.order)
    for (const jobIndex of [0, 1, 3, 7, 11, 25, 60, 400]) {
      const run = { ...newRun({ seed: 'grid', season }), siteId: b.id, jobIndex }
      check(offersFor(P, run), run)
      n += 3
    }
{
  const f = offersFor(P, newRun({ seed: 'x', season: 'winter' }))
  ok(
    f.map((j) => j.type).join() === 'tea,ferry,stones',
    'the first board',
    f.map((j) => j.type),
  )
}
// 2. long runs. Someone who always takes the bold job, and others who do not
const types = {},
  raids = {},
  flushes = {},
  visited = new Set(),
  twists = {}
let jobs = 0,
  backToBack = 0,
  bigs = 0
const t0 = performance.now()
for (let r = 0; r < 200; r++) {
  const rng = makeRng('bot' + r),
    run = newRun({ seed: 'run-' + r, season: YEAR.order[r % 4] })
  let last = null
  for (let i = 0; i < (r < 3 ? 2000 : 60); i++) {
    const offers = offersFor(P, run)
    check(offers, run)
    const j = offers[r % 3 === 0 ? 2 : rng.int(0, 2)]
    act.take(run, j)
    types[j.type] = (types[j.type] || 0) + 1
    j.twists.forEach((t) => (twists[t] = (twists[t] || 0) + 1))
    if (j.type === 'raid') raids[j.area] = (raids[j.area] || 0) + 1
    if (j.type === 'flush') flushes[j.area] = (flushes[j.area] || 0) + 1
    if (j.big) {
      bigs++
      if (last === j.area) backToBack++
      last = j.area
    }
    let hook = false,
      crew = false
    ok(!can(run).hook && !can(run).callCrew, 'no helpers before they board')
    while (act.stageDone(run) === 'next') {
      hook ||= can(run).hook
      crew ||= can(run).callCrew
    }
    ok(hook === (j.type === 'raid'), 'hook only with keepers aboard', j.type)
    ok(crew === (j.type === 'flush'), 'crew only on a flush', j.type)
    visited.add(P[j.site].key)
    act.near(run, rng.next())
    if (rng.chance(0.1)) act.postcard(run, P[j.site].key)
    const before = run.money
    if (rng.chance(0.08)) act.fail(run, { mark: false })
    else {
      act.complete(run, { result: rng.next(), kg: j.kg * rng.next(), cft: j.cft })
      ok(run.money > before, 'work is paid', j.type)
    }
    ok(run.aboard.keepers + run.aboard.pickers + run.aboard.people === 0, 'helpers go home')
    ok(P[run.siteId], 'ends at a place')
    jobs++
  }
}
const spent = performance.now() - t0
ok(
  visited.size === P.length,
  'every place gets work',
  [...P].map((p) => p.key).filter((k) => !visited.has(k)),
)
ok(
  Object.keys(raids).length === P.filter((p) => p.beds?.length >= 6).length,
  'raids reach every stone place',
  raids,
)
ok(backToBack === 0, 'big jobs move', backToBack)
ok(Object.keys(types).length === Object.keys(TYPES).length, 'every type used', types)
ok(Object.keys(twists).length === Object.keys(TWISTS).length, 'every twist used', twists)
// 3. same seed, same run. Saving and loading changes nothing
const play = (cut) => {
  let run = newRun({ seed: 'same', season: 'monsoon' })
  const rng = makeRng('picks'),
    log = []
  for (let i = 0; i < 80; i++) {
    if (cut && i % 9 === 0) run = JSON.parse(JSON.stringify(run))
    const j = offersFor(P, run)[rng.int(0, 2)]
    log.push(j.id, j.type, j.area)
    act.take(run, j)
    while (act.stageDone(run) === 'next');
    act.complete(run, { kg: j.kg })
  }
  return log.join() + run.score
}
ok(play(false) === play(true), 'resume equals no break')
// 4. plucking. Thinking has to pay better than grabbing, and a shift saved half way goes on the same
const tea = (style) => {
  const R = []
  for (const k of ['malnicherra', 'sreemangal', 'madhabpur', 'lobhachhara'])
    for (let i = 0; i < 6; i++)
      R.push(
        playShift(
          { seed: k + i, sections: key(k).sections.slice(i, i + 2), weigh: key(k).weigh, kg: 20 },
          style,
        ),
      )
  return {
    kg: avg(R.map((r) => r.kg)),
    worth: avg(R.map((r) => r.paidKg * r.gradePay)),
    hit: avg(R.map((r) => +(r.kg >= 20))),
    A: R.filter((r) => r.grade === 'A').length,
    C: R.filter((r) => r.grade === 'C').length,
    n: R.length,
  }
}
const good = tea('careful'),
  greedy = tea('greedy')
ok(good.worth > greedy.worth * 1.2, 'careful beats greedy', [good, greedy])
ok(greedy.kg > good.kg, 'greedy brings more, worth less')
{
  const o = {
      seed: 'cut',
      sections: key('malnicherra').sections.slice(0, 2),
      weigh: key('malnicherra').weigh,
      kg: 20,
    },
    go = (cut) => {
      let S = newShift(o)
      for (let i = 0; i < 900; i++) {
        if (cut && i === 400) S = JSON.parse(JSON.stringify(S))
        stepShift(S, 0.1, {
          x: o.sections[0].x + i * 0.02,
          z: o.sections[0].z,
          plucking: i % 40 < 30,
          pace: 0.2,
        })
        if (i === 500) tip(S)
      }
      return inBasket(S) + S.weighed.fine
    }
  ok(go(false) === go(true), 'a shift resumes half done')
  ok(go(false) > 1, 'leaf goes in the basket')
}
// 5. guarding. Doing nothing loses, chasing helps, choosing helps more, and no stone is made or lost by the sums
const watch = (boats, style, keepers = 2) => {
  const R = []
  for (const k of ['sada_pathor', 'jaflong', 'bichnakandi', 'lobhachhara', 'utmachhara', 'rangpani'])
    for (let i = 0; i < 6; i++) {
      const p = key(k)
      R.push(
        playWatch(
          {
            seed: k + i,
            beds: [0, 1, 2, 3, 4].map((q) => p.beds[(q * 3 + i) % p.beds.length]).slice(0, boats > 4 ? 5 : 4),
            exits: p.exits,
            boats,
            watchS: 150 + 18 * (boats - 1),
            twists: boats > 4 ? ['twoways'] : [],
          },
          style,
          keepers,
        ),
      )
    }
  return { share: avg(R.map((r) => r.share)), won: avg(R.map((r) => +r.won)) }
}
const W = [2, 3, 4, 5].map((b) => [
  b,
  watch(b, 'idle'),
  watch(b, 'near'),
  watch(b, 'triage'),
  watch(b, 'triage', 0),
])
for (const [b, idle, near, best] of W) {
  ok(idle.share < near.share && near.share < best.share + 0.005, 'idle < near < triage', [
    b,
    idle.share,
    near.share,
    best.share,
  ])
  ok(idle.won < 0.5, 'idle does not win', [b, idle.won])
  ok(best.won > 0.5, 'choosing well wins', [b, best.won])
}
{
  const p = key('sada_pathor'),
    S = newWatch({
      seed: 'sum',
      beds: p.beds.slice(0, 4),
      exits: p.exits,
      boats: 5,
      watchS: 220,
      twists: ['truck', 'decoy'],
    }),
    rng = makeRng('w')
  let x = p.beds[0].x,
    z = p.beds[0].z
  while (!S.over) {
    x += rng.range(-2, 2)
    z += rng.range(-2, 2)
    stepWatch(S, 0.2, {
      x,
      z,
      keepers: 2,
      whistle: rng.chance(0.02),
      hook: true,
      lift: true,
      drop: rng.chance(0.5),
    })
    const moving =
      S.boats.reduce((a, b) => a + b.load, 0) +
      S.sunk.reduce((a, b) => a + b.cft, 0) +
      S.hold +
      S.lost +
      (S.truck?.state === 'loading' ? S.truck.load || 0 : 0)
    ok(Math.abs(onBeds(S) + moving - S.start) < 3, 'stones add up', [onBeds(S), moving, S.start])
  }
  ok(share(S) >= 0 && share(S) <= 1, 'share')
  ok(S.hold <= STONE.holdCft + 0.01, 'hold has a limit')
}
// 6. saves: newest wins, a torn write falls back, the album only grows, full or blocked storage still plays
class Fake {
  constructor(max = 1e9) {
    this.m = new Map()
    this.max = max
  }
  getItem(k) {
    return this.m.get(k) ?? null
  }
  setItem(k, v) {
    let s = v.length
    for (const [q, w] of this.m) if (q !== k) s += w.length
    if (s > this.max) throw new Error('quota')
    this.m.set(k, v)
  }
  removeItem(k) {
    this.m.delete(k)
  }
}
{
  const store = new Fake(),
    s = makeSaves(store),
    run = newRun({ seed: 'a', season: 'spring' })
  for (let i = 1; i <= 5; i++) {
    run.score = i
    s.saveRun(run)
  }
  ok(s.loadRun().score === 5, 'newest slot')
  const top = [...store.m]
    .filter(([k]) => /run\.[ab]/.test(k))
    .sort((x, y) => JSON.parse(y[1]).n - JSON.parse(x[1]).n)[0][0]
  store.m.set(top, store.m.get(top).slice(0, 80))
  ok(s.loadRun().score === 4, 'torn write falls back')
  for (let i = 0; i < 70; i++) s.addRun({ id: 'r' + i, score: (i * 37) % 1000, when: i })
  ok(s.runs().length === SAVE.keepRuns, 'keeps the best')
  s.addCards(['ratargul', 'jaflong'])
  s.addCards(['ratargul'])
  ok(s.cards().length === 2, 'album is a set')
  const s2 = makeSaves(new Fake())
  s2.addCards(['lalakhal'])
  ok(
    s2.importAll(s.exportAll(), true).added === SAVE.keepRuns &&
      s2.loadRun().score === 4 &&
      s2.cards().length === 3,
    'export and import',
  )
  ok(!s2.importAll('junk').ok, 'bad import refused')
  const none = makeSaves({
    getItem() {
      throw 1
    },
    setItem() {
      throw 1
    },
    removeItem() {},
  })
  ok(!none.persistent && none.saveRun(run) && none.loadRun(), 'plays on without storage')
  const full = makeSaves(new Fake(6000))
  for (let i = 0; i < 50; i++) full.addRun({ id: 'x' + i, score: i, when: i })
  ok(full.saveRun(run) && full.loadRun(), 'makes room when full')
  ok(summary(run).seed === 'a' && /^[a-z]+-\d{4}$/.test(newSeed(() => 0.5)), 'summary and seed')
  const broke = newRun({ seed: 'b', season: 'winter' })
  ok(act.loseMark(broke) && act.loseMark(broke) && !act.loseMark(broke) && broke.over, 'three marks')
}
// 7. the map under the jobs. Boats have water and walkers have ground, in every season a job can happen. Same sums as edge() in reference/lookdev/world.js, without the 5 m wobble
{
  const W = new URL('./', new URL('../public/world/places.json', import.meta.url)),
    M = JSON.parse(fs.readFileSync(new URL('manifest.json', W))),
    N = M.cells + 2,
    C = {},
    chunk = (i, j) =>
      (C[i + '_' + j] ??= zlib.gunzipSync(fs.readFileSync(new URL(`chunks/${i}_${j}.gz`, W)))),
    raw = (c, r, p) => {
      const i = Math.floor(c / M.cells),
        j = Math.floor(r / M.cells)
      return chunk(i, j)[p * N * N + (r - j * M.cells + 1) * N + c - i * M.cells + 1]
    }
  const bil = (p, x, z) => {
      const c = x / M.cellM - 0.5,
        r = z / M.cellM - 0.5,
        i = Math.floor(c),
        j = Math.floor(r),
        f = c - i,
        g = r - j
      return (
        (raw(i, j, p) * (1 - f) + raw(i + 1, j, p) * f) * (1 - g) +
        (raw(i, j + 1, p) * (1 - f) + raw(i + 1, j + 1, p) * f) * g -
        128
      )
    },
    LEVEL = { winter: 0, spring: 0.3, autumn: 0.55, monsoon: 1 },
    edge = (x, z, s) => {
      const d = bil(0, x, z)
      return d + (bil(1, x, z) - d) * LEVEL[s]
    },
    out = (x, z) => raw(Math.floor(x / M.cellM), Math.floor(z / M.cellM), 2) > 127
  const along = (p) =>
      p.slice(1).flatMap((b, i) => {
        const a = p[i],
          n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4))
        return Array.from({ length: n + 1 }, (_, k) => [
          a[0] + ((b[0] - a[0]) * k) / n,
          a[1] + ((b[1] - a[1]) * k) / n,
        ])
      }),
    boats = ['ferry', 'swamp', 'haor', 'birds']
  for (const p of P)
    for (const s of YEAR.order) {
      if (
        p.boat &&
        boats.some((k) => TYPES[k].has(p) && (!TYPES[k].seasons || TYPES[k].seasons.includes(s)))
      ) {
        const low = Math.min(...along(p.boat.p).map(([x, z]) => edge(x, z, s)))
        ok(low > 4.5, 'water under the boat route', [p.key, s, low])
        ok(
          along(p.boat.p).every(([x, z]) => !out(x, z)),
          'the route stays inside the border',
          p.key,
        )
      }
      if (p.trail) {
        const wet = along(p.trail.p).filter(([x, z]) => edge(x, z, s) > 0).length / along(p.trail.p).length
        ok(wet < 0.12, 'the trail is on land', [p.key, s, wet])
      }
      for (const q of p.sections || [])
        ok(edge(q.x, q.z, s) < -8 && !out(q.x, q.z), 'tea on dry land', [p.key, s])
      for (const q of p.beds || []) {
        let near = -99
        for (let a = 0; a < 16; a++)
          for (const r of [0, 8, 16])
            near = Math.max(near, edge(q.x + r * Math.cos(a / 2.546), q.z + r * Math.sin(a / 2.546), s))
        ok(near > 2, 'a boat can reach the bed', [p.key, s, near])
        ok(!out(q.x, q.z), 'beds inside the border', p.key)
      }
    }
}
const f = (v) => v.toFixed(2)
console.log(
  `${n} offers checked at ${P.length} places, ${jobs} jobs played, ${bigs} of them big, ${(spent / jobs).toFixed(2)} ms a job`,
)
console.log('types', types)
console.log('raids', raids)
console.log('flushes', flushes)
console.log(
  `plucking: careful ${good.kg.toFixed(1)} kg worth ${good.worth.toFixed(1)}, grades A ${good.A} C ${good.C} of ${good.n}. greedy ${greedy.kg.toFixed(1)} kg worth ${greedy.worth.toFixed(1)}`,
)
for (const [b, i, a, t, k] of W)
  console.log(
    `guarding ${b} boats: idle keeps ${f(i.share)}, nearest ${f(a.share)}, choosing ${f(t.share)} (wins ${f(t.won)}), choosing without keepers ${f(k.share)}`,
  )
console.log('heat', [0, 5, 10, 30, 100].map((i) => heatAt(i).toFixed(2)).join(' '))
console.log(bad ? bad + ' problems' : 'all good')
process.exit(bad ? 1 : 0)
