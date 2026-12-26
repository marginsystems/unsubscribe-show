import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
export default defineConfig({
  base: './',
  define: {
    __BROADCAST__: JSON.stringify(existsSync('public/show/season.bin')),
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 950 },
})
