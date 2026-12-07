// Every frame contains a complete model-generated drawing of kitten 05.
const frame = (tile, label, lift = 0, seconds = null) => ({ tile, label, lift, seconds });
const motion = (label, fps, frames, loop = false) => ({ label, fps, frames, loop });
export const motions = {
  idle: motion('待機', 4, [
    frame(14, '平穩呼吸', 0, .9),
    frame(15, '眨眼', 0, .12),
    frame(14, '睜眼並甩尾', 0, 2.85),
    frame(15, '慢眨眼', 0, .19),
    frame(14, '探頭嗅聞後回到原位', 0, 2.34),
  ], true),
  run: motion('跑步', 20, [
    frame(0, '前腳往前伸，準備接地',3),
    frame(1, '前腳接地承重'),
    frame(2, '後腳收向腹部'),
    frame(3, '四腳收攏，短暫離地',4),
    frame(4, '後腳在身下接地'),
    frame(5, '後腳蹬地'),
    frame(6, '往前伸展，四腳離地',5),
  ], true),
  takeoff: motion('起跳', 15, [
    frame(8, '後腳蹬地，胸口抬起'),
    frame(9, '前腳收起，後腳離地'),
  ]),
  air: motion('滯空', 12, [
    frame(9, '上升時後腳稍向後伸'),
    frame(10, '到達頂點，四腳收攏'),
  ]),
  fall: motion('下降', 13, [
    frame(10, '從跳躍頂點開始下降'),
    frame(11, '前腳伸向落點'),
    frame(12, '前腳準備接地'),
  ]),
  land: motion('落地', 14, [
    frame(12, '前腳先接地'),
    frame(13, '後腳跟上，身體壓低緩衝'),
    frame(2, '抬起胸口，接回跑步'),
  ]),
  hit: motion('碰撞', 8, [
    frame(17, '前腳煞住，身體往後縮'),
    frame(18, '壓低身體，閉眼緩衝'),
  ]),
  splash: motion('落水', 8, [
    frame(19, '前腳朝水面伸出'),
    frame(11, '身體沿原方向下沉'),
    frame(10, '小貓沉入水面，漣漪散開'),
  ]),
};
const span = (m, f) => f.seconds ?? 1 / m.fps;
export function motionStart(state,index) {
  const m = motions[state];
  return m.frames.slice(0,index).reduce((sum,f) => sum + span(m,f),0);
}
export function motionDuration(state) {
  return motionStart(state,motions[state].frames.length);
}
export function frameIndex(state, seconds) {
  const m = motions[state];
  const duration = motionDuration(state);
  let remaining = Math.max(0, seconds);
  if (m.loop) remaining %= duration;
  for (let i=0; i<m.frames.length-1; i++) {
    const dwell = span(m,m.frames[i]);
    if (remaining < dwell - 1e-9) return i;
    remaining -= dwell;
  }
  return m.frames.length-1;
}
export function runningPhase(distance,scale) {
  const cycles = distance / (92 * scale);
  return ((cycles % 1) + 1) % 1;
}
const cellWidth = 240;
const cellHeight = 228;
export function paintKitten(ctx,art,state,index,x,y,scale = 1) {
  const f = motions[state].frames[index];
  const atlas = art['kitten-poses'];
  if (!atlas?.naturalWidth) {
    if (art.kitten?.naturalWidth) ctx.drawImage(art.kitten,x-45*scale,y-76*scale,85*scale,76*scale);
    return;
  }
  const sourceX = (f.tile % 5) * cellWidth;
  const sourceY = Math.floor(f.tile / 5) * cellHeight;
  const left = x - 60 * scale;
  const top = y - (96 + f.lift) * scale;
  ctx.drawImage(atlas, sourceX, sourceY, cellWidth, cellHeight, left, top, 120 * scale, 114 * scale);
}
const powerFrames = new WeakMap();
const glowPadding = 8;
const frameWidth = 120 + glowPadding * 2;
const frameHeight = 114 + glowPadding * 2;

// Mouth centers in source-atlas pixels, aligned to each original running and jumping pose.
const poweredMouth = {
  0: [167, 124], 1: [168, 115], 2: [167, 119], 3: [168, 130],
  4: [168, 125], 5: [167, 120], 6: [167, 124], 8: [169, 86],
  9: [168, 102], 10: [168, 137], 11: [168, 126], 12: [168, 126],
  13: [168, 141], 14: [168, 124], 15: [167, 123], 16: [168, 124],
};

