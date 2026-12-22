// Quick health check for every configured feed.
// Run: npm run feeds

import { FEEDS } from '../lib/feeds.js';
import { fetchFeed } from '../lib/rss.js';

const results = [];
const queue = [...FEEDS];

async function worker() {
  while (queue.length) {
    const feed = queue.shift();
    const started = Date.now();
    const r = await fetchFeed(feed, { timeoutMs: 20000 });
    results.push({ ...r, ms: Date.now() - started });
    const status = r.error ? `FAIL  ${r.error}` : `ok    ${r.items.length} items`;
    console.log(`${status.padEnd(28)} ${feed.id.padEnd(24)} ${feed.url}`);
    if (r.items[0]) console.log(`${''.padEnd(30)} e.g. ${r.items[0].title.slice(0, 90)}`);
  }
}

await Promise.all(Array.from({ length: 6 }, worker));

const failed = results.filter(r => r.error);
console.log(`\n${results.length - failed.length}/${results.length} feeds working`);
if (failed.length) console.log('Failed:', failed.map(f => f.feed.id).join(', '));
