const SHARED_SDK_URL = '../../shared/leaderboard.js';

function isEditableElement(target) {
  return Boolean(
    target &&
      typeof target.closest === 'function' &&
      target.closest('input, textarea, select, [contenteditable]'),
  );
}

export function createRunLeaderboardUI({
  doc = document,
  importSdk = () => import(SHARED_SDK_URL),
} = {}) {
  const enabled = doc.body?.dataset?.leaderboard === '1';
  const openButton = doc.getElementById('opening-leaderboard');
  const dialog = doc.getElementById('leaderboard-dialog');
  const closeButton = doc.getElementById('leaderboard-close');
  const retryButton = doc.getElementById('leaderboard-retry');
  const statusEl = doc.getElementById('leaderboard-status');
  const listEl = doc.getElementById('leaderboard-list');
  const cardBox = doc.getElementById('card-leaderboard');
  const form = doc.getElementById('card-leaderboard-form');
  const nameInput = doc.getElementById('card-leaderboard-name');
  const submitButton = doc.getElementById('card-leaderboard-submit');
  const feedbackEl = doc.getElementById('card-leaderboard-feedback');
  const viewButton = doc.getElementById('card-leaderboard-view');

  let sdkPromise = null;
  let client = null;
  let runId = 0;
  let fetchSeq = 0;
  let pendingScore = 0;
  let submitting = false;
  let submittedRunId = -1;
  let lastTrigger = null;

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
    if (!client) client = sdk.createLeaderboardClient('nuinui-run');
    return { sdk, failed: false };
  }

  function renderEntries(entries, currentUid) {
    listEl.replaceChildren();
    if (!entries.length) {
      statusEl.textContent = 'No scores yet. Be the first!';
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

      const name = doc.createElement('span');
      name.className = 'leaderboard-name';
      name.textContent = entry.name;

      const score = doc.createElement('span');
      score.className = 'leaderboard-score';
      score.textContent = `${entry.score} m`;

      item.append(rank, name, score);
      listEl.append(item);
    });
  }

  async function refreshDialog() {
    const activeFetch = ++fetchSeq;
    retryButton.hidden = true;
    listEl.hidden = true;
    statusEl.textContent = 'Loading leaderboard…';
    statusEl.hidden = false;

    const { sdk, failed } = await loadSdk();
    if (activeFetch !== fetchSeq) return;
    if (!sdk || !client) {
      statusEl.textContent = failed
        ? 'Could not load leaderboard.'
        : 'Leaderboard is unavailable.';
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
      statusEl.textContent = 'Could not load leaderboard.';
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
    pendingScore = 0;
    submitting = false;
    submittedRunId = -1;
    if (!cardBox) return;
    cardBox.hidden = true;
    form.hidden = false;
    viewButton.hidden = true;
    feedbackEl.textContent = '';
    feedbackEl.hidden = true;
    feedbackEl.classList.remove('is-error');
    submitButton.disabled = false;
    submitButton.textContent = 'Submit';
  }

  async function checkRun(meters) {
    if (!enabled || !cardBox || !Number.isInteger(meters) || meters < 1) return;
    const activeRun = runId;
    pendingScore = meters;
    const { sdk } = await loadSdk();
    if (!sdk || !client || activeRun !== runId) return;

    try {
      const { qualifies } = await client.checkQualification(meters);
      if (!qualifies || activeRun !== runId) return;
      nameInput.value = sdk.readSavedPlayerName();
      cardBox.hidden = false;
    } catch {
      // Fail silently on background qualification checks.
    }
  }

  if (enabled && openButton) {
    openButton.hidden = false;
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
    if (submitting || submittedRunId === runId) return;

    const activeRun = runId;
    const score = pendingScore;
    const rawName = nameInput.value.trim();
    if (!rawName) {
      feedbackEl.textContent = 'Please enter a name.';
      feedbackEl.classList.add('is-error');
      feedbackEl.hidden = false;
      nameInput.focus();
      return;
    }

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = 'Saving…';
    feedbackEl.hidden = true;
    feedbackEl.classList.remove('is-error');

    try {
      const { sdk } = await loadSdk();
      if (!sdk || !client) throw new Error('Leaderboard unavailable');
      if (activeRun !== runId) return;
      const { uid } = await client.submit({ name: rawName, score });
      if (activeRun !== runId) return;
      submittedRunId = activeRun;
      form.hidden = true;
      feedbackEl.textContent = 'Score saved.';
      feedbackEl.hidden = false;
      viewButton.hidden = false;
      submitting = false;

      const entries = await client.fetchTop().catch(() => []);
      if (activeRun === runId && entries.some((entry) => entry.id === uid && entry.score === score)) {
        feedbackEl.textContent = 'Score saved. You made the Top 10!';
      }
    } catch {
      if (activeRun !== runId) return;
      feedbackEl.textContent = 'Save failed. Please try again.';
      feedbackEl.classList.add('is-error');
      feedbackEl.hidden = false;
      submitButton.disabled = false;
      submitButton.textContent = 'Submit';
    } finally {
      if (activeRun === runId) submitting = false;
    }
  });

  return {
    resetRun,
    checkRun,
    refreshDialog,
    isBlockingRestart() {
      return submitting || Boolean(cardBox && !cardBox.hidden && !form?.hidden);
    },
    isBlockingInput(target) {
      return Boolean(dialog?.open) || isEditableElement(target);
    },
  };
}
