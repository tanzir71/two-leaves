// Reads the baked map of Sylhet. The same functions feed drawing, movement and the chart, so a thing that looks like water is water.
async function gunzip(url) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Missing map tile')
  const data = await response.arrayBuffer()
  return new Uint8Array(
    new Uint8Array(data)[0] === 31
      ? await new Response(
          new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer()
      : data,
  )
}
export const hash = (x, z, s = 0) => {
  let h = (x * 374761393 + z * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const noise = (x, z) => {
  const i = Math.floor(x),
    j = Math.floor(z),
    f = x - i,
    g = z - j,
    a = f * f * (3 - 2 * f),
    b = g * g * (3 - 2 * g)
  return (
    (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) +
    (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b
  )
}
export const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** How full the land is, by season. 0 is the winter edge, 1 the monsoon edge. The four names are the ones the job generator uses. */
export const LEVEL = { winter: 0, spring: 0.3, monsoon: 1, autumn: 0.55 }
export const ROAD = { main: 8, road: 6, lane: 4 } // width in metres

export async function openWorld(base) {
  const get = async (f) => (await fetch(base + f)).json(),
    [man, places, roads, border] = await Promise.all(
      ['manifest.json', 'places.json', 'roads.json', 'border.json'].map(get),
    )
  const N = man.cells + 2,
    cache = new Map(),
    CS = man.cellM,
    CH = man.chunkM
  const chunk = async (i, j) => {
    const k = i + '_' + j
    if (i < 0 || j < 0 || i * CH >= man.worldM[0] || j * CH >= man.worldM[1]) return null
    if (!cache.has(k)) cache.set(k, await gunzip(`${base}chunks/${k}.gz`))
    return cache.get(k)
  }
  /** Everything within `half` metres of (x, z), for one season. */
  async function region(x, z, half, season = 'monsoon', pads = [], shoalM = 0) {
    // pads: [x, z, radius] spots levelled for a building or a pool
    const i0 = Math.floor((x - half - 16) / CH),
      i1 = Math.floor((x + half + 16) / CH),
      j0 = Math.floor((z - half - 16) / CH),
      j1 = Math.floor((z + half + 16) / CH),
      C = {}
    const L = LEVEL[season] ?? season
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) C[i + '_' + j] = await chunk(i, j)
    const raw = (c, r, p) => {
      const i = Math.floor(c / man.cells),
        j = Math.floor(r / man.cells),
        d = C[i + '_' + j]
      return d ? d[p * N * N + (r - j * man.cells + 1) * N + c - i * man.cells + 1] : [128, 128, 129, 0][p]
    }
    const bil = (p, x, z) => {
      const c = x / CS - 0.5,
        r = z / CS - 0.5,
        i = Math.floor(c),
        j = Math.floor(r),
        f = c - i,
        g = r - j
      return (
        (raw(i, j, p) * (1 - f) + raw(i + 1, j, p) * f) * (1 - g) +
        (raw(i, j + 1, p) * (1 - f) + raw(i + 1, j + 1, p) * f) * g
      )
    }
    const wob = (x, z) => (noise(x * 0.045, z * 0.045) - 0.5) * 9 + (noise(x * 0.15 + 9, z * 0.15) - 0.5) * 3
    /** Metres to the water's edge for this season. Above 0 is water. */
    const edge = (x, z) => {
      const d = bil(0, x, z) - 128,
        f = bil(1, x, z) - 128,
        s = d + (f - d) * L - shoalM
      return Math.abs(s) < 40 ? s + wob(x, z) * (1 - Math.abs(s) / 40) * 0.8 : s
    }
    const cell = (x, z) =>
      raw(
        Math.floor((x + (noise(x * 0.07 + 5, z * 0.07) - 0.5) * 12) / CS),
        Math.floor((z + (noise(x * 0.07, z * 0.07 + 5) - 0.5) * 12) / CS),
        2,
      )
    const ground = (x, z) => cell(x, z) & 127,
      out = (x, z) => raw(Math.floor(x / CS), Math.floor(z / CS), 2) > 127
    const near = places.map((p) => [Math.hypot(p.x - x, p.z - z) / p.r, p]).sort((a, b) => a[0] - b[0])[0][1]
    // roads, in 32 m buckets
    const B = new Map(),
      lines = roads.filter((r) =>
        r.p.some(([a, b]) => Math.abs(a - x) < half + 60 && Math.abs(b - z) < half + 60),
      )
    const tr = near.trail ? [{ c: 'trail', p: near.trail.p }] : []
    for (const r of [...lines, ...tr])
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1],
          b = r.p[i],
          n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 16))
        let last = ''
        for (let q = 0; q <= n; q++) {
          const k =
            Math.floor((a[0] + ((b[0] - a[0]) * q) / n) / 32) +
            '_' +
            Math.floor((a[1] + ((b[1] - a[1]) * q) / n) / 32)
          if (k !== last) {
            ;(B.get(k) || B.set(k, []).get(k)).push([a, b, r.c])
            last = k
          }
        }
      }
    /** Metres from the road's edge and which road. Below 0 is on it. */
    const road = (x, z) => {
      let best = 99,
        cls = ''
      const i = Math.floor(x / 32),
        j = Math.floor(z / 32)
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const [p, q, c] of B.get(i + a + '_' + (j + b)) || []) {
            const dx = q[0] - p[0],
              dz = q[1] - p[1],
              t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))),
              d = Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t) - (c === 'trail' ? 1.8 : ROAD[c]) / 2
            if (d < best) {
              best = d
              cls = c
            }
          }
      return [best, cls]
    }
    const teaMix = (x, z) => {
      let k = 0
      for (const [a, b] of [
        [0, 0],
        [9, 0],
        [-9, 0],
        [0, 9],
        [0, -9],
      ])
        k += ground(x + a, z + b) === 4 ? 0.2 : 0
      return k
    }
    const shallow = near.kind === 'stone'
    /** Ground height in metres. Water is at 0. */
    const land = (x, z) => {
      const s = edge(x, z)
      if (s > 0)
        return shallow
          ? -Math.min(2.4, 0.12 + s * 0.045) + (noise(x * 0.2, z * 0.2) - 0.5) * 0.25
          : -Math.min(6, 0.25 + s * 0.16)
      const rise = step(6, 60, -s),
        h = bil(3, x, z) * man.heightStepM * rise
      let y = 0.15 + 1.05 * step(0, 5, -s) + h + (noise(x * 0.09, z * 0.09) - 0.5) * 0.7 * step(3, 14, -s)
      const t = teaMix(x, z)
      if (t > 0) y += t * rise * (3.4 * noise(x * 0.021 + 7, z * 0.021) + 1.1 * noise(x * 0.06, z * 0.06))
      return y
    }
    const level = pads.map(([a, b, r]) => [a, b, r, land(a, b)]),
      height = (x, z) => {
        let y = land(x, z)
        for (const [a, b, r, h] of level) {
          const d = Math.hypot(x - a, z - b)
          if (d < r * 1.7) y += (h - y) * (1 - step(r, r * 1.7, d))
        }
        return y
      }
    return { edge, ground, out, height, road, near, level: L, lines, trail: near.trail }
  }
  return { man, places, roads, border, region, place: (k) => places.find((p) => p.key === k) }
}
