const grassDepth = 18;
const waveWidth = 27;

function grassWave(worldX) {
  return 2.8 * (1 - Math.cos(worldX * Math.PI * 2 / waveWidth));
}

// Offsets at bends are based on the grade change, never the viewport.
function trace(path, points, camera, grass = false, connect = false) {
  const first = points[0];
  if (connect) path.lineTo(...first);
  else path.moveTo(...first);
  let cursor = first;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const c = points[i + 1];
    const vx = b[0] - a[0];
    const vy = b[1] - a[1];
    const length = Math.hypot(vx, vy);
    if (!length) continue;
    const after = c ? Math.hypot(c[0] - b[0], c[1] - b[1]) : 0;
    const radius = Math.min(11, length / 2, after / 2);
    const end = [b[0] - vx / length * radius, b[1] - vy / length * radius];
    if (grass && vy === 0) {
      const direction = Math.sign(vx);
      const span = Math.abs(end[0] - cursor[0]);
      const pixel = cursor[0] + camera;
      let x = (direction > 0 ? Math.floor(pixel / 3) + 1 : Math.ceil(pixel / 3) - 1) * 3 - camera;
      for (; direction * (end[0] - x) > 0; x += direction * 3) {
        const taper = Math.min(1, Math.abs(x - cursor[0]) / 7, (span - Math.abs(x - cursor[0])) / 7);
        path.lineTo(x, end[1] + grassWave(x + camera) * Math.max(0, taper));
      }
    }
    path.lineTo(...end);
    if (radius) {
      cursor = [b[0] + (c[0] - b[0]) / after * radius, b[1] + (c[1] - b[1]) / after * radius];
      path.quadraticCurveTo(...b, ...cursor);
    } else {
      cursor = end;
    }
  }
}

const shorePaths = new WeakMap();

function makeShorePaths(land, bottom) {
  const first = land[0];
  const last = land.at(-1);
  const origin = first.from;
  const right = last.to - origin;
  const points = [[0, first.y]];
  for (let i = 1; i < land.length; i++) {
    const previous = land[i - 1];
    const next = land[i];
    if (previous.y !== next.y) {
      const x = next.from - origin;
      points.push([x, previous.y], [x, next.y]);
    }
  }
  points.push([right, last.y]);
  const outline = new Path2D();
  trace(outline, [[0, bottom], ...points, [right, bottom]], origin);
  const earth = new Path2D(outline);
  earth.closePath();

  const lower = points.map(([x, y]) => [x, y + grassDepth]).reverse();
  const grass = new Path2D();
  trace(grass, points, origin);
  trace(grass, lower, origin, true, true);
  grass.closePath();
  const grassEdge = new Path2D();
  trace(grassEdge, lower, origin, true);

  const soil = new Path2D();
  const firstSample = Math.floor(origin / 4) * 4 - origin;
  for (let y = -60; y < bottom; y += 38) {
    for (let x = firstSample; x <= right + 4; x += 4) {
      const lineY = y + Math.sin((x + origin) * Math.PI * 2 / 167) * 4.5;
      if (x === firstSample) soil.moveTo(x, lineY);
      else soil.lineTo(x, lineY);
    }
  }

  const speckles = new Path2D();
  for (const part of land) {
    for (let x = part.from + 19; x < part.to - 5; x += 50) {
      speckles.rect(x - origin, part.y + 8, 2.5, 1.6);
      speckles.rect(x - origin + 6, part.y + 12, 1.7, 1.9);
    }
  }
  return { last, bottom, outline, earth, grass, grassEdge, soil, speckles };
}

export function paintShore(ctx, land, camera, height, floor) {
  const first = land[0];
  const bottom = height + 16 - floor;
  let paths = shorePaths.get(first);
  if (!paths || paths.last !== land.at(-1) || paths.bottom !== bottom) {
    paths = makeShorePaths(land, bottom);
    shorePaths.set(first, paths);
  }

  ctx.save();
  ctx.translate(first.from - camera, floor);
  ctx.save();
  ctx.fillStyle = '#d9a068';
  ctx.fill(paths.earth);
  ctx.clip(paths.earth);
  ctx.strokeStyle = '#986b49';
  ctx.lineWidth = 1.65;
  ctx.stroke(paths.soil);

  ctx.fillStyle = '#afba82';
  ctx.fill(paths.grass);
  ctx.strokeStyle = '#655447';
  ctx.lineWidth = 1.8;
  ctx.stroke(paths.grassEdge);
  ctx.clip(paths.grass);
  ctx.fillStyle = '#798556';
  ctx.fill(paths.speckles);
  ctx.restore();
  ctx.strokeStyle = '#5a4436';
  ctx.lineWidth = 2.7;
  ctx.stroke(paths.outline);
  ctx.restore();
}
