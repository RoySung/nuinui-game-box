# Multi-Game Leaderboard Implementation Plan

- **Spec:** [2026-12-27-multi-game-leaderboard-design.md](../specs/2026-12-27-multi-game-leaderboard-design.md)
- **Date:** 2026-12-27

## Phase 1: Consolidate Firebase Configuration & Firestore Rules/Indexes

1. Create root-level Firebase configuration files:
   - `firebase.json`: point `firestore.rules` and `firestore.indexes` to root `firestore.rules` and `firestore.indexes.json`.
   - `firestore.rules`: define shared `isValidBaseEntry(data, minScore, maxScore)` helper and rules for:
     - `/leaderboard/{entry}` (`score` 1..100, keys `['name', 'score', 'timestamp']`)
     - `/leaderboard_nuinui_run/{entry}` (`score` 1..100000, keys `['name', 'score', 'timestamp']`)
     - `/leaderboard_nuinui_run_3d/{entry}` (`score` 1..3000, `distance` 0..720, `fish` 0..197, `score == distance + fish * 10`, keys `['name', 'score', 'distance', 'fish', 'timestamp']`)
   - `firestore.indexes.json`: define `(score DESCENDING, timestamp ASCENDING)` `COLLECTION` composite indexes for all three collections.
2. Remove the old duplicate files from `games/football-save-game/` (`firebase.json`, `firestore.rules`, `firestore.indexes.json`) so there is a single source of truth.

**Verification:** Inspect `firestore.rules` and `firestore.indexes.json` JSON syntax (`node -e "JSON.parse(...)"`).

---

## Phase 2: Create `shared/leaderboard/` Module & Unit Tests

1. Create `shared/leaderboard/validation.js` (zero-dependency ES module):
   - Export `GAME_BOARDS` registry for `football-save-game`, `nuinui-run`, and `nuinui-run-3d`.
   - Export `calculateRun3dScore(distance, fish)`.
   - Export `sanitizeLeaderboardName(name, maxLength)`.
   - Export `isValidLeaderboardScore(gameId, score)`.
   - Export `prepareLeaderboardSubmission(gameId, input)`.
   - Export `doesScoreQualifyForLeaderboard(gameId, entries, score, currentUid)`.
2. Create `shared/leaderboard/client.js`:
   - Read `VITE_FIREBASE_*` from `import.meta.env` and compute `isLeaderboardConfigured`.
   - Lazily initialize Firebase App, Firestore (`experimentalAutoDetectLongPolling: true`), and Auth.
   - Export `readSavedPlayerName()` / `writeSavedPlayerName(name)` using `localStorage` key `nuinui-player-name`.
   - Export `getCurrentUserUid()` and `ensureAnonymousAuth()` (deduplicating concurrent `signInAnonymously` calls).
   - Export `createLeaderboardClient(gameId)` returning `{ fetchTop, checkQualification, submit, getCurrentUid }`.
3. Create `shared/leaderboard/index.d.ts` with full TypeScript types for both `validation.js` and `client.js`.
4. Create `shared/leaderboard/validation.test.js` using `node:test` and `node:assert/strict`:
   - Test all 3 game boards: score bounds, non-integer rejection, `nuinui-run-3d` distance/fish bounds and combined score calculation, name trimming/length limits, and Top 10 qualification (partial board, full board tie-break, same-UID beat vs. no-beat).
5. Add root `test` script in `package.json` (`node --test shared/leaderboard/*.test.js && npm run test --workspaces`).

**Verification:** Run `node --test shared/leaderboard/validation.test.js`.

---

## Phase 3: Update Build Pipeline (`scripts/build-portal.mjs`)

1. Ensure `firebase` is declared/resolvable at workspace root (keep version aligned with `games/football-save-game/package.json`).
2. Update `scripts/build-portal.mjs`:
   - Resolve `VITE_FIREBASE_*` via Vite `loadEnv('production', ...)` checking root directory first, then falling back to `games/football-save-game/`.
   - Determine `hasFirebaseConfig` (`VITE_FIREBASE_API_KEY` and `VITE_FIREBASE_PROJECT_ID` non-empty and not placeholder values).
   - Run Vite programmatic `build()` in library mode (`entry: shared/leaderboard/client.js`, `formats: ['es']`, `fileName: () => 'leaderboard.js'`, `outDir: dist/shared`) when building the portal.
   - Inject `data-leaderboard="1"` onto `<body>` in built game `index.html` files when `hasFirebaseConfig` is true.

**Verification:** Run `npm run build` and verify `dist/shared/leaderboard.js` exists and `dist/games/nuinui-run/index.html` / `dist/games/nuinui-run-3d/index.html` receive the expected `data-leaderboard` attribute when configured.

---

