import { drawTreat, drawCrate, drawPowerTrail, drawPowerBurst, drawSpeedLines, powerFeedback } from './power-art.js';
import { createFrameLoop } from './frame-loop.js';
import { createRunLeaderboardUI } from './leaderboard-ui.js';
import { motionDuration, runningPhase, paintIdleKitten, paintMovingKitten, paintPoweredKitten, paintImpact } from './kitten-motion.js';
import { isIslandLand } from './island-layout.js';
import { drawIslandPiece } from './island-sections.js';
import { createRun, fixedStep, gravity, powerDuration, powerRush, queueJump, stepRun, waterDepth } from './physics.js';
import { paintShore } from './island-shore.js';

const element = (id) => document.getElementById(id);
const game = element('game');
const canvas = element('scene');
const ctx = canvas.getContext('2d');
const distanceText = element('distance');
const powerHud = element('power');
const powerBar = element('power-fill');
powerBar.max = powerDuration;
const powerTime = element('power-time');
const leaderboardUi = createRunLeaderboardUI();
const bestText = element('best');
const soundButton = element('sound');
const music = element('music');
music.volume = .55;
const pauseButton = element('pause');
const hud = element('hud');
const opening = element('opening');
const startButton = element('start');
const card = element('card');
const actionButton = element('action');
const homeButton = element('home');
const title = element('title');
const message = element('message');
const artwork = {};
let grainPattern;
const getSaved = (key, fallback) => {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
};
function save(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Storage can be disabled. */ }
}
let best = Math.max(0, Number(getSaved('island-run-best', 0)) || 0);
let sound = true;
let musicNeedsGesture = false;
let audio;
let effectsGain;
let phase = 'ready';
let run;
let width = 960, height = 540, ratio = 1, floor = 400, focusX = 230;
let animationTime = 0, retryAt = 0;
let idleTime = 0, lossTime = 0, failurePose = 'hit';
let hitGround = 0, hitDropTime = 0;
let leftover = 0;

const seedParameter = new URLSearchParams(window.location.search).get('seed');
const fixedSeed = seedParameter !== null && /^\d{1,10}$/.test(seedParameter)
  && Number(seedParameter) < 2 ** 32 ? Number(seedParameter) : null;

function reset() {
  run = createRun(fixedSeed ?? Math.floor(Math.random() * 2 ** 32));
  setScore();
  syncPower();
}

