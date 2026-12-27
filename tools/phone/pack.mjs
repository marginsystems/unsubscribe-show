// Light copies of the set, the sound loop and the dancers for touch devices.
// The full files are only read, never changed. See README.md in this folder.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  statSync,
} from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import sharp from 'sharp'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  dedup,
  prune,
  quantize,
  resample,
  simplify,
  textureCompress,
  weld,
} from '@gltf-transform/functions'
import { MeshoptSimplifier } from 'meshoptimizer'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

const OUT = 'public/phone/',
  SHOW = 'public/show/'
mkdirSync(OUT, { recursive: true })
const kb = (n) => (n / 1024).toFixed(0) + ' KB'
function save(path, data, note = '') {
  writeFileSync(path, data)
  console.log(path, kb(data.length), note)
}
const webp = (quality) => ({ quality, smartSubsample: true, effort: 6 })

// Tiled photographs: 1.5 m of marble and 28 cm of velvet.
async function photographs() {
  for (const [from, to, size, quality] of [
    ['deck/Diffuse.jpg', 'floor.webp', 1024, 84],
    ['deck/nor_gl.jpg', 'floor-normal.webp', 512, 88],
    ['deck/arm.jpg', 'floor-arm.webp', 512, 84],
    ['stage/velvet/Diffuse.jpg', 'velvet.webp', 256, 84],
    ['stage/velvet/nor_gl.jpg', 'velvet-normal.webp', 256, 88],
    ['stage/velvet/arm.jpg', 'velvet-arm.webp', 256, 84],
  ])
    save(
      OUT + to,
      await sharp('public/' + from)
        .resize(size, size, { fit: 'fill' })
        .webp(webp(quality))
        .toBuffer(),
      size + ' px',
    )
}

// The two baked sheets are linear. Averaged in linear light and stored with
// the sRGB curve, eight bits hold the dark folds better than they did before.
async function sheets() {
  for (const name of ['light', 'velour']) {
    const { data, info } = await sharp('public/stage/' + name + '.png')
      .toColourspace('rgb16')
      .raw({ depth: 'ushort' })
      .toBuffer({ resolveWithObject: true })
    const px = new Uint16Array(data.buffer, data.byteOffset, data.length / 2)
    const w = info.width / 2,
      h = info.height / 2,
      c = info.channels,
      out = Buffer.alloc(w * h * 3)
    let sum = 0,
      top = 0
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        for (let k = 0; k < 3; k++) {
          const at = (2 * y * info.width + 2 * x) * c + k
          const v =
            (px[at] +
              px[at + c] +
              px[at + info.width * c] +
              px[at + info.width * c + c]) /
            262140
          sum += v
          top = Math.max(top, v)
          out[(y * w + x) * 3 + k] = Math.round(
            255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055),
          )
        }
    save(
      OUT + name + '.webp',
      await sharp(out, { raw: { width: w, height: h, channels: 3 } })
        .webp(webp(92))
        .toBuffer(),
      `${w}x${h}, linear mean ${(sum / w / h / 3).toFixed(5)}, peak ${top.toFixed(3)}`,
    )
  }
}

// The room for reflections, 2048 to 512 wide, averaged in linear light.
function room() {
  const file = readFileSync('public/stage/studio.hdr')
  const { width, height, data } = new HDRLoader()
    .setDataType(FloatType)
    .parse(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    )
  const n = 4,
    w = width / n,
    h = height / n,
    out = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const rgb = [0, 0, 0]
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++)
          for (let k = 0; k < 3; k++)
            rgb[k] += data[((y * n + j) * width + x * n + i) * 4 + k] / (n * n)
      const max = Math.max(...rgb)
      if (max < 1e-9) continue
      const e = Math.floor(Math.log2(max)) + 1,
        scale = 256 / 2 ** e,
        at = (y * w + x) * 4
      for (let k = 0; k < 3; k++) out[at + k] = Math.min(255, rgb[k] * scale)
      out[at + 3] = e + 128
    }
  const header = Buffer.from(
    `#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`,
  )
  save(
    OUT + 'room.bin',
    gzipSync(Buffer.concat([header, out]), { level: 9 }),
    `${w}x${h}`,
  )
}

