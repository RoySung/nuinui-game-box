export const LANG_STORAGE_KEY = 'game-lang';

export const translations = {
  'zh-TW': {
    htmlLang: 'zh-Hant',
    metaDescription: '沿著海島沙路，跳過漂流木、鑽過橫桿，收集小鮪魚。',
    homeLabel: '回首頁',
    sceneLabel: '海島跑酷畫面',
    metersLabel: '遊戲進度',
    fishHeldUnit: '尾鮪魚在手上',
    langSwitchLabel: '切換語言',
    soundOnLabel: '關閉背景音樂與音效',
    soundOffLabel: '開啟背景音樂與音效',
    pauseLabel: '暫停',
    boostActive: '無敵衝刺',
    boostEnding: '無敵即將結束',
    boostTimeLabel: '肉泥變身剩餘時間',
    openingLeaderboard: '排行榜',
    openingControls: '左右換道、上滑跳躍、下滑蹲低。也可使用方向鍵。',
    pauseTitle: '休息一下',
    pauseMessage: '貓咪在原地等你。',
    resumeButton: '繼續跑',
    winTitle: '抵達海角！',
    winMessage: '跑完海島路線了！',
    loseTitle: '再跑一次？',
    loseFallbackMessage: '這次跑到這裡',
    restartButton: '重新出發',
    backHomeButton: '回首頁',
    statDistance: '距離',
    statFish: '累計鮪魚',
    statBest: '最遠紀錄',
    fishUnit: ' 尾',
    resultScoreLabel: '綜合分數',
    scoreUnit: ' 分',
    fishLoss: lost => `掉了 ${lost} 尾鮪魚`,
    obstacles: {
      log: { reason: '撞到漂流木了', hint: '靠近時上滑跳過，或先換道' },
      net: { reason: '碰到曬網架了', hint: '靠近時下滑，從網下穿過' },
      tunnel: { reason: '碰到貓隧道了', hint: '靠近洞口時下滑，蹲低鑽過去' },
      crate: { reason: '撞到木箱了', hint: '換道避開，或用肉泥變身撞開' },
    },
    loadingRegionLabel: '載入遊戲',
    loadingPreparing: '正在準備海島跑道…',
    loadingDrawing: '正在繪製開場…',
    loadingReady: '準備就緒',
    loadingFailed: '遊戲載入失敗，請再試一次。',
    loadingProgressLabel: '載入進度',
    loadingRetry: '重新載入',
    leaderboardHeading: '打進 Top 10！輸入暱稱登錄排行榜',
    nicknamePlaceholder: '輸入暱稱',
    nicknameLabel: '玩家暱稱',
    submitScore: '登錄分數',
    submittingScore: '登錄中…',
    viewLeaderboard: '查看排行榜',
    leaderboardTitle: '海島排行榜 Top 10',
    closeLabel: '關閉',
    leaderboardLoading: '正在讀取排行榜…',
    leaderboardEmpty: '目前還沒有紀錄，快來當第一位！',
    leaderboardUnavailable: '目前無法使用排行榜。',
    leaderboardFetchError: '讀取排行榜失敗，請稍後再試。',
    leaderboardRetry: '重試',
    leaderboardMeta: (distance, fish) => `${distance} m · ${fish} 尾鮪魚`,
    leaderboardScore: score => `${score} 分`,
    leaderboardNameRequired: '請輸入暱稱。',
    leaderboardSubmitSuccess: '分數已儲存。',
    leaderboardSubmitRanked: '分數已儲存，成功進入 Top 10！',
    leaderboardSubmitError: '登錄失敗，請再試一次。',
  },
  en: {
    htmlLang: 'en',
    metaDescription: 'Run along the island coast, leap over driftwood, duck under beams, and collect tuna.',
    homeLabel: 'Home',
    sceneLabel: 'Island runner scene',
    metersLabel: 'Run progress',
    fishHeldUnit: ' tuna held',
    langSwitchLabel: 'Switch language',
    soundOnLabel: 'Turn off music and sound effects',
    soundOffLabel: 'Turn on music and sound effects',
    pauseLabel: 'Pause',
    boostActive: 'Invincible Dash',
    boostEnding: 'Dash Ending Soon',
    boostTimeLabel: 'Treat boost time remaining',
    openingLeaderboard: 'Leaderboard',
    openingControls: 'Swipe left or right to switch lanes, up to jump, down to crouch. Arrow keys also work.',
    pauseTitle: 'Take a Breather',
    pauseMessage: 'NuiNui is waiting right here.',
    resumeButton: 'Resume',
    winTitle: 'Cape Reached!',
    winMessage: 'You finished the island course!',
    loseTitle: 'Run Again?',
    loseFallbackMessage: 'End of the run',
    restartButton: 'Run Again',
    backHomeButton: 'Home',
    statDistance: 'Distance',
    statFish: 'Tuna',
    statBest: 'Best',
    fishUnit: '',
    resultScoreLabel: 'Total Score',
    scoreUnit: ' pts',
    fishLoss: lost => `Dropped ${lost} tuna`,
    obstacles: {
      log: { reason: 'Bumped into driftwood', hint: 'Swipe up to jump over it, or switch lanes early' },
      net: { reason: 'Hit a drying net', hint: 'Swipe down as you approach to duck underneath' },
      tunnel: { reason: 'Bumped into a cat tunnel', hint: 'Swipe down at the entrance to crouch through' },
      crate: { reason: 'Crashed into a crate', hint: 'Switch lanes to dodge, or smash through with a treat boost' },
    },
    loadingRegionLabel: 'Loading game',
    loadingPreparing: 'Preparing the island course…',
    loadingDrawing: 'Drawing the opening scene…',
    loadingReady: 'Ready',
    loadingFailed: 'Failed to load the game. Please try again.',
    loadingProgressLabel: 'Loading progress',
    loadingRetry: 'Reload',
    leaderboardHeading: 'Top 10! Enter your nickname for the leaderboard',
    nicknamePlaceholder: 'Enter nickname',
    nicknameLabel: 'Player nickname',
    submitScore: 'Submit Score',
    submittingScore: 'Submitting…',
    viewLeaderboard: 'View Leaderboard',
    leaderboardTitle: 'Island Leaderboard Top 10',
    closeLabel: 'Close',
    leaderboardLoading: 'Loading leaderboard…',
    leaderboardEmpty: 'No scores yet — be the first!',
    leaderboardUnavailable: 'Leaderboard is currently unavailable.',
    leaderboardFetchError: 'Failed to load leaderboard. Please try again.',
    leaderboardRetry: 'Retry',
    leaderboardMeta: (distance, fish) => `${distance} m · ${fish} tuna`,
    leaderboardScore: score => `${score} pts`,
    leaderboardNameRequired: 'Please enter a nickname.',
    leaderboardSubmitSuccess: 'Score saved.',
    leaderboardSubmitRanked: 'Score saved. You made the Top 10!',
    leaderboardSubmitError: 'Failed to submit score. Please try again.',
  },
};

