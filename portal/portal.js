const LANG_STORAGE_KEY = 'game-lang';
const translations = {
  'zh-TW': {
    htmlLang: 'zh-Hant',
    metaDescription: 'NuiNui 的小遊戲合集，從足球守門到海島跑酷。',
    tagline: '從守門到海島跑酷，選一張卡帶就開玩。',
    langSwitchLabel: '切換語言',
    consoleLabel: 'NuiNui 掌機',
    switchCartridgeLabel: '切換卡帶',
    previousGameLabel: '上一款遊戲',
    nextGameLabel: '下一款遊戲',
    libraryHeading: '遊戲卡帶',
    footballDescription: '看準時機撲球，守住球門。',
    runDescription: '跳過水道和石頭，挑戰最遠距離。',
    run3dDescription: '沿海岸換道、跳躍，收集鮪魚。',
    keyboardTip: '用左右方向鍵切換，按 START 開始遊戲。',
    startGameLabel: title => `START 開始遊玩 ${title}`,
  },
  en: {
    htmlLang: 'en',
    metaDescription: "NuiNui's mini-game collection, from football goalkeeping to island runs.",
    tagline: 'From goalkeeping to island runs — pick a cartridge and play.',
    langSwitchLabel: 'Switch language',
    consoleLabel: 'NuiNui handheld console',
    switchCartridgeLabel: 'Switch cartridge',
    previousGameLabel: 'Previous game',
    nextGameLabel: 'Next game',
    libraryHeading: 'Game Cartridges',
    footballDescription: 'Time your dives and defend the goal.',
    runDescription: 'Leap over channels and rocks for the farthest run.',
    run3dDescription: 'Switch lanes, jump along the coast, and collect tuna.',
    keyboardTip: 'Use left and right arrow keys to switch, then press START to play.',
    startGameLabel: title => `START playing ${title}`,
  },
};

const screenImage = document.querySelector('#screen-image');
const ditherCanvas = screenImage.querySelector('canvas');
const ditherContext = ditherCanvas.getContext('2d');
const sampleCanvas = document.createElement('canvas');
const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
const screen = screenImage.closest('.screen');
const bezel = screen.closest('.bezel');
const screenTitle = document.querySelector('#screen-title');
const screenCount = document.querySelector('#screen-count');
const start = document.querySelector('#start-game');
const metaDescription = document.querySelector('meta[name="description"]');
const i18nElements = [...document.querySelectorAll('[data-i18n]')];
const i18nAriaElements = [...document.querySelectorAll('[data-i18n-aria-label]')];
const langButtons = [...document.querySelectorAll('.lang-option[data-lang]')];
const cartridgeList = document.querySelector('.cartridges');
const cartridges = [...cartridgeList.querySelectorAll('.cartridge')];
const cartridgeItems = cartridges.map(cartridge => cartridge.closest('li'));
const cartridgeAnimations = new Map();
const stepButtons = document.querySelectorAll('[data-step]');
const previews = cartridges.map(cartridge => {
  const art = cartridge.querySelector('.cartridge-art').cloneNode(true);
  if (art.dataset.lcdCover) {
    const cover = new Image();
    cover.src = art.dataset.lcdCover;
    cover.alt = '';
    art.classList.remove('island-art');
    art.replaceChildren(cover);
  }
  return art;
});
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const switchDuration = 560;
const ditherSteps = 48;
const coverSwapStart = .4;
const coverSwapEnd = .6;
const ditherPixelSize = 4;
const ditherOrder = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];
let selected = 0;
let displayed = -1;
let switchFrame;
let ditherLevel = 0;
let ditherThresholds;
let pixelRanks;
let ditherPixels;
let launch;
let currentLang = detectLanguage();

function readSavedLanguage() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' || saved === 'zh-TW' ? saved : null;
  } catch {
    return null;
  }
}

function writeSavedLanguage(lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

function detectLanguage() {
  const saved = readSavedLanguage();
  if (saved) return saved;
  return navigator.language?.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
}

function updateStartLabel() {
  const title = cartridges[selected]?.querySelector('h3')?.textContent ?? '';
  start.setAttribute('aria-label', translations[currentLang].startGameLabel(title));
}

function applyLanguage(lang, { persist = false } = {}) {
  const normalized = lang === 'en' ? 'en' : 'zh-TW';
  currentLang = normalized;
  const copy = translations[normalized];

  document.documentElement.lang = copy.htmlLang;
  if (metaDescription) metaDescription.setAttribute('content', copy.metaDescription);

  for (const element of i18nElements) {
    const key = element.dataset.i18n;
    if (key in copy) element.textContent = copy[key];
  }
  for (const element of i18nAriaElements) {
    const key = element.dataset.i18nAriaLabel;
    if (key in copy) element.setAttribute('aria-label', copy[key]);
  }
  for (const button of langButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === normalized));
  }

  updateStartLabel();
  if (persist) writeSavedLanguage(normalized);
}

function canAnimate() {
  return !reducedMotion.matches && typeof screen.animate === 'function';
}

