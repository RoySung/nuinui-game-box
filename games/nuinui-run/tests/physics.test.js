import assert from 'node:assert/strict';
import test from 'node:test';
import { createRun, fixedStep, queueJump, stepRun } from '../src/physics.js';
import { createWorld, growWorld } from '../src/world.js';

function advance(run, x, emit) {
  while (run.cat.x < x) assert.equal(stepRun(run, fixedStep, emit), undefined);
}

test('opening route lands on the reef, clears the bridge and reaches the high platform', () => {
  const run = createRun(1);
  const events = [];
  const emit = event => events.push(event);
  for (const x of [419, 623, 900, 1163, 1411]) {
    advance(run, x, emit);
    queueJump(run);
  }
  advance(run, 1890, emit);
  assert.equal(run.cat.y, -116);
  advance(run, 2070, emit);
  assert.deepEqual(events, ['jump', 'jump', 'jump', 'bridge', 'jump', 'jump', 'spring']);
});

function contact(feature, x, y, vy) {
  const run = createRun(1);
  const platform = { from: 400, to: 500, y: feature === 'spring' ? -43 : 34, feature };
  run.world.platforms = [platform];
  Object.assign(run.cat, { x, y, vy, ground: false });
  stepRun(run, fixedStep);
  return { grounded: run.cat.ground, bounced: Number.isFinite(platform.bouncedAt), contactX: run.cat.landContactX };
}

test('near-edge contacts work on reef and mushroom, including the trailing edge of the cap', () => {
  assert.deepEqual(contact('reef', 382, 33, 152), { grounded: true, bounced: false, contactX: 405 });
  assert.equal(contact('reef', 375, 33, 152).grounded, false);
  assert.equal(contact('reef', 384, 36, 152).grounded, false);
  assert.equal(contact('spring', 383, -24, 152).bounced, true);
  assert.equal(contact('spring', 502, -24, 152).bounced, true);
  for (const [x, y, vy] of [[508, -24, 152], [375, -24, 152], [390, -19, 152], [390, -22, -152]]) {
    assert.equal(contact('spring', x, y, vy).bounced, false);
  }
});

test('the mushroom works at maximum speed after either entrance grade and a rock jump', () => {
  for (const rise of [0, -26]) {
    const run = createRun(1);
    const springStart = 1315;
    run.world.platforms = [
      { from: 950, to: springStart, y: rise },
      ...run.world.platforms.filter(platform => platform.from >= springStart),
    ];
    run.world.pebbles = [{ x: springStart - 155, y: rise, w: 61, h: 34 }];
    Object.assign(run.cat, { x: springStart - 300, y: rise });
    run.elapsed = 35;
    advance(run, springStart - 200);
    queueJump(run);
    advance(run, springStart + 80);
    queueJump(run);
    advance(run, 2005);
    assert.equal(run.cat.y, -116);
    assert.ok(Number.isFinite(run.world.platforms.find(p => p.feature === 'spring').bouncedAt));
  }
});

test('same seed generates the same route independent of viewport and generation cadence', () => {
  const dense = createWorld(1729);
  const sparse = createWorld(1729);
  const other = createWorld(1730);
  for (let x = 0; x <= 120_000; x += 120) growWorld(dense, x);
  for (let x = 0; x <= 120_000; x += 2000) {
    growWorld(sparse, x);
    growWorld(other, x);
  }
  const ahead = world => ({
    end: world.end,
    platforms: world.platforms.filter(p => p.to >= 120_000),
    pebbles: world.pebbles.filter(p => p.x >= 120_000),
    palms: world.palms.filter(p => p.x >= 120_000),
  });
  assert.deepEqual(ahead(dense), ahead(sparse));
  assert.notDeepEqual(ahead(dense), ahead(other));
  assert.ok(dense.platforms.length < 40, 'long runs retain a bounded collision set');
});

test('the opening treat enables water running and breaks the first crate', () => {
  const run = createRun(1);
  const events = [];
  advance(run, 310);
  queueJump(run);
  const emit = event => events.push(event);
  advance(run, 375, emit);
  assert.equal(run.world.treats[0].collected, true);
  assert.ok(run.powerUntil > run.elapsed + 5.5);
  advance(run, 640, emit);
  assert.equal(run.onWater, true);
  advance(run, 975, emit);
  assert.equal(run.onWater, false);
  assert.equal(run.cat.y, 0);
  assert.ok(Number.isFinite(run.world.pebbles[0].brokenAt));
  assert.deepEqual(events, ['jump', 'power', 'water-run', 'break']);
});

test('power expires at six seconds and restores normal speed and water collisions', () => {
  const dry = createRun(1);
  advance(dry, 310);
  queueJump(dry);
  advance(dry, 350);
  assert.ok(dry.powerUntil > 6);
  const expires = dry.powerUntil;
  dry.world.platforms = [{ from: 0, to: 10000, y: 0 }];
  dry.world.pebbles = [];
  dry.world.treats = [];
  dry.world.end = 10000;
  Object.assign(dry.cat, { x: 400, y: 0, ground: true, vy: 0 });
  dry.elapsed = expires - fixedStep * 1.5;
  const x = dry.cat.x;
  stepRun(dry, fixedStep);
  const boostedDistance = dry.cat.x - x;
  const nextX = dry.cat.x;
  stepRun(dry, fixedStep);
  const normalSpeed = 248 + Math.min(128, dry.elapsed * 4.3);
  assert.ok(Math.abs(dry.cat.x - nextX - normalSpeed * fixedStep) < 1e-8);
  assert.ok(boostedDistance > normalSpeed * fixedStep);

  dry.world.platforms = [];
  Object.assign(dry.cat, { y: 75, vy: 0, ground: false });
  dry.onWater = true;
  let failure;
  for (let i = 0; i < 24 && !failure; i++) failure = stepRun(dry, fixedStep);
  assert.equal(failure, 'water');
});

test('the treat accelerates the runner and tapers back to normal speed', () => {
  const run = createRun(1);
  run.world.platforms = [{ from: 0, to: 10000, y: 0 }];
  run.world.treats = [];
  const distanceAt = remaining => {
    run.powerUntil = run.elapsed + remaining;
    const before = run.cat.x;
    stepRun(run, fixedStep);
    const normalDistance = (248 + Math.min(128, run.elapsed * 4.3)) * fixedStep;
    return (run.cat.x - before) / normalDistance;
  };
  assert.ok(distanceAt(5.95) < 1.1);
  assert.ok(Math.abs(distanceAt(4) - 1.24) < 1e-9);
  assert.ok(distanceAt(.25) < 1.1);
  assert.ok(Math.abs(distanceAt(0) - 1) < 1e-9);
});
