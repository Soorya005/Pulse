// Builds a fully static, public website into dist/.
// Used by GitHub Actions (.github/workflows/deploy.yml) and for manual builds:
//   npm run site      -> writes dist/
//   npm run preview   -> serves dist/ at http://localhost:4322

import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDigest, istDateString } from '../lib/digest.js';
import * as store from '../lib/store.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST = path.join(ROOT, 'dist');
const DIST_DATA = path.join(DIST, 'data');
const ARCHIVE_DAYS = 30;
const MIN_STORIES = 10;

const today = istDateString();
console.log(`Building static site for ${today} ...`);

const digest = await buildDigest(today);
if (digest.items.length < MIN_STORIES) {
  console.error(`Only ${digest.items.length} stories fetched - refusing to publish an empty digest.`);
  process.exit(1);
}
await store.save(today, digest);
await store.prune(90);
console.log(`Fetched ${digest.items.length} stories from ${digest.stats.sources} sources ` +
  `(${digest.stats.feedsOk}/${digest.stats.feedsTotal} feeds ok)`);

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST_DATA, { recursive: true });

for (const file of ['index.html', 'styles.css', 'app.js']) {
  await copyFile(path.join(PUBLIC_DIR, file), path.join(DIST, file));
}

// Tell the page it is running as a static site (reads data/*.json, no API probe).
const htmlPath = path.join(DIST, 'index.html');
const html = await readFile(htmlPath, 'utf8');
await writeFile(htmlPath, html.replace('name="pulse-host" content="auto"', 'name="pulse-host" content="static"'));

// `latest.json` is what the site loads at "/" - dated copies power the archive dropdown.
await writeFile(path.join(DIST_DATA, 'latest.json'), JSON.stringify(digest));

const archive = [];
for (const date of await store.listDates()) {
  if (archive.length >= ARCHIVE_DAYS) break;
  const data = date === today ? digest : await store.get(date);
  if (!data || !Array.isArray(data.items) || !data.items.length) continue;
  await writeFile(path.join(DIST_DATA, `${date}.json`), JSON.stringify(data));
  archive.push(date);
}

await writeFile(path.join(DIST_DATA, 'dates.json'), JSON.stringify({ dates: archive }));
await writeFile(path.join(DIST, '.nojekyll'), '');

console.log(`dist/ ready: ${archive.length} day(s) archived (${archive.join(', ')})`);
