import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
const size = (path) => statSync(new URL('../' + path, import.meta.url)).size
const text = (path) =>
  readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('the light set is complete and small', () => {
  const names = ['studio.bin', 'room.bin', 'loop.mp3'].concat(
    [
      'light',
      'velour',
      'velvet',
      'velvet-normal',
      'velvet-arm',
      'floor',
      'floor-normal',
      'floor-arm',
    ].map((name) => name + '.webp'),
  )
  const total = names.reduce(
    (sum, name) => sum + size('public/phone/' + name),
    0,
  )
  assert.ok(total > 500_000 && total < 4_000_000, total + ' bytes')
})

// The lamps are brighter than white. Without their strength they turn yellow.
test('the light studio keeps the glow of every lamp', () => {
  const lamps = (glb) =>
    JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
      .materials.filter((m) => m.emissiveFactor)
      .map((m) => [
        m.name,
        m.extensions.KHR_materials_emissive_strength.emissiveStrength,
      ])
  const file = (path) => readFileSync(new URL(path, import.meta.url))
  assert.deepEqual(
    lamps(gunzipSync(file('../public/phone/studio.bin'))),
    lamps(file('../public/stage/studio.glb')),
  )
})

test('eight bars at 118 BPM are exactly the recorded loop', () => {
  const wav = readFileSync(new URL('../public/music/loop.wav', import.meta.url))
  const start = wav.indexOf('data') + 8,
    seconds = wav.readUInt32LE(start - 4) / wav.readUInt32LE(28)
  assert.ok(Math.abs(seconds - (8 * 4 * 60) / 118) < 0.0001, seconds + ' s')
})

test('touch alone chooses the light show', () => {
  const code = text('src/phone.js')
  assert.match(code, /matchMedia\('\(pointer: coarse\)'\)/)
  assert.doesNotMatch(code, /deviceMemory|innerWidth|screen\./)
})
