import { forms } from './interval.js'
import './style.css'
import './touch.css'
import {
  ROUNDS,
  offers,
  fresh,
  arrange,
  sample,
  judge,
  intermissionAfter,
} from './show.js'
import { broadcast, openingFiles } from './broadcast.js'
import { lines } from './lines.js'
import { AudioDesk } from './sound.js'
import { prepare } from './season.js'
import { phone, pause as wait, opening, opened } from './phone.js'
import { swap, move } from './swap.js'
const $ = (id) => document.getElementById(id)
const on = (name, enabled) => $(name).classList.toggle('active', enabled)
const icon = (btn, key) =>
  swap($(btn).querySelector('svg'), () =>
    $(btn)
      .querySelector('use')
      .setAttribute('href', '#' + key),
  )
const money = (cents) => '$' + (cents / 100).toFixed(2)
const frames = []
const audio = new AudioDesk()
let soundWanted = !audio.locked,
  board,
  game,
  phase = 'boot',
  elapsed = 0,
  t = 0,
  paused = false,
  token = 0,
  prev = 0
let path,
  selected = -1,
  hover = -1,
  decision = null,
  held = false,
  slow = false,
  charge = 1,
  lastStep = -1,
  spokenSlow = false,
  started = false
let caption = null,
  beat = 0,
  delay = 0,
  remaining = 0
let fast = 1,
  menuReady = false,
  loaded = false,
  shown = null
