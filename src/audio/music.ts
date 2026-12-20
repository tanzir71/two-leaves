// Four original scores. Each phrase changes register, voicing and response
// over an 80-bar form. Notes are scheduled by the audio clock.
import { AUDIO } from '../tuning'
import { options } from '../ui/options'
import type { Frame } from '../render/view'
const scores = [
  {
    bpm: 120,
    bass: [38, 43, 38, 45, 43, 38, 48, 45],
    line: [62, 64, 67, 69, 71, 69, 67, 64, 62, 57, 62, 64, 67, 64, 62, 57],
  },
  {
    bpm: 76,
    bass: [36, 41, 43, 36, 45, 41, 43, 36],
    line: [64, 67, 69, 72, 74, 72, 69, 67, 64, 62, 60, 57, 60, 62, 64, 67],
  },
  {
    bpm: 92,
    bass: [35, 35, 38, 33, 35, 31, 33, 35],
    line: [59, 62, 66, 62, 57, 59, 54, 57, 59, 66, 69, 66, 62, 61, 57, 54],
  },
  {
    bpm: 104,
    bass: [33, 36, 31, 33, 38, 36, 31, 28],
    line: [57, 60, 62, 64, 67, 69, 67, 64, 62, 60, 57, 55, 52, 55, 57, 60],
  },
]
let ctx: AudioContext | undefined, engine: OscillatorNode, rain: GainNode, motor: GainNode
const buses: GainNode[] = [],
  times: number[] = [],
  steps: number[] = []
let current = -1,
  beat = -1,
  gibbon = -1
export function start() {
  if (!window.AudioContext) return
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume()
    return
  }
  const c = (ctx = new AudioContext())
  for (const _ of scores) {
    const b = c.createGain()
    b.gain.value = 0
    b.connect(c.destination)
    buses.push(b)
    times.push(0)
    steps.push(0)
  }
  motor = c.createGain()
  motor.gain.value = 0
  motor.connect(c.destination)
  engine = c.createOscillator()
  engine.type = 'triangle'
  engine.connect(motor)
  engine.start()
  rain = c.createGain()
  rain.gain.value = 0
  rain.connect(c.destination)
  const src = c.createBufferSource(),
    buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate),
    data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() - 0.5) * (Math.random() > 0.997 ? 1 : 0.24)
  src.buffer = buf
  src.loop = true
  src.connect(rain)
  src.start()
  setInterval(schedule, AUDIO.scheduleMs)
}
function note(
  target: AudioNode,
  hz: number,
  t: number,
  len: number,
  vol: number,
  type: OscillatorType = 'sine',
  end = hz,
) {
  const c = ctx!,
    o = c.createOscillator(),
    g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(hz, t)
  o.frequency.exponentialRampToValueAtTime(end, t + len)
  g.gain.setValueAtTime(0.00001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.00001, t + len)
  o.connect(g).connect(target)
  o.start(t)
  o.stop(t + len + 0.01)
}
export function tone(hz = 260, s = 0.55) {
  if (!ctx || !options.sound) return
  note(ctx.destination, hz, ctx.currentTime, s, 0.13, 'triangle', hz * 0.98)
  if (hz < 500) note(ctx.destination, hz * 1.5, ctx.currentTime, s, 0.08)
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
function schedule() {
  if (!ctx || current < 0 || document.hidden) return
  const i = current,
    b = buses[i],
    score = scores[i],
    step = 30 / score.bpm
  if (times[i] < ctx.currentTime) times[i] = ctx.currentTime + 0.015
  while (times[i] < ctx.currentTime + 0.3) {
    const t = times[i],
      index = steps[i]++ % 640,
      bar = Math.floor(index / 8),
      j = index % 8
    const root = score.bass[(bar + Math.floor(bar / 16)) % 8],
      pitch = score.line[(index + Math.floor(bar / 4) * 3) % 16]
    if (!j) {
      note(b, hz(root), t, step * 10, 0.1, 'triangle')
      note(b, hz(root + 19), t, step * 11, 0.028)
    }
    if ((j % 2 === 0 || (bar + j * 3) % 5 === 2) && !(j === 6 && bar % 3 === 0)) {
      const f = hz(pitch + (bar % 16 > 11 ? 12 : 0))
      note(b, f, t, step * 3, 0.055, i === 2 ? 'triangle' : 'sine', f * 1.004)
      note(b, f * 2, t + 0.007, step, 0.013)
      if (bar % 8 >= 4) note(b, f, t + step * 1.5, step * 2, 0.015)
    }
    if (!j || j === 4 || (i === 3 && j === 7)) note(b, 126, t, 0.18, 0.09, 'sine', 48)
    if (j === 2 || j === 6) note(b, 830, t, 0.065, 0.018, 'triangle', 475)
    times[i] += step
  }
}
export function mix(p?: Frame, garden = false) {
  if (!ctx) return
  const t = ctx.currentTime,
    next =
      p && options.music && !document.hidden ? (p.watch ? 2 : p.storm ? 3 : p.mode === 'boat' ? 1 : 0) : -1
  if (next !== current) {
    current = next
    buses.forEach((b, i) => b.gain.setTargetAtTime(next === i ? 0.68 : 0, t, AUDIO.fadeS))
  }
  engine.frequency.setTargetAtTime(48 + Math.abs(p?.speed || 0) * 5, t, 0.05)
  motor.gain.setTargetAtTime(
    options.sound && p && !document.hidden && p.mode !== 'foot' && p.trip?.model !== 'dingi' ? 0.026 : 0,
    t,
    0.1,
  )
  rain.gain.setTargetAtTime(options.sound && p?.rain && !document.hidden ? 0.22 : 0, t, 0.35)
  if (!p || document.hidden) return
  if (p.shift && options.beat && Math.floor(p.shift.t * 2) !== beat) {
    beat = Math.floor(p.shift.t * 2)
    tone(880, 0.06)
  }
  if (garden && Math.floor(p.clock / 25) !== gibbon && options.sound) {
    gibbon = Math.floor(p.clock / 25)
    for (let i = 0; i < 4; i++)
      note(ctx.destination, 450 + i * 46, t + i * 0.35, 0.45, 0.05, 'sine', 820 - i * 55)
  }
}
