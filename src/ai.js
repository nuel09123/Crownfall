import { Chess } from 'chess.js'

// Depth is measured in half-moves. Extend captures at the horizon so the two
// stronger opponents can tell the difference between a free pawn and a trap.
const opponents = [
  { depth: 1, extra: 0, noise: 145, ms: 100 },
  { depth: 2, extra: 2, noise: 58, ms: 350 },
  { depth: 5, extra: 5, noise: 14, ms: 950 },
]
const value = { p: 100, n: 320, b: 335, r: 505, q: 925, k: 20000 }
const mate = 30000
const expired = Symbol('expired')
const square = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 4))

// A small opening repertoire keeps the first few moves varied and quick.
// Match exact positions, including castling rights and en passant.
const book = new Map()
function openingKey(fen) {
  return fen.split(' ', 4).join(' ')
}
for (const line of [
  'e4 e5 Nf3 Nc6 Bc4 Bc5',
  'e4 e5 Nf3 Nc6 Bb5 a6',
  'e4 c5 Nf3 d6 d4 cxd4',
  'e4 e6 d4 d5',
  'd4 d5 c4 e6 Nc3 Nf6',
  'd4 Nf6 c4 g6 Nc3 Bg7',
  'c4 e5 Nc3 Nf6',
  'Nf3 d5 d4 Nf6',
]) {
  const position = new Chess()
  for (const san of line.split(' ')) {
    const key = openingKey(position.fen())
    const { from, to } = position.move(san)
    if (!book.has(key)) book.set(key, [])
    book.get(key).push({ from, to })
  }
}

function evaluate(game) {
  let total = 0,
    material = 0,
    wBishops = 0,
    bBishops = 0
  const board = game._board
  for (let i = 0; i < 120; i++) {
    if (i & 8) {
      i += 7
      continue
    }
    const piece = board[i]
    if (!piece || piece.type === 'k') continue
    const white = piece.color === 'w'
    const sign = white ? 1 : -1
    const file = i & 7
    const rank = white ? 7 - (i >> 4) : i >> 4
    const central = 7 - Math.abs(file - 3.5) - Math.abs(rank - 3.5)
    let score = value[piece.type]
    if (piece.type !== 'p') material += score
    switch (piece.type) {
      case 'p':
        score += rank * rank * 2 + central * 2
        if ((file === 3 || file === 4) && rank >= 3) score += 21
        for (const step of [-1, 1]) {
          const neighbor = board[i + step]
          if (neighbor?.type === 'p' && neighbor.color === piece.color) score += 4
        }
        break
      case 'n':
        score += central * 9 - (rank === 0 ? 12 : 0)
        break
      case 'b':
        score += central * 4 - (rank === 0 ? 12 : 0)
        if (white) wBishops++
        else bBishops++
        break
      case 'r':
        score += rank === 6 ? 25 : 0
        break
      case 'q':
        score += central * 2
        break
    }
    total += sign * score
  }
  if (wBishops >= 2) total += 25
  if (bBishops >= 2) total -= 25
  const { w, b } = game._kings
  const centerDistance = (i) => Math.abs((i & 7) - 3.5) + Math.abs((i >> 4) - 3.5)
  if (material <= 2050) {
    total += 8 * (centerDistance(b) - centerDistance(w))
    if (Math.abs(total) > 350) {
      // Bring the winning king closer and drive the other toward an edge.
      const separation = Math.abs((w & 7) - (b & 7)) + Math.abs((w >> 4) - (b >> 4))
      total += Math.sign(total) * (10 * (14 - separation) + 9 * centerDistance(total > 0 ? b : w))
    }
  } else {
    const sheltered = (i) => (i & 7) <= 2 || (i & 7) >= 6
    total += (sheltered(w) - sheltered(b)) * 38 - (7 - (w >> 4) - (b >> 4)) * 18
  }
  return game.turn() === 'w' ? total : -total
}

function priority(move) {
  return (value[move.promotion] || 0) * 10 + (move.captured ? value[move.captured] * 10 - value[move.piece] : 0)
}

export function chooseMove(fen, level = 1, seed = 1) {
  const game = new Chess(fen)
  if (game.isGameOver()) return null
  const { depth, extra, noise, ms } = opponents[level] || opponents[1]
  const deadline = performance.now() + ms
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    let n = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }

  const opening = book.get(openingKey(fen))
  if (opening && level > 0 && game._halfMoves < 20) {
    return { ...opening[Math.floor(random() * opening.length)] }
  }

  // chess.js 1.4.0 uses 0x88 indices internally. Its raw generator avoids
  // formatting SAN, before/after FEN and history metadata at every search node.
  // Only mutate this private copy. Check the final move with the public API.
  const choices = game._moves().map((move) => ({
    move,
    bias: Math.round((random() - 0.5) * noise),
    score: priority(move),
  }))
  let nodes = 0
  const path = new Set([game._hash])
  const previousBest = new Map()
  function search(remaining, ply, alpha, beta) {
    if ((++nodes & 127) === 0 && performance.now() > deadline) throw expired
    const key = game._hash
    if (path.has(key) || game.isInsufficientMaterial()) return 0
    const side = game.turn()
    const check = game.isCheck()
    const moves = game._moves({ legal: false })
    const quiet = remaining <= 0 && !check
    const leaf = remaining <= -extra
    const draw = game.isDrawByFiftyMoves()
    // At the horizon, prove at least one legal move exists before accepting
    // a static score. Avoid checking every quiet move for legality.
    if (quiet || leaf || draw) {
      const playable = moves.some((move) => {
        game._makeMove(move)
        const safe = !game._isKingAttacked(side)
        game._undoMove()
        return safe
      })
      if (!playable) return check ? ply - mate : 0
      if (draw) return 0
      if (leaf) return evaluate(game)
    }
    let best = -Infinity
    if (quiet) {
      best = evaluate(game)
      if (best >= beta) return best
      alpha = Math.max(alpha, best)
    }
    const pv = previousBest.get(key)
    const order = (move) => (move.from === pv?.from && move.to === pv?.to ? 100000 : priority(move))
    moves.sort((a, b) => order(b) - order(a))
    path.add(key)
    for (const move of moves) {
      if (quiet && !move.captured && !move.promotion) continue
      game._makeMove(move)
      if (game._isKingAttacked(side)) {
        game._undoMove()
        continue
      }
      const score = -search(remaining - 1, ply + 1, -beta, -alpha)
      game._undoMove()
      if (score > best) {
        best = score
        if (remaining > 0) previousBest.set(key, move)
        alpha = Math.max(alpha, score)
        if (alpha >= beta) break
      }
    }
    path.delete(key)
    if (best === -Infinity) return check ? ply - mate : 0
    return best
  }

  let selected = choices[0].move
  // Complete each iteration before replacing the winner. An interrupted
  // search can be discarded entirely, including its temporary board.
  try {
    for (let horizon = 1; horizon <= depth; horizon++) {
      choices.sort((a, b) => b.score - a.score)
      let best = -Infinity,
        winner = selected
      for (const item of choices) {
        game._makeMove(item.move)
        item.score = -search(horizon - 1, 1, -Infinity, item.bias - best) + item.bias
        game._undoMove()
        if (item.score > best) {
          best = item.score
          winner = item.move
        }
      }
      selected = winner
      if (best > mate - 100 || performance.now() > deadline) break
    }
  } catch (err) {
    if (err !== expired) throw err
  }
  const move = { from: square(selected.from), to: square(selected.to) }
  if (selected.promotion) move.promotion = selected.promotion
  new Chess(fen).move(move)
  return move
}
