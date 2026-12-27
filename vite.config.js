import { defineConfig } from 'vite'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
// What a touch device downloads, by name, so that its loading bar can count.
const light = {}
for (const dir of ['phone', 'stage', 'show', 'show/phone'])
  if (existsSync(join('public', dir)))
    for (const name of readdirSync(join('public', dir))) {
      const info = statSync(join('public', dir, name))
      if (info.isFile()) light[dir + '/' + name] = info.size
    }
export default defineConfig({
  base: './',
  define: {
    __BROADCAST__: JSON.stringify(existsSync('public/show/season.bin')),
    __PHONE_CAST__: JSON.stringify(existsSync('public/show/phone/act1.bin')),
    __PHONE_FILES__: JSON.stringify(light),
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 950 },
})
