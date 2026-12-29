import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build as viteBuild, loadEnv } from 'vite';

const root = new URL('../', import.meta.url);
const rootPath = fileURLToPath(root);
const footballPath = fileURLToPath(new URL('games/football-save-game/', root));
const games = new URL('games/', root);
const output = new URL('dist/', root);
const sharedEntryPath = fileURLToPath(new URL('shared/leaderboard/client.js', root));
const sharedOutDir = fileURLToPath(new URL('dist/shared/', root));

const FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];

const footballEnv = loadEnv('production', footballPath, 'VITE_FIREBASE_');
const rootEnv = loadEnv('production', rootPath, 'VITE_FIREBASE_');
const firebaseEnv = Object.fromEntries(
  FIREBASE_ENV_KEYS.map((key) => [
    key,
    process.env[key] || rootEnv[key] || footballEnv[key] || '',
  ]),
);

const isFirebaseConfigured =
  Boolean(firebaseEnv.VITE_FIREBASE_API_KEY) &&
  firebaseEnv.VITE_FIREBASE_API_KEY !== 'your_api_key_here' &&
  Boolean(firebaseEnv.VITE_FIREBASE_PROJECT_ID) &&
  firebaseEnv.VITE_FIREBASE_PROJECT_ID !== 'your_project_id';

const entries = await readdir(games, { withFileTypes: true });
const builds = entries
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(entry => ({
    game: encodeURIComponent(entry.name),
    source: new URL(`${entry.name}/dist/`, games),
    destination: new URL(`games/${entry.name}/`, output),
  }));

const gamePages = await Promise.all(builds.map(async ({ game, source, destination }) => {
  const html = await readFile(new URL('index.html', source), 'utf8');
  if (!/<body(?:\s[^>]*)?>/i.test(html) || !/<\/head>/i.test(html)) {
    throw new Error(`Cannot add homepage navigation to ${game}/dist/index.html.`);
  }

  const homeLabel = game === 'nuinui-run'
    ? 'lang="en" aria-label="Home"'
    : 'lang="zh-Hant" aria-label="回首頁"';
  const homeLink = `<a class="game-box-home" href="../../?game=${game}" ${homeLabel}></a>`;
  const homeSlot = '<!-- game-box-home -->';
  const hasHomeSlot = html.includes(homeSlot);
  const leaderboardAttr = isFirebaseConfigured ? ' data-leaderboard="1"' : '';
  const page = html
    .replace(/<\/head>/i, '  <link rel="stylesheet" href="../../game-navigation.css">\n</head>')
    .replace(/<body(\s[^>]*)?>/i, (_, attributes = '') =>
      `<body${attributes} data-game-box="${game}"${leaderboardAttr}>${hasHomeSlot ? '' : `\n  ${homeLink}`}`)
    .replace(homeSlot, homeLink);

  return { source, destination, page };
}));

await rm(output, { recursive: true, force: true });
await cp(new URL('portal/', root), output, { recursive: true });
await mkdir(new URL('games/', output), { recursive: true });
await Promise.all(gamePages.map(async ({ source, destination, page }) => {
  await cp(source, destination, { recursive: true });
  await writeFile(new URL('index.html', destination), page);
}));

if (isFirebaseConfigured) {
  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    define: Object.fromEntries(
      FIREBASE_ENV_KEYS.map((key) => [
        `import.meta.env.${key}`,
        JSON.stringify(firebaseEnv[key]),
      ]),
    ),
    build: {
      outDir: sharedOutDir,
      emptyOutDir: true,
      lib: {
        entry: sharedEntryPath,
        formats: ['es'],
        fileName: () => 'leaderboard.js',
      },
      minify: true,
    },
  });
}