function prepareDither() {
  const width = Math.max(1, Math.round(screenImage.clientWidth / ditherPixelSize));
  const height = Math.max(1, Math.round(screenImage.clientHeight / ditherPixelSize));
  if (ditherPixels?.width === width && ditherPixels.height === height) return;

  ditherCanvas.width = sampleCanvas.width = width;
  ditherCanvas.height = sampleCanvas.height = height;
  ditherPixels = ditherContext.createImageData(width, height);
  ditherThresholds = new Uint8Array(width * height);
  pixelRanks = new Uint8Array(width * height);

  const centerX = width / 2;
  const centerY = height / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const rank = ditherOrder[(y % 4) * 4 + x % 4];
      const horizontal = (x + .5 - centerX) / centerX;
      const vertical = (y + .5 - centerY) / centerY;
      const distance = Math.hypot(horizontal, vertical) / Math.SQRT2;
      // Rank the outer pixels first, with a Bayer offset along the moving boundary.
      const threshold = Math.ceil((1 - distance + (rank / 16 - .5) * .12) * ditherSteps);
      ditherThresholds[index] = Math.max(1, Math.min(ditherSteps, threshold));
      pixelRanks[index] = rank;
    }
  }
}

function sampleCover(image) {
  const { width, height } = sampleCanvas;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const imageWidth = image.naturalWidth * scale;
  const imageHeight = image.naturalHeight * scale;
  const verticalPosition = image.closest('.football-art') ? .52 : .5;

  sampleContext.clearRect(0, 0, width, height);
  sampleContext.drawImage(image, (width - imageWidth) / 2, (height - imageHeight) * verticalPosition, imageWidth, imageHeight);
  const pixels = sampleContext.getImageData(0, 0, width, height).data;
  for (let index = 0; index < pixelRanks.length; index++) {
    const offset = index * 4;
    const bias = (pixelRanks[index] - 7.5) * 1.6;
    for (let channel = 0; channel < 3; channel++) {
      pixels[offset + channel] = Math.round((pixels[offset + channel] + bias) / 28) * 28;
    }
  }
  return pixels;
}

function paintDither(level, mix, from, to) {
  ditherLevel = level;
  if (level === 0) {
    ditherCanvas.hidden = true;
    return;
  }

  const pixels = ditherPixels.data;
  for (let index = 0; index < ditherThresholds.length; index++) {
    const offset = index * 4;
    if (ditherThresholds[index] > level) {
      pixels[offset + 3] = 0;
      continue;
    }

    const cover = pixelRanks[index] < mix ? to : from;
    pixels[offset] = cover[offset];
    pixels[offset + 1] = cover[offset + 1];
    pixels[offset + 2] = cover[offset + 2];
    pixels[offset + 3] = 255;
  }
  ditherContext.putImageData(ditherPixels, 0, 0);
  ditherCanvas.hidden = false;
}

function stopCartridgeAnimations() {
  for (const animation of cartridgeAnimations.values()) animation.cancel();
  cartridgeAnimations.clear();
}

function moveSelectedCartridge(animate) {
  const first = cartridgeItems[selected];
  if (cartridgeList.firstElementChild === first) return;

  const shouldAnimate = animate && canAnimate();
  const startingPositions = shouldAnimate
    ? cartridgeItems.map(item => item.getBoundingClientRect())
    : [];
  stopCartridgeAnimations();

  const focused = document.activeElement;
  // Keep the visual and tab order aligned without changing the arrow-key cycle.
  const order = [first, ...cartridgeItems.filter(item => item !== first)];
  for (const [index, item] of order.entries()) {
    const current = cartridgeList.children[index];
    if (item !== current) cartridgeList.insertBefore(item, current);
  }
  if (cartridges.includes(focused) && document.activeElement !== focused) {
    focused.focus({ preventScroll: true });
  }
  if (!shouldAnimate) return;

  // Read every destination before applying transforms.
  const offsets = cartridgeItems.map((item, index) => {
    const { left, top } = item.getBoundingClientRect();
    return { x: startingPositions[index].left - left, y: startingPositions[index].top - top };
  });
  for (const [index, item] of cartridgeItems.entries()) {
    const { x, y } = offsets[index];
    if (!x && !y) continue;

    const from = { transform: `translate(${x}px, ${y}px)` };
    const to = { transform: 'none' };
    const keyframes = item === first
      ? [
          { ...from, zIndex: 2, easing: 'ease-out' },
          { transform: `translate(${x + 8}px, ${y}px)`, zIndex: 2, offset: .18 },
          { ...to, zIndex: 2 },
        ]
      : [from, to];
    cartridgeAnimations.set(item, item.animate(keyframes, {
      duration: 500,
      easing: 'cubic-bezier(.2, .7, .3, 1)',
    }));
  }
}

function showSelection() {
  if (displayed === selected) return;
  const cartridge = cartridges[selected];
  const title = cartridge.querySelector('h3');

  screenImage.querySelector('.cartridge-art').replaceWith(previews[selected]);
  screenTitle.textContent = title.textContent;
  screenTitle.lang = title.lang || document.documentElement.lang;
  screenCount.textContent = `${String(selected + 1).padStart(2, '0')} / ${String(cartridges.length).padStart(2, '0')}`;
  displayed = selected;
}

