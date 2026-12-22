// Build today's digest from the command line.
// Run: npm run build

import { buildDigest, istDateString } from '../lib/digest.js';
import * as store from '../lib/store.js';

const date = process.argv[2] || istDateString();
const started = Date.now();
const digest = await buildDigest(date);

console.log(`\nDate: ${date}`);
console.log(`Fetched ${digest.stats.total} stories from ${digest.stats.sources} sources ` +
  `(${digest.stats.feedsOk}/${digest.stats.feedsTotal} feeds ok) in ${Date.now() - started}ms\n`);

for (const [cat, count] of Object.entries(digest.byCategory)) {
  console.log(`  ${cat.padEnd(14)} ${count}`);
}

console.log('\nTop stories:');
for (const item of digest.items.slice(0, 8)) {
  console.log(`  [${item.score}] ${item.title}  (${item.source})`);
}

const failed = digest.feeds.filter(f => f.error);
if (failed.length) {
  console.log('\nFeeds that failed:');
  for (const f of failed) console.log(`  ${f.id}: ${f.error}`);
}

if (digest.items.length) {
  await store.save(date, digest);
  console.log(`\nSaved to data/${date}.json`);
} else {
  console.log('\nNo stories collected, nothing saved.');
  process.exitCode = 1;
}
