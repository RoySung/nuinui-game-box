import { GAME_CONSTANTS } from "./constants.ts";

export function getMatchDuration(search: string): number {
  const parameter = new URLSearchParams(search).get("duration");
  if (parameter === null || !/^\d+$/.test(parameter)) {
    return GAME_CONSTANTS.DURATION;
  }

  const seconds = Number(parameter);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : GAME_CONSTANTS.DURATION;
}
