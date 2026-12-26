export const SPACING = 2.35
export const ROUNDS = [
  { id: 'boss', name: 'Executive review', steps: 3, beat: 1.1 },
  { id: 'granny', name: 'Family plan', steps: 4, beat: 0.94 },
  { id: 'mutant', name: 'Human support', steps: 5, beat: 0.84 },
  { id: 'swat', name: 'Password police', steps: 6, beat: 0.76 },
  { id: 'alien', name: 'AI assistance', steps: 7, beat: 0.67 },
  { id: 'clown', name: 'Exit interview', steps: 8, beat: 0.6 },
]
export const offers = [
  ['Tip server', 9.99],
  ['Extra seat', 24.99],
  ['Undo request', 4.99],
  ['Family plan', 59.99],
  ['Payroll', 129.99],
  ['Service fee', 19.99],
  ['Cancel Pro', 39.99],
  ['Save $12', 80],
]
export const xAt = (lane) => (lane - 1) * SPACING
export const clamp = (x) => Math.max(0, Math.min(1, x))
export const ease = (x) => x * x * (3 - 2 * x)
function permutation(random, count) {
  const arr = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
// An index is a person, and its value is a lane. Each operation acts on
// physical lanes. No switching meshes or identities during a move.
function motion(op, from, t) {
  const p = ease(clamp(t))
  const u = op.fake ? 0.38 * (1 - Math.cos(p * Math.PI * 2)) : p
  if (op.carousel) {
    const long = from === (op.side ? 2 : 0),
      delta = (op.side ? -1 : 1) * (long ? 2 : -1)
    return {
      x: xAt(from + delta * u),
      z:
        (long ? -1.24 : 1.01) * op.front * Math.pow(Math.sin(Math.PI * u), 0.6),
      end: from + delta,
    }
  }
  if (from !== op.side && from !== op.side + 1)
    return { x: xAt(from), z: 0, end: from }
  const dir = from === op.side ? 1 : -1
  return {
    x: xAt(from + dir * u),
    z: dir * op.front * 1.05 * Math.pow(Math.sin(Math.PI * u), 0.6),
    end: op.fake ? from : from + dir,
  }
}
export function sequence(
  round,
  random = Math.random,
  hard = false,
  retry = false,
) {
  const { beat, steps } = ROUNDS[round]
  const moves = [],
    count = steps + (hard ? 3 : 0)
  let lanes = [0, 1, 2],
    last = -1,
    elapsed = 0
  const mark = Math.floor(random() * 3)
  const fakeAt = round >= 2 ? 1 + Math.floor(random() * (count - 2)) : -1
  const spinAt = round >= 1 ? Math.floor(random() * count) : -1
  for (let i = 0; i < count; i++) {
    const fake =
      i === fakeAt || (round === 5 && i === count - 1 && random() < 0.5)
    const carousel = !fake && (i === spinAt || (round > 2 && random() < 0.31))
    let side = random() < 0.5 ? 0 : 1
    if (i === 0 && mark !== 1) side = mark === 0 ? 0 : 1
    else if (side === last && random() < 0.74) side = 1 - side
    const duration =
      beat *
      (hard ? 0.81 : 1) *
      (retry ? 1.12 : 1) *
      (carousel ? 1.29 : fake ? 1.12 : 1)
    const op = {
      side,
      carousel,
      fake,
      front: random() < 0.5 ? 1 : -1,
      start: elapsed,
      duration,
      lanes,
    }
    elapsed +=
      duration +
      (i < count - 1 ? (round === 5 && i === count - 2 ? 0.48 : 0.085) : 0)
    moves.push(op)
    lanes = lanes.map((from) => motion(op, from, 1).end)
    last = side
  }
  return { moves, mark, lanes, duration: elapsed, answer: lanes[mark] }
}
export function sample(path, seconds) {
  let index = 0
  while (path.moves[index + 1]?.start <= seconds) index++
  const op = path.moves[index],
    progress = clamp((seconds - op.start) / op.duration)
  return {
    index,
    progress,
    positions: op.lanes.map((from) => motion(op, from, progress)),
  }
}
export function fresh(hard = false, random = Math.random) {
  return {
    round: 0,
    hard,
    wrong: 0,
    fees: 0,
    streak: 0,
    bestStreak: 0,
    points: 0,
    retry: false,
    offers: permutation(random, 8),
  }
}
export function arrange(game, random = Math.random) {
  const path = sequence(game.round, random, game.hard, game.retry)
  const deal = game.offers.splice(0, 2)
  let i = 0
  path.cards = path.lanes.map((lane, id) => (id === path.mark ? -1 : deal[i++]))
  game.offers.push(...deal)
  return path
}
export function judge(game, path, lane, time, charge) {
  const id = path.lanes.indexOf(lane)
  if (id < 0) throw new Error('Unknown lane')
  const correct = lane === path.answer,
    offer = path.cards[id]
  const points = correct
    ? Math.round(
        1000 + charge * 240 + Math.max(0, 3 - time) * 70 + game.streak * 100,
      )
    : 0
  if (correct) {
    game.streak++
    game.bestStreak = Math.max(game.streak, game.bestStreak)
    game.points += points
    game.round++
  } else {
    game.streak = 0
    game.fees += Math.round(offers[offer][1] * 100)
    game.wrong++
  }
  game.retry = !correct
  return {
    correct,
    offer,
    points,
    id,
    win: game.round === ROUNDS.length,
    lose: game.wrong >= 3,
  }
}

// Three pairs of rounds, separated by two interruptions. judge has already
// incremented game.round, so it counts completed rounds here.
export function intermissionAfter(game, decision) {
  if (game.hard || !decision.correct) return null
  if (game.round === 2) return 'survey'
  if (game.round === 4) return 'draw'
  return null
}
