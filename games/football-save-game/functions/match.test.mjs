import assert from 'node:assert/strict';
import test from 'node:test';
import { createShots, isSaveInTime, LATE_MS, ROUND_MS, SUBMISSION_MS, submissionScore } from './match.mjs';

test('server-generated shots have distinct IDs and close before the match ends', () => {
  for (const random of [() => 0, () => .9]) {
    const shots = createShots(random);
    assert.ok(shots.length > 20);
    for (const [index, shot] of shots.entries()) {
      assert.equal(shot.id, index);
      assert.ok(shot.kickMs < shot.launchMs);
      assert.ok(shot.launchMs < shot.opensMs);
      assert.ok(shot.opensMs < shot.closesMs);
      assert.ok(shot.closesMs <= ROUND_MS);
    }
  }
});

test('a save must refer to a server-issued shot and arrive in its timing window', () => {
  const [shot] = createShots(() => .9);
  assert.equal(isSaveInTime(undefined, shot.opensMs), false);
  assert.equal(isSaveInTime(shot, shot.opensMs - 101), false);
  assert.equal(isSaveInTime(shot, shot.opensMs), true);
  assert.equal(isSaveInTime(shot, shot.closesMs + LATE_MS), true);
  assert.equal(isSaveInTime(shot, shot.closesMs + LATE_MS + 1), false);
});

test('the submission derives its score from accepted saves after the match closes', () => {
  const round = { startsAt: 10_000, saved: [3, 6], score: 99 };
  assert.equal(submissionScore(round, round.startsAt + ROUND_MS), null);
  assert.equal(submissionScore(round, round.startsAt + ROUND_MS + LATE_MS), 2);
  assert.equal(submissionScore(round, round.startsAt + ROUND_MS + SUBMISSION_MS + 1), null);
});
