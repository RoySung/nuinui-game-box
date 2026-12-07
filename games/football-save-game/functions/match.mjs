export const ROUND_MS = 30_000;
export const COUNTDOWN_MS = 3_000;
export const LATE_MS = 450;
export const SUBMISSION_MS = 10 * 60_000;

export function createShots(random) {
  const shots = [];
  for (let kickMs = 1_000; kickMs < ROUND_MS;) {
    const progress = kickMs / ROUND_MS;
    const tension = kickMs >= 20_000;
    const lob = random() < .25;
    const launchMs = kickMs + 150 / (tension ? 1.6 : 1);
    const flightMs = (lob ? 2_500 : 2_000) * (1 - progress * .5);
    const opensMs = launchMs + flightMs * (lob ? .80 : .72);
    const closesMs = Math.min(launchMs + flightMs, ROUND_MS);
    if (opensMs < closesMs) {
      shots.push({ id: shots.length, kickMs, launchMs, flightMs, opensMs, closesMs, lob, target: random() });
    }
    kickMs += 1_000 * (1 - progress * .6) / (tension ? 2.2 : 1);
  }
  return shots;
}

export function isSaveInTime(shot, elapsedMs) {
  return Boolean(shot && elapsedMs >= shot.opensMs - 100 && elapsedMs <= shot.closesMs + LATE_MS);
}

export function submissionScore(round, now) {
  const elapsedMs = now - round.startsAt;
  if (elapsedMs < ROUND_MS + LATE_MS || elapsedMs > ROUND_MS + SUBMISSION_MS) return null;
  return round.saved.length;
}