function resize() {
  const w = game.clientWidth;
  const h = game.clientHeight;
  const scale = Math.max(w / 1040, Math.min(h / 540, w / 430));
  width = w / scale;
  height = h / scale;
  ratio = scale * Math.min(devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  floor = Math.min(height * .76, height - 105);
  focusX = width * (width < 540 ? .18 : .27);
  loop.invalidate();
}
function setScore() {
  distanceText.textContent = String(run.meters).padStart(4, '0');
  bestText.textContent = String(Math.max(best, run.meters));
}
function syncOpeningRecord() {
  element('opening-first').hidden = best > 0;
  element('opening-record').hidden = best === 0;
  element('opening-best').textContent = String(best);
}

function playTone(notes) {
  if (!sound || !audio || audio.state !== 'running') return;
  for (const [frequency, offset, duration, target = frequency, volume = .16, wave = 'sine'] of notes) {
    const start = audio.currentTime + offset;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (target !== frequency) oscillator.frequency.exponentialRampToValueAtTime(target, start + duration);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain).connect(effectsGain);
    oscillator.start(start);
    oscillator.stop(start + duration + .02);
  }
}
function wakeAudio() {
  if (!sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio) {
    if (!audio) {
      audio = new Audio();
      effectsGain = audio.createGain();
      effectsGain.connect(audio.destination);
    }
    if (audio.state !== 'running') audio.resume().catch(() => {});
  }
}
function canPlayMusic() {
  return sound && !document.hidden && (phase === 'ready' || phase === 'running');
}
function syncMusic() {
  if (!canPlayMusic()) {
    music.pause();
    setMusicNeedsGesture(false);
  } else if (music.paused) {
    music.play().then(() => setMusicNeedsGesture(false), error => {
      if (error.name === 'NotAllowedError' && canPlayMusic() && music.paused) setMusicNeedsGesture(true);
    });
  }
}
function setMusicNeedsGesture(value) {
  if (musicNeedsGesture === value) return;
  musicNeedsGesture = value;
  syncSound();
}
function showState() {
  syncMusic();
  loop.invalidate();
  const ready = phase === 'ready';
  game.dataset.phase = phase;
  opening.inert = !ready;
  hud.setAttribute('aria-hidden', String(ready));
  card.hidden = ready || phase === 'running';
  homeButton.hidden = phase !== 'over';
  pauseButton.hidden = phase !== 'running' && phase !== 'paused';
  pauseButton.setAttribute('aria-label', phase === 'paused' ? 'Resume' : 'Pause');
  if (phase === 'paused') {
    title.textContent = 'Paused';
    message.hidden = true;
    actionButton.textContent = 'Resume';
  }
}
function finish(reason) {
  const { cat } = run;
  phase = 'over';
  syncPower();
  failurePose = reason === 'water' ? 'splash' : 'hit';
  lossTime = 0;
  if (failurePose === 'hit') {
    const support = run.world.platforms.find(p => p.from <= cat.x && p.to >= cat.x && p.y >= cat.y && (p.breakAt ?? Infinity) > run.elapsed);
    hitGround = support?.y ?? cat.y;
    hitDropTime = Math.sqrt(2 * (hitGround - cat.y) / gravity);
  }
  retryAt = performance.now() + 630;
  const record = run.meters > best;
  if (record) {
    best = run.meters;
    save('island-run-best', best);
  }
  showState();
  title.textContent = record && run.meters >= 10 ? 'New best' : 'Run over';
  const outcome = reason === 'water' ? 'Splash!' : 'Hit an obstacle.';
  message.textContent = `${outcome} ${run.meters} m`;
  message.hidden = false;
  actionButton.textContent = 'Retry';
  card.hidden = true;
  if (fixedSeed === null) leaderboardUi.checkRun(run.meters);
  playTone([[294, 0, .19], [220, .08, .22]]);
}
function primary() {
  wakeAudio();
  if (phase === 'ready' || phase === 'over') {
    if (phase === 'over') {
      if (performance.now() < retryAt) return;
      reset();
    }
    leaderboardUi.resetRun();
    // The opening is already showing the first run's world and starting position.
    startButton.blur();
    leftover = 0;
    phase = 'running';
    actionButton.blur();
    showState();
  } else if (phase === 'paused') {
    phase = 'running';
    actionButton.blur();
    showState();
  } else {
    queueJump(run);
  }
}
function returnHome() {
  if (phase !== 'over') return;
  leaderboardUi.resetRun();
  reset();
  leftover = 0;
  idleTime = 0;
  phase = 'ready';
  actionButton.blur();
  homeButton.blur();
  syncOpeningRecord();
  showState();
  startButton.focus({ preventScroll: true });
}
function togglePause() {
  if (phase === 'running') {
    phase = 'paused';
    leftover = 0;
    showState();
    actionButton.focus({ preventScroll: true });
  } else if (phase === 'paused') primary();
}
function syncSound() {
  const needsGesture = sound && musicNeedsGesture;
  soundButton.dataset.sound = needsGesture ? 'blocked' : sound ? 'on' : 'off';
  const action = needsGesture ? 'Play music'
    : sound ? 'Mute sound' : 'Unmute sound';
  soundButton.setAttribute('aria-label', action);
  soundButton.title = action;
  if (effectsGain) effectsGain.gain.value = Number(sound);
}
startButton.addEventListener('click', primary);
actionButton.addEventListener('click', primary);
homeButton.addEventListener('click', returnHome);
pauseButton.addEventListener('click', togglePause);
soundButton.addEventListener('click', () => {
  if (sound && musicNeedsGesture) {
    wakeAudio();
    syncMusic();
    return;
  }
  sound = !sound;
  syncSound();
  syncMusic();
  wakeAudio();
});
document.addEventListener('click', event => {
  if (event.isTrusted && musicNeedsGesture && !soundButton.contains(event.target)) syncMusic();
});
game.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest('button, input, form, a, .card-leaderboard')) return;
  if (leaderboardUi.isBlockingInput(event.target)) return;
  if (phase === 'over' && leaderboardUi.isBlockingRestart()) return;
  primary();
});
document.addEventListener('keydown', (event) => {
  if (leaderboardUi.isBlockingInput(event.target)) return;
  if (event.code === 'Escape' && !event.repeat) togglePause();
  if (!['Space', 'ArrowUp'].includes(event.code)) return;
  if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
  event.preventDefault();
  if (!event.repeat) primary();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'running') togglePause();
  else syncMusic();
  loop.setSuspended(document.hidden);
  leftover = 0;
});
window.addEventListener('pagehide', () => music.pause());
window.addEventListener('pageshow', syncMusic);

