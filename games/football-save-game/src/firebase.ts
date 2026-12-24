import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, signInAnonymously, type Auth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config";

export { isFirebaseConfigured };

let db: Firestore | null = null;
let auth: Auth | null = null;
let pendingSignIn: Promise<string> | null = null;

if (isFirebaseConfigured) {
  try {
    const isNewApp = getApps().length === 0;
    const app = isNewApp ? initializeApp(firebaseConfig) : getApp();
    // Use initializeFirestore with long polling to prevent WebSocket/WebChannel abort errors on proxies or extensions
    db = isNewApp
      ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true })
      : getFirestore(app);
    auth = getAuth(app);
  } catch (error) {
    console.error("Firebase initialization failed:", error);
  }
}

export async function getCurrentUserUid(): Promise<string | null> {
  if (!isFirebaseConfigured || !auth) {
    return null;
  }
  await auth.authStateReady();
  return auth.currentUser?.uid ?? null;
}

export async function ensureAnonymousAuth(): Promise<string> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error("Firebase is not configured.");
  }

  await auth.authStateReady();
  if (auth.currentUser) {
    return auth.currentUser.uid;
  }

  if (!pendingSignIn) {
    pendingSignIn = signInAnonymously(auth)
      .then((credential) => credential.user.uid)
      .finally(() => {
        pendingSignIn = null;
      });
  }

  return pendingSignIn;
}

export { db, auth };
