import { getCopy, onLanguageChange } from './i18n.mjs';

const SHARED_SDK_URL = '../../shared/leaderboard.js';

function isEditableElement(target) {
  return Boolean(
    target &&
      typeof target.closest === 'function' &&
      target.closest('input, textarea, select, [contenteditable]'),
  );
}

export function createRun3dLeaderboardUI({
  doc = document,
  importSdk = () => import(SHARED_SDK_URL),
} = {}) {
  const enabled = doc.body?.dataset?.leaderboard === '1';
  const openWrap = doc.getElementById('opening-leaderboard-wrap');
  const openButton = doc.getElementById('opening-leaderboard');
  const dialog = doc.getElementById('leaderboard-dialog');
  const closeButton = doc.getElementById('leaderboard-close');
  const retryButton = doc.getElementById('leaderboard-retry');
  const statusEl = doc.getElementById('leaderboard-status');
  const listEl = doc.getElementById('leaderboard-list');
  const panelBox = doc.getElementById('panel-leaderboard');
  const form = doc.getElementById('panel-leaderboard-form');
  const nameInput = doc.getElementById('panel-leaderboard-name');
  const submitButton = doc.getElementById('panel-leaderboard-submit');
  const feedbackEl = doc.getElementById('panel-leaderboard-feedback');
  const viewButton = doc.getElementById('panel-leaderboard-view');

  let sdkPromise = null;
  let client = null;
  let runId = 0;
  let fetchSeq = 0;
  let pendingRun = null;
  let submitting = false;
  let submittedRunId = -1;
  let lastTrigger = null;
  let dialogState = 'idle';
  let lastEntries = [];
  let lastUid = null;
  let feedbackKey = null;

  async function loadSdk() {
    if (!enabled) return { sdk: null, failed: false };
    if (!sdkPromise) {
      sdkPromise = Promise.resolve()
        .then(() => importSdk())
        .catch(() => {
          sdkPromise = null;
          return null;
        });
    }
    const sdk = await sdkPromise;
    if (!sdk) return { sdk: null, failed: true };
    if (!sdk.isFirebaseConfigured) return { sdk: null, failed: false };
    if (!client) client = sdk.createLeaderboardClient('nuinui-run-3d');
    return { sdk, failed: false };
  }

  function renderEntries(entries, currentUid) {
    const copy = getCopy();
    lastEntries = entries;
    lastUid = currentUid;
    dialogState = 'entries';
    listEl.replaceChildren();
    if (!entries.length) {
      statusEl.textContent = copy.leaderboardEmpty;
      statusEl.hidden = false;
      listEl.hidden = true;
      return;
    }

    statusEl.hidden = true;
    listEl.hidden = false;
    entries.forEach((entry, index) => {
      const item = doc.createElement('li');
      item.className = 'leaderboard-row';
      if (currentUid && entry.id === currentUid) {
        item.classList.add('is-self');
      }

      const rank = doc.createElement('span');
      rank.className = 'leaderboard-rank';
      rank.textContent = String(index + 1);

      const identity = doc.createElement('span');
      identity.className = 'leaderboard-identity';

      const name = doc.createElement('span');
      name.className = 'leaderboard-name';
      name.textContent = entry.name;
      identity.append(name);

      if (typeof entry.distance === 'number' && typeof entry.fish === 'number') {
        const meta = doc.createElement('span');
        meta.className = 'leaderboard-meta';
        meta.textContent = copy.leaderboardMeta(entry.distance, entry.fish);
        identity.append(meta);
      }

      const score = doc.createElement('span');
      score.className = 'leaderboard-score';
      score.textContent = copy.leaderboardScore(entry.score);

      item.append(rank, identity, score);
      listEl.append(item);
    });
  }

  async function refreshDialog() {
    const activeFetch = ++fetchSeq;
    const copy = getCopy();
    dialogState = 'loading';
    retryButton.hidden = true;
    listEl.hidden = true;
    statusEl.textContent = copy.leaderboardLoading;
    statusEl.hidden = false;

    const { sdk, failed } = await loadSdk();
    if (activeFetch !== fetchSeq) return;
    if (!sdk || !client) {
      dialogState = failed ? 'error' : 'unavailable';
      statusEl.textContent = failed
        ? getCopy().leaderboardFetchError
        : getCopy().leaderboardUnavailable;
      retryButton.hidden = !failed;
      return;
    }

    try {
      const [entries, currentUid] = await Promise.all([
        client.fetchTop(),
        client.getCurrentUid(),
      ]);
      if (activeFetch !== fetchSeq) return;
      renderEntries(entries, currentUid);
    } catch {
      if (activeFetch !== fetchSeq) return;
      dialogState = 'error';
      statusEl.textContent = getCopy().leaderboardFetchError;
      retryButton.hidden = false;
    }
  }

  function openDialog(trigger = null) {
    if (!enabled || !dialog) return;
    lastTrigger = trigger;
    if (!dialog.open) dialog.showModal();
    refreshDialog();
  }

  function closeDialog() {
    if (dialog?.open) dialog.close();
  }

  function resetRun() {
    runId += 1;
    pendingRun = null;
    submitting = false;
    submittedRunId = -1;
    feedbackKey = null;
    if (!panelBox) return;
    panelBox.hidden = true;
    form.hidden = false;
    viewButton.hidden = true;
    feedbackEl.textContent = '';
    feedbackEl.hidden = true;
    feedbackEl.classList.remove('is-error');
    submitButton.disabled = false;
    submitButton.textContent = getCopy().submitScore;
  }

  async function checkRun(distance, fish) {
    const score = distance + fish * 10;
    if (!enabled || !panelBox || !Number.isInteger(score) || score < 1) return;
    const activeRun = runId;
    pendingRun = { distance, fish, score };
    const { sdk } = await loadSdk();
    if (!sdk || !client || activeRun !== runId) return;

    try {
      const { qualifies } = await client.checkQualification(score);
      if (!qualifies || activeRun !== runId) return;
      nameInput.value = sdk.readSavedPlayerName();
      panelBox.hidden = false;
    } catch {
      // Fail silently on background qualification checks.
    }
  }

  if (enabled && openWrap && openButton) {
    openWrap.hidden = false;
    openButton.addEventListener('click', () => openDialog(openButton));
  }

  closeButton?.addEventListener('click', closeDialog);
  retryButton?.addEventListener('click', refreshDialog);
  viewButton?.addEventListener('click', () => openDialog(viewButton));

  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog();
  });

  dialog?.addEventListener('close', () => {
    if (lastTrigger && !lastTrigger.hidden && lastTrigger.isConnected) {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting || submittedRunId === runId || !pendingRun) return;

    const activeRun = runId;
    const submission = pendingRun;
    const rawName = nameInput.value.trim();
    if (!rawName) {
      feedbackKey = 'leaderboardNameRequired';
      feedbackEl.textContent = getCopy().leaderboardNameRequired;
      feedbackEl.classList.add('is-error');
      feedbackEl.hidden = false;
      nameInput.focus();
      return;
    }

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = getCopy().submittingScore;
    feedbackKey = null;
    feedbackEl.hidden = true;
    feedbackEl.classList.remove('is-error');

    try {
      const { sdk } = await loadSdk();
      if (!sdk || !client) throw new Error('Leaderboard unavailable');
      if (activeRun !== runId) return;
      const { uid } = await client.submit({
        name: rawName,
        ...submission,
      });
      if (activeRun !== runId) return;
      submittedRunId = activeRun;
      form.hidden = true;
      feedbackKey = 'leaderboardSubmitSuccess';
      feedbackEl.textContent = getCopy().leaderboardSubmitSuccess;
      feedbackEl.hidden = false;
      viewButton.hidden = false;
      submitting = false;

      const entries = await client.fetchTop().catch(() => []);
      if (activeRun === runId && entries.some((entry) => entry.id === uid && entry.score === submission.score)) {
        feedbackKey = 'leaderboardSubmitRanked';
        feedbackEl.textContent = getCopy().leaderboardSubmitRanked;
      }
    } catch {
      if (activeRun !== runId) return;
      feedbackKey = 'leaderboardSubmitError';
      feedbackEl.textContent = getCopy().leaderboardSubmitError;
      feedbackEl.classList.add('is-error');
      feedbackEl.hidden = false;
      submitButton.disabled = false;
      submitButton.textContent = getCopy().submitScore;
    } finally {
      if (activeRun === runId) submitting = false;
    }
  });

  const unsubscribeLanguage = onLanguageChange((_, copy) => {
    if (submitButton) {
      submitButton.textContent = submitting ? copy.submittingScore : copy.submitScore;
    }
    if (feedbackEl && feedbackKey && !feedbackEl.hidden) {
      feedbackEl.textContent = copy[feedbackKey];
    }
    if (dialogState === 'entries') {
      renderEntries(lastEntries, lastUid);
    } else if (dialogState === 'loading') {
      statusEl.textContent = copy.leaderboardLoading;
    } else if (dialogState === 'unavailable') {
      statusEl.textContent = copy.leaderboardUnavailable;
    } else if (dialogState === 'error') {
      statusEl.textContent = copy.leaderboardFetchError;
    }
  });

  return {
    resetRun,
    checkRun,
    refreshDialog,
    destroy: unsubscribeLanguage,
    isBlockingInput(target) {
      return Boolean(dialog?.open) || isEditableElement(target);
    },
  };
}
