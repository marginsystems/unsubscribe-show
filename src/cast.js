import { AnimationMixer, Group, LoopRepeat } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { motionBlend } from './motion/motion-blend.js'
import { phone, pocket } from './phone.js'

export const DANCERS = Object.freeze([
  'boss',
  'clown',
  'granny',
  'mutant',
  'swat',
  'alien',
  'guard',
  'demon',
])

// The game's pack reader owns the licensed bytes. Each parsed costume stays
// alive until the last performer wearing it leaves the stage.
const libraries = new WeakMap()

async function decode(readBytes, id) {
  const bytes = await readBytes(id)
  const data = ArrayBuffer.isView(bytes)
    ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    : bytes
  if (!(data instanceof ArrayBuffer))
    throw new TypeError('Missing performance: ' + id)
  const loader = new GLTFLoader()
  if (phone) loader.register(pocket)
  const { scene, animations } = await loader.parseAsync(data, '')
  const [clip] = animations
  if (!clip || clip.duration <= 0) throw new Error('Empty performance: ' + id)
  const assets = new Set()
  scene.traverse((node) => {
    if (!node.isMesh) return
    node.frustumCulled = false
    node.castShadow = node.receiveShadow = true
    assets.add(node.geometry)
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material]
    for (const material of materials) {
      assets.add(material)
      for (const tex of Object.values(material)) {
        if (!tex?.isTexture) continue
        tex.anisotropy = phone ? 4 : 16
        assets.add(tex)
        if (tex.source?.data?.close) assets.add(tex.source.data)
      }
    }
  })
  return { scene, clip, assets }
}

export async function loadDancer(id, readBytes) {
  if (!DANCERS.includes(id)) throw new RangeError('Unknown performer: ' + id)
  let bank = libraries.get(readBytes)
  if (!bank) libraries.set(readBytes, (bank = new Map()))
  let entry = bank.get(id)
  if (!entry) {
    entry = { refs: 0, pending: decode(readBytes, id) }
    bank.set(id, entry)
  }
  entry.refs++
  let source
  try {
    source = await entry.pending
  } catch (error) {
    if (--entry.refs === 0) bank.delete(id)
    throw error
  }
  const root = new Group()
  root.name = id
  const body = clone(source.scene)
  root.add(body)
  const mixer = new AnimationMixer(body)
  const action = mixer
    .clipAction(source.clip)
    .setLoop(LoopRepeat, Infinity)
    .play()
  const blend = motionBlend(action)
  mixer.update(0)
  let live = true
  return {
    root,
    owns: (part) => body.getObjectById(part.id) !== undefined,
    duration: source.clip.duration,
    // Use direct phase resets off-camera or a short held-pose blend during a reveal.
    cue(phase = 0, fade = 0.14) {
      if (!live) return
      blend.enter(action, Math.max(0, fade), true)
      action.reset().play()
      action.time = (((phase % 1) + 1) % 1) * source.clip.duration
      mixer.update(0)
    },
    update(dt) {
      if (!live) return
      blend.advance(dt)
      mixer.update(dt)
    },
    dispose() {
      if (!live) return
      live = false
      root.removeFromParent()
      mixer.stopAllAction()
      mixer.uncacheRoot(body)
      const skeletons = new Set()
      body.traverse((node) => {
        if (node.skeleton) skeletons.add(node.skeleton)
      })
      for (const skeleton of skeletons) skeleton.dispose()
      if (--entry.refs !== 0) return
      bank.delete(id)
      for (const resource of source.assets) {
        if (resource.dispose) resource.dispose()
        else resource.close()
      }
    },
  }
}
