import assert from 'node:assert/strict';
import test from 'node:test';
import { powerFeedback } from '../src/power-art.js';

test('power feedback starts with a short burst and fades during its final second', () => {
  assert.deepEqual(powerFeedback(6, 6, false), { strength: 1, burst: 0, size: 1 });
  assert.ok(powerFeedback(5.85, 6, false).burst < 1);
  assert.deepEqual(powerFeedback(5, 6, false), { strength: 1, burst: 1, size: 1.35 });
  assert.deepEqual(powerFeedback(.5, 6, false), { strength: .5, burst: 1, size: 1.175 });
  assert.deepEqual(powerFeedback(.5, 6, true), { strength: 1, burst: 1, size: 1.35 });
});

test('powered kitten grows quickly and returns to its original size', () => {
  const growing = powerFeedback(5.89, 6, false).size;
  assert.ok(growing > 1 && growing < 1.35);
  assert.equal(powerFeedback(5.7, 6, false).size, 1.35);
  assert.equal(powerFeedback(0, 6, false).size, 1);
  assert.equal(powerFeedback(6, 6, true).size, 1.35);
  assert.equal(powerFeedback(0, 6, true).size, 1);
});
