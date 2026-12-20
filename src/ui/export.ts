import type { Row } from '../jobs/run'
import { C } from './pixel'
import { download } from './screens'
export async function png(r: Row) {
  await document.fonts.ready
  const c = document.createElement('canvas')
  c.width = 960
  c.height = 540
  const g = c.getContext('2d')!
  g.fillStyle = C.ink
  g.fillRect(0, 0, c.width, c.height)
  const img = new Image()
  img.src = 'img/bg_title.jpg'
  await img.decode()
  g.drawImage(img, 0, 0, 960, 540)
  g.fillStyle = C.ink
  g.fillRect(24, 24, 456, 492)
  function line(text: string, y: number, size: number, color = C.paper, x = 52) {
    g.font = size + 'px "Jersey 10"'
    g.fillStyle = color
    g.fillText(text, x, y, 385)
  }
  line('Two Leaves', 96, 56)
  line('Sylhet, Bangladesh', 137, 37.333, C.mint)
  line(String(r.score), 240, 74.667, C.mustard)
  line(r.jobs + ' jobs · ' + r.cards + ' postcards', 310, 37.333)
  line(r.kg + ' kg of tea', 354, 37.333)
  line(r.cft + ' ft³ of stones', 398, 37.333)
  line(r.seed + ' · ' + r.season, 474, 37.333, C.mint)
  g.fillStyle = C.ink
  g.fillRect(820, 490, 128, 38)
  line('tanziro.com', 517, 27, C.paper, 836)
  c.toBlob((blob) => {
    if (blob) download(URL.createObjectURL(blob), 'two-leaves.png')
  })
}
