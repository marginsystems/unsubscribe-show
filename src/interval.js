// What happens in the exit survey stays on this page. The pen is an in-memory canvas.
export function forms({ isActive, onSurvey, onInk }) {
  const $ = (key) => document.getElementById(key)
  const pen = $('ink'),
    ctx = pen.getContext('2d')
  ctx.lineWidth = 13
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.strokeStyle = '#082488'
  let down = null,
    length = 0,
    point = null
  function clear() {
    down = null
    point = null
    length = 0
    ctx.clearRect(0, 0, pen.width, pen.height)
    $('acceptInk').disabled = true
  }
  function line(next) {
    ctx.beginPath()
    ctx.moveTo(...point)
    ctx.lineTo(...next)
    ctx.stroke()
    length += Math.hypot(point[0] - next[0], point[1] - next[1])
    point = next
    if (length > 66) $('acceptInk').disabled = false
  }
  function pos(e) {
    const b = pen.getBoundingClientRect()
    return [
      ((e.clientX - b.x) * pen.width) / b.width,
      ((e.clientY - b.y) * pen.height) / b.height,
    ]
  }
  pen.onpointerdown = (e) => {
    if (down !== null || !isActive('draw')) return
    e.preventDefault()
    down = e.pointerId
    pen.setPointerCapture(down)
    point = pos(e)
  }
  pen.onpointermove = (e) => {
    if (down === e.pointerId && isActive('draw')) line(pos(e))
  }
  pen.onlostpointercapture = () => {
    down = null
    point = null
  }
  $('resetInk').onclick = clear
  function confirm() {
    if (!isActive('draw') || $('acceptInk').disabled) return
    const c = $('signed').getContext('2d')
    c.clearRect(0, 0, 960, 360)
    c.drawImage(pen, 0, 0)
    clear()
    document.querySelector('.window').hidden = true
    $('review').hidden = false
    onInk()
  }
  $('acceptInk').onclick = confirm
  const options = Array.from($('options').children)
  options.forEach(
    (b) =>
      (b.onclick = () => {
        if (!isActive('survey')) return
        options.forEach((el) => (el.disabled = true))
        b.classList.add('chosen')
        onSurvey(b.dataset.id)
      }),
  )
  function show(key) {
    $('break').hidden = false
    $('survey').hidden = key !== 'survey'
    $('human').hidden = key !== 'draw'
    document.querySelector('.window').hidden = false
    $('review').hidden = true
    clear()
    options.forEach((el) => {
      el.disabled = false
      el.classList.remove('chosen')
    })
  }
  function key(e) {
    if (isActive('survey') && /^[1234]$/.test(e.key))
      options[+e.key - 1].click()
    if (isActive('draw') && e.key.toLowerCase() === 'x') {
      clear()
      point = [334, 45]
      line([559, 311])
      point = [603, 33]
      line([331, 305])
      $('acceptInk').focus()
    }
    if (isActive('draw') && e.key === 'Enter' && e.target.tagName !== 'BUTTON')
      confirm()
  }
  return { show, key, marked: () => length > 0 }
}
