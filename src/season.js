import { ROUNDS } from './show'
import { loadDancer } from './cast'
import { understudy } from './understudy'
import { phone, bytes, gunzip } from './phone'
const library = new Map()
// A touch device gets the same acts in lighter costumes.
export const file = (key) =>
  'show/' + (__PHONE_CAST__ && key !== 'season' ? 'phone/' : '') + key + '.bin'
async function fetchPack(key) {
  if (phone) return bytes(file(key))
  const response = await fetch('./show/' + key + '.bin')
  if (!response.ok) throw new Error('Could not fetch performance ' + key)
  return new Uint8Array(await response.arrayBuffer())
}
async function unpack(key) {
  const data = await gunzip(await fetchPack(key))
  const offset = data.indexOf(10) + 1,
    info = JSON.parse(new TextDecoder().decode(data.subarray(0, offset)))
  return (id) => {
    const entry = info[id] ?? (id === 'backup' ? info.body : null)
    if (!entry) throw Error('Missing part ' + key + '/' + id)
    const [start, count] = entry
    return data.buffer.slice(offset + start, offset + start + count)
  }
}
function read(key) {
  if (!library.has(key))
    library.set(
      key,
      unpack(key).catch((error) => {
        library.delete(key)
        throw error
      }),
    )
  return library.get(key)
}
async function body(id) {
  const act =
    id === 'guard'
      ? 4
      : id === 'demon'
        ? 5
        : ROUNDS.findIndex((r) => r.id === id) + 1
  return (await read('act' + act))(
    id === 'swat' || id === 'demon' ? 'backup' : 'body',
  )
}
export function performer(id) {
  return __BROADCAST__
    ? loadDancer(id, body)
    : Promise.resolve(
        understudy(id === 'guard' ? 'swat' : id === 'demon' ? 'alien' : id),
      )
}
export function prepare(key) {
  if (!__BROADCAST__) return Promise.resolve()
  return read(key)
}
export async function voice(id) {
  if (!__BROADCAST__) return null
  const act = /^(r|yes)(\d+)$/.exec(id)
  return act
    ? (await read('act' + act[2]))(act[1] === 'r' ? 'intro' : 'tag')
    : (await read('season'))(id)
}
