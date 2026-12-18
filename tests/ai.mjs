import { Chess } from 'chess.js'
import { strict as assert } from 'node:assert'
import { chooseMove } from '../src/ai.js'

function setup(moves = []) {
  const game = new Chess()
  for (const move of moves) game.move(move)
  return game
}

for (const level of [0, 1, 2]) {
  const game = setup(['f3', 'e5', 'g4'])
  const mate = chooseMove(game.fen(), level, 42)
  assert.deepEqual(mate, { from: 'd8', to: 'h4' })
  game.move(mate)
  assert.ok(game.isCheckmate())
  assert.equal(chooseMove(game.fen(), level), null)
  assert.equal(chooseMove('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', level), null)
  assert.equal(chooseMove('7k/8/8/8/8/8/5K2/8 w - - 0 1', level), null)
  assert.equal(chooseMove('7k/8/8/8/8/8/5K2/R7 w - - 100 51', level), null)
  const opening = setup(['e4'])
  const answers = new Set()
  for (let seed = 1; seed <= 10; seed++) {
    const reply = chooseMove(opening.fen(), level, seed)
    assert.deepEqual(reply, chooseMove(opening.fen(), level, seed))
    answers.add(opening.move(reply).san)
    opening.undo()
  }
  assert.ok(answers.size >= 2)
  const promotion = new Chess('8/2P5/1k6/8/8/8/8/7K w - - 0 1')
  const promoted = chooseMove(promotion.fen(), level)
  assert.equal(promoted.promotion, 'q')
  promotion.move(promoted)
  const defend = setup(['e4', 'e5', 'Qh5', 'Nc6', 'Bc4'])
  const t = performance.now()
  const defense = defend.move(chooseMove(defend.fen(), level, 12))
  const dt = Math.round(performance.now() - t)
  if (level > 0) assert.ok(!defend.moves().includes('Qxf7#'))
  console.log('Level', level, 'opening replies', [...answers], 'defense', defense.san, dt, 'ms')
}
const randomGame = new Chess()
for (let i = 0; i < 60 && !randomGame.isGameOver(); i++) {
  randomGame.move(chooseMove(randomGame.fen(), i % 2, i + 1))
}
console.log('Legal playthrough:', randomGame.history().length, 'plies')
