import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ROUNDS,
  sequence,
  sample,
  arrange,
  judge,
  intermissionAfter,
  fresh,
  xAt,
} from '../src/show.js'
let seed = 17
const rng = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
test('every move is continuous, fits the stage, and clears both other decks', () => {
  let closest = Infinity
  for (let r = 0; r < 6; r++)
    for (let i = 0; i < 100; i++) {
      const path = sequence(r, rng, i % 2, i % 3 === 0)
      for (const op of path.moves)
        for (let s = 0; s <= 80; s++) {
          const { positions: p } = sample(
            path,
            op.start + (op.duration * s) / 80,
          )
          for (let j = 0; j < 3; j++) {
            assert.ok(Math.abs(p[j].x) < 2.36 && Math.abs(p[j].z) <= 1.25)
            for (let k = j + 1; k < 3; k++)
              closest = Math.min(
                closest,
                Math.hypot(p[j].x - p[k].x, p[j].z - p[k].z),
              )
          }
        }
      assert.equal(
        sample(path, path.duration).positions[path.mark].x,
        xAt(path.answer),
      )
      assert.deepEqual([...path.lanes].sort(), [0, 1, 2])
    }
  console.log('Minimum separation', closest)
  assert.ok(closest >= 1.8)
})
test('six different rounds to win, retry retains round, third fee ends run', () => {
  for (const hard of [false, true]) {
    let game = fresh(hard, rng)
    for (let i = 0; i < ROUNDS.length; i++) {
      const path = arrange(game, rng)
      const result = judge(game, path, path.answer, 2, 0.6)
      assert.equal(result.win, i === 5)
      assert.equal(result.offer, -1)
    }
    game = fresh(hard, rng)
    for (let i = 0; i < 3; i++) {
      const path = arrange(game, rng),
        old = game.fees
      const result = judge(game, path, (path.answer + 1) % 3, 2, 0.6)
      assert.equal(result.lose, i === 2)
      assert.ok(game.fees > old)
      assert.equal(game.round, 0)
    }
  }
})

test('intermissions follow each of the first two pairs, once per normal game', () => {
  for (const hard of [false, true]) {
    const game = fresh(hard, rng)
    const breaks = []
    for (let i = 0; i < ROUNDS.length; i++) {
      const path = arrange(game, rng)
      if (i === 2 || i === 4) {
        const miss = judge(game, path, (path.answer + 1) % 3, 1, 1)
        assert.equal(intermissionAfter(game, miss), null)
      }
      const result = judge(game, path, path.answer, 1, 1)
      const next = intermissionAfter(game, result)
      if (next) breaks.push([game.round, next])
    }
    assert.deepEqual(
      breaks,
      hard
        ? []
        : [
            [2, 'survey'],
            [4, 'draw'],
          ],
    )
  }
})
