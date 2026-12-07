function sparkle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.quadraticCurveTo(x + 1, y - 1, x + radius, y);
  ctx.quadraticCurveTo(x + 1, y + 1, x, y + radius);
  ctx.quadraticCurveTo(x - 1, y + 1, x - radius, y);
  ctx.quadraticCurveTo(x - 1, y - 1, x, y - radius);
  ctx.fill();
  if (radius >= 4) ctx.stroke();
}

export function drawTreat(ctx, x, y, sprite) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.24);
  if (sprite?.naturalWidth) {
    const width = Math.max(15, 46 * sprite.naturalWidth / sprite.naturalHeight);
    ctx.drawImage(sprite, -width / 2, -23, width, 46);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#f2a5ac';
  ctx.strokeStyle = '#80514b';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(-9, -22, 18, 44, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5df';
  ctx.fillRect(-7, -13, 14, 24);
  ctx.fillStyle = '#945e55';
  ctx.textAlign = 'center';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('肉', 0, -2);
  ctx.fillText('泥', 0, 8);
  ctx.strokeStyle = '#a76669';
  ctx.beginPath();
  for (const edge of [-18, 18]) {
    ctx.moveTo(-6, edge);
    ctx.lineTo(6, edge);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff4ba';
  ctx.strokeStyle = '#ad753e';
  ctx.lineWidth = 1;
  sparkle(ctx, x + 16, y - 18, 4);
}

export function drawCrate(ctx, x, y, crate, age) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#654934';
  ctx.lineWidth = 2.2;
  ctx.fillStyle = '#cf9559';
  if (crate.brokenAt === undefined) {
    ctx.beginPath();
    ctx.roundRect(0, -crate.h, crate.w, crate.h, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#97663f';
    ctx.beginPath();
    ctx.moveTo(5, -5);
    ctx.lineTo(crate.w - 5, -crate.h + 5);
    ctx.moveTo(5, -crate.h + 5);
    ctx.lineTo(crate.w - 5, -5);
    ctx.stroke();
  } else if (age < .38) {
    ctx.globalAlpha = 1 - age / .38;
    for (let i = 0; i < 6; i++) {
      const rise = (30 + i * 14) * age - 120 * age * age;
      ctx.fillStyle = i % 2 ? '#c3864e' : '#e3af72';
      ctx.fillRect(i * 7 + (i - 2) * age * 31, -10 - rise, 7, 4);
    }
    ctx.fillStyle = '#ffda7f';
    ctx.strokeStyle = '#aa6537';
    ctx.lineWidth = 1.2;
    for (const offset of [-1, 0, 1]) {
      sparkle(ctx, crate.w * .5 + offset * (12 + age * 83), -crate.h - age * 29, 7);
    }
  }
  ctx.restore();
}

export function powerFeedback(remaining, duration, reduced) {
  const elapsed = Math.max(0, duration - remaining);
  const fade = Math.min(1, Math.max(0, remaining));
  const growth = 1 - (1 - Math.min(1, elapsed / .22)) ** 3;
  const shrink = fade * fade * (3 - 2 * fade);
  return {
    strength: reduced ? 1 : fade,
    burst: reduced ? 1 : Math.min(1, elapsed / .30),
    size: 1 + .35 * (reduced ? Number(remaining > 0) : growth * shrink),
  };
}

export function drawPowerTrail(ctx, x, y, scale, clock, strength, still, water) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#a86b3c';
  ctx.lineWidth = 1.25;
  ctx.fillStyle = '#ffe393';
  for (let i = 0; i < 3; i++) {
    const travel = still ? i * .23 : (clock * 2.25 + i / 3) % 1;
    ctx.globalAlpha = strength * (1 - travel * .86);
    sparkle(ctx, -43 - travel * 65, -39 + i * 10 + travel * 4, 10 - travel * 6);
  }
  ctx.globalAlpha = strength * .67;
  ctx.fillStyle = '#d89b48';
  for (let i = 0; i < 6; i++) {
    const travel = still ? i / 6 : (clock * 1.8 + i * .17) % 1;
    sparkle(ctx, -53 - travel * 55, -11 - (i % 3) * 16, 1.45 + i % 2);
  }
  if (water) {
    ctx.globalAlpha = strength;
    ctx.strokeStyle = '#b48241';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const offset = still ? 0 : Math.sin(clock * 13 + i) * 2.5;
      const base = -12 - i * 15;
      ctx.moveTo(base + 15, 4 + i * 3);
      ctx.quadraticCurveTo(base, 13 + i * 3, base - 14, 1 + i * 3 + offset);
    }
    ctx.stroke();
    ctx.strokeStyle = '#fff7d8';
    ctx.lineWidth = 2.3;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPowerBurst(ctx, x, y, scale, progress, strength) {
  ctx.save();
  ctx.translate(x, y - 41 * scale);
  ctx.scale(scale, scale);
  ctx.globalAlpha = (1 - progress) * strength;
  ctx.strokeStyle = '#b06e3c';
  ctx.fillStyle = '#ffe38d';
  ctx.lineWidth = 1.6;
  const radius = 38 + 28 * progress;
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9 - .22;
    sparkle(ctx, Math.cos(angle) * (radius + 8), Math.sin(angle) * radius, i % 2 ? 6 : 10);
  }
  ctx.restore();
}

export function drawSpeedLines(ctx, width, floor, distance, rush) {
  const spacing = width + 160;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const x = spacing - (distance * (1.3 + (i % 3) * .32) + i * spacing / 10) % spacing;
    const y = floor * (.46 + ((i * 7) % 11) * .049);
    const length = (26 + (i % 4) * 18) * rush;
    ctx.strokeStyle = i % 3 ? '#fff2d4' : '#ffda80';
    ctx.globalAlpha = rush * (.28 + (i % 3) * .11);
    ctx.lineWidth = i % 3 ? 2 : 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - length * .58, y + 2, x - length, y + 4);
    ctx.stroke();
  }
  ctx.restore();
}
