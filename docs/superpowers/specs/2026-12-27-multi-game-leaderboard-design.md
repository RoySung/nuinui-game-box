# Multi-Game Leaderboard Design Spec

- **Date:** 2026-12-27
- **Scope:** Add global Top 10 leaderboards to `nuinui-run` and `nuinui-run-3d`, and refactor `football-save-game` to share a unified `shared/leaderboard` module backed by Firebase Firestore + Anonymous Auth.

## 1. Context & Goals

### Current State
- `football-save-game` (React + TypeScript + Vite) already has a global Top 10 leaderboard backed by Firebase Firestore (`leaderboard` collection) and Firebase Anonymous Auth.
- `nuinui-run` and `nuinui-run-3d` are zero-dependency vanilla ES Module games whose build scripts copy `src/` directly into `dist/`.
- The repository builds all games into a single static site (`dist/`) via `scripts/build-portal.mjs`, deployed on Cloudflare Workers static assets (`wrangler.jsonc`).

### Goals
1. Provide a unified, maintainable leaderboard client (`shared/leaderboard/`) shared by all three games (`football-save-game`, `nuinui-run`, `nuinui-run-3d`).
2. Add Top 10 leaderboards (viewable from opening screen + score submission on game over when qualifying) to `nuinui-run` and `nuinui-run-3d` without turning them into Vite-bundled projects or slowing down initial game load.
3. Consolidate Firestore security rules and composite indexes at the repository root so all three collections are deployed together without accidental overwrites.
4. Preserve full backward compatibility with existing `football-save-game` Firestore data (`leaderboard` collection).

