import { createLeaderboardClient } from "../../../shared/leaderboard/client.js";
import type { LeaderboardEntry } from "./leaderboard-validation";

export type { LeaderboardEntry };

const client = createLeaderboardClient("football-save-game");

/**
 * Fetch top 10 scores from Firestore
 */
export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  return client.fetchTop();
}

/**
 * Check if a score qualifies for the leaderboard (is in top 10 and beats the user's own best entry)
 */
export async function qualifiesForLeaderboard(score: number): Promise<boolean> {
  const { qualifies } = await client.checkQualification(score);
  return qualifies;
}

/**
 * Submit a score to the Firestore leaderboard under the anonymous user's UID
 */
export async function submitScore(
  name: string,
  score: number,
): Promise<string> {
  const { uid } = await client.submit({ name, score });
  return uid;
}