const actionSounds = {
  power: [
    [370, 0, .075, 230, .12, 'triangle'],
    [445, .10, .09, 300, .095, 'triangle'],
    [190, .19, .38, 690, .055, 'triangle'],
    [659, .28, .13], [880, .37, .15], [1175, .46, .25],
  ],
  break: [[160, 0, .11], [108, .05, .13]],
  'water-run': [[470, 0, .1], [620, .05, .1]],
  jump: [[420, 0, .14], [570, .038, .12]],
  spring: [[440, 0, .09], [660, .05, .13], [820, .1, .13]],
  bridge: [[240, 0, .08], [170, .08, .10]],
};
function playAction(event) {
  playTone(actionSounds[event]);
}
function syncPower() {
  const remaining = Math.max(0, run.powerUntil - run.elapsed);
  const hidden = remaining === 0 || phase === 'over';
  if (powerHud.hidden !== hidden) powerHud.hidden = hidden;
  if (hidden) return;
  const value = Math.ceil(remaining * 10) / 10;
  const label = value.toFixed(1) + ' s';
  if (powerTime.textContent !== label) {
    powerTime.textContent = label;
    powerBar.value = value;
    powerHud.classList.toggle('ending', remaining <= 1);
  }
}
function update() {
  const previousMeters = run.meters;
  const failure = stepRun(run, fixedStep, playAction);
  if (failure) finish(failure);
  else {
    if (run.meters !== previousMeters) setScore();
    if (run.powerUntil > 0) syncPower();
  }
}

