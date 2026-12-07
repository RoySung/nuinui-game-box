import {POWER_WARNING_SECONDS} from './run.mjs';

export function boostStage(power) {
  if (power<=0) return 'coast';
  if (power<=.62) return 'return';
  return power<=POWER_WARNING_SECONDS ? 'warning' : 'rush';
}

export const boostMix={
  coast:[.36,0],
  rush:[.035,.29],
  warning:[.075,.22],
  return:[.33,.055],
};