const treatHoldTime = 1.55;
const poweredEyes = {
  0: [[149, 105], [177, 103]], 1: [[149, 98], [178, 95]], 2: [[149, 102], [178, 99]],
  3: [[148, 112], [177, 109]], 4: [[148, 107], [178, 104]], 5: [[149, 99], [178, 96]],
  6: [[149, 105], [178, 102]], 8: [[148, 71], [175, 62]], 9: [[148, 87], [176, 79]],
  10: [[150, 121], [177, 115]], 11: [[149, 111], [176, 104]], 12: [[150, 110], [177, 106]],
  13: [[150, 122], [177, 119]], 14: [[149, 105], [178, 102]], 16: [[149, 106], [178, 103]],
};
const browYOffset = { 6: 2, 10: -5, 12: -9 };

function paintPowerMuzzle(ctx, x, y, holding) {
  // Fade the original mouth into the white muzzle while preserving the nose.
  const cream = ctx.createRadialGradient(x, y - .1, 2.8, x, y - .1, 4.7);
  cream.addColorStop(0, '#fceacf');
  cream.addColorStop(1, '#fceacf00');
  ctx.fillStyle = cream;
  ctx.fillRect(x - 5, y - 5, 10, 10);
  if (holding) return;
  ctx.strokeStyle = '#593d2b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(x - .2, y - 2.55);
  ctx.quadraticCurveTo(x - .25, y + 1.2, x - 3.7, y - .65);
  ctx.moveTo(x - .2, y - .75);
  ctx.quadraticCurveTo(x + 1.55, y + 1.85, x + 4.1, y - .9);
  ctx.stroke();
}

// Add a small, low-contrast highlight to soften the angular brow tips on the sprite.
function softenPoweredBrows(ctx, mouthX, mouthY) {
  for (const [dx, dy] of [[-14, -20], [5, -22]]) {
    const x = mouthX + dx;
    const y = mouthY + dy;
    const light = ctx.createRadialGradient(x, y, 1, x, y, 4.5);
    light.addColorStop(0, '#efb479b3');
    light.addColorStop(1, '#efb47900');
    ctx.fillStyle = light;
    ctx.fillRect(x - 5, y - 5, 10, 10);
  }
}

