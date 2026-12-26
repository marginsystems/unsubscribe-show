// Package only as part of the finished game. Never distribute a character library.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { ROUNDS } from '../src/show.js'
import { lines } from '../src/lines.js'
const dir = process.argv[2]
if (!dir) throw new Error('Pass the local cast directory')
const premiere = process.argv.includes('--premiere')
const output = premiere ? '../premiere' : 'public/show'
mkdirSync(output, { recursive: true })
function pack(name, data) {
  const info = {},
    payload = []
  let offset = 0
  for (const [id, bytes] of Object.entries(data)) {
    info[id] = [offset, bytes.length]
    payload.push(bytes)
    offset += bytes.length
  }
  const header = Buffer.from(JSON.stringify(info) + '\n')
  const gzip = gzipSync(Buffer.concat([header, ...payload]), { level: 7 })
  writeFileSync(join(output, name + '.bin'), gzip)
  console.log(name, gzip.length, Object.keys(info))
}
const grab = (id) => readFileSync(join(dir, '..', 'voice', id + '.mp3'))
for (const [i, r] of ROUNDS.entries()) {
  if (process.argv.includes('--voice-only')) continue
  const id = i === 3 ? 'guard' : i === 4 && premiere ? 'demon' : r.id
  const entries = {
    body: readFileSync(join(dir, id + '.glb')),
    intro: grab('r' + (i + 1)),
    tag: grab('yes' + (i + 1)),
  }
  if (i === 4 && !premiere)
    entries.backup = readFileSync(join(dir, 'demon.glb'))
  if (i === 3 && !premiere) entries.backup = readFileSync(join(dir, 'swat.glb'))
  pack('act' + (i + 1), entries)
}
pack(
  'season',
  Object.fromEntries(
    Object.keys(lines)
      .filter((k) => !/^(r|yes)\d+$/.test(k))
      .map((k) => [k, grab(k)]),
  ),
)
