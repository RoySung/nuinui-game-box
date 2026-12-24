import { GAME_CONSTANTS } from "./constants.ts";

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
  return name.trim().slice(0, GAME_CONSTANTS.LEADERBOARD_MAX_NAME_LENGTH);
}

export function isValidLeaderboardScore(score: number): boolean {
  return (
    Number.isInteger(score) &&
    score >= GAME_CONSTANTS.LEADERBOARD_MIN_SCORE &&
    score <= GAME_CONSTANTS.LEADERBOARD_MAX_SCORE
  );
}

export function prepareLeaderboardSubmission(
  name: string,
  score: number,
): { name: string; score: number } {
  const cleanName = sanitizeLeaderboardName(name);
  if (!cleanName) {
    throw new Error("Player name is required.");
  }
  if (!isValidLeaderboardScore(score)) {
    throw new Error(
      `Score must be an integer between ${GAME_CONSTANTS.LEADERBOARD_MIN_SCORE} and ${GAME_CONSTANTS.LEADERBOARD_MAX_SCORE}.`,
    );
  }
  return { name: cleanName, score };
}

export function doesScoreQualifyForLeaderboard(
  entries: readonly ScoreEntryLike[],
  score: number,
  currentUid?: string | null,
): boolean {
  if (!isValidLeaderboardScore(score)) {
    return false;
  }

  if (currentUid) {
    const existingEntry = entries.find((entry) => entry.id === currentUid);
    if (existingEntry && score <= existingEntry.score) {
      return false;
    }
  }

  if (entries.length < GAME_CONSTANTS.LEADERBOARD_LIMIT) {
    return true;
  }

  const lowestScore = entries[entries.length - 1].score;
  return score > lowestScore;
}
