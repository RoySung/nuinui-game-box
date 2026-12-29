import type {
  BoardConfig,
  LeaderboardGameId,
  SubmissionInput,
} from './validation.js';

export * from './validation.js';

export interface LeaderboardEntry {
  id?: string;
  name: string;
  score: number;
  distance?: number;
  fish?: number;
  timestamp: { seconds: number } | null;
}

export interface QualificationResult {
  qualifies: boolean;
  entries: LeaderboardEntry[];
  currentUid: string | null;
}

export interface SubmitResult {
  uid: string;
  entry: LeaderboardEntry;
}

export interface LeaderboardClient {
  gameId: LeaderboardGameId;
  board: BoardConfig;
  fetchTop(): Promise<LeaderboardEntry[]>;
  checkQualification(score: number): Promise<QualificationResult>;
  submit(input: SubmissionInput): Promise<SubmitResult>;
  getCurrentUid(): Promise<string | null>;
}

export declare const isFirebaseConfigured: boolean;
export declare const firebaseConfig: {
  apiKey: string | undefined;
  authDomain: string | undefined;
  projectId: string | undefined;
  storageBucket: string | undefined;
  messagingSenderId: string | undefined;
  appId: string | undefined;
};

export declare function readSavedPlayerName(): string;
export declare function writeSavedPlayerName(name: string): void;
export declare function getCurrentUserUid(): Promise<string | null>;
export declare function ensureAnonymousAuth(): Promise<string>;
export declare function createLeaderboardClient(
  gameId: LeaderboardGameId,
): LeaderboardClient;
