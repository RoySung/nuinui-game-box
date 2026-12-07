import {COAST_MILESTONE} from './track.mjs';

export const STEP = 1 / 120;
export const JUMP_SPEED = 7.4;
export const JUMP_GRAVITY = 18;
const OPENING_SPEED = 7.5;
const COAST_SPEED = 10.4;
const LATE_SPEED_BONUS = 1.8;

export const ramp = value => {
  const t = Math.min(1,Math.max(0,value));
  return t*t*(3-2*t);
};

export function courseSpeed(distance) {
  const coastPace=OPENING_SPEED+(COAST_SPEED-OPENING_SPEED)*ramp((distance-22)/(COAST_MILESTONE-44));
  return coastPace+LATE_SPEED_BONUS*ramp((distance-110)/(COAST_MILESTONE-110));
}

export function jumpHeightAt(seconds) {
  // Matches the fixed-step gravity update used when the runner jumps.
  return JUMP_SPEED*seconds-JUMP_GRAVITY*seconds*(seconds+STEP)*.5;
}