function paintEyeGlints(ctx, tile) {
  const eyes = poweredEyes[tile];
  if (!eyes) return;
  ctx.fillStyle = '#fff3dc';
  for (const [x, y] of eyes) {
    ctx.beginPath();
    ctx.ellipse(glowPadding + (x - 1) / 2, glowPadding + (y - 3) / 2, 1.05, 1.22, -.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintHeldTreat(ctx, sprite, tile, left, top, scale, age, still) {
  const mouth = poweredMouth[tile];
  if (!mouth || !sprite?.naturalWidth) return;
  const x = left + (glowPadding + mouth[0] / 2) * scale;
  const y = top + (glowPadding + mouth[1] / 2) * scale;
  const settle = still ? 1 : Math.min(1, age / .13);
  const release = Math.max(0, (age - 1.20) / (treatHoldTime - 1.20));
  const grip = settle * (1 - release);
  const chewPhase = Math.max(0, Math.min(1, (age - .13) / 1.02));
  const chew = still ? 0 : Math.sin(3 * Math.PI * chewPhase) ** 2;
  const lipX = 4.1 - 1.4 * grip;
  const lipY = -.9 + (.8 + .75 * chew) * grip;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // While held, the cut end stays at the mouth. The lower end can flex around it.
  ctx.save();
  const drop = still ? 0 : release;
  ctx.translate(lipX + 4.5 * (1 - settle) - 6 * drop,
    lipY + 4 * (1 - settle) + 17 * drop ** 2);
  ctx.rotate(-.59 + .09 * chew + .85 * drop);
  ctx.globalAlpha *= 1 - release;

  // Tuck the cut edge into the lip and reveal the wider wrapper below the pinch.
  ctx.beginPath();
  ctx.moveTo(-1.02, .55);
  ctx.quadraticCurveTo(0, .22, 1.12, .57);
  ctx.quadraticCurveTo(1.46, 2.7, 2.65, 4.9);
  ctx.lineTo(2.65, 24);
  ctx.lineTo(-2.65, 24);
  ctx.lineTo(-2.65, 4.9);
  ctx.quadraticCurveTo(-1.35, 2.6, -1.02, .55);
  ctx.closePath();
  ctx.clip();
  const trim = Math.round(sprite.naturalHeight * .12);
  ctx.drawImage(sprite, 0, trim, sprite.naturalWidth, sprite.naturalHeight - trim,
    -2.65, 0, 5.3, 20 - 1.1 * chew);
  ctx.restore();

  ctx.strokeStyle = '#593d2b';
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-.2, -2.55);
  ctx.quadraticCurveTo(-.25, 1.2, -3.7, -.65);
  ctx.moveTo(-.2, -.75);
  ctx.quadraticCurveTo(1.45, 1.85 + .8 * chew * grip, lipX, lipY);
  ctx.stroke();
  ctx.restore();
}

// The attachment height varies with the pose. Deform the original continuous drawing,
// keeping the rear flank and head fixed as the tail grows and settles.
const tailBaseY = {
  0: 123, 1: 114, 2: 121, 3: 129, 4: 126, 5: 120, 6: 125,
  8: 118, 9: 119, 10: 132, 11: 123, 12: 113, 13: 132, 14: 127,
  15: 127, 16: 129,
};

function samplePosePixel(source, width, x, y, target, dest) {
  const left = Math.floor(x), top = Math.floor(y);
  const fx = x - left, fy = y - top;
  let alpha = 0, red = 0, green = 0, blue = 0;
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const src = ((top + dy) * width + left + dx) * 4;
      const coverage = source[src + 3] * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy);
      alpha += coverage;
      red += source[src] * coverage;
      green += source[src + 1] * coverage;
      blue += source[src + 2] * coverage;
    }
  }
  target[dest] = alpha ? red / alpha : 0;
  target[dest + 1] = alpha ? green / alpha : 0;
  target[dest + 2] = alpha ? blue / alpha : 0;
  target[dest + 3] = alpha;
}

function inflateTail(ctx, tile, amount) {
  const base = tailBaseY[tile];
  if (!base || !amount) return;
  const pad = glowPadding * 2;
  const width = pad + 84;
  const height = pad + base;
  const patch = ctx.getImageData(0, 0, width, height);
  const source = patch.data.slice();
  for (let y = 0; y < height - 1; y++) {
    const rise = Math.min(1, (height - 1 - y) / 36);
    const taper = rise * rise * (3 - 2 * rise);
    for (let x = 0; x < width - 1; x++) {
      const left = Math.min(1, (width - 1 - x) / 17);
      const weight = amount * left * left * (3 - 2 * left) * taper;
      const sourceY = height - 1 - (height - 1 - y) / (1 + .64 * weight);
      const center = pad + 43 - 10 * weight;
      const sourceX = Math.max(0, Math.min(width - 2,
        pad + 43 + (x - center) / (1 + .24 * weight)));
      samplePosePixel(source, width, sourceX, sourceY, patch.data, (y * width + x) * 4);
    }
  }
  ctx.save();
  ctx.resetTransform();
  ctx.putImageData(patch, 0, 0);
  ctx.restore();
}

