// Check the actual Blender export through the same embedded GLB path used offline.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { armyKit, loadVanguard } from '../src/army.js'

const source = new URL('../public/vanguard.glb', import.meta.url)
globalThis.offlineVanguard ??= 'data:model/gltf-binary;base64,' + readFileSync(source).toString('base64')
const loading = loadVanguard()
assert.equal(loadVanguard(), loading)
assert.ok(await loading, 'Could not import vanguard.glb')
const pos = new Vector3(),
  motion = [{}, { step: 1.4, stride: 1 }, { guard: 1 }, { wind: 1 }, { strike: 1 }, { fall: 1 }]
const colors = new Set()
for (let style = 0; style < 5; style++) {
  for (const lite of [true, false]) {
    const kit = armyKit(style, lite, lite)
    for (const team of ['w', 'b']) {
      const pawn = kit.make('p', team)
      assert.ok(pawn.userData.vanguard)
      const distant = pawn.geometry
      for (const near of [false, true]) {
        pawn.userData.closeup(near)
        const geometry = pawn.geometry,
          { position, skinIndex, skinWeight, color } = geometry.attributes
        if (near) assert.ok(geometry.index.count > distant.index.count)
        if (!style && lite && team === 'w') {
          geometry.computeBoundingBox()
          const { min, max } = geometry.boundingBox
          console.log(
            geometry.name,
            geometry.index.count / 3,
            'triangles, bounds',
            min.toArray(),
            max.toArray(),
          )
          assert.ok(Math.abs(min.y) < 0.18 && max.y > 1.65 && max.y < 2.6, 'Unexpected bind-space height')
          assert.ok(geometry.index.array.every((i) => i < position.count))
          assert.ok(skinIndex.array.every((i) => i < pawn.skeleton.bones.length))
          assert.ok(new Set(skinIndex.array).size >= 9, 'Too few joint assignments')
          assert.ok(skinWeight.array.every((n, i) => n === (i % 4 === 0 ? 1 : 0)))
          for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
        }
        if (!near && lite) {
          const signature = color.array.reduce((n, c, i) => n + c * (1 + (i % 5)), 0)
          colors.add(signature.toFixed(4))
        }
        for (const phase of motion) {
          pawn.userData.pose(phase)
          pawn.updateMatrixWorld(true)
          const step = Math.max(1, Math.floor(position.count / 250))
          for (let i = 0; i < position.count; i += step) {
            pawn.getVertexPosition(i, pos)
            assert.ok(pos.lengthSq() < 25, 'Invalid posed vertex')
          }
        }
      }
      pawn.userData.closeup(false)
      assert.equal(pawn.geometry, distant)
      pawn.skeleton.dispose()
    }
    kit.dispose()
  }
}
assert.equal(colors.size, 10, 'Expected distinct colors on both sides of all five boards')
console.log('Vanguard GLB skinning, poses, palettes, and detail switches passed.')
