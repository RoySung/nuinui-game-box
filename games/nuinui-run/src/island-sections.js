import { bridgeLife, capCurve } from './island-layout.js';

function outlined(ctx, color) {
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#5a4436';
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

function paintReef(ctx, x, y, span, water, phase) {
  const base = water + 12;
  const h = base - y;
  const tall = span > 90;
  const ledge = tall ? .74 : .67;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-span * .07, h);
  ctx.bezierCurveTo(-span * .045, h * .64, span * .035, h * .42, span * .10, h * .22);
  ctx.bezierCurveTo(span * .14, h * .09, span * .21, h * .02, span * .31, h * .027);
  ctx.bezierCurveTo(span * .47, h * .03, span * .61, -h * .035, span * ledge, h * .04);
  ctx.bezierCurveTo(span * (.15 + ledge), h * .08, span * .88, h * .38, span * .94, h * .57);
  ctx.bezierCurveTo(span * 1.01, h * .71, span * 1.03, h * .88, span * 1.06, h);
  ctx.closePath();
  outlined(ctx, tall ? '#b19b7e' : '#bba58a');
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-7, h);
  ctx.quadraticCurveTo(span * .32, h * .46, span * .56, h * .50);
  ctx.quadraticCurveTo(span * .83, h * .40, span * 1.1, h * .74);
  ctx.lineTo(span * 1.1, h + 3);
  ctx.closePath();
  ctx.fillStyle = '#98876f';
  ctx.globalAlpha = .55;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#66848a77';
  ctx.fillRect(-span * .12, water - y - 2, span * 1.24, 17);
  ctx.strokeStyle = '#e4c9a6';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(span * .40, h * .14);
  ctx.quadraticCurveTo(span * .52, h * .035, span * .65, h * .12);
  ctx.stroke();
  ctx.restore();

  const waterY = water - y;
  const wash = ctx.createLinearGradient(0, waterY, 0, h + 2);
  wash.addColorStop(0, '#60849a00');
  wash.addColorStop(.46, '#60849aaa');
  wash.addColorStop(.91, '#60849a');
  ctx.fillStyle = wash;
  ctx.fillRect(-span * .09, waterY, span * 1.18, 16);

  // Small foam ribbons overlap the foot of the stone instead of clipping it straight.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#dfefeb';
  ctx.lineWidth = 1.65;
  const foamY = water - y + Math.sin(phase * 2 + span) * 1.8;
  for (const [start, length, dy] of [[-.10,.34,0],[.51,.57,1.8],[.25,.22,8]]) {
    const a = span * start;
    const b = span * length;
    ctx.beginPath();
    ctx.moveTo(a, foamY + dy);
    ctx.bezierCurveTo(a + b * .27, foamY + dy - 4, a + b * .62, foamY + dy + 4, a + b, foamY + dy);
    ctx.stroke();
  }
  ctx.restore();
}

function paintMushroom(ctx, platform, x, y, span, elapsed) {
  const springTime = elapsed - (platform.bouncedAt ?? -10);
  const dip = springTime < .22 ? 5.5 * Math.sin(Math.PI * springTime / .22) : 0;
  const base = -platform.y + 2 - dip;
  const radius = span / 2;
  ctx.save();
  ctx.translate(x + radius, y + dip);
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-13, 20);
  ctx.bezierCurveTo(-10, 27, -17, base - 7, -16, base - 2);
  ctx.quadraticCurveTo(0, base + 4, 16, base - 2);
  ctx.bezierCurveTo(16, base - 9, 9, 27, 11, 19);
  ctx.closePath();
  outlined(ctx, '#f4d8a4');

  ctx.beginPath();
  ctx.moveTo(-radius, 20);
  for (let i = 1; i <= 16; i++) {
    const cx = -radius + span * i / 16;
    ctx.lineTo(cx, capCurve(cx, radius));
  }
  ctx.bezierCurveTo(radius - 4, 34, -radius + 3, 34, -radius, 20);
  ctx.closePath();
  outlined(ctx, '#e99482');
  ctx.beginPath();
  ctx.moveTo(-radius + 7, 22);
  ctx.quadraticCurveTo(0, 33, radius - 7, 22);
  ctx.strokeStyle = '#b96d64';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#fff1cf';
  for (const [cx, cy, rx, ry, angle] of [[-29, 13, 6, 4, -.25], [-9, 8, 8, 4, .12], [14, 8, 7, 4, .16], [31, 15, 5.5, 3.2, .34]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  const face = base - 8;
  ctx.fillStyle = '#674b3c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 5, face, 1.4, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#674b3c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-1.7, face + 2.8);
  ctx.quadraticCurveTo(0, face + 4.4, 1.7, face + 2.8);
  ctx.stroke();
  ctx.fillStyle = '#e8a198';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 8, face + 2.5, 2.1, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawIslandPiece(ctx, platform, x, y, water, elapsed, phase) {
  const span = platform.to - platform.from;
  if (platform.feature === 'reef') {
    paintReef(ctx, x, y, span, water, phase);
    return;
  }
  if (platform.feature === 'spring') {
    paintMushroom(ctx, platform, x, y, span, elapsed);
    return;
  }

  const until = (platform.breakAt ?? Infinity) - elapsed;
  const cracked = platform.feature === 'cracked';
  if (until < -.43) return;
  const drop = until < 0 ? 410 * until ** 2 : 0;
  const shake = cracked && until > 0 && until < bridgeLife ? Math.sin(elapsed * 135) * 1.8 : 0;
  const count = Math.ceil(span / 20);
  const plank = span / count;
  const thickness = 24;
  ctx.save();
  ctx.globalAlpha = until < 0 ? 1 + until / .43 : 1;
  for (let n = 0; n < count; n++) {
    ctx.save();
    ctx.translate(x + (n + .5) * plank, y + shake + drop * (1 + (n % 3) * .22));
    if (drop) ctx.rotate((n % 2 ? 1 : -1) * Math.min(.8, -until * 2));
    ctx.beginPath();
    ctx.roundRect(-plank / 2, 0, plank, thickness, 3);
    outlined(ctx, cracked ? '#cf9b66' : '#e3b880');
    ctx.strokeStyle = '#9c6f49';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-plank / 2 + 4, 5);
    ctx.lineTo(plank / 2 - 4, 7);
    ctx.moveTo(-plank / 2 + 3, thickness - 6);
    ctx.quadraticCurveTo(0, thickness - 3, plank / 2 - 3, thickness - 7);
    ctx.stroke();
    ctx.restore();
  }
  if (cracked && until >= 0) {
    for (const offset of [.25, .56, .79]) {
      const at = x + offset * span;
      ctx.beginPath();
      ctx.moveTo(at - 2, y + shake + 2);
      ctx.lineTo(at + 3, y + shake + 5);
      ctx.lineTo(at - 1, y + shake + 8);
      ctx.lineTo(at + 4, y + shake + 13);
      ctx.lineTo(at + 1, y + shake + thickness - 3);
      ctx.strokeStyle = '#754d39';
      ctx.lineWidth = 1.75;
      ctx.stroke();
    }
  }
  ctx.restore();
}