### Non-Goals
- Portal homepage leaderboard previews (leaderboards live inside each game).
- Full i18n overhaul for `nuinui-run` or `nuinui-run-3d` (each game's leaderboard UI matches its existing language: English for `nuinui-run`, Traditional Chinese for `nuinui-run-3d`).
- Server-side anti-cheat beyond Firestore security rule bounds and consistency checks.

---

## 2. Data Model, Firestore Security Rules & Indexes

### Collections

All three collections store **at most one document per anonymous user**, keyed by `request.auth.uid`, and only allow updates when the new `score` strictly exceeds the existing `score`.

| Game ID | Collection | Primary Metric (`score`) | Additional Fields | Score Bounds |
| --- | --- | --- | --- | --- |
| `football-save-game` | `leaderboard` | Saves (int) | — | `1..100` |
| `nuinui-run` | `leaderboard_nuinui_run` | Distance in meters (int) | — | `1..100000` |
| `nuinui-run-3d` | `leaderboard_nuinui_run_3d` | Combined score: `distance + fish * 10` (int) | `distance` (`0..720`), `fish` (`0..197`) | `1..3000` |

#### Common Fields (All Collections)
- `name`: `string`, trimmed length `1..12` (raw string length `<= 12`)
- `score`: `int`, within the collection's min/max bounds
- `timestamp`: Firestore `serverTimestamp()` (`data.timestamp == request.time`)

#### `nuinui-run-3d` Formula & Consistency Rule
- Course length is `FINISH = 720` meters and total tuna items on the course is `197`.
- Combined score formula: `score = distance + fish * 10` (theoretical maximum `720 + 197 * 10 = 2690`).
- Firestore rules enforce `data.distance is int && data.distance >= 0 && data.distance <= 720`, `data.fish is int && data.fish >= 0 && data.fish <= 197`, and `data.score == data.distance + data.fish * 10`.

### Firestore Configuration Consolidation
Move `firebase.json`, `firestore.rules`, and `firestore.indexes.json` from `games/football-save-game/` to the repository root so a single `firebase deploy --only firestore` manages all games.

#### Security Rules Summary (`firestore.rules`)
- Helper `isValidBaseEntry(data, minScore, maxScore)` validates `name`, `score` range, and `timestamp == request.time`.
- `leaderboard`: `hasOnly(['name', 'score', 'timestamp'])`, `score` in `1..100`.
- `leaderboard_nuinui_run`: `hasOnly(['name', 'score', 'timestamp'])`, `score` in `1..100000`.
- `leaderboard_nuinui_run_3d`: `hasOnly(['name', 'score', 'distance', 'fish', 'timestamp'])`, `score` in `1..3000`, `distance` in `0..720`, `fish` in `0..197`, `score == distance + fish * 10`.
- Permissions for all three:
  - `allow read: if true;`
  - `allow create: if request.auth != null && entry == request.auth.uid && <valid>;`
  - `allow update: if request.auth != null && entry == request.auth.uid && <valid> && request.resource.data.score > resource.data.score;`
  - `allow delete: if false;`

#### Composite Indexes (`firestore.indexes.json`)
Define identical `COLLECTION`-scoped composite indexes (`score DESCENDING`, `timestamp ASCENDING`) for:
1. `leaderboard`
2. `leaderboard_nuinui_run`
3. `leaderboard_nuinui_run_3d`

---

## 3. Shared Leaderboard SDK & Build Pipeline

### Directory Layout (`shared/leaderboard/`)
- `shared/leaderboard/validation.js` — Pure ES module (zero external dependencies) runnable directly under Node (`node --test`) and browsers:
  - `GAME_BOARDS` registry with per-game metadata (`collection`, `limit: 10`, `maxNameLength: 12`, `minScore`, `maxScore`, and game-specific validation/payload builders).
  - `calculateRun3dScore(distance, fish)` → `distance + fish * 10`.
  - `isValidScore(gameId, score)`
  - `doesScoreQualify(entries, score, currentUid, limit = 10)` — returns `true` iff `score` is valid, beats `currentUid`'s existing entry (if present), and either `entries.length < limit` or `score > entries[entries.length - 1].score`.
  - `prepareSubmission(gameId, input)` — trims/validates `name` (1..12 chars) and validates game-specific score fields, throwing descriptive errors on invalid input.
- `shared/leaderboard/client.js` — Firebase Auth + Firestore wrapper:
  - Lazily initializes Firebase App, Auth, and Firestore from `VITE_FIREBASE_*` environment variables.
  - Exports:
    - `isLeaderboardConfigured`: `boolean`
    - `readSavedPlayerName()` / `writeSavedPlayerName(name)`: safe `localStorage` helpers using key `nuinui-player-name` (pre-fills name across games).
    - `ensureAnonymousAuth()` → `Promise<string>` (UID)
    - `getCurrentUserUid()` → `Promise<string | null>`
    - `createLeaderboardClient(gameId)` → returns:
      - `fetchTop()` → `Promise<LeaderboardEntry[]>` (Top 10 ordered by `score desc, timestamp asc`)
      - `checkQualification(score)` → `Promise<{ qualifies: boolean, entries: LeaderboardEntry[], currentUid: string | null }>` (single Firestore fetch to avoid duplicate reads at game over)
      - `submit(input)` → `Promise<{ uid: string, entry: LeaderboardEntry }>` (validates via `prepareSubmission`, signs in anonymously, writes to `doc(db, collection, uid)` with `serverTimestamp()`)
- `shared/leaderboard/index.d.ts` — TypeScript declarations for `validation.js` and `client.js` so `football-save-game` consumes them with full type safety.
- `shared/leaderboard/validation.test.js` — Node unit tests covering all three games.

### Build Pipeline Integration
1. **Dependencies:** Move `firebase` into the root `package.json` (shared across workspaces so `shared/leaderboard/client.js` and `football-save-game` resolve the same version).
2. **Portal Build (`scripts/build-portal.mjs`):**
   - Uses Vite's programmatic `build()` API (library mode, ES format) to bundle `shared/leaderboard/client.js` into `dist/shared/leaderboard.js`.
   - Loads `VITE_FIREBASE_*` env vars from repository root `.env` / `.env.local`, falling back to `games/football-save-game/.env` / `.env.local` if root env vars are absent.
3. **Vanilla Game Lazy Loading & Build-Time Feature Flag:**
   - `nuinui-run` and `nuinui-run-3d` keep their existing `node scripts/build.js` copy step unchanged.
   - When `VITE_FIREBASE_*` is configured during `scripts/build-portal.mjs`, the portal builder adds `data-leaderboard="1"` on `<body>` alongside `data-game-box`.
   - Games check `document.body.dataset.leaderboard === '1'` synchronously to decide whether to show the Leaderboard button (zero layout shift and zero Firebase download at startup).
   - Each game loads the SDK lazily via dynamic `import('../../shared/leaderboard.js')` only when opening the leaderboard or checking end-of-run qualification.
   - **Graceful Degradation:** In standalone game dev (`npm --workspace=nuinui-run run dev`) or unconfigured builds where `data-leaderboard="1"` is absent (or if the dynamic import fails), the leaderboard button remains hidden and end-of-run checks are skipped silently without console errors or gameplay impact.
4. **`football-save-game` Refactoring:**
   - Configure a Vite/TypeScript path alias (e.g. `@shared/leaderboard` → `../../shared/leaderboard`) in `games/football-save-game/vite.config.ts` and `tsconfig.app.json`.
   - Replace duplicate Firebase initialization, anonymous auth, validation, and Firestore query code in `src/firebase.ts`, `src/leaderboard-validation.ts`, and `src/leaderboard.ts` with thin wrappers delegating to `@shared/leaderboard`.
   - Keep `football-save-game` UI components and existing public function signatures intact so existing behavior and tests remain unchanged.

---

## 4. Game UX, Keyboard Isolation & Error Handling

### `nuinui-run` (English UI)
- **Opening Screen (`#opening`):** Add a secondary `Leaderboard` button (hidden by default; shown immediately when `document.body.dataset.leaderboard === '1'`). Clicking lazily imports the SDK and opens a native `<dialog>` styled to match the hand-drawn island paper/ink aesthetic.
- **Leaderboard Dialog:** Displays Top 10 rows (`#`, `Name`, `Distance (m)`), highlights the player's own entry (`currentUid`), shows a loading state while fetching, and provides a `Retry` button on error plus a `Close` button.
- **Result Card (`#card`):** On run over, render the card immediately without waiting for network. In the background, call `checkQualification(run.meters)` (guarded by a run sequence ID so stale responses from a previous run are ignored if the player restarts quickly). If `qualifies === true`, reveal a compact inline submission form (`input[maxlength="12"]` pre-filled with `readSavedPlayerName()`, `Submit` button). After successful submission, persist the name, lock submission for that run, and show a `View Leaderboard` button.

### `nuinui-run-3d` (Traditional Chinese UI)
- **Opening Screen (`#opening`):** Add a「排行榜」button styled to match the coastal wooden/cream theme (hidden by default; shown immediately when `document.body.dataset.leaderboard === '1'`). Clicking lazily imports the SDK and opens a native `<dialog>` showing Top 10 rows (`名次`、`玩家`、`綜合分數`, with secondary sub-text `距離 m · 鮪魚尾數`).
- **Result Panel (`#panel`):**
  - Display `綜合分數` (`distance + fishCollected * 10`) alongside existing `距離`, `累計鮪魚`, and `最遠紀錄` stats.
  - On game over (both crash and 720m finish), run `checkQualification(score)` asynchronously (guarded by a run sequence ID). If `qualifies === true`, reveal an inline submission form (`輸入暱稱` up to 12 chars, pre-filled with saved name, `登錄分數` button). On success, show confirmation and a「查看排行榜」button.

### Keyboard, Focus & Accessibility
- Both `nuinui-run` and `nuinui-run-3d` listen for global keyboard events (`Space`, `Enter`, arrow keys).
- Guard global keydown handlers so they ignore events when:
  - the leaderboard `<dialog>` is open (`dialog.open`), or
  - `event.target` is inside `input`, `textarea`, `select`, or `[contenteditable]`.
- Use `<dialog>.showModal()` for built-in Escape-key dismissal, backdrop, and focus containment, restoring focus to the trigger button on close.

### Error Handling & Race Conditions
- **Stale async protection:** Track an incrementing `runId` per run; ignore `checkQualification` / `submit` completions if `runId` has changed (player clicked Play Again).
- **Double-submit prevention:** Disable the submit button while submitting, and track `submittedRunId` so a single run can only be submitted once.
- **Network / Firestore failures:**
  - Opening leaderboard dialog fails → show concise error message + Retry button.
  - Background `checkQualification` fails → fail silently (do not show an error banner on the result screen).
  - `submit` fails → re-enable button, keep entered name in the input, and show an inline error message allowing retry.

---

## 5. Testing & Verification Plan

1. **Unit Tests (`shared/leaderboard/validation.test.js`):**
   - Run via `node --test shared/leaderboard/validation.test.js` (wired into root `package.json` `test` script).
   - Cover all 3 game boards: valid/invalid scores, boundary values (`0`, `1`, max, max+1, non-integers), `nuinui-run-3d` combined score formula and mismatch rejection, name trimming and 1–12 character limits, Top 10 qualification edge cases (fewer than 10 entries, full board tie-breaking, existing user beating vs. not beating their own best).
2. **Existing Test Suites:**
   - `football-save-game`: Vitest suite passes after refactoring to `@shared/leaderboard`.
   - `nuinui-run`: `npm --workspace=nuinui-run test` passes.
   - `nuinui-run-3d`: `npm --workspace=nuinui-run-3d test` passes.
3. **Lint & Build Verification:**
   - `npm run lint` passes across all workspaces.
   - `npm run build` outputs `dist/shared/leaderboard.js` and cleanly builds portal + all three games.
4. **Manual / Runtime Verification:**
   - Verify opening leaderboard, submitting a qualifying score, highlighting own entry, keyboard isolation while typing in `<input>`, and graceful degradation when Firebase env vars are absent.

---

## 6. Deployment Notes

Before releasing to production, deploy the consolidated Firestore rules and composite indexes from the repository root:
```bash
firebase deploy --only firestore:rules,firestore:indexes
```
Ensure `VITE_FIREBASE_*` environment variables are configured in the CI/build environment (Cloudflare Workers build settings or local `.env.local`) prior to running `npm run build`.
