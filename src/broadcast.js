import * as T from 'three'
import { optics } from './kit/optics'
import { loadStage, lightFiles as setFiles } from './stage'
import {
  floor,
  podium,
  confetti,
  theatreDust,
  lightFiles as deckFiles,
} from './deck'
import { performer, file } from './season'
import { clamp, xAt, ease } from './show'
import { phone, pause, progress } from './phone'
// What a touch device needs before its first picture.
export const openingFiles = [
  ...setFiles,
  ...deckFiles,
  ...(__BROADCAST__ ? ['act6', 'act1', 'act3'].map(file) : []),
]
const lerp = T.MathUtils.lerp
const gold = 0xffb53a,
  green = 0x22ffc0,
  red = 0xfb2427
const sine = Math.sin
function resume() {
  const c = document.createElement('canvas'),
    size = phone ? 0.5 : 1
  c.width = 1536 * size
  c.height = 2048 * size
  const g = c.getContext('2d')
  g.scale(size, size)
  g.fillStyle = '#fff6d8'
  g.fillRect(0, 0, 1536, 2048)
  function words(text, y, size, color = '#241b2b') {
    g.fillStyle = color
    g.font = '800 ' + size + 'px Barlow'
    g.fillText(text, 115, y)
  }
  words('MY RÉSUMÉ', 279, 215)
  words('FINAL_final_USE_THIS_ONE.pdf', 389, 74, '#b62026')
  g.fillStyle = '#241b2b'
  g.fillRect(115, 489, 1290, 14)
  words('OBJECTIVE', 675, 91)
  words('Get a job with a chair.', 795, 72)
  words('TECHNICAL SKILLS', 1025, 91)
  words('HTML, Excel, rotating PDFs', 1145, 72)
  words('REFERENCES', 1375, 91)
  words('Available on MSN Messenger.', 1495, 72)
  g.fillStyle = '#241b2b'
  g.fillRect(115, 1725, 1290, 14)
  words('PAGE 1 OF 1', 1900, 69, '#b62026')
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 16
  const geo = new T.PlaneGeometry(1.56, 2.08, 46, 32)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++)
    pos.setZ(i, 0.09 * pos.getX(i) ** 2 - 0.027 * pos.getY(i) ** 2)
  geo.computeVertexNormals()
  return new T.Mesh(geo, new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
}
export async function broadcast(canvas, notify) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.055, 36)
  const view = optics(canvas, scene, camera, phone ? { pixels: 1.4e6 } : {})
  view.renderer.debug.onShaderError = (gl, program, vs, fs) => {
    throw Error(
      [
        gl.getProgramInfoLog(program),
        gl.getShaderInfoLog(vs),
        gl.getShaderInfoLog(fs),
      ].join(' '),
    )
  }
  const stage = await loadStage(scene, view.renderer)
  notify('Polishing the stage')
  progress('parts', 0.4)
  const deck = await floor(scene, view, stage)
  const discs = [0, 1, 2].map(() => podium(scene))
  for (const d of discs) stage.addActor(d.solids)
  const paper = resume()
  paper.visible = false
  scene.add(paper)
  const party = confetti(scene),
    dust = theatreDust(scene)
  if (phone) {
    // The marble does not show the dust, so its pass skips it.
    camera.layers.enable(1)
    dust.points.layers.set(1)
  }
  stage.addActor(party.bits)
  let cast = [],
    serial = 0,
    rehearsal = Promise.resolve(),
    rehearsed = false,
    ready = false,
    assigned = '',
    clock = 0
  async function dress(ids) {
    const list = ids.join('/')
    // Returning to the current cast must also cancel pending replacements.
    const key = ++serial
    hold.phase = ''
    if (assigned === list && cast.length) {
      // Asked for again before its rehearsal was over: finish that one first.
      if (phone && !ready) await backstage(key)
      return
    }
    // On a phone the old costumes leave before the new ones enter.
    if (phone) release()
    const results = await Promise.allSettled(ids.map((id) => performer(id)))
    const failed = results.find((r) => r.status === 'rejected')
    if (failed || key !== serial) {
      results.forEach((r) => r.value?.dispose())
      if (failed) throw failed.reason
      return
    }
    release()
    cast = results.map((r) => r.value)
    assigned = list
    cast.forEach((a, i) => {
      discs[i].dancer(a.root)
      a.detach = stage.addActor(a.root)
      a.cue(ids[i] === 'boss' ? 0.43 : ids[i] === 'clown' ? 0.17 : 0.36, 0)
    })
    if (phone) {
      progress('parts', 1)
      await backstage(key)
    }
  }
  // One rehearsal at a time: it hides the whole set for a moment.
  function backstage(key) {
    const next = () => rehearse(key)
    return (rehearsal = rehearsal.then(next, next))
  }
  function release() {
    cast.forEach((a) => {
      a.detach()
      a.dispose()
    })
    cast = []
    assigned = ''
    ready = false
  }
  // Shaders and pictures reach the graphics card one costume or set piece at a
  // time, behind the loading bar or the closed curtain, so that no frame on the
  // air has to wait for them.
  async function rehearse(key) {
    if (key !== serial || ready) return
    const { renderer } = view,
      all = [],
      parts = new Map()
    scene.traverse((o) => {
      if (o.isMesh || o.isPoints) all.push(o)
    })
    for (const o of all) {
      const known = rehearsed && !cast.some((a) => a.owns(o))
      if (!known) parts.set(o.material, parts.get(o.material) ?? o)
    }
    let built = 0,
      drawn = 0
    const shaders = []
    for (const o of parts.values()) {
      renderer.setRenderTarget(view.target)
      shaders.push(
        renderer
          .compileAsync(o, camera, scene)
          .then(() => progress('shaders', ++built / parts.size)),
      )
      renderer.setRenderTarget(null)
      await pause()
    }
    await Promise.all(shaders)
    if (key !== serial) return
    place({ phase: 'menu', elapsed: 0 }, 0)
    hold.phase = ''
    const before = all.map((o) => [o, o.visible, o.frustumCulled])
    for (const o of all) o.visible = o.frustumCulled = false
    view.peep(true)
    try {
      for (const o of parts.values()) {
        if (key !== serial) break
        o.visible = true
        draw(7)
        o.visible = false
        progress('frames', ++drawn / (parts.size + 1))
        await pause()
      }
    } finally {
      view.peep(false)
      for (const [o, visible, culled] of before) {
        o.visible = visible
        o.frustumCulled = culled
      }
    }
    if (key !== serial) return
    draw(7)
    rehearsed = ready = true
    progress('frames', 1)
  }
  function showtime() {
    return dress(['clown', 'boss', 'mutant'])
  }
  function dancers(id) {
    return dress([id, id, id])
  }
  function size() {
    view.resize()
  }
  const lanes = [],
    goal = new T.Color(),
    p = new T.Vector3(),
    temp = new T.Vector3()
  const debug = { glow: 1, motion: true }
  // A touch screen shows no hard cuts. Whatever jumps between two phases, the
  // camera or a platform, starts from where it was and settles like a spring.
  const hold = { phase: '', age: 0, gap: null, last: null }
  function glide(now, phase, dt) {
    if (hold.phase !== phase) {
      hold.gap = hold.phase && now.map((v, i) => hold.last[i] - v)
      hold.age = 0
      hold.phase = phase
    }
    if (hold.gap) {
      hold.age += dt
      const left = (1 + 9 * hold.age) * Math.exp(-9 * hold.age)
      now = now.map((v, i) => v + hold.gap[i] * left)
      if (left < 0.0005) hold.gap = null
    }
    hold.last = now
    return now
  }
  const tints = discs.map(() => ({ color: new T.Color(gold), power: 0.54 }))
  function draw(dist) {
    stage.update(clock)
    deck.update()
    view.draw(deck.ground, dist)
  }
  function compose(s, dt) {
    if (phone && !cast.length) return lanes
    const dist = place(s, dt)
    dust(clock)
    party.update(dt)
    draw(dist)
    return lanes
  }
  function place(s, dt) {
    const { phase, elapsed, path, selected = -1, hover = -1 } = s
    const menu = phase === 'menu',
      intro = phase === 'intro',
      lineup = phase === 'mark' || phase === 'rules',
      shuffle = phase === 'shuffle',
      pick = phase === 'pick',
      reveal = phase === 'result',
      end = phase === 'outro' || phase === 'receipt' || phase === 'over'
    const progress = shuffle ? (s.slow ? 0.36 : 1) : 1
    clock += dt * progress
    const wide = camera.aspect
    // Keep all three lanes framed as the camera cranes up during a shuffle.
    const zoom = reveal ? ease(clamp((elapsed - 0.94) * 1.55)) : 0
    const high = shuffle
      ? ease(clamp(elapsed * 2.6))
      : pick
        ? 1 - ease(clamp(elapsed * 2.8))
        : 0
    const push = intro ? ease(clamp((elapsed - 3.65) / 2.9)) : 0
    const cx = menu
      ? 0.18 * sine(clock * 0.47)
      : intro
        ? 0.42 * sine(elapsed)
        : 0
    const cy = menu ? 1.48 : 1.64
    const hero = selected === -1 ? 0 : xAt(selected)
    const focusX = hero * zoom
    const dist = lerp(menu ? 7.27 : 7.18, 3.69, zoom) - push * 2.9
    const target = menu ? 1.13 : 1.03
    let shot = [
      cx + focusX * 0.93,
      cy + high * 1.68 - zoom * 0.32 + push * 0.05,
      dist,
      focusX,
      lerp(target, 1.12, zoom) + high * 0.045,
      Math.max(menu ? 0.326 : 0.293, (menu ? 0.551 : 0.565) / wide),
    ]
    // Behind the survey the dancers keep the places they were picked in.
    const stay =
      phone && ['survey', 'reply', 'draw', 'review'].includes(phase) && path
    const marks = discs.map((_, i) => {
      const lane = path?.lanes[i] ?? i
      const { x, z } = shuffle
        ? s.sample.positions[i]
        : pick || reveal || end || stay
          ? { x: xAt(lane), z: 0 }
          : menu || intro
            ? { x: (i - 1) * 2.03, z: i === 1 ? 0.42 : -0.25 }
            : { x: xAt(i), z: 0 }
      const turn =
        cast[i].root.name !== 'boss'
          ? 0
          : phase === 'mark'
            ? 2.6 * ease(clamp((elapsed - 0.84) * 1.24))
            : shuffle
              ? 2.6 * (1 - ease(clamp(elapsed * 1.9)))
              : 0
      return [x, z, -x * (menu ? 0.15 : 0.052) + turn]
    })
    const settle = !hold.phase
    if (phone) {
      const now = glide([...shot, ...marks.flat()], phase, dt)
      shot = now.slice(0, 6)
      marks.forEach((m, i) => m.splice(0, 3, ...now.slice(6 + 3 * i)))
    }
    camera.position.set(shot[0], shot[1], shot[2])
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(shot[5]))
    camera.lookAt(shot[3], shot[4], 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    for (let i = 0; i < discs.length; i++) {
      const d = discs[i],
        actor = cast[i],
        lane = path?.lanes[i] ?? i
      const [x, z, turn] = marks[i]
      d.root.position.set(x, 0, z)
      const chosen = lane === selected
      d.stand.rotation.y = turn
      if (debug.motion) actor.update(dt * progress * (pick ? 0.27 : 1))
      let color = gold,
        power = 0.54
      if (lineup && i === path.mark) {
        color = green
        power = 1.48 + 0.29 * sine(clock * 7)
      }
      if (pick && lane === hover) {
        color = 0xffde62
        power = 1.9
      }
      if (reveal || end) {
        if (i === path.mark) {
          color = green
          power = 1.8
        } else if (chosen) {
          color = red
          power = 1.8
        } else power = 0.18
      }
      if (shuffle && s.slow) {
        color = 0x5cd9ff
        power = 1.2
      }
      if (phone) {
        const tint = tints[i],
          near = settle ? 1 : 1 - Math.exp(-14 * dt)
        color = tint.color.lerp(goal.set(color), near)
        power = tint.power += (power - tint.power) * near
      }
      d.light(color, power * debug.glow)
    }
    const gone = paper.visible
    paper.visible = intro && elapsed < 4.5
    if (phone && gone && !paper.visible) paper.material.map.dispose()
    if (paper.visible) {
      const u = ease(clamp((elapsed - 0.1) / 0.58)),
        v = ease(clamp((elapsed - 2.3) / 0.82)),
        out = ease(clamp((elapsed - 3.66) / 0.73))
      paper.position.set(
        0,
        1.48 + (1 - u) * 3.7 - out * 3.6,
        2.52 + 0.19 * sine(elapsed),
      )
      paper.rotation.set(
        -0.04,
        0.13 * sine(elapsed * 2.1),
        Math.PI * 0.49 * (1 - v) + 0.067 * sine(elapsed * 3) - out * 0.4,
      )
      paper.scale.setScalar(Math.min(0.91, wide * 1.1))
    }
    for (let i = 0; i < 3; i++) {
      p.set(xAt(i), 0.07, 0.67).project(camera)
      temp.set(xAt(i), 2.02, 0).project(camera)
      const width = Math.min(
        0.315,
        0.986 / (wide * Math.tan((camera.fov * Math.PI) / 360) * dist),
      )
      lanes[i] = {
        left: 50 + 50 * p.x,
        top: 50 - 50 * temp.y,
        bottom: 50 - 50 * p.y,
        width: 100 * width,
      }
    }
    return dist
  }
  function stats() {
    const gl = view.renderer.getContext()
    function inspect(target) {
      view.renderer.setRenderTarget(target)
      const report = {
        size: [target.width, target.height],
        samples: gl.getParameter(gl.SAMPLES),
        complete:
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE,
      }
      view.renderer.setRenderTarget(null)
      return report
    }
    return {
      main: inspect(view.target),
      mirror: inspect(view.reflection),
      shadow: stage.key.shadow.mapSize.toArray(),
      anisotropy: view.renderer.capabilities.getMaxAnisotropy(),
      cast: assigned,
      grid: stage.grid,
      gl: gl.getError(),
      memory: view.renderer.info.memory,
    }
  }
  function lighting(
    probes = true,
    atlas = true,
    shadow = true,
    glow = 1,
    mirror = true,
  ) {
    stage.probeGain.value = +probes
    stage.velourScale.value = +atlas * stage.grid.velourRange * 0.74
    stage.key.shadow.intensity = +shadow
    deck.bake.value = +atlas * stage.grid.range
    deck.shine.value = +mirror
    debug.glow = glow
  }
  return {
    compose,
    size,
    showtime,
    dancers,
    lighter: view.lighter,
    stats,
    lighting,
    debug,
    party,
  }
}