function image(name, x, y, w, h, trimBottom = 0) {
  const img = artwork[name];
  if (img.complete && img.naturalWidth) {
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight - trimBottom, x, y, w, h);
  }
}
function wave(x, y, w, height = 3, step = 29, t = 0) {
  ctx.moveTo(x, y + Math.sin(t) * height);
  for (let px = 0; px <= w + step; px += 4) {
    ctx.lineTo(x + px, y + Math.sin(px / step * Math.PI * 2 + t) * height);
  }
}
function drawWater() {
  const water = floor + waterDepth;
  ctx.fillStyle = '#60849a';
  ctx.beginPath();
  wave(-2, water, width + 3, 4, 38, animationTime * 2.4);
  ctx.lineTo(width + 40, height);
  ctx.lineTo(-3, height);
  ctx.fill();
  ctx.strokeStyle = '#466679';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  wave(-2, water, width, 4, 38, animationTime * 2.4);
  ctx.stroke();
  ctx.strokeStyle = '#e6dcc3';
  ctx.lineWidth = 2.2;
  for (let x = 32 - (run.cat.x * .14 % 156); x < width; x += 156) {
    ctx.beginPath();
    wave(x, water + 24, 45, 2.6, 21, animationTime * 1.7);
    wave(x + 64, water + 60, 30, 2, 20, animationTime * 1.7 + 1);
    ctx.stroke();
  }
}
function drawTerrain(camera) {
  const visible = run.world.platforms.filter(p => p.to >= camera - 25 && p.from <= camera + width + 25);
  const land = visible.filter(isIslandLand);
  let shore = [];
  for (const part of land) {
    if (shore.length && shore.at(-1).to !== part.from) {
      paintShore(ctx, shore, camera, height, floor);
      shore = [];
    }
    shore.push(part);
  }
  if (shore.length) paintShore(ctx, shore, camera, height, floor);
  for (const p of visible) {
    const x = p.from - camera;
    const y = floor + p.y;
    if (p.feature) drawIslandPiece(ctx, p, x, y, floor + waterDepth, run.elapsed, animationTime);
    else if (p.wood) {
      const span = p.to - p.from;
      image('planks', x, y, span, span * .46);
    }
  }
}
function kittenScale() {
  return width < 540 ? .81 : .94;
}
function kittenAction() {
  const { cat } = run;
  if (phase === 'over') return [failurePose, lossTime];
  const sinceJump = run.elapsed - cat.jumpAt;
  const sinceLand = run.elapsed - cat.landAt;
  const scale = kittenScale();
  if (cat.ground) {
    if (sinceLand < .19) return ['land', sinceLand];
    const runProgress = cat.landExit === null ? 0 : cat.landExit;
    const cycle = (runningPhase(cat.stride - runProgress, scale) + (cat.landExit === null ? 0 : .31)) % 1;
    return ['run', cycle];
  }
  if (sinceJump < .105) return ['takeoff', sinceJump];
  if (cat.vy < 108) return ['air', Math.max(0, sinceJump - .105)];
  return ['fall', (cat.vy - 108) / gravity];
}
function drawKitten() {
  const { cat } = run;
  const y = floor + cat.y;
  const scale = kittenScale();
  if (phase === 'ready') {
    paintIdleKitten(ctx, artwork, reducedMotion.matches ? 0 : idleTime, focusX, y, scale);
    return;
  }
  const [state, seconds] = kittenAction();
  if (state === 'splash') {
    const surface = floor + waterDepth;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,width,surface);
    ctx.clip();
    if (lossTime < .30) {
      paintMovingKitten(ctx, artwork, state, seconds, focusX, surface + lossTime * 236, scale);
    }
    ctx.restore();
    paintImpact(ctx, state, lossTime / .56, focusX, surface);
    return;
  }
  if (state === 'hit') {
    const settling = seconds < hitDropTime;
    const feetY = settling ? y + .5 * gravity * seconds ** 2 : floor + hitGround;
    const recoil = 6 * (1 - Math.exp(-seconds * 16));
    const motion = settling ? 'fall' : 'hit';
    const time = settling ? seconds : seconds - hitDropTime;
    paintMovingKitten(ctx, artwork, motion, time, focusX - recoil, feetY, scale);
    return;
  }
  const remaining = run.powerUntil - run.elapsed;
  if (remaining > 0) {
    const still = reducedMotion.matches;
    const { strength, burst, size } = powerFeedback(remaining, powerDuration, still);
    const poweredScale = scale * size;
    drawPowerTrail(ctx, focusX, y, scale, run.elapsed, strength, still, run.onWater);
    if (burst < 1) drawPowerBurst(ctx, focusX, y, poweredScale, burst, strength);
    paintPoweredKitten(ctx, artwork, state, seconds, focusX, y, poweredScale, strength,
      powerDuration - remaining, still);
  } else {
    paintMovingKitten(ctx, artwork, state, seconds, focusX, y, scale);
  }
  if (state === 'land') {
    const contactX = cat.landContactX === null ? focusX - 9 : focusX + cat.landContactX - cat.x;
    paintImpact(ctx, state, seconds / .16, contactX, y);
  }
}
function draw() {
  const { cat } = run;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const camera = cat.x - focusX;
  ctx.fillStyle = '#a4bbc3';
  ctx.fillRect(0, 0, width, height);
  const drift = cat.x * .12 + animationTime * 4;
  for (let i = 0; i < 3; i++) {
    const repeat = width + 360;
    const x = (((i * repeat / 3 + width * .15 - drift) % repeat) + repeat) % repeat - 140;
    const w = i % 2 ? 134 : 105;
    image('cloud', x, height * (.26 + (i % 3) * .084), w, w * .41);
  }
  for (const palm of run.world.palms) {
    const x = palm.x - camera;
    if (x < -140 || x > width + 140) continue;
    // The sprite's last three source rows contain part of the original ground line.
    image('palm', x - 61 * palm.s, floor + palm.y - 176 * palm.s, 151 * palm.s, 176 * palm.s, 3);
  }
  drawWater();
  drawTerrain(camera);
  for (const stone of run.world.pebbles) {
    const x = stone.x - camera;
    if (x < -100 || x > width + 40) continue;
    if (stone.crate) drawCrate(ctx, x, floor + stone.y, stone, run.elapsed - stone.brokenAt);
    else image('stone', x, floor + stone.y - stone.h, stone.w, stone.h);
  }
  for (const treat of run.world.treats) {
    const x = treat.x - camera;
    if (!treat.collected && x >= -24 && x <= width + 24) {
      drawTreat(ctx, x, floor + treat.y + 2 * Math.sin(animationTime * 5), artwork['treat-pouch']);
    }
  }
  if (artwork.grain.complete && artwork.grain.naturalWidth) {
    ctx.save();
    grainPattern ??= ctx.createPattern(artwork.grain, 'repeat');
    ctx.fillStyle = grainPattern;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = .44;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  if (!reducedMotion.matches) {
    const rush = powerRush(run.powerUntil - run.elapsed);
    if (rush > 0) drawSpeedLines(ctx, width, floor, run.cat.x, rush);
  }
  drawKitten();
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function sceneryMoves() {
  return !reducedMotion.matches && (phase === 'ready' || phase === 'running');
}
function lossIsAnimating() {
  const duration = failurePose === 'hit' ? hitDropTime + motionDuration('hit') : .59;
  return phase === 'over' && (card.hidden || lossTime < duration);
}
const loop = createFrameLoop({
  request: callback => requestAnimationFrame(callback),
  cancel: id => cancelAnimationFrame(id),
  draw,
  isActive: () => phase === 'running' || sceneryMoves() || lossIsAnimating(),
  advance(delta) {
    let changed = false;
    if (sceneryMoves()) {
      animationTime += delta;
      if (phase === 'ready') idleTime += delta;
      changed = delta > 0;
    }
    if (lossIsAnimating()) {
      lossTime += delta;
      if (card.hidden && lossTime >= .59) {
        card.hidden = false;
        actionButton.focus({ preventScroll: true });
      }
      changed = delta > 0;
    }
    if (phase === 'running') {
      leftover += delta;
      while (leftover >= fixedStep && phase === 'running') {
        update();
        leftover -= fixedStep;
        changed = true;
      }
    }
    return changed;
  },
});
reducedMotion.addEventListener('change', () => loop.invalidate());
reset();
syncOpeningRecord();
syncSound();
showState();
resize();
new ResizeObserver(resize).observe(game);
for (const file of ['kitten.webp', 'kitten-poses.webp', 'kitten-idle-sniff.png', 'treat-pouch.webp',
  'cloud.webp', 'palm.webp', 'stone.webp', 'planks.webp', 'grain.webp']) {
  const img = new Image();
  artwork[file.split('.')[0]] = img;
  img.addEventListener('load', () => loop.invalidate());
  img.src = file;
}
loop.setSuspended(document.hidden);
