import { defineConfig } from 'vite'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
export default defineConfig({
  base: './',
  build: { outDir: 'docs', target: 'es2022', chunkSizeWarningLimit: 850 },
  plugins: [
    {
      name: 'offline',
      apply: 'build',
      closeBundle() {
        const files = readdirSync('docs', { recursive: true, withFileTypes: true })
          .filter((e) => e.isFile() && e.name !== '.nojekyll' && e.name !== 'sw.js')
          .map((e) => e.parentPath.replaceAll('\\', '/').replace(/^docs/, '.') + '/' + e.name)
          .sort()
        const version = createHash('sha256')
        for (const f of files) version.update(f).update(readFileSync('docs/' + f))
        const worker = readFileSync('src/offline.js', 'utf8')
          .replace('__FILES__', JSON.stringify(files))
          .replace('__VERSION__', version.digest('hex').slice(0, 12))
        writeFileSync('docs/sw.js', worker)
      },
    },
  ],
})
