// Simple players for the balance test. They show that thinking beats running about: that is all they prove.
import { newShift, stepShift, beat, tip, slip, inBasket, speedFactor, stateOf } from '../src/sim/tea.ts'
import { newWatch, stepWatch, report, boatSpeed } from '../src/sim/stones.ts'
import { STONE, TEA } from '../src/tuning.ts'

/** style: 'greedy' fills the basket to the brim and takes every bush, 'careful' picks fresh leaf and goes back in time, 'careless' walks fast and ignores the horn */
export function playShift(opts, style = 'careful') {
  const S = newShift(opts),
    you = { x: S.weigh.x, z: S.weigh.z },
    dt = 0.1
  let goal = 'pluck',
    nextBeat = 0
  while (!S.over) {
    const home = Math.hypot(S.weigh.x - you.x, S.weigh.z - you.z),
      v = TEA.walkMs * speedFactor(S),
      left = S.shiftS - S.t,
      full = inBasket(S) / S.capacityKg
    if (
      goal === 'pluck' &&
      (full > (style === 'careful' ? 0.85 : 0.99) ||
        (style === 'careful' &&
          (S.basket.ageS > TEA.wiltAfterS * 0.9 || left < home / v + 4) &&
          inBasket(S) > 1))
    )
      goal = 'home'
    if (goal === 'home' && home < 3) {
      tip(S)
      goal = 'pluck'
    }
    let tx = S.weigh.x,
      tz = S.weigh.z,
      plucking = false,
      pace = 1
    if (goal === 'pluck') {
      const want = (b) => (style === 'careful' ? stateOf(b.age) === 'fresh' : b.age >= TEA.freshAt)
      let best = null,
        bd = 1e9
      for (const b of S.bushes)
        if (want(b)) {
          const d =
            Math.hypot(b.x - you.x, b.z - you.z) +
            (style === 'careful' ? 0.04 * Math.hypot(b.x - S.weigh.x, b.z - S.weigh.z) : 0)
          if (d < bd) {
            bd = d
            best = b
          }
        }
      if (best) {
        tx = best.x
        tz = best.z
        plucking = Math.hypot(tx - you.x, tz - you.z) < TEA.reachM
      }
    }
    if (plucking && S.t >= nextBeat) {
      beat(S)
      nextBeat = S.t + TEA.rhythm.beatS + (style === 'careful' ? 0 : 0.2)
    }
    const d = Math.hypot(tx - you.x, tz - you.z),
      sp = plucking ? (style === 'careless' ? v : TEA.pluckMs * 0.4) : v
    pace = plucking ? Math.min(1, sp / TEA.walkMs) : 1
    if (d > 0.6) {
      you.x += ((tx - you.x) / d) * Math.min(d, sp * dt)
      you.z += ((tz - you.z) / d) * Math.min(d, sp * dt)
    }
    stepShift(S, dt, { ...you, plucking, pace })
  }
  return slip(S)
}
/** style: 'idle' does nothing, 'near' goes for the nearest boat on the screen and never opens the chart, 'triage' opens the chart and goes where the most stone is saved for each second spent */
export function playWatch(opts, style = 'triage', keepers = 2) {
  const S = newWatch(opts),
    home = S.beds[0],
    you = { x: home.x, z: home.z },
    dt = 0.2
  while (!S.over) {
    let t = null,
      verb = {}
    const act = S.boats.filter((b) => ['load', 'run', 'come'].includes(b.state)),
      dist = (b) => Math.hypot(b.x - you.x, b.z - you.z),
      v = boatSpeed(S)
    if (style === 'near')
      t =
        act.filter((b) => dist(b) < 60).sort((a, b) => dist(a) - dist(b))[0] ||
        S.beds[Math.floor(S.t / 12) % S.beds.length]
    if (style === 'triage') {
      const worth = (b) => {
        const d = dist(b)
        if (b.state === 'run') {
          const e = S.exits[b.exit],
            left = Math.hypot(e[0] - b.x, e[1] - b.z) / STONE.ladenMs,
            t_ = d / Math.max(1, v - STONE.ladenMs * 0.4)
          return t_ < left ? b.load / (t_ + 3) : 0
        }
        return b.state === 'load' ? (STONE.barkiCft - b.load * 0.6) / (d / v + 5) : 12 / (d / v + 12)
      }
      t = act.map((b) => [b, worth(b) * (b === you.on ? 1.35 : 1)]).sort((a, b) => b[1] - a[1])[0]?.[0]
      you.on = t
    }
    const sunk = S.sunk.sort(
      (a, b) => Math.hypot(a.x - you.x, a.z - you.z) - Math.hypot(b.x - you.x, b.z - you.z),
    )[0]
    if ((style !== 'idle' && S.hold > STONE.holdCft * 0.6) || (S.hold > 0 && !t && !sunk)) {
      const q = S.beds
        .slice()
        .sort((a, b) => Math.hypot(a.x - you.x, a.z - you.z) - Math.hypot(b.x - you.x, b.z - you.z))[0]
      t = q
      verb.drop = true
    } else if (!t && sunk && style !== 'idle') {
      t = sunk
      verb.lift = true
    }
    if (t && style !== 'idle') {
      const d = Math.hypot(t.x - you.x, t.z - you.z)
      if (d > 2) {
        you.x += ((t.x - you.x) / d) * Math.min(d, v * dt)
        you.z += ((t.z - you.z) / d) * Math.min(d, v * dt)
      }
      if (t.state === 'load' && d < S.whistleM * 0.5) verb.whistle = true
      if (t.state === 'run') verb.hook = keepers > 0
      if (sunk && Math.hypot(sunk.x - you.x, sunk.z - you.z) < 7) verb.lift = true
    }
    stepWatch(S, dt, { ...you, keepers, ...verb })
  }
  return report(S)
}
