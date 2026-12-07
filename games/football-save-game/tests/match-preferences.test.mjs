import assert from 'node:assert/strict';
import test from 'node:test';
import { getMatchDuration } from '../src/match-duration.ts';
import { readBestScore, readPreference, writePreference } from '../src/preferences.ts';

test('match duration falls back for malformed, nonpositive, or unsafe integers', () => {
  for (const search of ['', '?duration=', '?duration=invalid', '?duration=5x', '?duration=1.5', '?duration=0', '?duration=-3', '?duration=9007199254740992']) {
    assert.equal(getMatchDuration(search), 30);
  }
  assert.equal(getMatchDuration('?autoplay=true&duration=8'), 8);
});

test('game preferences also work when the browser denies storage', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new DOMException('Storage denied', 'SecurityError'); },
  });

  assert.equal(readPreference('game-lang'), null);
  assert.equal(readBestScore(), 0);
  writePreference('game-lang', 'zh-TW');
  writePreference('game-best-score', '8');
  assert.equal(readPreference('game-lang'), 'zh-TW');
  assert.equal(readBestScore(), 8);
});
