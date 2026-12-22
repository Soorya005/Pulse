// Headless daily fetch, run by Windows Task Scheduler ("Pulse Current Affairs").
// Builds and saves today's digest without starting the web server, then exits.
// Manual run:  npm run daily

import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { buildDigest, istDateString } from '../lib/digest.js';
import * as store from '../lib/store.js';

const LOG = path.join(store.DATA_DIR, 'fetch.log');
const MAX_ATTEMPTS = 3;
const MIN_STORIES = 10;
const RETRY_DELAY_MS = 60_000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function log(line) {
  try {
    await mkdir(store.DATA_DIR, { recursive: true });
    await appendFile(LOG, `${new Date().toISOString()}  ${line}\n`, 'utf8');
  } catch { /* logging must never break a fetch */ }
}

const date = process.argv[2] || istDateString();

for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  const started = Date.now();
  const digest = await buildDigest(date);
  const elapsed = Date.now() - started;

  if (digest.items.length >= MIN_STORIES) {
    await store.save(date, digest);
    await store.prune(90);
    const line = `OK   ${date}  ${digest.items.length} stories from ${digest.stats.sources} sources ` +
      `(${digest.stats.feedsOk}/${digest.stats.feedsTotal} feeds ok) in ${elapsed}ms`;
    await log(line);
    console.log(line);
    process.exit(0);
  }

  await log(`WARN ${date}  attempt ${attempt}/${MAX_ATTEMPTS}: only ${digest.items.length} stories in ${elapsed}ms`);
  if (attempt < MAX_ATTEMPTS) await sleep(RETRY_DELAY_MS);
}

const existing = await store.get(date);
await log(`FAIL ${date}  no new digest saved${existing ? ' (earlier digest kept)' : ''}`);
console.error(`Could not fetch enough stories for ${date}. See data/fetch.log`);
process.exit(1);
