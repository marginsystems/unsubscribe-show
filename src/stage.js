import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { createProbes, lightActors } from './kit/probes.js'
import { phone, bytes, json, gunzip, picture } from './phone.js'

const asset = (name) => './stage/' + name

async function read(name, type = 'json') {
  const response = await fetch(asset(name))
  if (!response.ok) throw new Error('Missing set piece ' + name)
  return response[type]()
}

// The lens glow follows the physical bulb in either camera. Expand each
// billboard in view space so radius is in metres rather than device pixels.
function halation(points) {
  const verts = [],
    corners = [],
    indices = []
  for (const [x, y, z, size] of points) {
    const start = verts.length / 3
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      verts.push(x, y, z)
      corners.push(a, b, size)
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('corner', new T.Float32BufferAttribute(corners, 3))
  geo.setIndex(indices)
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      attribute vec3 corner;
      varying vec3 vCorner;
      void main() {
        vCorner = corner;
        vec4 p = modelViewMatrix * vec4(position,1.);
        p.xy += corner.xy * corner.z * .56;
        p.z += .075;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 vCorner;
      void main() {
        float r2=dot(vCorner.xy,vCorner.xy);
        float halo = max(0., 1.-r2);
        float glow=halo*halo/(1.+46.*r2);
        gl_FragColor=vec4(vec3(1.,.425,.11)*glow*(.5+.27*vCorner.z),1.);
      }`,
  })
  const layer = new T.Mesh(geo, material)
  layer.renderOrder = 1
  return layer
}

// Film velvet is applied at its physical weave scale. This UV is the GLB's
// non-overlapping bake projection, independently repeated for the fibres.
function drape(material, atlas, scale, [map, normalMap, arm], anisotropy) {
  for (const texture of [map, normalMap, arm]) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    // The pleats use more cloth than the opening's projected width.
    texture.repeat.set(15.86347 / 0.284228, 5.2 / 0.2735)
    texture.flipY = false
    texture.anisotropy = anisotropy
  }
  map.colorSpace = T.SRGBColorSpace
  atlas.flipY = false
  atlas.anisotropy = anisotropy
  material.color.setRGB(1, 0.92, 0.95)
  material.map = map
  material.normalMap = normalMap
  material.normalScale.set(0.39, 0.39)
  material.roughnessMap = material.aoMap = arm
  material.aoMapIntensity = 0.38
  material.roughness = 1.05
  material.side = T.FrontSide
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      velourAtlas: { value: atlas },
      velourScale: scale,
    })
    s.vertexShader =
      'varying vec2 chartUV;\n' +
      s.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n chartUV=uv;',
      )
    s.fragmentShader =
      'varying vec2 chartUV; uniform sampler2D velourAtlas; uniform float velourScale;\n' +
      s.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
       #include <lights_fragment_end>
       vec3 irradianceSet=texture2D(velourAtlas,chartUV).rgb*velourScale;
       // The drape is a flag behind the actors. A short black surround keeps
       // the wings dark while the curtain pools read through the crowd.
       float gobo=1.-.48*smoothstep(.23,.41,abs(chartUV.x-.5));
       reflectedLight.indirectDiffuse=irradianceSet*material.diffuseColor*RECIPROCAL_PI*gobo;
       reflectedLight.directDiffuse*=.035;
       reflectedLight.directSpecular*=.14;
       reflectedLight.indirectSpecular*=.26;`,
      )
  }
}

function fullSet() {
  const tex = new T.TextureLoader()
  return Promise.all([
    read('grid.json'),
    read('probes.bin', 'arrayBuffer'),
    new GLTFLoader().loadAsync(asset('studio.glb')),
    read('bulbs.json'),
    tex.loadAsync(asset('light.png')),
    tex.loadAsync(asset('velour.png')),
    new HDRLoader().loadAsync(asset('studio.hdr')),
    ...['Diffuse', 'nor_gl', 'arm'].map((n) =>
      tex.loadAsync(asset('velvet/' + n + '.jpg')),
    ),
  ])
}

// The same set in the small files of tools/phone. The two baked sheets carry
// the sRGB curve there, which the graphics card undoes when it reads them.
export const lightFiles = [
  'stage/grid.json',
  'stage/probes.bin',
  'stage/bulbs.json',
  'phone/studio.bin',
  'phone/room.bin',
  ...['light', 'velour', 'velvet', 'velvet-normal', 'velvet-arm'].map(
    (name) => 'phone/' + name + '.webp',
  ),
]
function lightSet(renderer) {
  const archive = async (name) => {
    const data = await gunzip(await bytes('phone/' + name + '.bin'))
    return data.buffer
  }
  return Promise.all([
    json('stage/grid.json'),
    bytes('stage/probes.bin'),
    archive('studio').then((data) => new GLTFLoader().parseAsync(data, '')),
    json('stage/bulbs.json'),
    picture('light', { srgb: true, flip: true }),
    picture('velour', { srgb: true }),
    archive('room').then((data) => room(renderer, data)),
    picture('velvet'),
    picture('velvet-normal'),
    picture('velvet-arm'),
  ])
}

