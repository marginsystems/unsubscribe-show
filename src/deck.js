import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { phone, picture } from './phone.js'
const PI = Math.PI,
  TAU = 2 * PI
function mesh(group, geometry, material, height = 0) {
  const obj = new T.Mesh(geometry, material)
  obj.position.y = height
  group.add(obj)
  return obj
}
const marble = ['floor', 'floor-normal', 'floor-arm']
export const lightFiles = marble.map((name) => 'phone/' + name + '.webp')
export async function floor(scene, view, stage) {
  const loader = new T.TextureLoader()
  const [map, normalMap, arm] = await Promise.all(
    phone
      ? marble.map((name) => picture(name, { flip: true }))
      : ['Diffuse', 'nor_gl', 'arm'].map((id) =>
          loader.loadAsync('./deck/' + id + '.jpg'),
        ),
  )
  map.colorSpace = T.SRGBColorSpace
  for (const t of [map, normalMap, arm]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(16 / 1.5, 16 / 1.5)
    t.anisotropy = Math.min(
      phone ? 8 : 16,
      view.renderer.capabilities.getMaxAnisotropy(),
    )
  }
  const m = new T.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new T.Vector2(0.12, 0.12),
    color: 0x46434b,
    metalness: 0.16,
    roughness: 0.42,
    roughnessMap: arm,
    aoMap: arm,
    aoMapIntensity: 0.3,
  })
  const resolution = { value: new T.Vector2() },
    bake = { value: stage.grid.range },
    shine = { value: 1 }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      venue: { value: view.reflection.texture },
      canvasSize: resolution,
      lightSheet: { value: stage.light },
      bounds: { value: new T.Vector4(...stage.grid.atlas) },
      energy: bake,
      shine,
    })
    s.fragmentShader =
      'uniform sampler2D venue,lightSheet; uniform vec4 bounds; uniform vec2 canvasSize; uniform float energy,shine;\n' +
      s.fragmentShader
        .replace(
          '#include <lights_fragment_end>',
          `
    #include <lights_fragment_end>
    vec3 worldPt=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec2 uvSheet=(worldPt.xz-bounds.xy)*vec2(1.,-1.)/bounds.zw+.5;
    vec3 baked=texture2D(lightSheet,clamp(uvSheet,0.,1.)).rgb*energy;
    reflectedLight.indirectDiffuse=material.diffuseColor*baked*RECIPROCAL_PI;
    reflectedLight.indirectSpecular*=.14;
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
     vec2 coord=gl_FragCoord.xy/canvasSize;
     vec2 shift=(normal*mat3(viewMatrix)).xz*vec2(.047,-.022);
     vec2 reflUV=vec2(coord.x,1.-coord.y)+shift;
     vec2 stepUV=vec2(.46,.85+roughnessFactor*5.)/canvasSize;
     vec3 ref=texture2D(venue,reflUV).rgb*.48;
     ref+=.13*(texture2D(venue,reflUV+stepUV).rgb+texture2D(venue,reflUV-stepUV).rgb+
       texture2D(venue,reflUV+stepUV*vec2(-1.,1.)).rgb+texture2D(venue,reflUV+stepUV*vec2(1.,-1.)).rgb);
     float F=pow(1.-clamp(normalize(cameraPosition-worldPt).y,0.,1.),4.);
     float reflectionWeight=clamp((.175+.63*F)*(1.1-.9*roughnessFactor),.04,.92)*shine;
     outgoingLight=mix(outgoingLight,ref*vec3(.93,.94,.99),reflectionWeight);
     #include <opaque_fragment>`,
        )
  }
  const ground = mesh(scene, new T.PlaneGeometry(16, 16), m)
  ground.rotation.x = -PI / 2
  ground.receiveShadow = true
  return {
    ground,
    bake,
    shine,
    update() {
      // The mirror covers the same view, also when it holds fewer pixels.
      resolution.value.set(view.target.width, view.target.height)
    },
  }
}
function softTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [p, a] of [
    [0, 0.97],
    [0.2, 0.8],
    [0.65, 0.21],
    [1, 0],
  ])
    g.addColorStop(p, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return new T.CanvasTexture(c)
}
const halo = softTexture()
const around = phone ? 72 : 128
function ring(radius, tube, y) {
  return new T.TorusGeometry(radius, tube, phone ? 6 : 10, around)
    .rotateX(PI / 2)
    .translate(0, y, 0)
}
function disc(radius, height, y) {
  return new T.CylinderGeometry(radius, radius, height, around).translate(
    0,
    y,
    0,
  )
}
export function podium(scene) {
  const root = new T.Group(),
    solids = new T.Group(),
    stand = new T.Group()
  scene.add(root)
  root.add(solids, stand)
  const black = new T.MeshStandardMaterial({
    color: 0x28202b,
    roughness: 0.26,
    metalness: 0.53,
  })
  const gold = new T.MeshStandardMaterial({
    color: 0xf2b85c,
    roughness: 0.21,
    metalness: 0.82,
  })
  const rim = new T.MeshBasicMaterial({ color: 0xffc972 })
  mesh(
    solids,
    mergeGeometries([disc(0.874, 0.066, 0.037), disc(0.835, 0.021, 0.078)]),
    black,
  )
  mesh(
    solids,
    mergeGeometries([
      ring(0.867, 0.018, 0.018),
      ring(0.87, 0.018, 0.069),
      ring(0.817, 0.012, 0.088),
      ring(0.71, 0.005, 0.089),
      ring(0.678, 0.003, 0.089),
    ]),
    gold,
  )
  const balls = []
  for (let i = 0; i < 52; i++) {
    const t = (TAU * i) / 52
    balls.push(
      new T.SphereGeometry(0.013, phone ? 5 : 8, phone ? 4 : 6).translate(
        Math.sin(t) * 0.75,
        0.09,
        Math.cos(t) * 0.75,
      ),
    )
  }
  mesh(
    root,
    mergeGeometries([
      ...balls,
      ring(0.875, 0.012, 0.045),
      ring(0.785, 0.011, 0.086),
    ]),
    rim,
  )
  const shadowTex = new T.MeshBasicMaterial({
    map: halo,
    color: 0x000000,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  })
  const feet = mesh(
    root,
    new T.PlaneGeometry(1.16, 0.85).rotateX(-PI / 2),
    shadowTex,
    0.091,
  )
  const glowMat = new T.MeshBasicMaterial({
    map: halo,
    color: 0xffab35,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.22,
  })
  mesh(root, new T.PlaneGeometry(3.15, 3.15).rotateX(-PI / 2), glowMat, 0.008)
  const lamp = new T.PointLight(0xffc163, 1, 1.8, 2)
  lamp.position.set(0, 0.19, 0.64)
  root.add(lamp)
  const bounce = new T.PointLight(0xffc163, 1, 1.4, 2)
  bounce.position.set(0, 0.29, -0.5)
  // Every light lengthens every shader. The lamp alone carries a small screen.
  if (!phone) root.add(bounce)
  stand.position.y = 0.089
  let legs = []
  const p = new T.Vector3(),
    c = new T.Color()
  return {
    root,
    stand,
    solids,
    lamp,
    bounce,
    dancer(child) {
      legs = []
      stand.clear()
      stand.add(child)
      child.traverse((o) => {
        if (o.isBone && /(Left|Right)Foot$/i.test(o.name)) legs.push(o)
      })
    },
    light(color, power) {
      c.set(color)
      rim.color.copy(c).multiplyScalar(0.65 + power * 2.3)
      lamp.color.copy(c)
      lamp.intensity = 0.54 * power
      bounce.color.copy(c).multiply(new T.Color(0.93, 0.82, 0.78))
      bounce.intensity = 0.17 * power
      glowMat.color.copy(c)
      glowMat.opacity = 0.14 * power
      if (legs.length) {
        const sum = new T.Vector3()
        let weight = 0
        for (const foot of legs) {
          root.worldToLocal(foot.getWorldPosition(p))
          const w = 1 / (0.08 + Math.max(0, p.y - 0.089))
          weight += w
          sum.addScaledVector(p, w)
        }
        feet.position.x = T.MathUtils.clamp(sum.x / weight, -0.23, 0.23)
        feet.position.z = T.MathUtils.clamp(sum.z / weight, -0.28, 0.28)
      }
    },
  }
}
export function confetti(scene) {
  const N = 330
  const bits = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      metalness: 0.54,
      roughness: 0.28,
    }),
    N,
  )
  bits.frustumCulled = false
  bits.visible = false
  scene.add(bits)
  const particles = [],
    dot = new T.Object3D()
  for (let i = 0; i < N; i++) {
    bits.setColorAt(
      i,
      new T.Color(
        [0xffcd45, 0xff9826, 0x39d9ce, 0xff334c, 0xfff6ca][i % 5],
      ).multiplyScalar(1.45),
    )
    particles.push({
      a: Math.random(),
      b: Math.random(),
      c: Math.random(),
      d: Math.random(),
      dir: i % 2 ? 1 : -1,
    })
  }
  let age = 10,
    amount = N
  return {
    bits,
    fire(big) {
      age = 0
      amount = big ? N : 100
      bits.count = amount
    },
    update(dt) {
      age += dt
      bits.visible = age < 4.2
      if (!bits.visible) return
      for (let i = 0; i < amount; i++) {
        const { a, b, c, d, dir } = particles[i],
          u = Math.max(0, age - 0.22 * b),
          h = 1 - Math.exp(-1.56 * u)
        const y = Math.max(0.015, (4.2 + 4 * a) * h - 2.24 * u)
        dot.position.set(
          dir * (3.8 - h * (1 + c * 6)) + 0.12 * Math.sin(13 * u + a * 5),
          y,
          b * 3.9 - 1.66,
        )
        dot.rotation.set(
          y > 0.02 ? a + u * 9 : PI / 2,
          y > 0.02 ? d * 17 * u : 0,
          4 * c + 5 * u,
        )
        dot.scale
          .set(0.028, 0.042 + a * 0.062, 1)
          .multiplyScalar(1 - easeOut(age))
        dot.updateMatrix()
        bits.setMatrixAt(i, dot.matrix)
      }
      bits.instanceMatrix.needsUpdate = true
    },
  }
}
const easeOut = (t) => T.MathUtils.smoothstep(t, 3, 4.15)
export function theatreDust(scene) {
  const xyz = []
  for (let i = 0; i < 410; i++)
    xyz.push(
      Math.random() * 10 - 5,
      Math.random() * 5 - 0.2,
      Math.random() * 4.4 - 3.2,
    )
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  const obj = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.021,
      color: 0xffcf91,
      map: halo,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.63,
      depthWrite: false,
    }),
  )
  scene.add(obj)
  function drift(t) {
    obj.position.y = 0.15 * Math.sin(0.37 * t)
    obj.rotation.y = 0.053 * Math.sin(0.42 * t)
  }
  drift.points = obj
  return drift
}
