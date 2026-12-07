import { bridgeLife, isIslandLand, islandSurface, springVelocity } from './island-layout.js';
import { createWorld, growWorld } from './world.js';

export const gravity = 1480;
const launchVelocity = -520;
export const fixedStep = 1 / 120;
const initialX = 105;
// Reach of the landing paws, measured from the character's ground anchor.
const frontPawReach = 18;
const rearPawReach = 6;
export const waterDepth = 78;
export const powerDuration = 6;

// Ramp into the sprint, then ease back to the normal running speed.
export function powerRush(remaining) {
  return Math.max(0, Math.min(1, (powerDuration - remaining) / .42, remaining / .65));
}

const ignoreEvent = () => {};

export function createRun(seed) {
  return {
    world: createWorld(seed),
    cat: { x: initialX, y: 0, vy: 0, ground: true, lastGround: 0, queuedUntil: -1, jumpAt: -10, landAt: -10, landContactX: null, landExit: null, stride: 0 },
    powerUntil: 0,
    onWater: false,
    elapsed: 0,
    meters: 0,
  };
}

export function queueJump(run) {
  run.cat.queuedUntil = run.elapsed + .13;
}

export function stepRun(run, dt, emit = ignoreEvent) {
  const { cat, world } = run;
  const { platforms, pebbles } = world;
  run.elapsed += dt;
  const { elapsed } = run;
  if (cat.queuedUntil >= elapsed && (cat.ground || elapsed - cat.lastGround < .075)) {
    cat.vy = launchVelocity;
    cat.jumpAt = elapsed;
    cat.ground = false;
    cat.lastGround = -10;
    cat.queuedUntil = -1;
    run.onWater = false;
    emit('jump');
  }
  let powered = elapsed < run.powerUntil;
  const speed = (248 + Math.min(128, elapsed * 4.3)) * (1 + .24 * powerRush(run.powerUntil - elapsed));
  const wasGrounded = cat.ground;
  const impactSpeed = cat.vy;
  const oldX = cat.x;
  const oldY = cat.y;
  cat.x += speed * dt;
  cat.vy += gravity * dt;
  cat.y += cat.vy * dt;
  cat.ground = false;
  const treat = world.treats.find(item => !item.collected &&
    Math.abs(item.x - (cat.x + 14)) <= 24 &&
    Math.abs(item.y - (cat.y - 35)) <= 24);
  if (treat) {
    treat.collected = true;
    run.powerUntil = elapsed + powerDuration;
    powered = true;
    emit('power');
  }
  if (powered && run.onWater) {
    // Ease up to the next bank while running on water to avoid tunneling into its side.
    const bank = platforms.find(p => isIslandLand(p) && p.from >= oldX && p.from <= cat.x + 100);
    if (bank) {
      const progress = Math.max(0, (cat.x - (bank.from - 100)) / 87);
      cat.y = waterDepth + (bank.y - waterDepth) * Math.min(1, progress);
    } else cat.y = waterDepth - 3;
  }
  let support;
  let supportY = Infinity;
  for (const p of platforms) {
    if ((p.breakAt ?? Infinity) <= elapsed) continue;
    const inSpan = cat.x >= p.from && cat.x < p.to;
    // Only the low, rounded landing features use paw reach. Raised banks keep their side collision.
    const reachesFront = cat.x + (p.feature === 'reef' || p.feature === 'spring' ? frontPawReach : 13) >= p.from;
    const reachesRear = cat.x - (p.feature === 'spring' ? rearPawReach : 13) <= p.to;
    if (!reachesFront || !reachesRear) continue;
    const surface = islandSurface(p, cat.x);
    if (run.onWater && powered && isIslandLand(p) && inSpan) {
      support = p;
      supportY = surface;
    } else if (cat.vy >= 0 && oldY <= islandSurface(p, oldX) + .02 && cat.y >= surface) {
      if (surface < supportY || (surface === supportY && inSpan)) {
        support = p;
        supportY = surface;
      }
    } else if (isIslandLand(p) && p.y < 0 && oldX + 13 < p.from && cat.y > p.y + 7) {
      if (!powered) return 'obstacle';
      support = p;
      supportY = p.y;
    }
  }
  if (support) {
    run.onWater = false;
    cat.y = supportY;
    if (support.feature === 'spring') {
      cat.vy = springVelocity;
      cat.jumpAt = elapsed;
      cat.lastGround = -10;
      cat.queuedUntil = -1;
      support.bouncedAt = elapsed;
      emit('spring');
    } else {
      cat.vy = 0;
      cat.ground = true;
      cat.lastGround = elapsed;
      if (support.feature === 'cracked' && support.breakAt === undefined &&
          cat.x >= support.from && cat.x < support.to) {
        support.breakAt = elapsed + bridgeLife;
        emit('bridge');
      }
      const reefEdge = support.feature === 'reef' && cat.x < support.from;
      if (!wasGrounded && (impactSpeed > 125 || reefEdge)) {
        cat.landAt = elapsed;
        cat.landContactX = reefEdge ? support.from + 5 : null;
        cat.landExit = null;
        cat.stride = 0;
      }
    }
  }
  if (!support && powered && (run.onWater || cat.y >= waterDepth - 3)) {
    if (!run.onWater) {
      cat.y = waterDepth - 3;
      emit('water-run');
    }
    run.onWater = true;
    cat.vy = 0;
    cat.ground = true;
    cat.lastGround = elapsed;
  } else if (!powered) {
    run.onWater = false;
    if (cat.y > waterDepth + 2) return 'water';
  }
  for (const stone of pebbles) {
    if (stone.brokenAt !== undefined) continue;
    if (cat.x + 22 > stone.x + 5 && cat.x - 17 < stone.x + stone.w - 5 &&
        cat.y > stone.y - stone.h + 5 && cat.y - 34 < stone.y) {
      if (!powered) return 'obstacle';
      if (stone.crate) {
        stone.brokenAt = elapsed;
        emit('break');
      }
    }
  }
  if (cat.ground) {
    cat.stride += cat.x - oldX;
    if (cat.landAt >= 0 && cat.landExit === null && elapsed - cat.landAt >= .19) {
      cat.landExit = cat.stride;
    }
  }
  run.meters = Math.floor((cat.x - initialX) / 13);
  growWorld(world, cat.x);
}
