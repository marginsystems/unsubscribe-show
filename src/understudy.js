// The open source edition stars dancing desktop printers.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ROUNDS } from './show'
export function understudy(id) {
  const root = new T.Group(),
    body = new T.Group(),
    owned = []
  const act = ROUNDS.findIndex((r) => r.id === id)
  const main = [0xec951b, 0xda4288, 0x6ed35b, 0x4086c5, 0xd4dcf4, 0xf5422b][act]
  root.add(body)
  function part(x, y, z, w, h, d, color, parent = body) {
    const g = new RoundedBoxGeometry(w, h, d, 3, 0.05),
      m = new T.MeshStandardMaterial({
        color,
        roughness: 0.25,
        metalness: 0.25,
      })
    const obj = new T.Mesh(g, m)
    owned.push(g, m)
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  part(0, 0, 0, 0.88, 0.68, 0.61, main)
  part(0, 0.35, -0.095, 0.74, 0.14, 0.55, 0x20222c)
  part(0, 0.58, -0.19, 0.45, 0.45, 0.02, 0xfff9e9).rotation.x = -0.2
  part(0, -0.15, 0.315, 0.6, 0.076, 0.06, 0x220d29)
  const arms = []
  for (const s of [-1, 1]) {
    part(0.175 * s, 0.1, 0.3, 0.158, 0.199, 0.09, 0xffefcd)
    part(0.175 * s, 0.1, 0.34, 0.083, 0.12, 0.04, 0x131222)
    part(0.23 * s, 0.27, 0, 0.11, 0.52, 0.12, 0x27142c, root)
    part(0.24 * s, 0.105, 0.045, 0.28, 0.18, 0.46, main, root)
    const arm = new T.Group()
    body.add(arm)
    arm.position.set(s * 0.46, 0, 0)
    part(0, -0.224, 0, 0.085, 0.48, 0.12, 0x291533, arm)
    part(0, -0.49, 0, 0.21, 0.21, 0.19, 0xfef8e1, arm)
    arms.push(arm)
  }
  let t = 0
  function update(dt) {
    t += dt * (5 + act * 0.68)
    body.rotation.set(
      0.09 * Math.cos(t * 2),
      0.54 * Math.sin(t),
      0.18 * Math.sin(t),
    )
    body.position.y = 0.88 + 0.062 * Math.sin(2 * t)
    arms.forEach(
      (o, i) =>
        (o.rotation.z = (i ? 1 : -1) * (1.24 + 1.16 * Math.sin(t + 0.8 * i))),
    )
  }
  update(0)
  return {
    root,
    owns: (part) => root.getObjectById(part.id) !== undefined,
    update,
    cue(p) {
      t = p * Math.PI * 2
      update(0)
    },
    dispose() {
      root.removeFromParent()
      owned.forEach((r) => r.dispose())
    },
  }
}
