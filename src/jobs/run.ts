// One run: jobs in, score out, for ever. Plain data and pure changes, so it can be saved at any moment.
import { makeOffers, seasonAt } from './generator.js'
import { MEMORY, PAY, SCORE, START, TOOLS } from '../tuning.js'

export const baseRun = ({ seed, season, who = 'woman', cards = [] }: Start) => ({
  seed,
  season,
  who,
  siteId: START.siteId,
  jobIndex: 0,
  reroll: 0,
  lives: START.lives,
  money: START.money,
  score: 0,
  streak: 1,
  bestStreak: 1,
  aboard: { keepers: 0, pickers: 0, people: 0 },
  recent: { types: [], sites: [], areas: [] },
  job: null,
  stage: 0,
  stageProgress: 0,
  jobClockS: 0,
  sim: null, // sim: the live tea or stone state, so a shift resumes half done
  tools: { basket: 0, lamp: 0, engine: 0, whistle: 0, boots: 0 },
  needs: { energy: 1, fuel: 1, vehicle: 1 },
  cards: [...cards], // postcards found so far, in this run or any before it
  pose: null, // written by the game at each save: place, heading, on foot, in a CNG or in a boat
  safePose: null, // the last quiet spot. Resume here if the pose was in fast water or a storm
  stats: { jobs: 0, big: 0, people: 0, kg: 0, cft: 0, metres: 0, near: 0, failed: 0, newCards: 0 },
  over: null,
})
export const offersFor = (sites: Place[], run: Run) => makeOffers(sites, run)
export const seasonOf = (run: Run) => seasonAt(run.season, run.jobIndex)
const gain = (run: Run, pts: number) => {
  const g = Math.round(pts * run.streak)
  run.score += g
  return g
}
const bump = (run: Run, by: number) => {
  run.streak = Math.min(SCORE.streakCap, Math.max(1, +(run.streak + by).toFixed(2)))
  run.bestStreak = Math.max(run.bestStreak, run.streak)
}
const push = <T>(list: T[], v: T, n: number) => [v, ...list.filter((x) => x !== v)].slice(0, n)

