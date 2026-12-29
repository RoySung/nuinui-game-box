export type LeaderboardGameId =
  | 'football-save-game'
  | 'nuinui-run'
  | 'nuinui-run-3d';

export interface BoardConfig {
  readonly collection: string;
  readonly limit: number;
  readonly maxNameLength: number;
  readonly minScore: number;
  readonly maxScore: number;
}

export interface ScoreEntryLike {
  id?: string;
  score: number;
}

export interface SubmissionInput {
  name: string;
  score?: number;
  distance?: number;
  fish?: number;
}

export interface SubmissionPayload {
  name: string;
  score: number;
  distance?: number;
  fish?: number;
}

export declare const RUN_3D_MAX_DISTANCE: number;
export declare const RUN_3D_MAX_FISH: number;
export declare const RUN_3D_FISH_WEIGHT: number;
export declare const RUN_3D_MAX_SCORE: number;
export declare const GAME_BOARDS: Record<LeaderboardGameId, BoardConfig>;

export declare function getBoardConfig(gameId: LeaderboardGameId): BoardConfig;
export declare function calculateRun3dScore(distance: number, fish: number): number;
export declare function sanitizeLeaderboardName(name: string, maxLength?: number): string;
export declare function isValidLeaderboardScore(
  gameId: LeaderboardGameId,
  score: number,
): boolean;
export declare function prepareLeaderboardSubmission(
  gameId: LeaderboardGameId,
  input: SubmissionInput,
): SubmissionPayload;
export declare function doesScoreQualifyForLeaderboard(
  gameId: LeaderboardGameId,
  entries: readonly ScoreEntryLike[],
  score: number,
  currentUid?: string | null,
): boolean;