function powerFrame(art, state, index, holding, size) {
  const atlas = art['kitten-poses'];
  if (!atlas?.naturalWidth) return null;
  let cached = powerFrames.get(atlas);
  if (!cached) {
    cached = new Map();
    powerFrames.set(atlas, cached);
  }
  const { tile, lift } = motions[state].frames[index];
  const key = tile + ':' + lift + ':' + holding + ':' + size;
  if (cached.has(key)) return cached.get(key);
  const pose = document.createElement('canvas');
  pose.width = frameWidth * 2;
  pose.height = frameHeight * 2;
  const poseCtx = pose.getContext('2d');
  poseCtx.scale(2, 2);
  paintKitten(poseCtx, art, state, index, 60 + glowPadding, 96 + lift + glowPadding, 1);
  inflateTail(poseCtx, tile, size / 8);
  const mouth = poweredMouth[tile];
  if (mouth && (size > 0 || holding)) {
    const x = glowPadding + mouth[0] / 2;
    const y = glowPadding + mouth[1] / 2;
    softenPoweredBrows(poseCtx, x, y + (browYOffset[tile] ?? 0) / 2);
    paintPowerMuzzle(poseCtx, x, y, holding);
    paintEyeGlints(poseCtx, tile);
  }

  const edge = document.createElement('canvas');
  edge.width = pose.width;
  edge.height = pose.height;
  const edgeCtx = edge.getContext('2d');
  const halo = document.createElement('canvas');
  halo.width = pose.width;
  halo.height = pose.height;
  const haloCtx = halo.getContext('2d');
  for (let ray = 0; ray < 16; ray++) {
    const angle = ray * Math.PI / 8;
    edgeCtx.drawImage(pose, 7 * Math.cos(angle), 7 * Math.sin(angle));
    haloCtx.drawImage(pose, 4 * Math.cos(angle), 4 * Math.sin(angle));
  }
  edgeCtx.globalCompositeOperation = 'source-in';
  edgeCtx.fillStyle = '#a76231';
  edgeCtx.fillRect(0, 0, edge.width, edge.height);
  haloCtx.globalCompositeOperation = 'source-in';
  haloCtx.fillStyle = '#ffde8b';
  haloCtx.fillRect(0, 0, halo.width, halo.height);
  edgeCtx.globalCompositeOperation = 'source-over';
  edgeCtx.drawImage(halo, 0, 0);

  const result = { pose, edge };
  cached.set(key, result);
  return result;
}

export function paintPoweredKitten(ctx, art, state, time, x, y, scale, strength, age = Infinity, still = false) {
  const seconds = state === 'run' ? time * motionDuration(state) : time;
  const index = frameIndex(state, seconds);
  const holding = age < treatHoldTime && !!art['treat-pouch']?.naturalWidth;
  const frame = powerFrame(art, state, index, holding, Math.round(8 * strength));
  if (!frame) {
    paintKitten(ctx, art, state, index, x, y, scale);
    return;
  }
  const { tile, lift } = motions[state].frames[index];
  const left = x - (60 + glowPadding) * scale;
  const top = y - (96 + lift + glowPadding) * scale;
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.drawImage(frame.edge, left, top, frameWidth * scale, frameHeight * scale);
  ctx.globalAlpha = 1;
  ctx.drawImage(frame.pose, left, top, frameWidth * scale, frameHeight * scale);
  if (holding) paintHeldTreat(ctx, art['treat-pouch'], tile, left, top, scale, age, still);
  ctx.restore();
}

let idleBlendContext;
function mixIdlePose(atlas, sourceX, sourceY, sniff, amount) {
  if (!idleBlendContext) {
    const buffer = document.createElement('canvas');
    buffer.width = cellWidth;
    buffer.height = cellHeight;
    idleBlendContext = buffer.getContext('2d');
  }
  const ctx = idleBlendContext;
  ctx.clearRect(0, 0, cellWidth, cellHeight);
  // Add the two premultiplied poses so pixels shared by both stay opaque.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 - amount;
  ctx.drawImage(atlas, sourceX, sourceY, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);
  ctx.globalAlpha = amount;
  ctx.drawImage(sniff, 0, 0);
  return ctx.canvas;
}

const idleTailFrames = new WeakMap();
const tailKeys = [[0, 0], [.21, -.24], [.58, 1], [.92, -.58], [1.22, .2], [1.51, 0]];
const tailAngleSteps = 32;
const smoothStep = value => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

function tailSweep(time) {
  for (let index = 1; index < tailKeys.length; index++) {
    const [end, angle] = tailKeys[index];
    if (time < end) {
      const [start, previousAngle] = tailKeys[index - 1];
      return previousAngle + (angle - previousAngle) * smoothStep((time - start) / (end - start));
    }
  }
  return 0;
}