function fail(e) {
  console.error(e)
  $('fault').hidden = false
  $('fault').textContent = 'The broadcast was interrupted. ' + e.message + ' '
  const btn = document.createElement('button')
  btn.textContent = 'Reload'
  btn.className = 'gold'
  btn.onclick = () => location.reload()
  $('fault').append(btn)
}
const labels = Array.from({ length: 3 }, (_, i) => {
  const lane = document.createElement('button')
  lane.className = 'lane'
  lane.innerHTML = '<div class="tag"></div>'
  lane.type = 'button'
  lane.hidden = true
  lane.onpointerenter = () => {
    if (phase === 'pick') hover = i
  }
  lane.onpointerleave = () => {
    if (hover === i) hover = -1
  }
  lane.onfocus = () => {
    if (phase === 'pick') hover = i
  }
  lane.onblur = () => {
    if (hover === i) hover = -1
  }
  lane.onclick = () => choose(i)
  $('lanes').append(lane)
  return lane
})
const interruptions = forms({
  isActive: (mode) => phase === mode && !paused,
  onSurvey: (id) => {
    cut('reply')
    audio.blip(540, 845, 0.18)
    speak(id, 0.32)
  },
  onInk: () => {
    cut('review')
    audio.bell(true)
    audio.fx('applause', 0.42)
    board.party.fire(true)
    speak('review', 0.5)
  },
})
function intermission(mode) {
  cut(mode)
  interruptions.show(mode)
  audio.music(0.21)
  audio.blip(689, 1130, 0.19)
  audio.blip(1120, 880, 0.31, 0.085, 0.12)
  speak(mode === 'survey' ? 'survey' : 'cross', 0.23)
}
function cut(next) {
  phase = next
  elapsed = 0
  move([$('subtitle'), $('audio'), $('help')], () => {
    $('screen').dataset.phase = next
  })
  $('screen').classList.toggle(
    'playing',
    ['rules', 'mark', 'pick', 'shuffle', 'result'].includes(phase),
  )
  on('skip', phase === 'intro' || phase === 'rules')
  on('slow', phase === 'shuffle')
  on('prompt', false)
  on('invoice', ['receipt', 'over', 'resub', 'bonus'].includes(phase))
  $('break').hidden = !['survey', 'draw', 'review', 'reply'].includes(phase)
  on('postgame', phase === 'over')
  $('fader').style.opacity = phase === 'change' ? 1 : 0
  for (const b of labels) {
    b.hidden = true
    b.disabled = true
  }
  hover = -1
  icon('help', phase === 'menu' ? 'ask' : 'pause')
  $('help').title = phase === 'menu' ? 'How to play' : 'Pause (Esc)'
  $('help').setAttribute('aria-label', $('help').title)
}
function showLabel(i, type, word) {
  const label = labels[i]
  label.disabled = type !== 'pick'
  swap(label, () => {
    label.hidden = false
    label.dataset.type = type
    label.firstChild.textContent = word
  })
  label.setAttribute(
    'aria-label',
    type === 'pick' ? 'Pick dancer ' + word : word,
  )
}
function headline(small, big, kind = '') {
  swap($('prompt'), () => {
    on('prompt', true)
    $('act').textContent = small
    $('order').innerHTML = big
    $('order').className = kind
  })
}
function updateHud() {
  $('roundNo').textContent =
    (game.hard ? 'OT ' : 'Round ') + Math.min(game.round + 1, 6) + '/6'
  while ($('progress').children.length < ROUNDS.length)
    $('progress').append(document.createElement('i'))
  ;[...$('progress').children].forEach(
    (el, i) =>
      (el.className = game.round === i ? 'here' : game.round > i ? 'done' : ''),
  )
  ;[...$('account').querySelectorAll('b')].forEach((el, i) =>
    el.classList.toggle('strike', i < game.wrong),
  )
  swap($('charges'), () => {
    $('charges').textContent = game.fees ? '+' + money(game.fees) : ''
  })
}
function quiet() {
  caption = null
  remaining = 0
  audio.hush()
  on('subtitle', false)
}
function speak(id, offset = 0) {
  quiet()
  const line = lines[id]
  caption = { id, line, beats: line.beats || [[0, line.text]] }
  beat = -1
  delay = -offset
  remaining = offset + line.duration
}
function subtitles(dt) {
  if (!caption) return
  delay += dt
  remaining -= dt
  if (remaining <= 0) {
    on('subtitle', false)
    caption = null
    return
  }
  const { id, line, beats } = caption
  if (delay >= 0 && beat < 0) {
    audio.say(id)
    $('speaker').textContent = line.speaker
    $('speaker').className = line.speaker.toLowerCase()
    on('subtitle', true)
  }
  while (beats[beat + 1] && delay >= beats[beat + 1][0])
    swap($('subtitle'), () => {
      $('words').textContent = beats[++beat][1]
    })
}
function setSound(value) {
  soundWanted = value && !audio.locked
  if (started) soundWanted = audio.power(soundWanted)
  icon('audio', soundWanted ? 'on' : 'off')
  $('audio').title = audio.locked
    ? 'Muted for testing'
    : soundWanted
      ? 'Mute (M)'
      : 'Enable sound (M)'
  $('audio').setAttribute('aria-label', $('audio').title)
  if (menuReady)
    $('startnote').textContent = soundWanted
      ? 'Play with sound  ·  All charges are fictional'
      : 'Play muted  ·  Captions on'
}
async function menu() {
  const session = ++token
  held = false
  slow = false
  selected = -1
  game = null
  path = null
  audio.slow(false)
  audio.music(0)
  quiet()
  if (!loaded) cut('boot')
  else {
    cut('change')
    if (phone && (await curtain(session))) return
  }
  await board.showtime()
  if (session !== token) return
  menuReady = true
  loaded = true
  cut('menu')
  $('start').disabled = false
  $('launch').textContent = 'Cancel my plan'
  setSound(soundWanted)
}
function start(hard = false) {
  if (paused || !['menu', 'over'].includes(phase)) return
  const replay = phase === 'over'
  game = fresh(hard)
  selected = -1
  decision = null
  started = true
  spokenSlow = false
  setSound(soundWanted)
  // A phone unpacks each line shortly before it is spoken.
  audio.preload(
    phone
      ? ['intro', 'rules']
      : [
          'intro',
          'rules',
          'r1',
          'yes1',
          'slow',
          'win',
          'lose',
          'twist',
          'doom',
          'survey',
          'rotate',
          'free',
          'death',
          'script',
          'review',
          'cross',
          'ink',
          'resub',
          'bonus',
          ...offers.map((_, i) => 'miss' + (i + 1)),
        ],
  )
  $('start').blur()
  if (replay) {
    transition(false)
    return
  }
  cut('intro')
  speak('intro', 0.34)
  audio.fx('applause', 0.43)
  audio.music(0.43)
}
// On a touch screen the curtain closes over the old picture before anything
// behind it changes. Answers whether another change has begun meanwhile.
async function curtain(session) {
  await wait(260)
  if (session !== token) return true
  // Steadily under 28 pictures a second means too many pixels for this device.
  const pace = [...frames].sort((a, b) => a - b)[frames.length >> 1]
  if (!audio.locked && frames.length > 150 && pace > 36) board.lighter()
  frames.length = 0
  return false
}
async function transition(rules = false) {
  const seq = ++token
  quiet()

  cut('change')
  if (phone && (await curtain(seq))) return
  lastStep = -1
  selected = -1
  charge = 1
  decision = null
  t = 0
  path = arrange(game)
  const n = game.round + 1
  updateHud()
  audio.music(0.21)
  const role =
    game.round === 3 && !game.retry && !game.hard
      ? 'guard'
      : game.round === 4 && (game.hard || game.retry)
        ? 'demon'
        : ROUNDS[game.round].id
  try {
    await board.dancers(role)
    if (seq !== token) return
    audio.preload(['r' + n, 'yes' + n])
    if (phone)
      audio.preload([
        'slow',
        ...path.cards.filter((c) => c >= 0).map((c) => 'miss' + (c + 1)),
      ])
    if (game.round < 5) prepare('act' + (n + 1)).catch(() => {})
    if (rules) {
      cut('rules')
      speak('rules', 0.22)
      markCards()
    } else mark()
  } catch (e) {
    if (seq === token) fail(e)
  }
}
function markCards() {
  for (let i = 0; i < 3; i++) {
    const j = path.cards[i]
    showLabel(i, j < 0 ? 'cancel' : 'offer', j < 0 ? 'Cancel' : offers[j][0])
  }
  headline(ROUNDS[game.round].name, 'Follow <strong>Cancel</strong>')
}
function mark() {
  cut('mark')
  markCards()
  if (!game.retry) speak('r' + (game.round + 1), 0.12)
  audio.blip(493, 740, 0.17, 0.13)
  audio.music(0.41)
}
function toggleSlow(value) {
  if (value === slow) return
  slow = value
  audio.slow(slow)
  $('slow').classList.toggle('held', value)
  if (slow && !spokenSlow && path.duration - t > 1.18) {
    speak('slow')
    spokenSlow = true
  }
}
function shuffle() {
  quiet()
  cut('shuffle')
  audio.music(0.62)
  t = 0
  lastStep = -1
  $('slow').querySelector('u').style.transform = 'scaleX(1)'
  headline(ROUNDS[game.round].name, 'Keep your eyes on them')
}
function pick() {
  toggleSlow(false)
  cut('pick')
  audio.music(0)
  audio.blip(810, 710, 0.27, 0.13)
  audio.blip(1400, 1398, 0.22, 0.08, 0.13)
  headline('Select a dancer', 'Where’s <strong>Cancel</strong>?')
  for (let i = 0; i < 3; i++) showLabel(i, 'pick', String(i + 1))
}
function choose(i) {
  if (paused || phase !== 'pick') return
  const n = game.round + 1
  selected = i
  const result = judge(game, path, i, elapsed, charge)
  decision = result
  cut('result')
  const { correct, offer } = result
  audio.bell(correct)
  audio.fx(correct ? 'applause' : 'gasp', 0.48)
  if (correct) {
    board.party.fire(false)
    audio.fx('hit', 0.58)
  }
  headline(
    correct
      ? '+' + result.points.toLocaleString('en-US') + ' points'
      : 'Strike ' + game.wrong + ' of 3',
    correct ? 'Correct!' : '+' + money(Math.round(offers[offer][1] * 100)),
    correct ? 'good' : 'bad',
  )
  for (let j = 0; j < 3; j++) {
    const index = path.cards[path.lanes.indexOf(j)]
    showLabel(
      j,
      index < 0 ? 'cancel' : j === i ? 'fee' : 'offer',
      index < 0 ? 'Cancel' : offers[index][0],
    )
  }
  speak(correct ? 'yes' + n : 'miss' + (offer + 1), 0.95)
  if (!correct) updateHud()
}
function ending() {
  cut('outro')
  const win = decision.win
  headline(
    'PDF Rotator Pro',
    win ? 'Plan canceled!' : 'Plan renewed!',
    win ? 'good' : 'bad',
  )
  if (win) board.party.fire(true)
  audio.music(0)
  audio.fx(win ? 'cheer' : 'boo', 0.45)
  audio.fx(win ? 'winStinger' : 'loseStinger', 0.54)
  speak(win ? 'win' : 'lose', 0.53)
}
function invoice() {
  cut('receipt')
  const win = decision.win
  $('stamp').textContent = win ? 'Canceled' : 'Lifetime plan'
  $('stamp').classList.toggle('paid', win)
  document.querySelector('.paper').classList.remove('turn')
  const rows = [
    ['Successful requests', game.round + ' / 6'],
    ['Additional fees', money(game.fees)],
    ['Next payment', win ? 'Never' : 'Every Tuesday'],
    ['Best streak', game.bestStreak],
    ['Score', game.points.toLocaleString('en-US')],
  ]
  $('receipt').innerHTML = rows
    .map(
      ([key, value]) =>
        '<div><span>' + key + '</span><span>' + value + '</span></div>',
    )
    .join('')
  speak(win ? 'twist' : 'doom', 0.32)
  $('hard').hidden = !win && !game.hard
  $('rotateBack').hidden = !win
  $('postgame').classList.toggle('unlocked', win)
  $('again').textContent = game.hard ? 'Overtime again' : 'Play again'
  if (game.hard) $('hard').textContent = 'Return to normal'
  else $('hard').textContent = 'Overtime · faster shuffles'
}
function pause(value) {
  if (phase === 'boot') return
  paused = value
  $('overlay').hidden = !paused
  $('helpTitle').textContent =
    phase === 'menu' ? 'How to cancel' : 'Broadcast paused'
  $('resume').textContent = phase === 'menu' ? 'Got it' : 'Resume'
  $('leave').hidden = phase === 'menu'
  $('utility').inert = paused
  $('opening').inert = paused
  $('lanes').inert = paused
  $('invoice').inert = paused
  $('break').inert = paused
  held = false
  audio.pause(value)
  prev = performance.now()
  if (paused) $('resume').focus({ preventScroll: true })
  else $('resume').blur()
}
function maintain(dt) {
  const before = elapsed
  elapsed += dt
  subtitles(dt)
  switch (phase) {
    case 'intro':
      if (before < 2.55 && elapsed >= 2.55) audio.flip()
      if (before < 3.3 && elapsed >= 3.3) audio.blip(884, 880, 0.4)
      if (remaining <= 0) transition(true)
      break
    case 'change':
      if (elapsed > 1.3) headline('One moment', 'Transferring your call…')
      break
    case 'rules':
      if (remaining <= 0) mark()
      break
    case 'mark': {
      const length = game.retry
        ? 2.05
        : Math.max(2.45, lines['r' + (game.round + 1)].duration + 0.77)
      if (before < length - 1.017 && elapsed >= length - 1.017)
        audio.fx('fill', 0.35)
      if (elapsed >= length) shuffle()
      break
    }
    case 'shuffle': {
      toggleSlow(held && charge > 0)
      if (slow) {
        charge = Math.max(0, charge - dt / 2.55)
        $('slow').querySelector('u').style.transform = 'scaleX(' + charge + ')'
      }
      t += dt * (slow ? 0.36 : 1)
      const step = sample(path, t)
      if (lastStep !== step.index) {
        audio.flip(step.index)
        lastStep = step.index
      }
      if (t >= path.duration) pick()
      break
    }
    case 'pick':
      if (elapsed >= 7 && before < 7) audio.blip(600, 595, 0.4, 0.05)
      break
    case 'result':
      if (elapsed > 0.95) for (const l of labels) l.hidden = true
      if (elapsed > 1.32) on('prompt', false)
      if (elapsed > 2 && remaining <= 0) {
        const nextBreak = intermissionAfter(game, decision)
        if (decision.win || decision.lose) ending()
        else if (nextBreak) intermission(nextBreak)
        else transition()
      }
      break
    case 'draw':
      if (before < 7.2 && elapsed >= 7.2 && !interruptions.marked())
        speak('ink')
      break
    case 'reply':
    case 'review':
      if (remaining <= 0) transition()
      break
    case 'resub':
      if (before < 0.78 && elapsed >= 0.78) {
        swap($('stamp'), () => {
          $('stamp').classList.remove('paid')
          $('stamp').textContent = 'Resubscribed'
        })
        const due = $('receipt').children[2].lastChild
        swap(due, () => {
          due.textContent = 'Right now'
        })
        audio.bell(false)
      }
      if (remaining <= 0) {
        cut('bonus')
        speak('bonus', 0.33)
        board.party.fire(true)
        audio.fx('cheer', 0.4)
      }
      break
    case 'bonus':
      if (remaining <= 0) cut('over')
      break
    case 'outro':
      if (remaining <= 0) invoice()
      break
    case 'receipt':
      if (decision.win && elapsed >= 4.13 && before < 4.13) {
        document.querySelector('.paper').classList.add('turn')
        audio.flip()
      }
      if (remaining <= 0 && elapsed > (decision.win ? 6.12 : 4.53)) {
        cut('over')
        audio.music(0.32)
      }
      break
  }
}
function frame(ms) {
  try {
    const raw = prev ? (ms - prev) * 0.001 : 0
    prev = ms
    if (!paused && phase !== 'boot') {
      // Never skip a crossing after a slow frame. Dialogue follows real time.
      const dt = Math.max(
        0,
        Math.min(phase === 'shuffle' ? 0.057 : 0.25, raw) * fast,
      )
      maintain(dt)
      let picture = {
        phase,
        elapsed,
        path,
        decision,
        selected,
        hover,
        slow,
        sample: phase === 'shuffle' ? sample(path, t) : null,
      }
      // While a phone's curtain closes, the old scene plays on behind it. Once
      // it is shut nothing is drawn, and the time goes to loading.
      if (!phone || phase !== 'change') shown = picture
      else if (elapsed < 0.3 && shown)
        picture = { ...shown, elapsed: shown.elapsed + elapsed }
      else picture = null
      const layout = picture && board.compose(picture, Math.min(dt, 0.1))
      if (layout && ['mark', 'pick', 'rules', 'result'].includes(phase)) {
        layout.forEach(({ left, top, bottom, width }, i) => {
          const b = labels[i]
          if (b.hidden) return
          const center = (top + bottom) / 2
          b.style.cssText =
            'left:' +
            left +
            '%;top:' +
            center +
            '%;height:' +
            (bottom - top) +
            '%;width:' +
            width +
            '%'
        })
      }
      if (raw > 0 && picture) {
        frames.push(raw * 1000)
        if (frames.length > 300) frames.shift()
      }
    }
    requestAnimationFrame(frame)
  } catch (e) {
    fail(e)
  }
}
function skip() {
  if (paused) return
  if (phase === 'intro') transition(false)
  else if (phase === 'rules') {
    quiet()
    mark()
  }
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await $('screen').requestFullscreen()
  } catch {
    $('full').hidden = true
  }
}
$('full').hidden = !document.fullscreenEnabled
$('start').onclick = () => start()
$('help').onclick = () => pause(true)
$('resume').onclick = () => pause(false)
$('leave').onclick = () => {
  pause(false)
  menu().catch(fail)
}
$('audio').onclick = () => setSound(!soundWanted)
$('full').onclick = fullscreen
$('skip').onclick = skip
$('again').onclick = () => start(game.hard)
$('hard').onclick = () => start(!game.hard)
$('home').onclick = () => {
  if (!paused) menu().catch(fail)
}
$('rotateBack').onclick = () => {
  if (phase !== 'over' || paused) return
  cut('resub')
  const lock = () => {
    $('rotateBack').hidden = true
    $('postgame').classList.remove('unlocked')
  }
  // On a phone the buttons are still fading out.
  if (phone) setTimeout(lock, 260)
  else lock()
  document.querySelector('.paper').classList.remove('turn')
  audio.flip()
  speak('resub', 0.28)
}
$('slow').onpointerdown = (e) => {
  if (phase !== 'shuffle' || paused) return
  e.preventDefault()
  $('slow').setPointerCapture(e.pointerId)
  held = true
}
$('slow').onlostpointercapture = () => {
  held = false
}
window.addEventListener('pointerup', () => (held = false))
// The arcade's frame loses the focus while a finger is still down on a phone.
window.addEventListener('blur', () => {
  if (!phone) held = false
})
document.addEventListener('visibilitychange', () => {
  if (
    document.hidden &&
    !paused &&
    phase !== 'menu' &&
    phase !== 'over' &&
    phase !== 'boot'
  )
    pause(true)
})
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
  if (e.key === 'Escape') {
    pause(!paused)
    return
  }
  if (paused) return
  if (phase === 'draw' || phase === 'survey') interruptions.key(e)
  if (e.code === 'Space' && phase === 'shuffle') {
    e.preventDefault()
    held = true
    return
  }
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
    if (phase === 'menu') start()
    else if (phase === 'over') start(game.hard)
    else skip()
  }
  if (e.key.toLowerCase() === 'm') setSound(!soundWanted)
  if (e.key.toLowerCase() === 'f') fullscreen()
  if (/^[123]$/.test(e.key)) choose(Number(e.key) - 1)
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') held = false
})
// The bar shows what is really done: bytes, then shaders and first pictures.
function loading() {
  const bar = $('loading'),
    fill = bar.querySelector('u'),
    words = bar.querySelector('span')
  let moved = performance.now(),
    percent = 0
  const say = () => {
    const waiting = performance.now() - moved > 6000
    words.textContent =
      (waiting ? 'Still on hold… ' : 'Loading the show ') + percent + '%'
  }
  bar.hidden = false
  say()
  opening(openingFiles, (done) => {
    fill.style.transform = 'scaleX(' + done + ')'
    if (Math.round(done * 100) !== percent) moved = performance.now()
    percent = Math.round(done * 100)
    bar.setAttribute('aria-valuenow', percent)
    say()
  })
  const watch = setInterval(() => {
    if (loaded) clearInterval(watch)
    else say()
  }, 1000)
  $('stage').addEventListener('webglcontextlost', () =>
    fail(new Error('The picture was lost.')),
  )
}
async function boot() {
  if (phone) loading()
  await Promise.all([
    document.fonts.load('800 24px Barlow'),
    document.fonts.load('400 48px Anton'),
    document.fonts.load("700 24px 'Barlow Condensed'"),
  ])
  setSound(soundWanted)
  const [view] = await Promise.all([
    broadcast($('stage'), (s) => ($('launch').textContent = s)),
    ...(phone ? ['act6', 'act1', 'act3'] : ['season']).map(prepare),
  ])
  board = view
  window.addEventListener('resize', board.size)
  board.size()
  $('launch').textContent = 'Calling the dancers'
  await menu()
  if (phone) {
    opened()
    // The voices and the second act arrive while the title is on.
    prepare('season')
      .then(() => prepare('act2'))
      .catch(() => {})
  }
  if (import.meta.env.DEV && audio.locked) {
    window.testShow = {
      board,
      state: () => ({
        phase,
        elapsed,
        t,
        selected,
        answer: path?.answer,
        mark: path?.mark,
        game,
        charge,
        frames,
        paused,
        slow,
        enabled: audio.enabled,
      }),
      speed: (value) => (fast = value),
    }
  }
  requestAnimationFrame(frame)
}
boot().catch(fail)