// Blur the room for reflections once, then let go of everything but the result.
function room(renderer, data) {
  const { data: texels, width, height, type } = new HDRLoader().parse(data)
  const sheet = new T.DataTexture(texels, width, height, T.RGBAFormat, type)
  sheet.colorSpace = T.LinearSRGBColorSpace
  sheet.minFilter = sheet.magFilter = T.LinearFilter
  sheet.flipY = true
  sheet.mapping = T.EquirectangularReflectionMapping
  sheet.needsUpdate = true
  const blur = new T.PMREMGenerator(renderer),
    { texture } = blur.fromEquirectangular(sheet)
  sheet.dispose()
  blur.dispose()
  return texture
}

export async function loadStage(scene, renderer) {
  const [grid, field, studio, lights, map, cloth, hdr, ...surface] =
    await (phone ? lightSet(renderer) : fullSet())
  const probes = createProbes(field, grid)
  const anisotropy = Math.min(
    phone ? 4 : 16,
    renderer.capabilities.getMaxAnisotropy(),
  )
  map.anisotropy = anisotropy
  const velourScale = { value: grid.velourRange * 0.74 }
  if (!phone) hdr.mapping = T.EquirectangularReflectionMapping
  scene.environment = hdr
  // Blender's equirectangular centre looks down Three's -Z in the master.
  scene.environmentRotation.y = Math.PI * 0.5
  scene.environmentIntensity = 1
  scene.background = new T.Color(0x090604)
  const set = studio.scene
  set.traverse((node) => {
    if (!node.isMesh) return
    const material = node.material
    if (material.name === 'Velour')
      drape(material, cloth, velourScale, surface, anisotropy)
    else material.side = T.FrontSide
  })
  set.add(halation(lights))
  scene.add(set)

  // The live key and kickers are separate from the fixed practical lights.
  const key = new T.DirectionalLight(0xffe0bf, 2.53)
  key.position.set(-3.22, 5.21, 4.08)
  key.target.position.set(0, 0.76, 0)
  key.castShadow = true
  key.shadow.mapSize.setScalar(phone ? 1024 : 4096)
  key.shadow.normalBias = 0.0036
  key.shadow.bias = -0.00008
  key.shadow.radius = 3.2
  Object.assign(key.shadow.camera, {
    left: -4.67,
    right: 4.67,
    top: 3.9,
    bottom: -3.9,
    near: 0.16,
    far: 14,
  })
  key.shadow.camera.updateProjectionMatrix()
  const rim = new T.DirectionalLight(0x8adfff, 2.16)
  rim.position.set(2.9, 3.01, -4.35)
  const fill = new T.DirectionalLight(0xe0ecff, 0.91)
  fill.position.set(3.7, 1.6, 3.97)
  scene.add(key, key.target, rim, fill)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // The same animated pose is used in the mirrored and main passes.
  key.shadow.autoUpdate = false
  key.shadow.needsUpdate = true

  // Several dancers can share one outfit. Install the probe hook once per
  // material and keep it until the last clone has left the stage.
  const users = new WeakMap()
  function addActor(root) {
    const attached = new Set()
    root.traverse((object) => {
      if (!object.isMesh) return
      for (const material of [].concat(object.material)) {
        if (!material?.isMeshStandardMaterial) continue
        object.castShadow = object.receiveShadow = true
        if (attached.has(material)) continue
        let entry = users.get(material)
        if (!entry) {
          const subset = {
            traverse(fn) {
              fn({ isMesh: true, material })
            },
          }
          entry = {
            count: 0,
            remove: lightActors(subset, probes, { studio: true }),
          }
          users.set(material, entry)
        }
        attached.add(material)
        entry.count++
      }
    })
    return () => {
      for (const material of attached) {
        const entry = users.get(material)
        if (--entry.count === 0) {
          entry.remove()
          users.delete(material)
        }
      }
      attached.clear()
    }
  }
  return {
    grid,
    light: map,
    probes,
    key,
    rim,
    fill,
    addActor,
    velourScale,
    probeGain: probes.uniforms.fieldGain,
    update() {
      key.shadow.needsUpdate = true
    },
  }
}
