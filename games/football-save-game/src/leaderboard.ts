import {
  collection,
  getDocs,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";
import { GAME_CONSTANTS } from "./constants";

export interface LeaderboardEntry {
  id?: string;
  name: string;
  score: number;
  timestamp: any;
}

const COLLECTION_NAME = GAME_CONSTANTS.LEADERBOARD_COLLECTION;
/**
 * Fetch top 10 scores from Firestore
 */
export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!isFirebaseConfigured || !db) {
    throw new Error("Firebase is not configured. Please fill in your .env or .env.local file.");
  }
  
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy("score", "desc"),
      orderBy("timestamp", "asc"),
      limit(GAME_CONSTANTS.LEADERBOARD_LIMIT)
    );
    const querySnapshot = await getDocs(q);
    const entries: LeaderboardEntry[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      entries.push({
        id: doc.id,
        name: data.name,
        score: data.score,
        timestamp: data.timestamp,
      });
    });

    return entries;
  } catch (error) {
    console.error("Error fetching leaderboard:", error);
    throw error;
  }
}

/**
 * Check if a score qualifies for the leaderboard (is in top 10)
 */
export async function qualifiesForLeaderboard(score: number): Promise<boolean> {
  if (!isFirebaseConfigured || !db) {
    return false;
  }

  try {
    const entries = await fetchLeaderboard();
    if (entries.length < GAME_CONSTANTS.LEADERBOARD_LIMIT) {
      return true;
    }
    const lowestScore = entries[entries.length - 1].score;
    return score > lowestScore;
  } catch (error) {
    console.error("Error checking qualification:", error);
    // If query fails, default to false so we don't prompt name input for a failed db
    return false;
  }
}
