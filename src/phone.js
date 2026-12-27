// The light show for touch devices: its own small files, fewer lights, smaller
// targets. Chosen by touch alone, never by memory or screen size, so a computer
// always gets the full set.
import {
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  Texture,
} from 'three'

export const phone = matchMedia('(pointer: coarse)').matches
if (phone) document.documentElement.classList.add('touch')
export const pause = (ms = 0) => new Promise((done) => setTimeout(done, ms))

// How far the opening has come, from 0 to 1. Every part reports what is really
// done: bytes that arrived, files taken apart, shaders built, pictures drawn.
const share = { files: 0.7, parts: 0.06, shaders: 0.14, frames: 0.1 }
const sizes = __PHONE_FILES__
let state = {},
  want = 0,
  got = 0,
  listener = null
const early = new Map()
export function opening(files, listen) {
  want = files.reduce((sum, name) => sum + (sizes[name] ?? 0), 0)
  got = 0
  state = {}
  listener = listen
  // The line is busy from the first moment, also while the lens is built.
  for (const name of files) {
    const file = fetched(name)
    file.catch(() => {})
    early.set(name, file)
  }
}
export function progress(part, value) {
  if (!listener) return
  state[part] = Math.max(state[part] ?? 0, Math.min(1, value))
  listener(
    Object.entries(share).reduce(
      (sum, [key, weight]) => sum + weight * (state[key] ?? 0),
      0,
    ),
  )
}
export function opened() {
  listener = null
}

async function download(path) {
  // Twenty silent seconds mean that the line is dead, not slow.
  const line = new AbortController()
  let watch = 0,
    arrived = 0
  const alive = () => {
    clearTimeout(watch)
    watch = setTimeout(() => line.abort(), 20000)
  }
  try {
    alive()
    const response = await fetch('./' + path, { signal: line.signal })
    if (!response.ok) throw new Error('Missing ' + path)
    const parts = [],
      reader = response.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      alive()
      parts.push(value)
      arrived += value.length
      got += value.length
      if (want) progress('files', got / want)
    }
    return new Uint8Array(await new Blob(parts).arrayBuffer())
  } catch (error) {
    got -= arrived
    throw error
  } finally {
    clearTimeout(watch)
  }
}
export function bytes(path) {
  const file = early.get(path) ?? fetched(path)
  early.delete(path)
  return file
}
async function fetched(path) {
  for (let attempt = 1; ; attempt++)
    try {
      return await download(path)
    } catch (error) {
      if (attempt === 3) throw error
      await pause(600 * attempt)
    }
}
export const json = async (path) =>
  JSON.parse(new TextDecoder().decode(await bytes(path)))

// A server may have already expanded the archive in transit.
export async function gunzip(packed) {
  if (packed[0] !== 31) return packed
  return new Uint8Array(
    await new Response(
      new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  )
}

// The unpacked picture is let go as soon as the graphics card holds its copy.
export async function texture(data, type, { srgb = false, flip = false } = {}) {
  const picture = await createImageBitmap(new Blob([data], { type }), {
    ...(flip && { imageOrientation: 'flipY' }),
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  })
  const map = new Texture(picture)
  map.flipY = false
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  if (srgb) map.colorSpace = SRGBColorSpace
  map.onUpdate = () => {
    map.onUpdate = null
    picture.close()
  }
  map.needsUpdate = true
  return map
}
export const picture = async (name, options) =>
  texture(await bytes('phone/' + name + '.webp'), 'image/webp', options)

// The costumes hold their pictures inside the model.
export const pocket = (parser) => ({
  name: 'EXT_texture_webp',
  async loadTexture(index) {
    const { json } = parser,
      { extensions, source } = json.textures[index],
      image = json.images[extensions?.EXT_texture_webp?.source ?? source]
    return texture(
      await parser.getDependency('bufferView', image.bufferView),
      image.mimeType,
    )
  },
})
