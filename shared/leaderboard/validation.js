export const RUN_3D_MAX_DISTANCE = 720;
export const RUN_3D_MAX_FISH = 197;
export const RUN_3D_FISH_WEIGHT = 10;
export const RUN_3D_MAX_SCORE =
  RUN_3D_MAX_DISTANCE + RUN_3D_MAX_FISH * RUN_3D_FISH_WEIGHT;

export const GAME_BOARDS = Object.freeze({
  'football-save-game': Object.freeze({
    collection: 'leaderboard',
    limit: 10,
    maxNameLength: 12,
    minScore: 1,
    maxScore: 100,
  }),
  'nuinui-run': Object.freeze({
    collection: 'leaderboard_nuinui_run',
    limit: 10,
    maxNameLength: 12,
    minScore: 1,
    maxScore: 100000,
  }),
  'nuinui-run-3d': Object.freeze({
    collection: 'leaderboard_nuinui_run_3d',
    limit: 10,
    maxNameLength: 12,
    minScore: 1,
    maxScore: RUN_3D_MAX_SCORE,
  }),
});

export function getBoardConfig(gameId) {
  const board = GAME_BOARDS[gameId];
  if (!board) {
    throw new Error(`Unknown leaderboard gameId: ${gameId}`);
  }
  return board;
}

export function calculateRun3dScore(distance, fish) {
  return distance + fish * RUN_3D_FISH_WEIGHT;
}

export function sanitizeLeaderboardName(name, maxLength = 12) {
  return String(name ?? '').trim().slice(0, maxLength).trim();
}

export function isValidLeaderboardScore(gameId, score) {
  const board = getBoardConfig(gameId);
  return (
    Number.isInteger(score) &&
    score >= board.minScore &&
    score <= board.maxScore
  );
}

export function prepareLeaderboardSubmission(gameId, input) {
  const board = getBoardConfig(gameId);
  const cleanName = sanitizeLeaderboardName(input?.name, board.maxNameLength);
  if (!cleanName) {
    throw new Error('Player name is required.');
  }

  if (gameId === 'nuinui-run-3d') {
    const distance = input?.distance;
    const fish = input?.fish;
    if (
      !Number.isInteger(distance) ||
      distance < 0 ||
      distance > RUN_3D_MAX_DISTANCE
    ) {
      throw new Error(
        `Distance must be an integer between 0 and ${RUN_3D_MAX_DISTANCE}.`,
      );
    }
    if (!Number.isInteger(fish) || fish < 0 || fish > RUN_3D_MAX_FISH) {
      throw new Error(
        `Fish must be an integer between 0 and ${RUN_3D_MAX_FISH}.`,
      );
    }
    const score = calculateRun3dScore(distance, fish);
    if (!isValidLeaderboardScore(gameId, score)) {
      throw new Error(
        `Score must be an integer between ${board.minScore} and ${board.maxScore}.`,
      );
    }
    if (input?.score !== undefined && input.score !== score) {
      throw new Error('Score does not match distance and fish.');
    }
    return { name: cleanName, score, distance, fish };
  }

  const score = input?.score;
  if (!isValidLeaderboardScore(gameId, score)) {
    throw new Error(
      `Score must be an integer between ${board.minScore} and ${board.maxScore}.`,
    );
  }

  return { name: cleanName, score };
}

export function doesScoreQualifyForLeaderboard(
  gameId,
  entries,
  score,
  currentUid = null,
) {
  const board = getBoardConfig(gameId);
  if (!isValidLeaderboardScore(gameId, score)) {
    return false;
  }

  if (currentUid) {
    const existingEntry = entries.find((entry) => entry.id === currentUid);
    if (existingEntry && score <= existingEntry.score) {
      return false;
    }
  }

  if (entries.length < board.limit) {
    return true;
  }

  const lowestScore = entries[entries.length - 1].score;
  return score > lowestScore;
}
