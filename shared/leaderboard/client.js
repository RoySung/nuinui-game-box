import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore/lite';
import {
  doesScoreQualifyForLeaderboard,
  getBoardConfig,
  isValidLeaderboardScore,
  prepareLeaderboardSubmission,
  sanitizeLeaderboardName,
} from './validation.js';

export {
  GAME_BOARDS,
  RUN_3D_FISH_WEIGHT,
  RUN_3D_MAX_DISTANCE,
  RUN_3D_MAX_FISH,
  RUN_3D_MAX_SCORE,
  calculateRun3dScore,
  doesScoreQualifyForLeaderboard,
  getBoardConfig,
  isValidLeaderboardScore,
  prepareLeaderboardSubmission,
  sanitizeLeaderboardName,
} from './validation.js';

const PLAYER_NAME_STORAGE_KEY = 'nuinui-player-name';
const LEGACY_PLAYER_NAME_STORAGE_KEY = 'game-nickname';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured =
  Boolean(firebaseConfig.apiKey) &&
  firebaseConfig.apiKey !== 'your_api_key_here' &&
  Boolean(firebaseConfig.projectId) &&
  firebaseConfig.projectId !== 'your_project_id';

let db = null;
let auth = null;
let initialized = false;
let pendingSignIn = null;

function ensureFirebase() {
  if (initialized) {
    return { db, auth };
  }
  initialized = true;
  if (!isFirebaseConfigured) {
    return { db: null, auth: null };
  }
  try {
    const isNewApp = getApps().length === 0;
    const app = isNewApp ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    auth = getAuth(app);
  } catch (error) {
    console.error('Firebase initialization failed:', error);
    db = null;
    auth = null;
  }
  return { db, auth };
}

export function readSavedPlayerName() {
  try {
    return sanitizeLeaderboardName(
      localStorage.getItem(PLAYER_NAME_STORAGE_KEY) ??
        localStorage.getItem(LEGACY_PLAYER_NAME_STORAGE_KEY) ??
        '',
    );
  } catch {
    return '';
  }
}

export function writeSavedPlayerName(name) {
  const clean = sanitizeLeaderboardName(name);
  if (!clean) return;
  try {
    localStorage.setItem(PLAYER_NAME_STORAGE_KEY, clean);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export async function getCurrentUserUid() {
  const { auth: currentAuth } = ensureFirebase();
  if (!isFirebaseConfigured || !currentAuth) {
    return null;
  }
  await currentAuth.authStateReady();
  return currentAuth.currentUser?.uid ?? null;
}

export async function ensureAnonymousAuth() {
  const { auth: currentAuth } = ensureFirebase();
  if (!isFirebaseConfigured || !currentAuth) {
    throw new Error('Firebase is not configured.');
  }

  await currentAuth.authStateReady();
  if (currentAuth.currentUser) {
    return currentAuth.currentUser.uid;
  }

  if (!pendingSignIn) {
    pendingSignIn = signInAnonymously(currentAuth)
      .then((credential) => credential.user.uid)
      .finally(() => {
        pendingSignIn = null;
      });
  }

  return pendingSignIn;
}

export function createLeaderboardClient(gameId) {
  const board = getBoardConfig(gameId);

  async function fetchTop() {
    const { db: firestore } = ensureFirebase();
    if (!isFirebaseConfigured || !firestore) {
      throw new Error(
        'Firebase is not configured. Please fill in your .env or .env.local file.',
      );
    }

    const q = query(
      collection(firestore, board.collection),
      orderBy('score', 'desc'),
      orderBy('timestamp', 'asc'),
      limit(board.limit),
    );
    const snapshot = await getDocs(q);
    const entries = [];
    snapshot.forEach((entryDoc) => {
      const data = entryDoc.data();
      const entry = {
        id: entryDoc.id,
        name: data.name,
        score: data.score,
        timestamp: data.timestamp ?? null,
      };
      if (typeof data.distance === 'number') entry.distance = data.distance;
      if (typeof data.fish === 'number') entry.fish = data.fish;
      entries.push(entry);
    });
    return entries;
  }

  async function checkQualification(score) {
    const { db: firestore } = ensureFirebase();
    if (
      !isFirebaseConfigured ||
      !firestore ||
      !isValidLeaderboardScore(gameId, score)
    ) {
      return { qualifies: false, entries: [], currentUid: null };
    }

    const [entries, currentUid] = await Promise.all([
      fetchTop(),
      getCurrentUserUid(),
    ]);

    return {
      qualifies: doesScoreQualifyForLeaderboard(
        gameId,
        entries,
        score,
        currentUid,
      ),
      entries,
      currentUid,
    };
  }

  async function submit(input) {
    const { db: firestore } = ensureFirebase();
    if (!isFirebaseConfigured || !firestore) {
      throw new Error('Firebase is not configured.');
    }

    const payload = prepareLeaderboardSubmission(gameId, input);
    const uid = await ensureAnonymousAuth();

    await setDoc(doc(firestore, board.collection, uid), {
      ...payload,
      timestamp: serverTimestamp(),
    });

    writeSavedPlayerName(payload.name);

    return {
      uid,
      entry: {
        id: uid,
        ...payload,
        timestamp: null,
      },
    };
  }

  return {
    gameId,
    board,
    fetchTop,
    checkQualification,
    submit,
    getCurrentUid: getCurrentUserUid,
  };
}