## Phase 4: Refactor `football-save-game` to Use `shared/leaderboard`

1. Add `@shared/leaderboard` path alias in `games/football-save-game/vite.config.ts` and `games/football-save-game/tsconfig.app.json`.
2. Refactor:
   - `games/football-save-game/src/firebase.ts`: re-export / delegate to `@shared/leaderboard/client.js`.
   - `games/football-save-game/src/leaderboard-validation.ts`: delegate to `@shared/leaderboard/validation.js` with `'football-save-game'`.
   - `games/football-save-game/src/leaderboard.ts`: delegate to `createLeaderboardClient('football-save-game')`, preserving existing exported function signatures (`fetchLeaderboard`, `qualifiesForLeaderboard`, `submitScore`, `LeaderboardEntry`).
3. Keep all React UI components untouched.

**Verification:** Run `npm --workspace=football-game test && npm --workspace=football-game run lint && npm --workspace=football-game run build`.

---

## Phase 5: Integrate Leaderboard into `nuinui-run` (English UI)

1. Create `games/nuinui-run/src/leaderboard-ui.js`:
   - Check `document.body.dataset.leaderboard === '1'`.
   - Lazily load `import('../../shared/leaderboard.js')` on demand with graceful fallback.
   - Manage `<dialog id="leaderboard-dialog">` rendering (Top 10 table, highlight own UID, loading/empty/error + Retry state, Escape/backdrop close).
   - Manage end-of-run `checkRunQualification(runId, meters)` and inline submit form in `#card` (pre-filled with `readSavedPlayerName()`, double-submit guard, stale `runId` guard, inline error retry, "View Leaderboard" button on success).
2. Update `games/nuinui-run/src/index.html` and `games/nuinui-run/src/style.css`:
   - Add hidden `Leaderboard` button in `#opening`.
   - Add inline leaderboard submit container in `#card`.
   - Add `<dialog id="leaderboard-dialog">` styled to match the hand-drawn island paper/ink palette.
3. Update `games/nuinui-run/src/game.js`:
   - Increment `runId` on each new run and reset result leaderboard UI state.
   - Trigger `checkRunQualification(runId, run.meters)` on run over.
   - Guard global `keydown` handler when `<dialog>` is open or focus is inside form inputs (`input`, `textarea`, `select`, `[contenteditable]`).

**Verification:** Run `npm --workspace=nuinui-run test && npm --workspace=nuinui-run run lint`.

---

## Phase 6: Integrate Leaderboard into `nuinui-run-3d` (Traditional Chinese UI)

1. Create `games/nuinui-run-3d/src/leaderboard-ui.mjs`:
   - Check `document.body.dataset.leaderboard === '1'`.
   - Lazily load `import('../../shared/leaderboard.js')` on demand with graceful fallback.
   - Manage `<dialog id="leaderboard-dialog">` rendering (Top 10 rows showing 名次、玩家、綜合分數, plus `距離 m · 鮪魚尾數`, highlighting own UID, loading/empty/error +「重試」button).
   - Manage end-of-run `checkRunQualification(runId, distance, fishCollected)` and inline submit form in `#panel` (pre-filled nickname, double-submit guard, stale `runId` guard,「查看排行榜」on success).
2. Update `games/nuinui-run-3d/src/index.html` and `games/nuinui-run-3d/src/game.css`:
   - Add hidden「排行榜」button in `#opening`.
   - Add「綜合分數」stat item (`#result-score`) in `.result-stats`.
   - Add inline leaderboard submit container in `#panel`.
   - Add `<dialog id="leaderboard-dialog">` styled to match the coastal wooden/cream aesthetic.
3. Update `games/nuinui-run-3d/src/game.mjs`:
   - Compute `score = distance + run.fishCollected * 10` on game over (both crash and finish) and display in `#result-score`.
   - Increment `runId` on each new run, reset submit form state, and trigger `checkRunQualification(runId, distance, run.fishCollected)` on game over.
   - Guard global `keydown` handler when `<dialog>` is open or focus is inside form inputs.

**Verification:** Run `npm --workspace=nuinui-run-3d test && npm --workspace=nuinui-run-3d run lint`.

---

## Phase 7: Full Verification & Final Checks

1. Run full test suite: `npm test`
2. Run all linters: `npm run lint`
3. Run full production build: `npm run build`
4. Verify generated `dist/` output:
   - `dist/shared/leaderboard.js` builds cleanly.
   - `dist/index.html` (homepage i18n) and all three games load without console errors.
   - Both configured (with `VITE_FIREBASE_*`) and unconfigured (graceful degradation) modes behave as designed.
5. Remind user to deploy unified Firestore rules and indexes with `firebase deploy --only firestore:rules,firestore:indexes`.
