# NuiNui Game Box

[![NuiNui Game Box cover showing Football Save on a retro handheld beside three game cartridges](docs/readme-cover.webp)](https://nuinui-game-box.roysunghan.workers.dev/)

Three browser games starring NuiNui. Guard the goal in a cat soccer match, leap across a hand-drawn island, or collect tuna on a 3D coastal course.

**[Open NuiNui Game Box](https://nuinui-game-box.roysunghan.workers.dev/)** and click a cartridge to play. You can also switch cartridges with **SELECT** or the left and right arrow keys, then press **START**.

## Games

### Football Save | Cat Goalkeeper

The orange cat shoots. You play as the black cat in goal. Wait for the ball to enter the save zone near the bottom of the screen, then click or tap it. The shots get faster as the clock runs down. How many can you save?

[Play Football Save](https://nuinui-game-box.roysunghan.workers.dev/games/football-save-game/)

### NuiNui Run | Island Runner

Help NuiNui run across a hand-drawn island. Press Space or tap the screen to jump over waterways and rocks. Pick up treat pouches for a burst of speed and see how far you can run.

[Play NuiNui Run](https://nuinui-game-box.roysunghan.workers.dev/games/nuinui-run/)

### NuiNui Run 3D | Coastal Runner

Collect tuna across three lanes on a winding coastal course. Use the arrow keys or swipe to change lanes, jump over driftwood, and duck under bars. Tuna makes NuiNui run faster, but hitting an obstacle costs you the fish you're carrying.

[Play NuiNui Run 3D](https://nuinui-game-box.roysunghan.workers.dev/games/nuinui-run-3d/)

## Leaderboards

Each game has its own top 10 leaderboard. View the rankings in-game and submit your score under a nickname.

## Local development

Use Node.js 22.12 or later in the 22.x series, or Node.js 24 LTS. From the repository root, run `npm ci` and `npm run dev`, then open <http://localhost:5173/>. Run `npm run build` to build the homepage and all three games into `dist/`.

To run a single game locally, use `npm run dev --workspace <workspace-name>`.

| Workspace | Development guide |
| --- | --- |
| `football-game` | [Football Save](games/football-save-game/README.md) |
| `nuinui-run` | [NuiNui Run](games/nuinui-run/README.md) |
| `nuinui-run-3d` | [NuiNui Run 3D](games/nuinui-run-3d/README.md) |

### Deploying the Firestore leaderboards

1. Create a Cloud Firestore database in the Firebase Console. Under **Authentication → Sign-in method**, enable **Anonymous** sign-in.
2. Copy `games/football-save-game/.env.example` to `.env.local` in the same directory and enter the Firebase project's web app configuration.
3. From the repository root, run `firebase deploy --project <project-id> --only firestore:rules,firestore:indexes`. Wait for the indexes for all three game collections to become active before building and deploying the site.

The deployment uses the [Firestore rules](firestore.rules) and [indexes](firestore.indexes.json) in the repository root. If the Firebase project also serves other apps, merge the settings for all three games into the existing rules and indexes.
