// On a touch screen words, signs and icons never change under the eye in one
// frame: the old ones leave while the new ones settle in on a spring.
import { phone } from './phone'
const spring = CSS.supports('transition-timing-function', 'linear(0, 1)')
  ? 'linear(0, .075, .24, .429, .605, .751, .861, .937, .985, 1.013, 1.025, 1.028, 1.026, 1.021, 1.016, 1.011, 1.007, 1.004, 1.002, 1)'
  : 'cubic-bezier(.22, 1.2, .36, 1)'
if (phone) document.documentElement.style.setProperty('--spring', spring)
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// A copy that keeps the look and the place of this moment.
function copy(el, look) {
  const ghost = el.cloneNode(true)
  Object.assign(
    ghost.style,
    look.position === 'absolute'
      ? {
          inset: `${look.top} auto auto ${look.left}`,
          width: look.width,
          maxWidth: 'none',
          transform: look.transform,
          translate: look.translate,
          padding: look.padding,
          fontSize: look.fontSize,
          textAlign: look.textAlign,
        }
      : {
          position: 'absolute',
          margin: 0,
          left: el.offsetLeft + 'px',
          top: el.offsetTop + 'px',
          width: el.offsetWidth + 'px',
        },
  )
  ghost.style.pointerEvents = 'none'
  ghost.inert = true
  ghost.setAttribute('aria-hidden', 'true')
  return ghost
}
function leave(el, ghost) {
  ghost.hidden = false
  // After the original, so that a lookup by id still finds the original.
  el.after(ghost)
  ghost.animate(
    { opacity: [1, 0] },
    { duration: 170, easing: 'ease-out', fill: 'forwards' },
  ).onfinish = () => ghost.remove()
}
const shows = (look) =>
  look.visibility === 'visible' && Number(look.opacity) > 0.05

export function swap(el, change) {
  if (!phone) return change()
  const look = getComputedStyle(el),
    visible = shows(look),
    ghost = visible && copy(el, look),
    state = () => [el.innerHTML, el.dataset.type, el.className].join(),
    before = state()
  change()
  if (!visible || before === state()) return
  leave(el, ghost)
  el.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' })
  if (!calm.matches)
    el.animate(
      { translate: ['0 9px', '0 0'], scale: [0.96, 1] },
      { duration: 460, easing: spring },
    )
}

// What a change puts elsewhere on the screen glides there from its old place,
// or trades places with a copy when it also gets another width.
export function move(elements, change) {
  if (!phone) return change()
  const old = elements.map((el) => {
    const look = getComputedStyle(el)
    return shows(look) && [el.getBoundingClientRect(), copy(el, look)]
  })
  change()
  elements.forEach((el, i) => {
    if (!old[i]) return
    const [was, ghost] = old[i],
      now = el.getBoundingClientRect(),
      dx = was.x - now.x,
      dy = was.y - now.y
    if (Math.abs(was.width - now.width) > 12) {
      leave(el, ghost)
      el.animate([{ opacity: 0, offset: 0 }], 200)
    } else if (Math.abs(dx) + Math.abs(dy) > 12 && !calm.matches)
      el.animate(
        { translate: [`${dx}px ${dy}px`, '0 0'] },
        { duration: 460, easing: spring },
      )
  })
}