function idleTailPose(atlas, sourceX, sourceY, root, tip) {
  let frames = idleTailFrames.get(atlas);
  if (!frames) {
    frames = new Map();
    idleTailFrames.set(atlas, frames);
  }
  const key = sourceX + ':' + sourceY + ':' + root + ':' + tip;
  if (frames.has(key)) return frames.get(key);

  const pose = document.createElement('canvas');
  pose.width = cellWidth;
  pose.height = cellHeight;
  const ctx = pose.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(atlas, sourceX, sourceY, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);

  // Turn the curved tail around its attachment. The warp fades out along
  // the flank, and the outer bend follows the root a fraction of a beat later.
  const width = 104, height = 150;
  const pivotX = 76, pivotY = 127;
  const patch = ctx.getImageData(0, 0, width, height);
  const original = patch.data.slice();
  for (let y = 61; y < 145; y++) {
    const tipWeight = smoothStep((pivotY - y) / 41);
    const bend = (root + (tip - root) * tipWeight) / tailAngleSteps;
    const side = smoothStep((145 - y) / 25) * smoothStep((y - 61) / 14);
    for (let x = 13; x < 91; x++) {
      const influence = side * smoothStep((91 - x) / 28) * smoothStep((x - 13) / 10);
      const angle = bend * influence;
      const dx = x - pivotX, dy = y - pivotY;
      const sampleX = Math.max(0, Math.min(width - 2, pivotX + dx * Math.cos(angle) + dy * Math.sin(angle)));
      const sampleY = Math.max(0, Math.min(height - 2, pivotY - dx * Math.sin(angle) + dy * Math.cos(angle)));
      samplePosePixel(original, width, sampleX, sampleY, patch.data, (y * width + x) * 4);
    }
  }
  ctx.putImageData(patch, 0, 0);
  frames.set(key, pose);
  return pose;
}

export function paintIdleKitten(ctx, art, time, x, y, scale) {
  const atlas = art['kitten-poses'];
  if (time === 0 || !atlas?.naturalWidth) {
    paintKitten(ctx, art, 'idle', 0, x, y, scale);
    return;
  }

  const loopTime = time % motionDuration('idle');
  const index = frameIndex('idle', loopTime);
  const { tile } = motions.idle.frames[index];
  const sourceX = (tile % 5) * cellWidth;
  const sourceY = Math.floor(tile / 5) * cellHeight;
  const breath = .023 * Math.sin(Math.PI * time / 2.13) ** 2;
  const tailTime = loopTime - 1.51;
  const tailRoot = Math.round(tailSweep(tailTime) * .11 * tailAngleSteps);
  const tailTip = Math.round(tailSweep(tailTime - .085) * .32 * tailAngleSteps);
  const sniffTime = Math.max(0, Math.min(1, (loopTime - 4.12) / 1.58));
  const sniffAmount = Math.min(1, 1.6 * Math.sin(Math.PI * sniffTime) ** 2);
  const sniff = art['kitten-idle-sniff'];

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale / 2, (scale / 2) * (1 + breath));
  ctx.translate(-120, -192);
  if (sniff?.naturalWidth && sniffAmount > .01) {
    const pose = sniffAmount === 1 ? sniff : mixIdlePose(atlas, sourceX, sourceY, sniff, sniffAmount);
    ctx.drawImage(pose, 0, 0);
  } else if (tailRoot || tailTip) {
    ctx.drawImage(idleTailPose(atlas, sourceX, sourceY, tailRoot, tailTip), 0, 0);
  } else {
    ctx.drawImage(atlas, sourceX, sourceY, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);
  }
  ctx.restore();
}

export function paintMovingKitten(ctx, art, state, time, x, y, scale = 1) {
  const seconds = state === 'run' ? time * motionDuration(state) : time;
  paintKitten(ctx, art, state, frameIndex(state, seconds), x, y, scale);
}
export function paintImpact(ctx,state,t,x,y) {
  if (t < 0 || t > 1) return;
  ctx.save();
  if (state === 'splash') {
    ctx.globalAlpha = (1-t) * .65;
    ctx.strokeStyle = '#ecf0dd';
    ctx.lineWidth = 1.7;
    for (const radius of [1,.58]) {
      ctx.beginPath();
      ctx.ellipse(x,y+4,3+t*36*radius,1+t*6*radius,0,0,Math.PI*2);
      ctx.stroke();
    }
  }
  const water = state === 'splash';
  ctx.globalAlpha = 1 - t;
  ctx.fillStyle = water ? '#edf3e8' : '#f9e4b0';
  for (let i=0; i<(water ? 7 : 3); i++) {
    const direction = i - (water ? 3 : 1);
    const dx = direction * (6 + t * (water ? 18 : 9));
    const dy = -4 * t * (1-t) * ((water ? 24 : 5) + (i % 3) * 4);
    ctx.beginPath();
    ctx.ellipse(x+dx,y+dy,water ? 1.8 : 2,water ? 3.4 : 1.5,direction*.13,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}
