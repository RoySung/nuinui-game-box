import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrameLoop } from '../src/frame-loop.js';

test('pausing drains one redraw, static screens sleep, and resume drops stale time', () => {
  let nextId = 0;
  const pending = new Map();
  const deltas = [];
  let draws = 0;
  let active = true;
  const loop = createFrameLoop({
    request(callback) { pending.set(++nextId, callback); return nextId; },
    cancel(id) { pending.delete(id); },
    isActive: () => active,
    advance(delta) { deltas.push(delta); return active; },
    draw() { draws++; },
  });
  function tick(timestamp) {
    assert.equal(pending.size, 1);
    const [id, callback] = pending.entries().next().value;
    pending.delete(id);
    callback(timestamp);
  }

  loop.invalidate();
  tick(0);
  tick(16);
  assert.equal(draws, 2);
  active = false;
  loop.invalidate();
  tick(32);
  assert.equal(draws, 3);
  assert.equal(pending.size, 0);

  loop.invalidate();
  loop.invalidate();
  tick(400);
  assert.equal(draws, 4);
  assert.equal(pending.size, 0);

  active = true;
  loop.wake();
  tick(5000);
  assert.equal(deltas.at(-1), 0);
  loop.setSuspended(true);
  assert.equal(pending.size, 0);
  loop.setSuspended(false);
  tick(16000);
  assert.equal(deltas.at(-1), 0);
});

test('playing a separate preview can advance without redrawing the main canvas', () => {
  let next;
  let active = true;
  const loop = createFrameLoop({
    request(callback) { next = callback; return 1; },
    cancel() {},
    isActive: () => active,
    advance() { active = false; return false; },
    draw() { assert.fail('the main canvas should sleep during preview'); },
  });
  loop.wake();
  next(0);
});