export function normalizeLanguage(lang) {
  return lang === 'en' ? 'en' : 'zh-TW';
}

export function readSavedLanguage(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem(LANG_STORAGE_KEY);
    return saved === 'en' || saved === 'zh-TW' ? saved : null;
  } catch {
    return null;
  }
}

export function writeSavedLanguage(lang, storage = globalThis.localStorage) {
  try {
    storage?.setItem(LANG_STORAGE_KEY, normalizeLanguage(lang));
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export function detectLanguage({
  storage = globalThis.localStorage,
  navigatorLanguage = globalThis.navigator?.language,
} = {}) {
  const saved = readSavedLanguage(storage);
  if (saved) return saved;
  return navigatorLanguage?.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
}

let currentLang = detectLanguage();
const listeners = new Set();

export function getLanguage() {
  return currentLang;
}

export function getCopy(lang = currentLang) {
  return translations[normalizeLanguage(lang)];
}

export function onLanguageChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function applyDocumentTranslations(doc = globalThis.document, lang = currentLang) {
  if (!doc) return;
  const normalized = normalizeLanguage(lang);
  const copy = translations[normalized];

  doc.documentElement.lang = copy.htmlLang;
  const metaDescription = doc.querySelector('meta[name="description"]');
  if (metaDescription) metaDescription.setAttribute('content', copy.metaDescription);

  const homeLink = doc.querySelector('.game-box-home');
  if (homeLink) {
    homeLink.setAttribute('lang', copy.htmlLang);
    homeLink.setAttribute('aria-label', copy.homeLabel);
  }

  for (const element of doc.querySelectorAll('[data-i18n]')) {
    const key = element.dataset.i18n;
    if (typeof copy[key] === 'string') element.textContent = copy[key];
  }
  for (const element of doc.querySelectorAll('[data-i18n-aria-label]')) {
    const key = element.dataset.i18nAriaLabel;
    if (typeof copy[key] === 'string') element.setAttribute('aria-label', copy[key]);
  }
  for (const element of doc.querySelectorAll('[data-i18n-placeholder]')) {
    const key = element.dataset.i18nPlaceholder;
    if (typeof copy[key] === 'string') element.setAttribute('placeholder', copy[key]);
  }
  for (const button of doc.querySelectorAll('.lang-option[data-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === normalized));
  }
}

export function setLanguage(lang, { persist = false, doc = globalThis.document } = {}) {
  const normalized = normalizeLanguage(lang);
  currentLang = normalized;
  if (persist) writeSavedLanguage(normalized);
  applyDocumentTranslations(doc, normalized);
  for (const listener of listeners) listener(normalized, translations[normalized]);
  return normalized;
}