function finishSelection() {
  cancelAnimationFrame(switchFrame);
  switchFrame = undefined;
  showSelection();
  ditherLevel = 0;
  ditherCanvas.hidden = true;
}

function selectGame(index, { animate = false, updateUrl = true } = {}) {
  const previous = cartridges[selected];
  selected = (index + cartridges.length) % cartridges.length;
  const cartridge = cartridges[selected];
  if (previous !== cartridge) previous.removeAttribute('aria-current');
  cartridge.setAttribute('aria-current', 'true');
  moveSelectedCartridge(animate);
  start.href = cartridge.href;
  updateStartLabel();

  if (updateUrl) {
    const url = new URL(window.location.href);
    const game = cartridge.dataset.game;
    if (url.searchParams.get('game') !== game) {
      url.searchParams.set('game', game);
      window.history.replaceState(window.history.state, '', url);
    }
  }

  if (!animate || reducedMotion.matches || !ditherContext || !sampleContext || selected === displayed) {
    finishSelection();
    return;
  }

  const oldCover = previews[displayed].querySelector('img');
  const newCover = previews[selected].querySelector('img');
  if (!oldCover.naturalWidth || !newCover.naturalWidth) {
    finishSelection();
    return;
  }

  prepareDither();
  const from = sampleCover(oldCover);
  const to = sampleCover(newCover);
  cancelAnimationFrame(switchFrame);
  const initialLevel = ditherLevel;
  const started = performance.now();
  function tick(now) {
    const progress = (Math.max(now, started) - started) / switchDuration;
    if (progress >= 1) {
      finishSelection();
      return;
    }

    if (progress >= .5) showSelection();
    const level = progress < coverSwapStart
      ? initialLevel + (ditherSteps - initialLevel) * progress / coverSwapStart
      : ditherSteps * Math.min(1, (1 - progress) / (1 - coverSwapEnd));
    const mix = Math.min(1, Math.max(0, (progress - coverSwapStart) / (coverSwapEnd - coverSwapStart)));
    paintDither(Math.round(level), Math.round(mix * 16), from, to);
    switchFrame = requestAnimationFrame(tick);
  }

  switchFrame = requestAnimationFrame(tick);
}

function hasModifier(event) {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
}

function playGame(event) {
  if (event.defaultPrevented || event.button !== 0 || hasModifier(event)) return;
  if (launch) {
    event.preventDefault();
    return;
  }

  const link = event.currentTarget;
  const destination = link.href;
  if (link === start) finishSelection();
  else selectGame(cartridges.indexOf(link));

  if (!canAnimate()) return;
  event.preventDefault();
  const bounds = bezel.getBoundingClientRect();
  if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
    bezel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  bezel.classList.add('is-launching');
  launch = screen.animate([
    { transform: 'scale(1)', filter: 'brightness(1)', opacity: 1 },
    { transform: 'scale(1, .012)', filter: 'brightness(1.75)', opacity: .9, offset: .64 },
    { transform: 'scale(.08, .012)', filter: 'brightness(1.1)', opacity: 0 },
  ], { duration: 240, easing: 'ease-in-out', fill: 'forwards' });
  launch.finished.then(() => window.location.assign(destination), () => {});
}

for (const button of stepButtons) {
  button.disabled = cartridges.length < 2;
  button.addEventListener('click', () => {
    if (launch) return;
    const step = Number(button.dataset.step);
    selectGame(selected + step, { animate: true });
  });
}

for (const button of langButtons) {
  button.addEventListener('click', () => {
    applyLanguage(button.dataset.lang, { persist: true });
  });
}

for (const link of [start, ...cartridges]) link.addEventListener('click', playGame);

document.addEventListener('keydown', event => {
  if (event.defaultPrevented || hasModifier(event) || launch) return;
  if (!(event.target instanceof HTMLElement) || event.target.closest('input, textarea, select, [contenteditable]')) return;

  const pageHasFocus = event.target === document.body || event.target === document.documentElement;
  if (event.key === 'Enter' && pageHasFocus) {
    start.click();
    return;
  }

  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const step = event.key === 'ArrowLeft' ? -1 : 1;
  event.preventDefault();
  const focusedCartridge = event.target.closest('.cartridge');
  selectGame((focusedCartridge ? cartridges.indexOf(focusedCartridge) : selected) + step, { animate: true });
  if (focusedCartridge) cartridges[selected].focus();
});

reducedMotion.addEventListener('change', () => {
  stopCartridgeAnimations();
  finishSelection();
});

window.addEventListener('pageshow', () => {
  applyLanguage(detectLanguage());
  stopCartridgeAnimations();
  finishSelection();
  launch?.cancel();
  launch = undefined;
  bezel.classList.remove('is-launching');
});

const requestedGame = new URLSearchParams(window.location.search).get('game');
const initialSelection = cartridges.findIndex(cartridge => cartridge.dataset.game === requestedGame);
selectGame(Math.max(0, initialSelection), { updateUrl: false });
applyLanguage(currentLang);
document.querySelector('#keyboard-tip').hidden = false;
