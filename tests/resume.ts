import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { world } from './map'
import { newRun, act, offersFor } from '../src/jobs/run'
import { makeSaves } from '../src/jobs/save'
import { newWatch } from '../src/sim/stones'
import { newShift } from '../src/sim/tea'
import { launch, sample } from '../src/sim/boat'
import { point } from '../src/world/map'
import type { Frame } from '../src/render/view'
const map = await world(),
  url = process.env.PLAY_URL || 'http://localhost:4382/'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
mkdirSync('test-results', { recursive: true })
try {
  const phone = !!process.env.MOBILE
  for (const type of ['tea', 'raid', 'ferry', 'trail', 'birds', 'flush', 'blocked']) {
    const context = await browser.newContext({
      viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: phone,
      serviceWorkers: 'block',
    })
    const page = await context.newPage(),
      errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const r = newRun({ seed: 'resume', season: type === 'birds' ? 'winter' : 'spring' })
    const st = new Map<string, string>(),
      saves = makeSaves({
        getItem: (k) => st.get(k) || null,
        setItem: (k, v) => st.set(k, v),
        removeItem: (k) => st.delete(k),
      })
    if (type !== 'blocked') {
      r.jobIndex = 4
      for (let i = 0; i < 500; i++) {
        r.reroll = i
        const j = offersFor(map.places, r).find((j) => j.type === type && (type !== 'raid' || j.site === 4))
        if (j) {
          act.take(r, j)
          break
        }
      }
      const j = r.job!
      assert(j)
      const site = map.places[j.site]
      while (!['shift', 'guard', 'cruise', 'lead', 'spot'].includes(j.stages[r.stage].kind)) act.stageDone(r)
      const s = j.stages[r.stage],
        q = s.p
      const a = point(site.board)
      const pose: Frame = {
        ...a,
        mode: 'foot',
        yaw: 1,
        speed: 0,
        season: r.season,
        traffic: [],
        cool: 0,
        steady: 0,
        repair: 0,
        border: 0,
        clock: 16,
        elapsed: 12,
        car: { ...point(site.road), yaw: 1, speed: 0 },
        keepers: r.aboard.keepers,
        visitors: r.aboard.people,
      }
      if (s.kind === 'shift') {
        r.sim = newShift({
          seed: j.id,
          sections: q.sections.map((k) => site.sections![k]),
          weigh: site.weigh!,
          kg: j.kg,
          crew: q.crew,
        })
        r.sim.basket.fine = 5.7
        r.sim.t = 65
        pose.x = r.sim.bushes[90].x
        pose.z = r.sim.bushes[90].z
      } else if (s.kind === 'lead') pose.walkers = Array.from({ length: q.n }, () => ({ ...a, yaw: 0 }))
      else {
        pose.mode = 'boat'
        pose.trip = launch(site, type)
        Object.assign(pose, sample(pose.trip.path, 16))
        if (s.kind === 'guard') {
          r.sim = newWatch({
            seed: j.id,
            beds: q.beds.map((k) => site.beds![k]),
            exits: site.exits!,
            boats: q.boats,
            watchS: q.watchS,
          })
          r.sim.t = 23
          r.sim.hold = 4
          pose.lamp = true
        }
      }
      r.pose = pose
      r.score = 830
      saves.saveRun(r)
    }
    await page.addInitScript(
      ({ entries, type }) => {
        if (type === 'blocked')
          Object.defineProperty(window, 'localStorage', {
            get() {
              throw Error('disabled')
            },
          })
        else if (!sessionStorage.getItem('boot')) {
          for (const [k, v] of entries) localStorage.setItem(k, v)
          sessionStorage.setItem('boot', 'true')
        }
        const stats = { calls: 0, tris: 0, high: 0, peak: 0, frames: 0 }
        const proto = WebGL2RenderingContext.prototype as any
        for (const name of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced']) {
          const original = proto[name]
          proto[name] = function (...args: number[]) {
            stats.calls++
            if (args[0] === 4)
              stats.tris +=
                ((name.startsWith('drawArrays') ? args[2] : args[1]) *
                  (name.endsWith('Instanced') ? args.at(-1)! : 1)) /
                3
            return original.apply(this, args)
          }
        }
        const tick = {
          frame() {
            if (stats.calls) {
              stats.frames++
              stats.high = Math.max(stats.calls, stats.high)
              stats.peak = Math.max(stats.tris, stats.peak)
            }
            stats.calls = stats.tris = 0
            requestAnimationFrame(tick.frame)
          },
        }
        Object.assign(window, { metrics: stats })
        requestAnimationFrame(tick.frame)
      },
      { entries: [...st], type },
    )
    const open = async () => {
      await page.getByRole('button', { name: /Resume/ }).click({ timeout: 14000 })
      await page.waitForSelector('#hud [data-name="Job strip"]', { timeout: 16000 })
    }
    await page.goto(url)
    if (type === 'blocked') {
      await page.getByText(/Storage unavailable/).waitFor()
      await page.getByRole('button', { name: /Tea shift/ }).click()
      await page.waitForSelector('#hud [data-name="Job strip"]')
    } else await open()
    await page.waitForTimeout(900)
    await page.screenshot({ path: 'test-results/' + type + (phone ? '-mobile' : '') + '.png' })
    const metrics = await page.evaluate(() => (window as any).metrics)
    console.log(type, metrics?.high, 'draws', Math.round(metrics?.peak), 'triangles', errors)
    if (['tea', 'raid'].includes(type)) {
      const before = await page.locator('#hud').innerText()
      await page.reload()
      await open()
      const after = await page.locator('#hud').innerText()
      for (const hud of [before, after]) assert(hud.includes(type === 'tea' ? '5.7' : '4 ft³'), hud)
    }
    await context.close()
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
