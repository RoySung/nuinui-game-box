import assert from 'node:assert/strict';
import test from 'node:test';
import { createRunLeaderboardUI } from '../src/leaderboard-ui.js';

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
    'opening-leaderboard',
    'leaderboard-dialog',
    'leaderboard-close',
    'leaderboard-retry',
    'leaderboard-status',
    'leaderboard-list',
    'card-leaderboard',
    'card-leaderboard-form',
    'card-leaderboard-name',
    'card-leaderboard-submit',
    'card-leaderboard-feedback',
    'card-leaderboard-view',
  ];
  const elements = new Map(ids.map((id) => [id, createElement('div')]));
  elements.get('opening-leaderboard').hidden = true;
  elements.get('card-leaderboard').hidden = true;
  elements.get('card-leaderboard-view').hidden = true;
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

test('SDK load failure is not permanently cached and enables retry', async () => {
  const { doc, elements } = createFakeDocument();
  let attempts = 0;
  const ui = createRunLeaderboardUI({
    doc,
    importSdk: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('offline');
      return {
        isFirebaseConfigured: true,
        readSavedPlayerName: () => '',
        createLeaderboardClient: () => ({
          fetchTop: async () => [{ id: 'u1', name: 'Nui', score: 120 }],
          getCurrentUid: async () => 'u1',
          checkQualification: async () => ({ qualifies: false }),
          submit: async () => ({ uid: 'u1' }),
        }),
      };
    },
  });

  await ui.refreshDialog();
  assert.equal(attempts, 1);
  assert.equal(elements.get('leaderboard-status').textContent, 'Could not load leaderboard.');
  assert.equal(elements.get('leaderboard-retry').hidden, false);

  await ui.refreshDialog();
  assert.equal(attempts, 2);
  assert.equal(elements.get('leaderboard-retry').hidden, true);
  assert.equal(elements.get('leaderboard-list').hidden, false);
  assert.equal(elements.get('leaderboard-list').children.length, 1);
  assert.equal(elements.get('leaderboard-list').children[0].classList.contains('is-self'), true);
});

test('refreshDialog ignores stale responses when triggered rapidly', async () => {
  const { doc, elements } = createFakeDocument();
  const first = deferred();
  const second = deferred();
  const firstStarted = deferred();
  let call = 0;

  const ui = createRunLeaderboardUI({
    doc,
    importSdk: async () => ({
      isFirebaseConfigured: true,
      readSavedPlayerName: () => '',
      createLeaderboardClient: () => ({
        fetchTop: () => {
          call += 1;
          if (call === 1) {
            firstStarted.resolve();
            return first.promise;
          }
          return second.promise;
        },
        getCurrentUid: async () => null,
        checkQualification: async () => ({ qualifies: false }),
        submit: async () => ({ uid: 'u1' }),
      }),
    }),
  });

  const p1 = ui.refreshDialog();
  await firstStarted.promise;
  const p2 = ui.refreshDialog();

  second.resolve([{ id: 'u2', name: 'Newest', score: 300 }]);
  await p2;
  first.resolve([
    { id: 'u1', name: 'Stale1', score: 100 },
    { id: 'u3', name: 'Stale2', score: 50 },
  ]);
  await p1;

  const rows = elements.get('leaderboard-list').children;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].children[1].textContent, 'Newest');
});

test('checkRun ignores stale qualification after resetRun and guards double submit', async () => {
  const { doc, elements } = createFakeDocument();
  const staleCheck = deferred();
  const submitGate = deferred();
  let checkCalls = 0;
  let submitCalls = 0;

  const ui = createRunLeaderboardUI({
    doc,
    importSdk: async () => ({
      isFirebaseConfigured: true,
      readSavedPlayerName: () => 'NuiNui',
      createLeaderboardClient: () => ({
        fetchTop: async () => [],
        getCurrentUid: async () => null,
        checkQualification: () => {
          checkCalls += 1;
          return checkCalls === 1
            ? staleCheck.promise
            : Promise.resolve({ qualifies: true });
        },
        submit: () => {
          submitCalls += 1;
          return submitGate.promise;
        },
      }),
    }),
  });

  const firstRunCheck = ui.checkRun(150);
  ui.resetRun();
  staleCheck.resolve({ qualifies: true });
  await firstRunCheck;
  assert.equal(elements.get('card-leaderboard').hidden, true);
  assert.equal(ui.isBlockingRestart(), false);

  await ui.checkRun(220);
  assert.equal(elements.get('card-leaderboard').hidden, false);
  assert.equal(elements.get('card-leaderboard-name').value, 'NuiNui');
  assert.equal(ui.isBlockingRestart(), true);

  const form = elements.get('card-leaderboard-form');
  const submit1 = form.dispatch('submit');
  const submit2 = form.dispatch('submit');
  assert.equal(elements.get('card-leaderboard-submit').disabled, true);

  submitGate.resolve({ uid: 'u1' });
  await Promise.all([submit1, submit2]);

  assert.equal(submitCalls, 1);
  assert.equal(form.hidden, true);
  assert.equal(elements.get('card-leaderboard-feedback').textContent, 'Score saved.');
  assert.equal(elements.get('card-leaderboard-view').hidden, false);
  assert.equal(ui.isBlockingRestart(), false);
});
