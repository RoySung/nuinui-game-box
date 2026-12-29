import {
  doesScoreQualifyForLeaderboard as sharedDoesScoreQualify,
  isValidLeaderboardScore as sharedIsValidScore,
  prepareLeaderboardSubmission as sharedPrepareSubmission,
  sanitizeLeaderboardName as sharedSanitizeName,
} from "../../../shared/leaderboard/validation.js";

const GAME_ID = "football-save-game" as const;

export interface LeaderboardEntry {
  id?: string;
  name: string;
  score: number;
  timestamp: { seconds: number } | null;
}

export interface ScoreEntryLike {
  id?: string;
  score: number;
}

export function sanitizeLeaderboardName(name: string): string {
  return sharedSanitizeName(name);
}

export function isValidLeaderboardScore(score: number): boolean {
  return sharedIsValidScore(GAME_ID, score);
}

export function prepareLeaderboardSubmission(
  name: string,
  score: number,
): { name: string; score: number } {
  const payload = sharedPrepareSubmission(GAME_ID, { name, score });
  return { name: payload.name, score: payload.score };
}

export function doesScoreQualifyForLeaderboard(
  entries: readonly ScoreEntryLike[],
  score: number,
  currentUid?: string | null,
): boolean {
  return sharedDoesScoreQualify(GAME_ID, entries, score, currentUid);
}
