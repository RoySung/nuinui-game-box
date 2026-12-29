import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRun3dScore,
  doesScoreQualifyForLeaderboard,
  isValidLeaderboardScore,
  prepareLeaderboardSubmission,
  sanitizeLeaderboardName,
} from './validation.js';

test('sanitizeLeaderboardName trims whitespace and truncates to 12 chars', () => {
  assert.equal(sanitizeLeaderboardName('  NuiNui  '), 'NuiNui');
  assert.equal(sanitizeLeaderboardName('123456789012345'), '123456789012');
  assert.equal(sanitizeLeaderboardName('12345678901 abc'), '12345678901');
  assert.equal(sanitizeLeaderboardName('   '), '');
});

test('football-save-game score bounds and submission', () => {
  assert.equal(isValidLeaderboardScore('football-save-game', 1), true);
  assert.equal(isValidLeaderboardScore('football-save-game', 100), true);
  assert.equal(isValidLeaderboardScore('football-save-game', 0), false);
  assert.equal(isValidLeaderboardScore('football-save-game', 101), false);
  assert.equal(isValidLeaderboardScore('football-save-game', 10.5), false);

  assert.deepEqual(
    prepareLeaderboardSubmission('football-save-game', {
      name: '  Keeper  ',
      score: 18,
    }),
    { name: 'Keeper', score: 18 },
  );
});

test('nuinui-run score bounds and submission', () => {
  assert.equal(isValidLeaderboardScore('nuinui-run', 1), true);
  assert.equal(isValidLeaderboardScore('nuinui-run', 100000), true);
  assert.equal(isValidLeaderboardScore('nuinui-run', 0), false);
  assert.equal(isValidLeaderboardScore('nuinui-run', 100001), false);

  assert.deepEqual(
    prepareLeaderboardSubmission('nuinui-run', { name: 'Runner', score: 452 }),
    { name: 'Runner', score: 452 },
  );
  assert.throws(
    () => prepareLeaderboardSubmission('nuinui-run', { name: '   ', score: 50 }),
    /Player name is required/,
  );
});

test('nuinui-run-3d computes combined score and enforces distance/fish bounds', () => {
  assert.equal(calculateRun3dScore(720, 197), 2690);
  assert.equal(isValidLeaderboardScore('nuinui-run-3d', 2690), true);
  assert.equal(isValidLeaderboardScore('nuinui-run-3d', 2691), false);
  assert.deepEqual(
    prepareLeaderboardSubmission('nuinui-run-3d', {
      name: '  小貓咪  ',
      distance: 500,
      fish: 25,
    }),
    { name: '小貓咪', score: 750, distance: 500, fish: 25 },
  );

  assert.throws(
    () =>
      prepareLeaderboardSubmission('nuinui-run-3d', {
        name: 'Cat',
        distance: 721,
        fish: 0,
      }),
    /Distance must be an integer/,
  );
  assert.throws(
    () =>
      prepareLeaderboardSubmission('nuinui-run-3d', {
        name: 'Cat',
        distance: 100,
        fish: 198,
      }),
    /Fish must be an integer/,
  );
  assert.throws(
    () =>
      prepareLeaderboardSubmission('nuinui-run-3d', {
        name: 'Cat',
        distance: 0,
        fish: 0,
      }),
    /Score must be an integer/,
  );
  assert.throws(
    () =>
      prepareLeaderboardSubmission('nuinui-run-3d', {
        name: 'Cat',
        distance: 100,
        fish: 5,
        score: 999,
      }),
    /Score does not match/,
  );
});

test('doesScoreQualifyForLeaderboard enforces Top 10 and strictly higher personal best', () => {
  const partialBoard = [
    { id: 'u1', score: 500 },
    { id: 'u2', score: 300 },
  ];
  assert.equal(
    doesScoreQualifyForLeaderboard('nuinui-run', partialBoard, 100, 'u3'),
    true,
  );
  assert.equal(
    doesScoreQualifyForLeaderboard('nuinui-run', partialBoard, 300, 'u2'),
    false,
  );
  assert.equal(
    doesScoreQualifyForLeaderboard('nuinui-run', partialBoard, 301, 'u2'),
    true,
  );

  const fullBoard = Array.from({ length: 10 }, (_, index) => ({
    id: `u${index + 1}`,
    score: (10 - index) * 100,
  }));
  assert.equal(
    doesScoreQualifyForLeaderboard('nuinui-run', fullBoard, 100, 'u99'),
    false,
  );
  assert.equal(
    doesScoreQualifyForLeaderboard('nuinui-run', fullBoard, 101, 'u99'),
    true,
  );
  assert.equal(
    doesScoreQualifyForLeaderboard('nuinui-run', fullBoard, 0, 'u99'),
    false,
  );
});
