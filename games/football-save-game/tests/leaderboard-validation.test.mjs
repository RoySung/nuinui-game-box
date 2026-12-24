import assert from 'node:assert/strict';
import test from 'node:test';
import {
  doesScoreQualifyForLeaderboard,
  isValidLeaderboardScore,
  prepareLeaderboardSubmission,
  sanitizeLeaderboardName,
} from '../src/leaderboard-validation.ts';

test('sanitizeLeaderboardName trims whitespace and enforces max length', () => {
  assert.equal(sanitizeLeaderboardName('   '), '');
  assert.equal(sanitizeLeaderboardName('  NuiNui  '), 'NuiNui');
  assert.equal(sanitizeLeaderboardName('123456789012345'), '123456789012');
});

test('isValidLeaderboardScore accepts only integers within 1..100', () => {
  for (const invalid of [-5, 0, 1.5, 101, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(isValidLeaderboardScore(invalid), false);
  }
  for (const valid of [1, 25, 100]) {
    assert.equal(isValidLeaderboardScore(valid), true);
  }
});

test('prepareLeaderboardSubmission validates name and score', () => {
  assert.deepEqual(prepareLeaderboardSubmission('  Roy  ', 18), {
    name: 'Roy',
    score: 18,
  });
  assert.throws(() => prepareLeaderboardSubmission('   ', 18), /name/i);
  assert.throws(() => prepareLeaderboardSubmission('Roy', 0), /score/i);
  assert.throws(() => prepareLeaderboardSubmission('Roy', 101), /score/i);
});

test('doesScoreQualifyForLeaderboard enforces top-10 cutoff and per-user high score', () => {
  assert.equal(doesScoreQualifyForLeaderboard([], 1, null), true);
  assert.equal(doesScoreQualifyForLeaderboard([], 0, null), false);

  const shortBoard = [
    { id: 'uid-1', score: 20 },
    { id: 'uid-2', score: 10 },
  ];
  assert.equal(doesScoreQualifyForLeaderboard(shortBoard, 5, 'uid-3'), true);
  assert.equal(doesScoreQualifyForLeaderboard(shortBoard, 20, 'uid-1'), false);
  assert.equal(doesScoreQualifyForLeaderboard(shortBoard, 15, 'uid-1'), false);
  assert.equal(doesScoreQualifyForLeaderboard(shortBoard, 21, 'uid-1'), true);
  assert.equal(doesScoreQualifyForLeaderboard(shortBoard, 0, 'uid-3'), false);

  const fullBoard = Array.from({ length: 10 }, (_, index) => ({
    id: `uid-${index + 1}`,
    score: 30 - index * 2,
  }));
  // Lowest score on fullBoard is 12
  assert.equal(doesScoreQualifyForLeaderboard(fullBoard, 12, 'uid-new'), false);
  assert.equal(doesScoreQualifyForLeaderboard(fullBoard, 13, 'uid-new'), true);
  assert.equal(doesScoreQualifyForLeaderboard(fullBoard, 25, 'uid-1'), false);
  assert.equal(doesScoreQualifyForLeaderboard(fullBoard, 31, 'uid-1'), true);
});
