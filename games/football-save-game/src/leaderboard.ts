import {
  collection,
  doc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import {
  db,
  ensureAnonymousAuth,
  getCurrentUserUid,
  isFirebaseConfigured,
} from "./firebase";
import { GAME_CONSTANTS } from "./constants";
import {
  doesScoreQualifyForLeaderboard,
  isValidLeaderboardScore,
  prepareLeaderboardSubmission,
  type LeaderboardEntry,
} from "./leaderboard-validation";

export type { LeaderboardEntry };

const COLLECTION_NAME = GAME_CONSTANTS.LEADERBOARD_COLLECTION;
/**
 * Fetch top 10 scores from Firestore
 */
export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      "Firebase is not configured. Please fill in your .env or .env.local file.",
    );
  }

  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy("score", "desc"),
      orderBy("timestamp", "asc"),
      limit(GAME_CONSTANTS.LEADERBOARD_LIMIT),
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
 * Check if a score qualifies for the leaderboard (is in top 10 and beats the user's own best entry)
 */
export async function qualifiesForLeaderboard(score: number): Promise<boolean> {
  if (!isFirebaseConfigured || !db || !isValidLeaderboardScore(score)) {
    return false;
  }

  const [entries, currentUid] = await Promise.all([
    fetchLeaderboard(),
    getCurrentUserUid(),
  ]);

  return doesScoreQualifyForLeaderboard(entries, score, currentUid);
}

/**
 * Submit a score to the Firestore leaderboard under the anonymous user's UID
 */
export async function submitScore(
  name: string,
  score: number,
): Promise<string> {
  if (!isFirebaseConfigured || !db) {
    throw new Error("Firebase is not configured.");
  }

  const payload = prepareLeaderboardSubmission(name, score);
  const uid = await ensureAnonymousAuth();

  await setDoc(doc(db, COLLECTION_NAME, uid), {
    ...payload,
    timestamp: serverTimestamp(),
  });

  return uid;
}
