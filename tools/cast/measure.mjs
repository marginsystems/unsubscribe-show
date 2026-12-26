/** Measure the actual skinned geometry at each authored animation frame. */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { AnimationMixer, LoopOnce, Matrix4, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

for (const dir of process.argv.slice(2)) {
  const data = await readFile(join(dir, 'rig.glb'))
  const {
    scene,
    animations: [clip],
  } = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    '',
  )
  const mixer = new AnimationMixer(scene)
  const dance = mixer.clipAction(clip).setLoop(LoopOnce, 1)
  dance.clampWhenFinished = true
  dance.play()
  const meshes = []
  scene.traverse((child) => {
    if (!child.isSkinnedMesh) return
    for (const [name, attr] of Object.entries(child.geometry.attributes)) {
      if (attr.array.some((v) => !Number.isFinite(v)))
        throw Error('Nonfinite ' + name)
    }
    const { position, skinIndex, skinWeight } = child.geometry.attributes
    const mats = child.skeleton.bones.map(() => new Matrix4())
    const pose = new Vector3()
    meshes.push(function getBounds(box) {
      const skeleton = child.skeleton
      for (let i = 0; i < mats.length; i++) {
        mats[i]
          .multiplyMatrices(
            skeleton.bones[i].matrixWorld,
            skeleton.boneInverses[i],
          )
          .multiply(child.bindMatrix)
      }
      for (let i = 0; i < position.count; i++) {
        let x = 0,
          y = 0,
          z = 0
        for (let j = i * 4; j < i * 4 + 4; j++) {
          const w = skinWeight.array[j]
          if (w === 0) break
          pose
            .fromBufferAttribute(position, i)
            .applyMatrix4(mats[skinIndex.array[j]])
          x += pose.x * w
          y += pose.y * w
          z += pose.z * w
        }
        box[0] = Math.min(box[0], x)
        box[1] = Math.max(box[1], x)
        box[2] = Math.min(box[2], y)
        box[3] = Math.max(box[3], y)
        box[4] = Math.min(box[4], z)
        box[5] = Math.max(box[5], z)
      }
    })
  })
  const frames = [],
    hips = scene.getObjectByName('mixamorigHips')
  const bones = [
    'Hips',
    'Head',
    'LeftFoot',
    'RightFoot',
    'LeftToeBase',
    'RightToeBase',
  ].map((n) => scene.getObjectByName('mixamorig' + n))
  const v = new Vector3()
  for (let i = 0; i <= Math.round(clip.duration * 30); i++) {
    mixer.update(i === 0 ? 0 : 1 / 30)
    scene.updateMatrixWorld(true)
    const box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
    for (const measure of meshes) measure(box)
    frames.push({
      box,
      bones: bones.map((b) => b?.getWorldPosition(v).toArray()),
    })
  }
  const inv = hips.parent.matrixWorld.clone().invert().elements
  const extrema = frames[0].box.map((_, i) =>
    (i % 2 === 0 ? Math.min : Math.max)(...frames.map((f) => f.box[i])),
  )
  console.log(
    dir,
    clip.name,
    clip.duration,
    extrema,
    frames[0],
    frames[frames.length - 1],
  )
  await writeFile(join(dir, 'bounds.json'), JSON.stringify({ frames, inv }))
}
