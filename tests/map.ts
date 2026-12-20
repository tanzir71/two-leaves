import { readFile } from 'node:fs/promises'
import { openWorld } from '../src/world/world.js'
import type { MapData } from '../src/world/map'
export async function world() {
  globalThis.fetch = async (url) => new Response(await readFile(new URL(String(url))))
  return (await openWorld(new URL('../public/world/', import.meta.url).href)) as unknown as MapData
}
