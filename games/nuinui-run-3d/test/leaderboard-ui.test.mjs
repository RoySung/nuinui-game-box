import assert from 'node:assert/strict';
import test from 'node:test';
import { setLanguage } from '../src/i18n.mjs';
import { createRun3dLeaderboardUI } from '../src/leaderboard-ui.mjs';

function createElement(tag) {
  const listeners = new Map();
  const classes = new Set();
  const children = [];
  const element = {
    tagName: tag.toUpperCase(),
    hidden: false,
    disabled: false,
    open: false,
    value: '',
    textContent: '',
    className: '',
    isConnected: true,
    children,
    classList: {
      add(name) {
        classes.add(name);
      },
      remove(name) {
        classes.delete(name);
      },
      contains(name) {
        return classes.has(name);
      },
    },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(listener);
    },
    async dispatch(type, event = {}) {
      const handlers = listeners.get(type) ?? [];
      for (const handler of handlers) {
        await handler({ preventDefault() {}, target: element, ...event });
      }
    },
    append(...nodes) {
      children.push(...nodes);
    },
    replaceChildren(...nodes) {
      children.length = 0;
      children.push(...nodes);
    },
    showModal() {
      element.open = true;
    },
    close() {
      element.open = false;
      void element.dispatch('close');
    },
    focus() {},
  };
  return element;
}

function createFakeDocument({ enabled = true } = {}) {
  const ids = [
    'opening-leaderboard-wrap',
    'opening-leaderboard',
    'leaderboard-dialog',
    'leaderboard-close',
    'leaderboard-retry',
    'leaderboard-status',
    'leaderboard-list',
    'panel-leaderboard',
    'panel-leaderboard-form',
    'panel-leaderboard-name',
    'panel-leaderboard-submit',
    'panel-leaderboard-feedback',
    'panel-leaderboard-view',
  ];
  const elements = new Map(ids.map((id) => [id, createElement('div')]));
  elements.get('opening-leaderboard-wrap').hidden = true;
  elements.get('panel-leaderboard').hidden = true;
  elements.get('panel-leaderboard-view').hidden = true;
  elements.get('leaderboard-retry').hidden = true;
  elements.get('leaderboard-list').hidden = true;

  return {
    elements,
    doc: {
      body: { dataset: enabled ? { leaderboard: '1' } : {} },
      getElementById(id) {
        return elements.get(id) ?? null;
      },
      createElement,
    },
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('3D leaderboard retries SDK load after transient failure and updates locale copy', async () => {
  setLanguage('zh-TW', { doc: null });
  const { doc, elements } = createFakeDocument();
  let attempts = 0;

  const ui = createRun3dLeaderboardUI({
    doc,
    importSdk: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('network error');
      return {
        isFirebaseConfigured: true,
        readSavedPlayerName: () => '海島貓',
        createLeaderboardClient: () => ({
          fetchTop: async () => [
            { id: 'u1', name: '海島貓', distance: 500, fish: 12, score: 620 },
          ],
          getCurrentUid: async () => 'u1',
          checkQualification: async () => ({ qualifies: true }),
          submit: async () => ({ uid: 'u1' }),
        }),
      };
    },
  });

  try {
    await ui.refreshDialog();
    assert.equal(attempts, 1);
    assert.equal(elements.get('leaderboard-retry').hidden, false);
    assert.equal(elements.get('leaderboard-status').textContent, '讀取排行榜失敗，請稍後再試。');

    setLanguage('en', { doc: null });
    assert.equal(elements.get('leaderboard-status').textContent, 'Failed to load leaderboard. Please try again.');

    await ui.refreshDialog();
    assert.equal(attempts, 2);
    assert.equal(elements.get('leaderboard-retry').hidden, true);
    const rows = elements.get('leaderboard-list').children;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].children[2].textContent, '620 pts');

    setLanguage('zh-TW', { doc: null });
    assert.equal(elements.get('leaderboard-list').children[0].children[2].textContent, '620 分');
  } finally {
    ui.destroy();
  }
});

test('3D leaderboard ignores stale dialog refreshes and stale run checks', async () => {
  setLanguage('en', { doc: null });
  const { doc, elements } = createFakeDocument();
  const firstFetch = deferred();
  const secondFetch = deferred();
  const firstStarted = deferred();
  const staleCheck = deferred();
  let fetchCount = 0;

  const ui = createRun3dLeaderboardUI({
    doc,
    importSdk: async () => ({
      isFirebaseConfigured: true,
      readSavedPlayerName: () => 'Cat',
      createLeaderboardClient: () => ({
        fetchTop: () => {
          fetchCount += 1;
          if (fetchCount === 1) {
            firstStarted.resolve();
            return firstFetch.promise;
          }
          return secondFetch.promise;
        },
        getCurrentUid: async () => null,
        checkQualification: () => staleCheck.promise,
        submit: async () => ({ uid: 'u1' }),
      }),
    }),
  });

  try {
    const p1 = ui.refreshDialog();
    await firstStarted.promise;
    const p2 = ui.refreshDialog();
    secondFetch.resolve([{ id: 'u2', name: 'Fresh', distance: 300, fish: 5, score: 350 }]);
    await p2;
    firstFetch.resolve([
      { id: 'u1', name: 'Old1', distance: 100, fish: 1, score: 110 },
      { id: 'u3', name: 'Old2', distance: 80, fish: 0, score: 80 },
    ]);
    await p1;

    assert.equal(elements.get('leaderboard-list').children.length, 1);
    assert.equal(elements.get('leaderboard-list').children[0].children[1].children[0].textContent, 'Fresh');

    const checkPromise = ui.checkRun(400, 10);
    ui.resetRun();
    staleCheck.resolve({ qualifies: true });
    await checkPromise;
    assert.equal(elements.get('panel-leaderboard').hidden, true);
  } finally {
    ui.destroy();
  }
});

test('3D leaderboard confirms a Top 10 result separately from saving', async () => {
  setLanguage('en', { doc: null });
  const { doc, elements } = createFakeDocument();
  const ranking = deferred();
  const rankingStarted = deferred();
  const ui = createRun3dLeaderboardUI({
    doc,
    importSdk: async () => ({
      isFirebaseConfigured: true,
      readSavedPlayerName: () => 'Cat',
      createLeaderboardClient: () => ({
        checkQualification: async () => ({ qualifies: true }),
        submit: async () => ({ uid: 'u1' }),
        fetchTop: () => {
          rankingStarted.resolve();
          return ranking.promise;
        },
      }),
    }),
  });

  try {
    await ui.checkRun(400, 10);
    const submit = elements.get('panel-leaderboard-form').dispatch('submit');
    await rankingStarted.promise;
    const feedback = elements.get('panel-leaderboard-feedback');
    assert.equal(feedback.textContent, 'Score saved.');

    setLanguage('zh-TW', { doc: null });
    assert.equal(feedback.textContent, '分數已儲存。');
    ranking.resolve([{ id: 'u1', score: 500 }]);
    await submit;
    assert.equal(feedback.textContent, '分數已儲存，成功進入 Top 10！');
  } finally {
    ui.destroy();
  }
});