export const act = {
  reroll(run: Run) {
    run.reroll += 1
  },
  take(run: Run, job: Job) {
    Object.assign(run, { job, stage: 0, stageProgress: 0, jobClockS: 0, sim: null })
  },
  /** Returns 'next' or 'done'. Boarding keepers or pickers is what unlocks the new verb: check can(run:Run) before showing a button. */
  stageDone(run: Run) {
    const s = run.job!.stages[run.stage],
      p = s.p
    if (s.kind === 'transfer' || s.kind === 'drive') run.siteId = s.site
    if (s.kind === 'board') run.aboard[p.who === 'keepers' || p.who === 'pickers' ? p.who : 'people'] += p.n
    run.stage += 1
    run.stageProgress = 0
    return run.stage >= run.job!.stages.length ? 'done' : 'next'
  },
  /** result: 0 to 1, how well the hard part went. kg and cft: what was really brought in. Pay for leaf and stones is by weight. */
  complete(run: Run, { result = 1, kg = 0, cft = 0, gradePay = 1 } = {}) {
    const j = run.job!,
      late = j.timeLimitS && run.jobClockS > j.timeLimitS,
      k = (late ? 0.5 : 1) * (0.4 + 0.6 * Math.min(1, result)),
      got = gain(
        run,
        j.score * k + j.people * SCORE.perPerson + kg * SCORE.perKg * gradePay + cft * SCORE.perCft,
      ),
      pay = Math.round(j.pay * k + kg * PAY.perKg * gradePay + cft * PAY.perCft)
    run.money += pay
    Object.assign(run.stats, {
      jobs: run.stats.jobs + 1,
      big: run.stats.big + (j.big ? 1 : 0),
      people: run.stats.people + j.people,
      kg: +(run.stats.kg + kg).toFixed(1),
      cft: Math.round(run.stats.cft + cft),
      metres: run.stats.metres + j.metres,
    })
    if (!late && result >= 0.7) bump(run, SCORE.streakJob * (j.big ? 2 : 1))
    leave(run)
    return { score: got, pay }
  },
  /** A failed job costs a third of the streak step and one mark of your good name if it was a big one or if you caused harm. */
  fail(run: Run, { mark = run.job?.big } = {}) {
    bump(run, -SCORE.failPenalty)
    run.stats.failed += 1
    leave(run)
    return mark ? act.loseMark(run) : true
  },
  near(run: Run, closeness: number) {
    const g = gain(run, SCORE.near[0] + (SCORE.near[1] - SCORE.near[0]) * Math.min(1, Math.max(0, closeness)))
    bump(run, SCORE.streakNear)
    run.stats.near += 1
    return g
  },
  /** Your good name has three marks. With none left nobody in Sylhet will hire you. Returns true if the run goes on. */
  loseMark(run: Run) {
    run.lives -= 1
    run.streak = 1
    if (run.lives <= 0) {
      run.over = { siteId: run.siteId }
      return false
    }
    return true
  },
  /** Stand at a viewpoint at its hour. Returns the points, or 0 if you already have it. */
  postcard(run: Run, key: string) {
    if (run.cards.includes(key)) return 0
    run.cards.push(key)
    run.stats.newCards += 1
    return gain(run, SCORE.postcard)
  },
  buy(run: Run, tool: keyof typeof TOOLS) {
    const t = TOOLS[tool],
      n = run.tools[tool]
    if (n >= t.price.length || run.money < t.price[n]) return false
    run.money -= t.price[n]
    run.tools[tool] += 1
    return true
  },
  spend(run: Run, taka: number) {
    if (run.money < taka) return false
    run.money -= taka
    return true
  },
}
/** Which buttons exist right now. Nobody gets the hook or the crew calls without the people who do them. */
export const can = (run: Run) => ({ hook: run.aboard.keepers > 0, callCrew: run.aboard.pickers > 0 })
function leave(run: Run) {
  const j = run.job!,
    at = j.stages.at(-1)!.site
  if (j.big) run.recent.areas = push(run.recent.areas, at, MEMORY.areas)
  run.recent.types = push(run.recent.types, j.type, MEMORY.types)
  run.recent.sites = push(run.recent.sites, at, MEMORY.sites)
  Object.assign(run, {
    job: null,
    stage: 0,
    stageProgress: 0,
    jobClockS: 0,
    sim: null,
    jobIndex: run.jobIndex + 1,
    reroll: 0,
    siteId: at,
    aboard: { keepers: 0, pickers: 0, people: 0 },
  })
}
export const toolAdds = (run: Run, t: keyof typeof TOOLS) =>
  run.tools[t] ? TOOLS[t].adds[run.tools[t] - 1] : 0
/** The row kept in Past runs and drawn on the share card. */
export const summary = (run: Run, when = 0) => ({
  id: `${run.seed}:${run.stats.jobs}:${run.score}`,
  seed: run.seed,
  season: run.season,
  score: run.score,
  when,
  bestStreak: run.bestStreak,
  cards: run.cards.length,
  ...run.stats,
})
import type { Place } from '../world/map'
import type { Job, Context } from './generator'
import type { Frame } from '../render/view'
import type { Watch } from '../sim/stones'
import type { Shift } from '../sim/tea'
type Start = { seed: string; season: string; who?: string; cards?: string[] }
export type Run = Omit<
  ReturnType<typeof baseRun>,
  'recent' | 'job' | 'sim' | 'pose' | 'safePose' | 'over'
> & {
  recent: Context['recent']
  job: Job | null
  sim: Shift | Watch | null
  pose: Frame | null
  safePose: Frame | null
  over: { siteId: number } | null
}
export const newRun = (o: Start): Run => baseRun(o)
export type Row = ReturnType<typeof summary>
