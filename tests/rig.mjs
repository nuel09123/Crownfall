// Exercise the same joint transforms on every uniform, including close-up geometry.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { armyKit } from '../src/army.js'
const poses = [
  {},
  { step: 1.3, stride: 1, air: 1, lean: 0.12 },
  { wind: 1 },
  { guard: 1 },
  { strike: 1 },
  { fall: 1 },
]
let total = 0
for (let skin = 0; skin < 5; skin++) {
  for (const low of [true, false]) {
    const army = armyKit(skin, low, low)
    for (const type of 'prnbqk')
      for (const color of 'wb') {
        const piece = army.make(type, color)
        const tris = piece.geometry.index.count / 3
        for (const close of [false, true]) {
          piece.userData.closeup(close)
          if (low && close) assert.ok(piece.geometry.index.count / 3 > tris)
          const count = piece.skeleton.bones.length
          const { skinIndex, position } = piece.geometry.attributes
          assert.ok(skinIndex.array.every((value) => value < count))
          const pos = new Vector3()
          for (const pose of poses) {
            piece.userData.pose(pose)
            piece.updateMatrixWorld(true)
            for (let i = 0; i < position.count; i += 19) {
              piece.getVertexPosition(i, pos)
              assert.ok(Number.isFinite(pos.lengthSq()) && pos.length() < 6)
            }
            total++
          }
        }
        piece.userData.closeup(false)
        assert.equal(piece.geometry.index.count / 3, tris)
        piece.skeleton.dispose()
      }
    army.dispose()
  }
}
console.log(total, 'pose and detail checks passed')
