import { start } from '../audio/music'
export { tone } from '../audio/music'
import { mapped } from './options'
export const down = new Set<string>(),
  pressed = new Set<string>()
let sx = 0,
  sy = 0,
  stickId = -1
export const axis = () => [
  sx + gx + Number(down.has('d')) - Number(down.has('a')),
  sy + gy + Number(down.has('s')) - Number(down.has('w')),
]
export const stickRun = () => Math.hypot(sx, sy) > 0.95
export const held = (key: string) => down.has(key)
export const tapped = (key: string) => pressed.has(key)
export function clearInput() {
  const thumb = document.getElementById('thumb')
  if (thumb) thumb.style.transform = ''
  sx = sy = 0
  down.clear()
  pressed.clear()
  stickId = -1
}
const keys: Record<string, string> = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' }
export const element = (id: string) => document.getElementById(id)!
export function controls(action: (key: string) => void) {
  const stick = element('touch')
  stick.innerHTML =
    '<div id="stick" class="p-slot"><span id="thumb" class="p-paper"></span></div><div id="pads"></div>'
  const key = (e: KeyboardEvent) => mapped(keys[e.key.toLowerCase()] || e.key.toLowerCase())
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target instanceof HTMLInputElement) return
    start()
    if (element('menu').childElementCount || key(e) === 'escape') {
      if (key(e) === 'escape') action('escape')
      return
    }
    if (key(e) === ' ' || key(e) === 'enter') e.preventDefault()
    down.add(key(e))
    pressed.add(key(e))
  })
  addEventListener('keyup', (e) => down.delete(key(e)))
  addEventListener('blur', clearInput)
  element('hud').addEventListener('pointerdown', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (a) {
      e.preventDefault()
      start()
      action(a.dataset.act!)
    }
  })
  document.addEventListener('click', (e) => {
    if (element('hud').contains(e.target as Element) && e.detail) return
    const a = (e.target as Element).closest<HTMLElement>('[data-act]')
    if (a) {
      start()
      action(a.dataset.act!)
    }
  })
  const move = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return
    const b = element('stick').getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2,
      m = Math.max(36, Math.hypot(x, y))
    sx = x / m
    sy = y / m
    element('thumb').style.transform = `translate(${sx * 36}px,${sy * 36}px)`
  }
  const active = new Map<number, string>()
  stick.onpointerdown = (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-key],#stick')
    if (!b) return
    start()
    stick.setPointerCapture(e.pointerId)
    if (b.id === 'stick') {
      stickId = e.pointerId
      move(e)
    } else {
      const k = b.dataset.key!
      active.set(e.pointerId, k)
      pressed.add(k)
      down.add(k)
    }
  }
  stick.onpointermove = (e) => {
    move(e)
    const key = active.get(e.pointerId)
    if (key === 'w' || key === 's') {
      const v = e.clientY > element('pads').getBoundingClientRect().bottom - 12 ? 's' : 'w'
      if (key !== v) {
        down.delete(key)
        down.add(v)
        active.set(e.pointerId, v)
      }
    }
  }
  stick.onlostpointercapture =
    stick.onpointercancel =
    stick.onpointerup =
      (e) => {
        if (e.pointerId === stickId) {
          stickId = -1
          sx = sy = 0
          element('thumb').style.transform = ''
        }
        const k = active.get(e.pointerId)
        if (k) down.delete(k)
        active.delete(e.pointerId)
      }
}
let last = '',
  pending = ''
export function pads(...buttons: string[][]) {
  pending = buttons
    .map(
      ([k, t], i) =>
        `<button class="p-${i === buttons.length - 1 ? 'mustard' : 'ink'} t-body" data-key="${k}">${t}</button>`,
    )
    .join('')
}
export function commitPads() {
  if (last !== pending) {
    element('pads').innerHTML = pending
    last = pending
  }
  pending = ''
}
let gx = 0,
  gy = 0
const padKeys = ['e', 'shift', ' ', 't', 'c', 'f', 's', 'w', 'm', 'escape', '', '', 'l']
const lastPressed = new Set<number>()
export function pollPad(playing: boolean, action: (a: string) => void) {
  const pad = navigator.getGamepads?.()[0]
  if (!pad) {
    gx = gy = 0
    return
  }
  const axis = (a: number) => (Math.abs(a) < 0.17 ? 0 : a)
  gx = axis(pad.axes[0])
  gy = axis(pad.axes[1])
  padKeys.forEach((key, i) => {
    if (!key) return
    if (pad.buttons[i]?.pressed) {
      if (!lastPressed.has(i)) {
        lastPressed.add(i)
        if (key === 'escape') action('escape')
        else if (playing) {
          down.add(key)
          pressed.add(key)
        } else {
          const buttons = [...document.querySelectorAll<HTMLButtonElement>('#menu button')],
            n = buttons.indexOf(document.activeElement as HTMLButtonElement)
          if (key === 'e') buttons[Math.max(0, n)]?.click()
          else if (buttons.length) buttons[(n + 1) % buttons.length].focus()
        }
      }
    } else if (lastPressed.delete(i)) down.delete(key)
  })
}
