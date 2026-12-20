import './ui/style.css'
import { Timer } from 'three'
import { panelCss } from './ui/pixel'
import { pollPad, axis, controls, element, held, tapped, pressed, tone, stickRun } from './ui/input'
import { teaHud, menu, receipt, button, driveHud, shortcuts } from './ui/hud'
import * as screens from './ui/screens'
import { newSeed } from './jobs/rng'
import { act, newRun, summary, type Run, type Row } from './jobs/run'
import { makeSaves, autosave } from './jobs/save'
import { loadMap, dist, point, type MapData } from './world/map'
import { View, type Frame } from './render/view'
import { walk } from './sim/motion'
import { switchCar, needs, traffic, drive } from './sim/road'
import { newShift, tip, beat, stepShift } from './sim/tea'
import { line, board, chart } from './ui/jobs'
import { stageText, jobTitle } from './ui/text.en'
import { way, time } from './ui/hud'
import * as P from './ui/parts'
import { pads, commitPads } from './ui/input'
import { slip } from './sim/tea'
import { offersFor, seasonOf, toolAdds } from './jobs/run'
import { launch, sample, sail, routeAhead } from './sim/boat'
import type { Job } from './jobs/generator'
import { JOB, PACE, MOVE, TEA, VIEW, CARE, ROADWAY } from './tuning'
import { moveCrew, conditions } from './sim/weather'
import { Channel } from './sim/channel'
import { newWatch, report, stepWatch, share, boatSpeed } from './sim/stones'
import { CHANNEL, STONE } from './tuning'
import { can } from './jobs/run'
import { type Point, closest, viewpoint } from './world/map'
import { C } from './ui/pixel'
import { album, tools, postcard } from './ui/album'
import { spot, follow, weatherAtSea } from './sim/outing'
import { OUTING, WEATHER, TOOLS } from './tuning'
import { clock } from './sim/weather'
import { mix } from './audio/music'
import { png } from './ui/export'
import { options, bindings, applyOptions, bind, type Option } from './ui/options'
const dt = MOVE.tickS
class Game {
  view: View
  timer = new Timer()
  store = makeSaves()
  p!: Frame
  r!: Run
  silent = true
  ready = false
  quick = false
  live = false
  ox = 0
  oz = 0
  remainder = 0
  hudAt = 0
  guide = false
  msg = ''
  until = 0
  wild = this.store.settings().wild !== false
  who = 'woman'
  season = 'spring'
  seed = newSeed()
  row!: Row
  persist = this.store.persistent
  constructor(public map: MapData) {
    this.view = new View(map)
  }
  async start() {
    Object.assign(options, this.store.settings().options)
    Object.assign(bindings, this.store.settings().bindings)
    applyOptions()
    this.view.resize()
    document.addEventListener('visibilitychange', () => mix())
    if ('serviceWorker' in navigator && import.meta.env.PROD)
      void navigator.serviceWorker.register('./sw.js').catch(() => {})
    this.routes = await (await fetch('./world/routes.json')).json()
    await this.view.start()
    this.timer.connect(document)
    controls((a) => this.action(a))
    autosave(this.store, () => this.capture())
    this.title()
    requestAnimationFrame(this.loop)
  }
  get playing() {
    return this.ready && !element('menu').childElementCount
  }
  title() {
    this.ready = this.live = false
    screens.title(this.store.loadRun(), this.persist)
  }
  say = (t: string) => {
    this.msg = t
    this.until = this.p.clock + 1.8
  }
  capture() {
    if (!this.live || this.quick) return null
    const { shift, watch, ...pose } = this.p
    this.r.pose = pose
    this.r.sim = shift || watch || null
    if (!this.p.border && !this.p.storm) this.r.safePose = { ...pose, traffic: [] }
    return this.r
  }
  save() {
    const r = this.capture()
    if (r && !this.store.saveRun(r)) this.persist = false
  }
  async enter() {
    this.ready = false
    const p = this.p
    this.ox = p.x
    this.oz = p.z
    this.remainder = this.until = this.hudAt = 0
    this.guide = false
    menu(screens.head('Sylhet') + 'Loading the local map…')
    if (p.watch || p.recovery || (this.r.job?.type === 'raid' && p.mode === 'boat')) {
      const site = this.map.places[this.r.job!.site]
      this.channel = new Channel(
        await this.map.region(site.x, site.z, 1100, p.season, [], p.shallow ? 3 : 0),
        [...site.beds!, ...site.exits!.map(point), site.ghat!],
      )
      const channel = this.channel
      channel.connect(site.ghat!, site.beds!)
      const landing = channel.approach(site.ghat!)
      if (p.watch && p.watch.t === 0) {
        for (const bed of p.watch.beds) Object.assign(bed, channel.approach(bed))
        p.watch.exits = p.watch.exits.map((e) => {
          const a = channel.approach(point(e))
          return [a.x, a.z]
        })
        for (const boat of p.watch.boats) Object.assign(boat, point(p.watch.exits[boat.exit]))
      }
      if (p.recovery && !p.recovery.heaps.length) p.recovery.heaps = channel.heaps(landing, this.r.job!.p.n)
      for (const s of this.r.job!.stages) {
        if (['deliver', 'gather', 'board'].includes(s.kind)) Object.assign(s, landing)
        if (s.kind === 'putback') Object.assign(s, channel.approach(s))
      }
      if (!p.elapsed && ['board', 'gather', 'guard'].includes(this.stageNow!.kind)) Object.assign(p, landing)
      this.ox = p.x
      this.oz = p.z
      this.stonePath()
    }
    await this.view.rebuild(p)
    this.view.draw(p, p.x, p.z, false)
    menu()
    this.ready = this.live = true
    this.save()
  }
  async begin(quick = false, resume = false) {
    this.quick = quick
    const r = (this.r = resume
      ? this.store.loadRun()!
      : newRun({
          seed: quick ? newSeed() : this.seed,
          season: this.season,
          who: this.who,
          cards: this.store.cards(),
        }))
    if (!resume && !quick) {
      const old = this.store.loadRun()
      if (old) this.store.addRun(summary(old, Date.now()))
      this.store.clearRun()
    }
    const site = this.map.places[quick ? 1 : 0],
      pos = point(site.road),
      start = site.sections?.[0]
    const saved = (r.pose?.border || r.pose?.storm) && r.safePose ? r.safePose : r.pose
    this.p = saved
      ? {
          ...saved,
          shift: r.sim && 'bushes' in r.sim ? r.sim : undefined,
          watch: r.sim && 'boats' in r.sim ? r.sim : undefined,
        }
      : {
          x: pos.x - 4,
          z: pos.z - 4,
          yaw: 1,
          speed: 0,
          clock: 0,
          season: r.season,
          mode: 'foot',
          traffic: [],
          car: { ...pos, z: pos.z - 4, yaw: -2.75, speed: 0 },
          cool: 0,
          repair: 0,
          border: 0,
          steady: 0,
        }
    if (quick && start)
      Object.assign(this.p, {
        x: start.x - 10,
        z: start.z + 3,
        season: 'spring',
        shift: newShift({
          seed: r.seed,
          sections: site.sections!,
          weigh: site.weigh!,
          season: 'spring',
          kg: MOVE.firstKg,
        }),
      })
    this.sanitize()
    this.route()
    await this.view.picker(r.who)
    await this.enter()
  }
  pause() {
    this.save()
    if (this.quick)
      menu(
        screens.head('Practice paused') +
          button('play', 'Keep playing', 'mustard') +
          button('title', 'Title'),
      )
    else screens.paused(this.r, this.persist, this.wild)
  }
  end() {
    this.row = summary(this.r, Date.now())
    this.store.addRun(this.row)
    this.store.clearRun()
    this.live = this.ready = false
    screens.share(this.row, true)
  }
  action(a: string) {
    const r = this.r,
      p = this.p
    if (a === 'escape') {
      if (this.playing) this.pause()
      else if (this.live && this.ready && !p.shift?.over) menu()
      else if (!this.live) this.title()
      return
    }
    if (a === 'credits') return screens.credits()
    if (a === 'options') return screens.settings()
    if (a === 'controls') return screens.remap()
    if (a === 'png') {
      void png(this.row)
      return
    }
    if (a.startsWith('toggle-')) {
      const k = a.slice(7) as Option
      options[k] = !options[k]
      applyOptions()
      this.view.resize()
      this.store.saveSettings({ ...this.store.settings(), options })
      if (this.live && (k === 'safe' || k === 'low')) void this.view.rebuild(p)
      return screens.settings()
    }
    if (a.startsWith('key-')) {
      menu(screens.head('Press a key') + 'Esc cancels.')
      const assign = (e: KeyboardEvent) => {
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.key !== 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey) bind(a.slice(4), e.key.toLowerCase())
        this.store.saveSettings({ ...this.store.settings(), bindings })
        screens.remap()
      }
      addEventListener('keydown', assign, { once: true, capture: true })
      return
    }
    if (a === 'album') {
      album(this.map.places, this.store.cards(), this.live, this.live && !r.job)
      return
    }
    if (a.startsWith('view-')) {
      const site = this.map.places[+a.slice(5)]
      postcard(
        site,
        screens.esc(this.store.settings().stamps?.[site.key] || 'Find the view'),
        this.store.cards().includes(site.key),
        this.live && !r.job,
      )
      return
    }
    if (a.startsWith('travel-')) {
      void this.travel(+a.slice(7))
      return
    }
    if (a === 'tools') {
      tools(r)
      return
    }
    if (a.startsWith('buy-')) {
      const ok = act.buy(r, a.slice(4) as keyof typeof TOOLS)
      tools(r, ok ? 'Upgraded' : 'Not enough taka.')
      this.save()
      return
    }
    if (a === 'jobs' || a === 'reroll') {
      if (a === 'reroll') act.reroll(r)
      this.jobs()
      return
    }
    if (a.startsWith('take-')) {
      p.viewing = undefined
      act.take(r, this.offers[+a.slice(5)])
      p.calm = 1
      this.stage()
      return
    }
    if (a === 'chart') {
      chart(
        this.map.places,
        p,
        this.path,
        this.stageNow || (p.viewing !== undefined && p.viewpoint) || this.view.region.near,
      )
      return
    }
    if (a === 'abandon') {
      this.complete(false)
      return
    }
    if (a === 'stage') {
      this.advance()
      return
    }
    if (a === 'wild') {
      this.wild = !this.wild
      this.store.saveSettings({ ...this.store.settings(), wild: this.wild })
      if (this.live) {
        if (!this.wild) {
          this.p.leech = 0
          this.sanitize()
          this.until = 0
        }
        this.pause()
        return
      }
      a = 'newOptions'
    }
    if (
      a === 'newOptions' ||
      a === 'new' ||
      a.startsWith('season-') ||
      a.startsWith('who-') ||
      a === 'replay'
    ) {
      if (a === 'new') this.seed = newSeed()
      else if (a === 'replay') {
        this.seed = this.row.seed
        this.season = this.row.season
      } else {
        this.seed = (element('seed') as HTMLInputElement).value
        if (a.startsWith('season-')) this.season = a.slice(7)
        else if (a.startsWith('who-')) this.who = a.slice(4)
      }
      screens.fresh(this.season, this.who, this.seed, !!this.store.loadRun(), this.wild)
      return
    }
    if (a.startsWith('row-')) {
      this.row = this.store.runs()[+a.slice(4)]
      screens.share(this.row)
      return
    }
    if (a.startsWith('care-')) {
      const key = a.slice(5) as 'tea' | 'meal' | 'water' | 'gasPerFill' | 'repair',
        n = r.needs
      if (!act.spend(r, CARE[key])) return screens.stall(r, 'Not enough taka.')
      if (key === 'repair') n.vehicle = 1
      else if (key === 'gasPerFill') n.fuel = 1
      else {
        n.energy = Math.min(1, n.energy + CARE[(key + 'Energy') as 'teaEnergy'])
        if (key === 'tea') p.steady = CARE.steadyS
      }
      this.save()
      screens.stall(r, 'All set.')
      return
    }
    switch (a) {
      case 'again':
      case 'quick':
        void this.begin(true)
        break
      case 'start':
        this.seed = (element('seed') as HTMLInputElement).value.trim() || newSeed()
        void this.begin()
        break
      case 'resume':
        void this.begin(false, true)
        break
      case 'pause':
        this.pause()
        break
      case 'play':
        menu()
        break
      case 'title':
        this.title()
        break
      case 'quit':
        this.save()
        this.title()
        break
      case 'back':
        if (this.live) this.pause()
        else this.title()
        break
      case 'end':
        menu(
          screens.head('End this run?') +
            button('play', 'Keep playing', 'mustard') +
            button('finish', 'End and archive'),
        )
        break
      case 'finish':
        this.end()
        break
      case 'past':
        screens.history(this.store.runs())
        break
      case 'data':
        screens.files()
        ;(element('import') as HTMLInputElement).onchange = async (e) => {
          const file = (e.target as HTMLInputElement).files?.[0]
          if (!file) return
          try {
            const result = this.store.importAll(await file.text(), !this.store.loadRun())
            screens.files(result.ok ? 'Added ' + result.added + ' past runs.' : 'Could not read this backup.')
          } catch {
            screens.files('Could not read this backup.')
          }
        }
        break
      case 'export':
        screens.download(
          URL.createObjectURL(new Blob([this.store.exportAll()], { type: 'text/plain' })),
          'two-leaves.txt',
        )
        break
    }
  }
  routes: Record<string, number[][]> = {}
  path: number[][] = []
  offers: Job[] = []
  get stageNow() {
    return this.r?.job?.stages[this.r.stage]
  }
  sanitize() {
    if (this.wild) return
    for (const j of [...this.offers, this.r.job])
      if (j) {
        j.twists = j.twists.filter((t) => t !== 'leeches')
        for (const s of j.stages)
          if (s.p.kinds) s.p.kinds = s.p.kinds.map((k) => (k === 'snake' ? 'egret' : k))
      }
  }
  jobs() {
    const r = this.r
    if (!r.job) {
      r.siteId = this.view.region.near.id
      this.offers = offersFor(this.map.places, r)
    }
    this.sanitize()
    board(r, this.offers)
  }
  route() {
    const s = this.stageNow,
      r = this.r
    this.path = []
    if (!s) return
    const site = this.map.places[s.site]
    if (s.kind === 'drive') {
      const i = r.siteId,
        j = site.id,
        k = Math.min(i, j) + '-' + Math.max(i, j)
      this.path = (this.routes[k] || []).slice()
      if (i > j) this.path.reverse()
    } else if (site.trail && r.job?.type === 'trail') {
      this.path = site.trail.p.slice()
      if (s.kind === 'deliver') this.path.reverse()
    } else if (this.p.mode === 'boat' && site.boat) {
      this.path = site.boat.p.slice()
      if (s.kind === 'deliver') this.path.reverse()
    }
  }
  stage() {
    const s = this.stageNow!,
      r = this.r,
      p = this.p,
      j = r.job!,
      site = this.map.places[s.site],
      q = s.p
    p.elapsed = 0
    p.speed = 0
    p.shallow = j.twists.includes('shallow')
    p.keepers = r.aboard.keepers
    p.visitors = r.aboard.people
    if (s.kind === 'lead') {
      p.walkers = Array.from({ length: q.n }, (_, i) => ({
        x: p.x - i * 0.75 - 1,
        z: p.z + i * 0.75 + 1,
        yaw: 0,
      }))
    }
    if (s.kind === 'guard') {
      p.lamp = true
      p.watch = newWatch({
        seed: j.id,
        beds: q.beds.map((n) => site.beds![n]),
        exits: site.exits!,
        boats: q.boats,
        watchS: q.watchS,
        twists: j.twists,
        whistleM: STONE.whistleM + toolAdds(r, 'whistle'),
        lampM: STONE.lampM + toolAdds(r, 'lamp'),
      })
    }
    if (s.kind === 'gather') {
      p.mode = 'boat'
      p.trip = launch(site, j.type)
      p.traffic = []
      Object.assign(p, sample(p.trip.path, 0))
      p.recovery = { heaps: [], index: 0, dig: 0, hold: 0, held: false, drop: 0, returned: 0 }
    }
    if (s.kind === 'shift') {
      const sections = q.sections.map((n) => site.sections![n]),
        a = sections[0]
      Object.assign(p, { mode: 'foot', x: a.x - 10, z: a.z + 3, traffic: [] })
      p.shift = newShift({
        seed: j.id,
        sections,
        weigh: site.weigh!,
        season: p.season,
        kg: q.kg,
        shiftS: q.shiftS,
        twists: j.twists,
        capacityKg: TEA.basketKg + toolAdds(r, 'basket'),
        steady: p.steady ? CARE.steadyHands : 1,
        crew: q.crew,
        rainAtS: q.rainAtS,
      })
      if (j.twists.includes('rain')) p.shift.wet = true
    } else if (s.kind === 'drive') {
      Object.assign(p, p.car, { mode: 'cng' })
    } else if (
      s.kind === 'board' &&
      site.ghat &&
      j.type !== 'ride' &&
      j.type !== 'trail' &&
      j.type !== 'flush'
    ) {
      p.mode = 'boat'
      p.trip = launch(site, j.type)
      p.traffic = []
      Object.assign(p, sample(p.trip.path, 0))
    } else if (s.kind === 'board') {
      Object.assign(p, point(site.board), { mode: 'foot' })
    }
    this.route()
    if ((p.watch || p.recovery) && !['guard', 'gather'].includes(s.kind)) this.stonePath()
    if (['board', 'shift', 'drive', 'guard', 'gather'].includes(s.kind)) void this.enter()
    else {
      menu()
      this.save()
    }
  }
  advance() {
    const r = this.r,
      s = this.stageNow!,
      site = this.map.places[s.site]
    if (s.kind === 'transfer') {
      const pos = point(site.road)
      Object.assign(this.p, pos, { mode: 'foot', traffic: [], car: { ...pos, speed: 0, yaw: 1 } })
    }
    if (act.stageDone(r) === 'done') this.complete(true)
    else this.stage()
  }
  complete(win: boolean) {
    const p = this.p,
      r = this.r,
      j = r.job!,
      S = p.shift,
      site = this.map.places[win ? j.site : this.view.region.near.id]
    const night = p.watch ? report(p.watch) : null
    if ((night && (!night.won || !p.watch?.engaged)) || (j.type === 'flush' && S && slip(S).kg < S.target))
      win = false
    const data = night || (S ? slip(S) : { result: p.calm ?? 1, cft: p.recovery?.returned ?? 0 })
    const reward = win ? act.complete(r, data) : null
    if (!win) act.fail(r)
    if (r.over) {
      this.end()
      return
    }
    r.siteId = site.id
    Object.assign(p, point(site.board), {
      speed: 0,
      mode: 'foot',
      traffic: [],
      shallow: false,
      walkers: undefined,
      storm: false,
      water: 0,
      spooked: 0,
      animal: undefined,
      seen: 0,
      noise: 0,
      lag: false,
      slip: 0,
      snake: undefined,
      detour: undefined,
      viewing: undefined,
      watch: undefined,
      recovery: undefined,
      keepers: 0,
      visitors: 0,
      trip: undefined,
      shift: undefined,
      season: seasonOf(r),
    })
    Object.assign(p.car, point(site.road), { speed: 0 })
    this.path = []
    this.save()
    const summary =
      (night
        ? screens.head('Morning report') +
          P.row('Stones saved', Math.round(night.share * 100) + '%') +
          P.row('Back on the beds', night.saved + ' ft³') +
          P.row('Lost', night.lost + ' ft³') +
          P.title(win ? 'River protected' : 'Job lost')
        : S
          ? receipt(S)
          : screens.head(win ? 'Job complete' : 'Job lost') + P.title(jobTitle(j))) +
      (reward
        ? P.row('Taka earned', reward.pay) + P.row('Points', '+' + reward.score)
        : P.row('Good name', r.lives + ' / 3'))
    void this.enter().then(() =>
      menu(summary + screens.group(button('jobs', 'Next job', 'mustard'), button('play', 'Explore'))),
    )
  }
  channel?: Channel
  stonePath() {
    const p = this.p,
      s = this.stageNow
    if (!this.channel || !s || s.kind === 'guard') return
    const target = p.recovery?.heaps[p.recovery.index] || s
    this.path = this.channel.path(p, target)
  }
  stoneStep() {
    const p = this.p,
      w = p.watch,
      g = p.recovery,
      r = this.r,
      s = this.stageNow!
    if (s.kind === 'guard' && w) {
      if (Math.abs(p.speed) > 1 || tapped(' ') || held('f') || held('e')) w.engaged = true
      if (tapped('l')) p.lamp = !p.lamp
      const events = stepWatch(
        w,
        dt,
        {
          x: p.x,
          z: p.z,
          keepers: r.aboard.keepers,
          whistle: tapped(' '),
          hook: can(r).hook && held('f'),
          lift: held('e'),
          drop: held('g'),
          still: Math.abs(p.speed) < 1,
        },
        this.channel!.move,
      )
      for (const e of events) {
        if (e.k === 'whistle') tone(1320, 0.45)
        this.say(
          (
            {
              whistle: 'Whistle',
              seen: 'Boat coming in',
              laden: 'Laden boat',
              taken: 'Load hooked',
              dumped: 'Load in the water',
              lost: 'Stones lost',
              returned: 'Back on the bed',
              lifted: 'Load lifted',
              truck: 'Truck on the bank',
              truckLeft: 'Truck turned back',
            } as Record<string, string>
          )[e.k] || '',
        )
      }
      if (w.over) {
        this.advance()
        return true
      }
    }
    if (s.kind === 'gather' && g) {
      const near = dist(p, g.heaps[g.index]) < CHANNEL.reachM
      if (near && held('e')) g.dig += dt
      if (near && g.dig >= CHANNEL.digS && tapped('f')) g.held = true
      if (near && g.held && tapped('g')) {
        g.hold += s.p.cft / s.p.n
        g.index++
        g.held = false
        g.dig = 0
        if (g.index === g.heaps.length) {
          this.advance()
          return true
        }
        this.stonePath()
        this.say('Loaded · ' + Math.round(g.hold) + ' ft³')
      }
    }
    if (s.kind === 'putback' && (w || g)) {
      const a = (w || g)!
      if (dist(p, s) < s.radiusM && held('g')) r.stageProgress += dt
      if (r.stageProgress >= STONE.dropS) {
        a.returned += a.hold
        if (w) w.beds[0].cft += w.hold
        a.hold = 0
      }
      if (!a.hold) {
        this.advance()
        return true
      }
    }
    return false
  }
  stoneHud(msg: string) {
    const p = this.p,
      r = this.r,
      s = this.stageNow!,
      w = p.watch,
      g = p.recovery
    const hold = w?.hold ?? g?.hold ?? 0
    let target: Point = g?.heaps[g.index] || s,
      text = stageText(s),
      detail = '',
      hint = '',
      dots = line(p, this.path),
      edge = ''
    const dot = (q: Point, c: string) => {
      const x = q.x - p.x,
        z = q.z - p.z
      const cx = Math.max(3, Math.min(121, 62 + (x - z) * 0.177)),
        cy = Math.max(3, Math.min(121, 62 + (x + z) * 0.177))
      dots += `<rect x="${cx - 3}" y="${cy - 3}" width="6" height="6" fill="${c}" stroke="${C.ink}"/>`
    }
    if (w && s.kind === 'guard') {
      text = 'Save 75% · ' + Math.round(share(w) * 100) + '%'
      detail = 'Dawn ' + time(w.watchS - w.t) + ' · Whistle ' + (w.whistle ? time(w.whistle) : 'ready')
      w.beds.forEach((q) => dot(q, C.mint))
      w.sunk.forEach((q) => dot(q, C.sky))
      const active = w.boats.filter((b) => b.state !== 'gone' && b.state !== 'wait'),
        laden = active.filter((b) => b.state === 'run')
      active.forEach((q) => dot(q, q.state === 'run' ? C.red : C.paper))
      target = closest(p, laden) || closest(p, active) || point(w.exits[0])
      if (w.truck?.state === 'loading') target = w.beds[w.truck.bed]
      const load = closest(p, laden),
        dump = closest(p, w.sunk),
        bed = closest(p, w.beds),
        boat = closest(p, active)
      if (load && dist(load, p) > VIEW.boatM * 0.58)
        edge = P.edgeTag(
          load.x - p.x > load.z - p.z ? 'right' : 'left',
          'v_barki',
          way(p, load),
          Math.ceil(dist(load, point(w.exits[load.exit])) / STONE.ladenMs) + ' s to exit',
          'top:41%',
        )
      const canLift = dump && dist(p, dump) < 8,
        canDrop = hold && dist(p, bed) < bed.r + 4
      hint = canLift
        ? 'E · Lift ' + time(STONE.liftS - (dump.lift || 0))
        : canDrop
          ? 'G · Return ' + time(STONE.dropS - (w.dropping || 0))
          : boat?.state === 'run'
            ? 'Block the bow or hold F to hook'
            : boat
              ? 'Space · Whistle within ' + w.whistleM + ' m'
              : 'Watch the way out'
      if (w.truck?.state === 'loading') hint = 'Truck at the bed · ' + way(p, target)
      if (boat?.hooked) hint = 'Hook · ' + time(STONE.hookS - boat.hooked)
      pads(
        ['l', 'Lamp'],
        ...(canLift ? [['e', 'Lift']] : canDrop ? [['g', 'Return']] : can(r).hook ? [['f', 'Hook']] : []),
        [' ', 'Whistle'],
        ['w', 'Go'],
      )
    } else {
      const near = dist(p, target) < (s.kind === 'gather' ? CHANNEL.reachM : s.radiusM)
      const [k, t] =
        s.kind === 'deliver'
          ? ['e', 'Finish']
          : s.kind === 'putback'
            ? ['g', 'Lay back']
            : g?.held
              ? ['g', 'Load']
              : g && g.dig >= CHANNEL.digS
                ? ['f', 'Carry']
                : ['e', 'Dig']
      hint = near
        ? k.toUpperCase() + ' · ' + t + (t === 'Dig' || k === 'g' ? ' (hold)' : '')
        : 'Hold T to follow the channel'
      detail =
        s.kind === 'gather'
          ? 'Heap ' + (g!.index + 1) + ' of ' + g!.heaps.length
          : 'Hold ' + Math.round(hold) + ' ft³'
      pads(['t', 'Route'], [k, t], ['w', 'Go'])
    }
    return (
      driveHud(
        p,
        r,
        this.view.region,
        msg || hint,
        false,
        false,
        target,
        P.task(r.jobIndex + 1, text, detail, [way(p, target), w ? share(w) : hold / STONE.holdCft]),
        dots,
      ) +
      edge +
      (w && s.kind === 'guard'
        ? P.tag(
            P.body('L · Lamp ' + (p.lamp ? 'on' : 'off') + '  ·  ' + Math.round(hold) + ' ft³'),
            'left:24px;top:108px',
          )
        : '')
    )
  }
  async travel(id: number) {
    const p = this.p,
      site = this.map.places[id]
    this.ready = false
    menu(screens.head('Night bus') + P.title(site.en) + P.spr('v_bus', 152, 80))
    const w = await this.map.region(site.x, site.z, 400, p.season)
    const at = viewpoint(w, site)
    const water = w.edge(at.x, at.z) > MOVE.wadeM
    Object.assign(p, {
      x: at.x,
      z: at.z,
      yaw: 0,
      speed: 0,
      traffic: [],
      viewing: id,
      viewpoint: at,
      mode: water ? 'boat' : 'foot',
      trip: water ? launch({ ...site, ghat: site.ghat || { ...site, winter: true } }, 'view') : undefined,
    })
    Object.assign(p.car, point(site.road))
    this.r.siteId = id
    await new Promise((resolve) => setTimeout(resolve, PACE.transferS * 1000))
    await this.enter()
  }
  photo() {
    const p = this.p,
      r = this.r,
      site = p.viewing === undefined ? closest(p, this.map.places) : this.map.places[p.viewing]
    if (
      dist(p.viewing !== undefined && p.viewpoint ? p.viewpoint : site, p) >
        (p.mode === 'boat' ? OUTING.boatM : OUTING.footM) ||
      r.cards.includes(site.key)
    ) {
      p.photo = 0
      return false
    }
    if (held('e')) p.photo = (p.photo || 0) + dt
    else p.photo = 0
    if ((p.photo || 0) >= OUTING.photoS) {
      const points = act.postcard(r, site.key),
        stamp = clock(p.clock) + ' · ' + p.season,
        settings = this.store.settings()
      this.store.addCards(r.cards)
      this.store.saveSettings({ ...settings, stamps: { ...settings.stamps, [site.key]: stamp } })
      this.save()
      postcard(site, stamp, true, false, points)
      p.photo = 0
      return true
    }
    return false
  }
  natureStep() {
    const p = this.p,
      r = this.r,
      s = this.stageNow!
    if (s.kind === 'spot' && spot(p, r, dt, held('shift'))) {
      this.advance()
      return true
    }
    if (p.walkers) {
      follow(p, this.view.region, this.map.places[s.site], r, held('q'), held('e'), dt, this.wild)
      if (s.kind === 'lead' && dist(p, s) < s.radiusM && dist(p.walkers.at(-1)!, s) < 12) {
        this.advance()
        return true
      }
    }
    return false
  }
  stepStage() {
    const p = this.p,
      r = this.r,
      s = this.stageNow
    if (!s) return false
    p.elapsed = (p.elapsed || 0) + dt
    r.jobClockS += dt
    const d = dist(p, s),
      inRange = d < s.radiusM
    const interact = tapped('e')
    if (this.stoneStep() || this.natureStep()) return true
    if (s.kind === 'transfer') {
      if (p.elapsed >= PACE.transferS) this.advance()
      return true
    }
    if (s.kind === 'board') {
      if (interact && inRange) this.advance()
      return true
    }
    if (s.kind === 'drive' && inRange && Math.abs(p.speed) < JOB.arrivalMs) {
      this.advance()
      return true
    }
    if (s.kind === 'cruise' && inRange) {
      this.advance()
      return true
    }
    if (s.kind === 'wait' && inRange) {
      r.stageProgress += dt
      if (r.stageProgress >= s.p.s) {
        this.advance()
        return true
      }
    }
    if (s.kind === 'deliver' && inRange && interact && (!p.walkers || dist(p.walkers.at(-1)!, s) < 15)) {
      this.advance()
      return true
    }
    if (s.kind === 'weigh') {
      if (interact && d < MOVE.scaleM) {
        tip(p.shift!)
        this.advance()
        return true
      }
      if (p.elapsed > JOB.weighS) {
        this.advance()
        return true
      }
    }
    return false
  }
  jobHud(msg: string) {
    const p = this.p,
      r = this.r,
      w = this.view.region,
      s = this.stageNow,
      j = r.job
    const extra = shortcuts(this.quick ? '' : button('jobs', 'Jobs') + button('chart', 'Map'))
    if (p.watch || p.recovery) return this.stoneHud(msg) + extra
    if (p.shift) {
      const html = teaHud(p, p.shift, w, this.guide, msg, r)
      if (p.leech) pads(['e', 'Brush'], ['f', 'Pluck'])
      return html + extra
    }
    const goal = s || (p.viewing !== undefined && p.viewpoint) || w.near,
      close = dist(p, p.car) <= ROADWAY.enterM
    let strip = '',
      hint = ''
    if (s && j) {
      const active = dist(p, s) < s.radiusM
      const eta = j.timeLimitS ? ' · ' + time(j.timeLimitS - r.jobClockS) : ''
      let info = way(p, goal) + eta
      if (s.kind === 'drive' || s.kind === 'cruise')
        hint = dist(p, goal) < 14 ? 'Release gas to stop' : 'Hold T to follow the route'
      if (s.kind === 'transfer') info = 'Arrive in ' + time(PACE.transferS - (p.elapsed || 0))
      if (s.kind === 'wait') info = active ? 'Wait ' + time(s.p.s - r.stageProgress) : info
      if (['board', 'deliver'].includes(s.kind) && active)
        hint = 'E · ' + (s.kind === 'board' ? 'Board' : 'Finish')
      strip = P.task(r.jobIndex + 1, stageText(s), info, null)
      if (s.kind === 'spot' && p.animal)
        hint =
          s.p.kinds[p.seen || 0] +
          ' ' +
          way(p, p.animal) +
          (p.spooked
            ? ' · Wait quietly'
            : ' · Stop for 3 s · ' + Math.round((p.noise || 0) * 100) + '% noise')
      if (p.walkers)
        hint =
          p.slip && p.slip > 0
            ? 'Slipped · Rest for ' + time(p.slip)
            : p.lag
              ? 'Hold Q · Wait for the last walker'
              : p.snake && dist(p, p.snake) < 16
                ? 'Green snake · Step around'
                : s.kind === 'deliver' && active
                  ? 'E · Finish'
                  : 'Keep the group close · Q to rest'
      if (
        j.twists.includes('squall') &&
        r.jobClockS > WEATHER.stormStartS - WEATHER.forecastS &&
        r.jobClockS < WEATHER.stormStartS
      )
        hint = 'Squall in ' + time(WEATHER.stormStartS - r.jobClockS)
      if (p.storm || p.water)
        hint =
          (p.storm ? 'Wave ' + time(p.crest || 0) + ' · Face down and right · ' : '') +
          Math.round((p.water || 0) * 100) +
          '% water · B to bail'
    } else
      hint =
        p.viewing !== undefined
          ? 'View ' + way(p, p.viewpoint || this.map.places[p.viewing]) + ' · Hold E for a card'
          : 'J · Jobs   P · Album   U · Tools'
    const html = driveHud(p, r, w, msg || hint, close, this.nearShop(), goal, strip, line(p, this.path))
    if (s?.kind === 'board') pads(['e', 'Board'])
    else if (s?.kind === 'drive')
      pads(
        ...(this.nearShop() ? [['r', 'Stall']] : []),
        ['e', p.mode === 'foot' ? 'Drive' : 'Exit'],
        ['t', 'Route'],
        ['w', 'Go'],
      )
    else if (s?.kind === 'deliver') pads(['e', 'Finish'], ['t', 'Route'], ['w', 'Go'])
    else if (p.mode === 'boat') pads(['t', 'Route'], ['w', 'Go'])
    if (p.walkers) pads(['q', 'Rest'], ['e', p.leech ? 'Brush' : s?.kind === 'deliver' ? 'Finish' : 'Help'])
    if (p.mode === 'boat' && (p.storm || p.water)) pads(['b', 'Bail'], ['t', 'Route'], ['w', 'Go'])
    if (p.mode === 'boat' && s?.kind === 'spot') pads(['shift', 'Glide'], ['t', 'Route'], ['w', 'Go'])
    if (p.viewing !== undefined && !s) pads(['e', 'Photo'], p.mode === 'boat' ? ['w', 'Go'] : ['j', 'Jobs'])
    if (p.foul && p.foul > 0) pads(['e', 'Clear'])
    return html + extra
  }
  nearShop() {
    return dist(this.p, point(this.view.region.near.board)) < ROADWAY.serviceM
  }
  update() {
    let [h, v] = axis(),
      p = this.p,
      r = this.r,
      w = this.view.region,
      S = p.shift
    p.clock += dt
    conditions(p, r, p.clock, dt, this.wild, tapped('e'), this.say)
    if (S?.wet) p.rain = true
    if (p.border > 0 && p.mode === 'foot') {
      h = Math.sin(p.yaw) - Math.cos(p.yaw)
      v = Math.sin(p.yaw) + Math.cos(p.yaw)
    }
    if (!this.quick) {
      if (tapped('p')) {
        this.action('album')
        return
      }
      if (tapped('u')) {
        this.action('tools')
        return
      }
      if (this.photo()) return
      if (tapped('j')) {
        this.jobs()
        return
      }
      if (tapped('m')) {
        this.action('chart')
        return
      }
      if (this.stepStage()) return
    }
    let steer = h,
      gas = -v
    if (
      p.speed > 0 &&
      !p.border &&
      w.out(p.x + 20 * Math.sin(p.yaw), p.z + 20 * Math.cos(p.yaw)) &&
      this.until <= p.clock
    ) {
      tone(1350, 0.4)
      this.say('Border ahead · Turn back')
    }
    if (held('t') && this.path.length > 1 && !S && this.stageNow) {
      const dest = routeAhead(p, this.path, p.mode === 'boat' ? 8 : 6)
      const diff = Math.atan2(dest.x - p.x, dest.z - p.z) - p.yaw
      const turn = Math.atan2(Math.sin(diff), Math.cos(diff))
      steer = Math.max(-1, Math.min(1, -turn * 2.5))
      const aim = p.recovery?.heaps[p.recovery.index] || this.stageNow!
      gas = dist(p, aim) < 6 ? 0 : Math.abs(turn) > 0.6 ? 0.25 : 0.85
    }
    if (p.mode === 'boat' && p.trip) {
      if (!r.job && tapped('j')) return
      if (p.foul && p.foul > 0) {
        p.speed = 0
        this.say('Hold E · Clear net ' + time(p.foul))
        if (held('e')) p.foul = Math.max(0, p.foul - dt)
        return
      }
      if (weatherAtSea(p, r, dt, held('b'), this.say)) {
        this.complete(false)
        return
      }
      if (p.trip.model === 'dingi' && !gas && h) gas = 0.5
      if (p.storm) {
        const dx = 0.45 * dt,
          dz = 0.3 * dt
        if (!w.out(p.x + dx, p.z + dz) && w.edge(p.x + dx, p.z + dz) > 0.6) {
          p.x += dx
          p.z += dz
        }
      }
      if (r.job?.twists.includes('flood') && w.edge(p.x + dt, p.z) > 0.6 && !w.out(p.x + dt, p.z)) p.x += dt
      needs(r, p, dt, false)
      if (r.needs.vehicle > 0)
        sail(
          p,
          p.trip,
          w,
          r,
          steer,
          gas,
          held('shift'),
          dt,
          this.say,
          p.watch ? boatSpeed(p.watch) / STONE.boatMs : 1,
        )
      return
    }
    const run = (held('shift') || stickRun()) && r.needs.energy > 0
    needs(r, p, dt, run && p.mode === 'foot', !!S || Math.abs(p.speed) > 0.1)
    if (
      p.walkers &&
      p.snake &&
      dist(p, p.snake) < 2 &&
      dist({ x: p.x + (h + v) * dt, z: p.z + (v - h) * dt }, p.snake) < dist(p, p.snake)
    ) {
      h = v = 0
      p.speed = 0
    }
    if (p.walkers && p.detour && dist(p, p.detour) < 9) {
      this.say('Water rising · Take the higher path')
      if (dist(p, p.detour) < 3) p.detour = undefined
    }
    if (p.walkers && (held('q') || (p.slip && p.slip > 0))) {
      h = v = 0
      p.speed = 0
    }
    if (p.mode === 'foot' && !p.border && (h || v)) {
      const yaw = Math.atan2(h + v, v - h)
      if (w.out(p.x + Math.sin(yaw), p.z + Math.cos(yaw))) {
        p.border = 1.5
        p.yaw = yaw + Math.PI
        h = v = 0
        p.speed = 0
        this.say('Border · Turning back')
      }
    }
    if (p.border > 1.49) {
      tone(1450, 0.5)
      this.say('Border · Turning back')
    }
    const boots = 1 + toolAdds(r, 'boots')
    if (p.mode === 'foot')
      walk(p, w, h, v, run, !!S && held('f'), dt * boots * (p.walkers && p.rain ? 0.6 : 1), S)
    if (!S) {
      if (p.mode === 'boat') return
      if (tapped('e') && !p.walkers && (!p.photo || p.mode === 'cng' || dist(p, p.car) < ROADWAY.enterM)) {
        if (switchCar(p, w)) void this.view.rebuild(p)
        else this.say('Walk up to your CNG')
      }
      if (tapped('r') && this.nearShop()) {
        screens.stall(r)
        return
      }
      if (p.mode === 'cng') {
        if (tapped(' ')) {
          tone(390, 0.3)
          if (!r.needs.fuel) r.needs.fuel = ROADWAY.assistM / CARE.fuelM
        }
        if (r.needs.vehicle > 0) drive(p, w, r, steer, gas, dt, r.job?.twists.includes('rain') || false)
      }
      traffic(r, p, w, dt, this.say)
      return
    }
    if (S.over) return
    S.steady = p.steady ? CARE.steadyHands : 1
    moveCrew(S, p, tapped('c'), dt)
    if (can(r).callCrew && tapped('c')) this.say('Crew called to this row')
    if (tapped('t')) this.guide = !this.guide
    if (tapped('f')) beat(S)
    if (tapped('e') && dist(p, S.weigh) < MOVE.scaleM) {
      this.say('Weighed ' + tip(S).toFixed(1) + ' kg')
      this.guide = false
    }
    const ev = stepShift(S, dt, {
      tired: r.needs.energy <= 0,
      x: p.x,
      z: p.z,
      plucking: held('f') || S.t - S.beat.last < 0.32,
      pace: p.speed / TEA.walkMs,
    })
    if (ev.horn) {
      tone()
      if (r.job) {
        this.advance()
        return
      }
      menu(receipt(S) + screens.group(button('again', 'Again', 'mustard'), button('title', 'Title')))
    }
  }
  hud() {
    const p = this.p,
      r = this.r,
      w = this.view.region,
      m = p.leech ? 'E · Brush off ' + time(p.leech) : this.until > p.clock ? this.msg : ''
    return this.jobHud(m)
  }
  loop = (ms: number) => {
    requestAnimationFrame(this.loop)
    this.timer.update(ms)
    pollPad(this.playing, (a) => this.action(a))
    if (!this.playing || document.hidden) {
      if (!this.silent) {
        mix()
        this.silent = true
      }
      return
    }
    this.silent = false
    const p = this.p
    this.remainder += Math.min(0.2, this.timer.getDelta())
    while (this.remainder >= dt) {
      this.ox = p.x
      this.oz = p.z
      this.update()
      pressed.clear()
      this.remainder -= dt
      if (!this.playing) return
    }
    this.view.draw(
      p,
      this.ox + ((p.x - this.ox) * this.remainder) / dt,
      this.oz + ((p.z - this.oz) * this.remainder) / dt,
      held('f'),
    )
    if (p.clock >= this.hudAt) {
      mix(p, this.view.region.near.kind === 'forest')
      this.hudAt = p.clock + 1 / VIEW.hudHz
      element('hud').innerHTML = this.hud()
      commitPads()
    }
  }
}
document.head.appendChild(document.createElement('style')).textContent = panelCss()
async function boot() {
  const [map] = await Promise.all([loadMap(), document.fonts.load('700 18px "Anek Bangla"')])
  await new Game(map).start()
}
boot().catch((e) => {
  console.error(e)
  menu(
    '<h1 class="t-head">Two Leaves</h1>Check your connection and WebGL support.<button class="btn p-mustard" onclick="location.reload()">Retry</button>',
  )
})
