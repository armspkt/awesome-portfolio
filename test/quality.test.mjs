import assert from 'node:assert/strict'
import test from 'node:test'
import { qualitySampler } from '../src/app/quality.ts'

for (const target of [60, 120]) {
  test(`adaptive resolution recovers after sustained ${target} Hz rendering`, () => {
    const sample = qualitySampler()
    function run(fps, seconds) {
      for (let i = 0; i < fps * seconds; i++) sample(1 / fps)
      return sample(0)
    }
    assert.equal(run(target, 2), 1)
    assert.equal(run(target * 0.8, 2), 0.8)
    assert.equal(run(30, 4), 0.65)
    assert.equal(sample(2), 0.65)
    assert.equal(run(target, 2), 0.65)
    assert.equal(run(target, 4), 0.8)
    assert.equal(run(target, 5), 1)
  })
}
