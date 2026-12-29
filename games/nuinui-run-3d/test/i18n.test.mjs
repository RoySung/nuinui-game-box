import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  LANG_STORAGE_KEY,
  detectLanguage,
  getCopy,
  getLanguage,
  onLanguageChange,
  readSavedLanguage,
  setLanguage,
  translations,
  writeSavedLanguage,
} from '../src/i18n.mjs';
import { reasons } from '../src/run.mjs';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test('detectLanguage prefers saved game-lang and falls back to navigator language', () => {
  assert.equal(
    detectLanguage({ storage: memoryStorage({ [LANG_STORAGE_KEY]: 'en' }), navigatorLanguage: 'zh-TW' }),
    'en',
  );
  assert.equal(
    detectLanguage({ storage: memoryStorage({ [LANG_STORAGE_KEY]: 'zh-TW' }), navigatorLanguage: 'en-US' }),
    'zh-TW',
  );
  assert.equal(
    detectLanguage({ storage: memoryStorage({ [LANG_STORAGE_KEY]: 'fr' }), navigatorLanguage: 'zh-HK' }),
    'zh-TW',
  );
  assert.equal(
    detectLanguage({ storage: memoryStorage(), navigatorLanguage: 'en-US' }),
    'en',
  );
  assert.equal(
    detectLanguage({ storage: memoryStorage(), navigatorLanguage: 'ja-JP' }),
    'en',
  );
});

test('readSavedLanguage and writeSavedLanguage persist normalized values', () => {
  const storage = memoryStorage();
  assert.equal(readSavedLanguage(storage), null);
  writeSavedLanguage('en', storage);
  assert.equal(readSavedLanguage(storage), 'en');
  writeSavedLanguage('zh-TW', storage);
  assert.equal(readSavedLanguage(storage), 'zh-TW');
});

test('zh-TW and en dictionaries define identical keys and cover all obstacle reasons', () => {
  const zhKeys = Object.keys(translations['zh-TW']).sort();
  const enKeys = Object.keys(translations.en).sort();
  assert.deepEqual(enKeys, zhKeys);

  const reasonKeys = Object.keys(reasons).sort();
  assert.deepEqual(Object.keys(translations['zh-TW'].obstacles).sort(), reasonKeys);
  assert.deepEqual(Object.keys(translations.en.obstacles).sort(), reasonKeys);

  assert.equal(translations['zh-TW'].fishLoss(3), '掉了 3 尾鮪魚');
  assert.equal(translations.en.fishLoss(3), 'Dropped 3 tuna');
  assert.equal(translations['zh-TW'].leaderboardMeta(120, 4), '120 m · 4 尾鮪魚');
  assert.equal(translations.en.leaderboardMeta(120, 4), '120 m · 4 tuna');
  assert.equal(translations['zh-TW'].leaderboardScore(160), '160 分');
  assert.equal(translations.en.leaderboardScore(160), '160 pts');
});

test('all data-i18n attributes in index.html resolve to string translations in every locale', async () => {
  const html = await readFile(new URL('../src/index.html', import.meta.url), 'utf8');
  const keys = [
    ...html.matchAll(/data-i18n(?:-(?:aria-label|placeholder))?="([^"]+)"/g),
  ].map(match => match[1]);
  assert.ok(keys.length > 0);
  for (const key of keys) {
    assert.equal(typeof translations['zh-TW'][key], 'string', `Missing zh-TW key: ${key}`);
    assert.equal(typeof translations.en[key], 'string', `Missing en key: ${key}`);
  }
});

test('setLanguage updates current language and notifies listeners', () => {
  const events = [];
  const unsubscribe = onLanguageChange((lang, copy) => {
    events.push({ lang, title: copy.leaderboardTitle });
  });
  try {
    setLanguage('en', { doc: null });
    assert.equal(getLanguage(), 'en');
    assert.equal(getCopy().pauseTitle, 'Take a Breather');

    setLanguage('zh-TW', { doc: null });
    assert.equal(getLanguage(), 'zh-TW');
    assert.equal(getCopy().pauseTitle, '休息一下');

    assert.deepEqual(events, [
      { lang: 'en', title: 'Island Leaderboard Top 10' },
      { lang: 'zh-TW', title: '海島排行榜 Top 10' },
    ]);
  } finally {
    unsubscribe();
  }
});