// MP3 adds silence at both ends. The loop is recorded with a quarter second of
// itself on either side and the game loops the exact middle, so no gap is heard.
function loop() {
  const wav = readFileSync('public/music/loop.wav'),
    start = wav.indexOf('data') + 8,
    pcm = wav.subarray(start, start + wav.readUInt32LE(start - 4)),
    rate = wav.readUInt32LE(24),
    frame = wav.readUInt16LE(32),
    extra = Math.round(rate / 4) * frame
  const longer = Buffer.concat([
    pcm.subarray(pcm.length - extra),
    pcm,
    pcm.subarray(0, extra),
  ])
  const mp3 = execFileSync(
    'ffmpeg',
    // prettier-ignore
    ['-v', 'error', '-f', 's16le', '-ar', rate, '-ac', wav.readUInt16LE(22), '-i', 'pipe:0', '-b:a', '128k', '-f', 'mp3', 'pipe:1'],
    { input: longer, maxBuffer: 1e8 },
  )
  save(OUT + 'loop.mp3', mp3, 'loop length ' + pcm.length / frame / rate + ' s')
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const triangles = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + p.getIndices().getCount() / 3, 0)

async function studio() {
  const doc = await io.read('public/stage/studio.glb')
  const before = triangles(doc)
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.4, error: 0.0005 }),
    prune({ keepAttributes: true }),
    quantize({
      quantizePosition: 16,
      quantizeNormal: 10,
      quantizeTexcoord: 16,
    }),
  )
  save(
    OUT + 'studio.bin',
    gzipSync(await io.writeBinary(doc), { level: 9 }),
    `${before} to ${triangles(doc)} triangles`,
  )
}

// One costume: small pictures, at most 16,000 triangles, shorter numbers. The
// tangents go too: Three.js derives them, and every body then shares a shader.
async function costume(bytes) {
  const doc = await io.readBinary(new Uint8Array(bytes)),
    root = doc.getRoot(),
    before = triangles(doc)
  for (const mesh of root.listMeshes())
    for (const p of mesh.listPrimitives()) p.setAttribute('TANGENT', null)
  const small = (slots, size, quality) =>
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      slots,
      resize: [size, size],
      quality,
      effort: 100,
    })
  await doc.transform(
    dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.TEXTURE] }),
    weld(),
    ...(before > 16000
      ? [
          simplify({
            simplifier: MeshoptSimplifier,
            ratio: 16000 / before,
            error: 0.004,
          }),
        ]
      : []),
    resample({ tolerance: 1e-4 }),
    small(/baseColorTexture/, 1024, 84),
    small(/normalTexture/, 1024, 84),
    small(/metallicRoughnessTexture/, 512, 80),
    small(/emissiveTexture/, 512, 84),
    prune({ keepAttributes: true }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeWeight: 8 }),
  )
  // Rotations fit sixteen bits.
  for (const clip of root.listAnimations())
    for (const channel of clip.listChannels()) {
      const values = channel.getSampler().getOutput()
      if (
        channel.getTargetPath() !== 'rotation' ||
        !(values.getArray() instanceof Float32Array)
      )
        continue
      values
        .setArray(
          Int16Array.from(values.getArray(), (v) =>
            Math.round(Math.max(-1, Math.min(1, v)) * 32767),
          ),
        )
        .setNormalized(true)
    }
  const glb = Buffer.from(await io.writeBinary(doc))
  return [
    glb,
    `${before} to ${triangles(doc)} triangles, ${kb(bytes.length)} to ${kb(glb.length)}`,
  ]
}

async function cast() {
  if (!existsSync(SHOW + 'act1.bin'))
    return console.log('No performance packs in public/show, so no light ones.')
  mkdirSync(SHOW + 'phone', { recursive: true })
  for (let act = 1; act < 7; act++) {
    const data = gunzipSync(readFileSync(SHOW + 'act' + act + '.bin')),
      offset = data.indexOf(10) + 1,
      info = JSON.parse(data.subarray(0, offset)),
      parts = {},
      notes = []
    for (const [id, [start, count]] of Object.entries(info)) {
      parts[id] = data.subarray(offset + start, offset + start + count)
      if (parts[id].toString('latin1', 0, 4) !== 'glTF') continue
      const [glb, note] = await costume(parts[id])
      parts[id] = glb
      notes.push(id + ': ' + note)
    }
    const table = {}
    let at = 0
    for (const [id, part] of Object.entries(parts)) {
      table[id] = [at, part.length]
      at += part.length
    }
    save(
      SHOW + 'phone/act' + act + '.bin',
      gzipSync(
        Buffer.concat([
          Buffer.from(JSON.stringify(table) + '\n'),
          ...Object.values(parts),
        ]),
        { level: 9 },
      ),
      notes.join('; '),
    )
  }
}

await MeshoptSimplifier.ready
const only = process.argv.slice(2),
  jobs = { photographs, sheets, room, loop, studio, cast }
for (const [name, job] of Object.entries(jobs))
  if (!only.length || only.includes(name)) await job()
console.log(
  'full marble for comparison:',
  kb(statSync('public/deck/Diffuse.jpg').size),
)
