import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const games = new URL('games/', root);
const output = new URL('dist/', root);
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
  const page = html
    .replace(/<\/head>/i, '  <link rel="stylesheet" href="../../game-navigation.css">\n</head>')
    .replace(/<body(\s[^>]*)?>/i, (_, attributes = '') =>
      `<body${attributes} data-game-box="${game}">${hasHomeSlot ? '' : `\n  ${homeLink}`}`)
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
