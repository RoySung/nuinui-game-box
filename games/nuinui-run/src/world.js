import { sectionKinds, islandSection } from './island-layout.js';

// Reserve the same terrain on every device, including the widest supported camera.
const lookAhead = 1640;
const keepBehind = 1240;
const cleanupInterval = 256;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function addSection(world, kind) {
  const section = islandSection(kind, world.end);
  world.platforms.push(...section.platforms);
  world.end = section.end;
}

export function createWorld(seed) {
  const world = {
    platforms: [{ from: -1500, to: 0, y: 0 }],
    pebbles: [{ x: 950, y: 0, w: 46, h: 34, crate: true }],
    treats: [{ x: 345, y: -66 }],
    nextTreat: 3545,
    palms: [{ x: -54, y: 0, s: .78 }, { x: 790, y: 0, s: 1 }, { x: 1910, y: -116, s: .81 }],
    end: 0,
    chunks: 0,
    sectionIndex: 0,
    cleanupAt: cleanupInterval,
    random: seededRandom(seed),
  };
  for (const kind of sectionKinds) addSection(world, kind);
  return world;
}

export function growWorld(world, x) {
  const random = world.random;
  while (world.end < x + lookAhead) {
    world.chunks++;
    if (world.chunks % 3 === 0) {
      addSection(world, sectionKinds[world.sectionIndex++ % sectionKinds.length]);
      continue;
    }
    const gap = 105 + random() * 29;
    const start = world.end + gap;
    const length = 430 + random() * 190;
    const end = start + length;
    if (random() < .65) {
      world.platforms.push({ from: world.end + gap * .32, to: world.end + gap * .67, y: 46, wood: true });
    }
    const rise = random() < .6 ? -26 : 0;
    const step = start + 190;
    if (rise) world.platforms.push({ from: start, to: step, y: 0 });
    world.platforms.push({ from: rise ? step : start, to: end, y: rise });
    const treatX = start + 115;
    if (treatX >= world.nextTreat) {
      world.treats.push({ x: treatX, y: -66 });
      world.nextTreat = treatX + 3200;
    }
    const rockX = start + length - 155;
    world.pebbles.push({ x: rockX, y: rise, w: 43 + random() * 18, h: 27 + random() * 7, crate: world.chunks % 2 === 0 });
    world.palms.push({ x: start + length * .48, y: rise, s: .76 + random() * .37 });
    world.end = end;
  }
  if (x < world.cleanupAt) return;
  world.cleanupAt = x + cleanupInterval;
  const keepFrom = x - keepBehind;
  world.platforms = world.platforms.filter(p => p.to > keepFrom);
  world.treats = world.treats.filter(treat => !treat.collected && treat.x > keepFrom);
  world.pebbles = world.pebbles.filter(p => p.x + p.w > keepFrom);
  world.palms = world.palms.filter(p => p.x + 120 > keepFrom);
}
