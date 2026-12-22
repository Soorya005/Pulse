import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';

import { buildDigest, istDateString } from './lib/digest.js';
import { FEEDS } from './lib/feeds.js';
import * as store from './lib/store.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');

const PORT = Number(process.env.PORT || 4321);
const HOST = process.env.HOST || '127.0.0.1';
const AUTO_REFRESH_MS = 2 * 60 * 60 * 1000; // rebuild if data is older than 2 hours
const OPEN_BROWSER = process.env.NO_OPEN !== '1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8'
};

let refreshing = null;
let lastRun = null;

async function refresh(force = false) {
  const date = istDateString();
  const existing = await store.get(date);

  if (existing && !force) {
    const age = Date.now() - new Date(existing.generatedAt).getTime();
    if (age < AUTO_REFRESH_MS) return existing;
  }

  if (refreshing) return refreshing;

  refreshing = (async () => {
    const started = Date.now();
    const fresh = await buildDigest(date);
    lastRun = {
      at: new Date().toISOString(),
      ms: Date.now() - started,
      items: fresh.items.length,
      feedsOk: fresh.stats.feedsOk,
      feedsTotal: fresh.stats.feedsTotal
    };
    if (fresh.items.length > 0) {
      await store.save(date, fresh);
      return fresh;
    }
    return existing || fresh;
  })()
    .catch(err => {
      console.error('[refresh] failed:', err.message);
      return existing;
    })
    .finally(() => {
      refreshing = null;
    });

  return refreshing;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body)
  });
  res.end(body);
}

async function handleApi(req, res, url) {
  const route = url.pathname.replace(/^\/api\/?/, '');

  if (req.method === 'GET' && (route === 'digest' || route === '')) {
    const requested = url.searchParams.get('date');
    const today = istDateString();

    if (requested) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(requested)) return sendJson(res, 400, { error: 'Invalid date' });
      const saved = await store.get(requested);
      if (!saved) return sendJson(res, 404, { error: 'No digest saved for that date' });
      return sendJson(res, 200, saved);
    }

    const digest = await refresh(false);
    if (!digest) {
      return sendJson(res, 503, {
        error: 'Could not reach the news feeds. Check your internet connection and try Refresh.'
      });
    }
    return sendJson(res, 200, digest);
  }

  if (req.method === 'GET' && route === 'dates') {
    const dates = await store.listDates();
    return sendJson(res, 200, { dates });
  }

  if (req.method === 'POST' && route === 'refresh') {
    const digest = await refresh(true);
    if (!digest || !digest.items?.length) {
      return sendJson(res, 503, {
        error: 'No stories could be fetched right now. Check your connection and try again.'
      });
    }
    return sendJson(res, 200, digest);
  }

  if (req.method === 'GET' && route === 'sources') {
    const digest = await store.get(istDateString());
    const feeds = FEEDS.map(f => ({
      id: f.id,
      name: f.name,
      category: f.category,
      status: digest?.feeds?.find(x => x.id === f.id) || null
    }));
    return sendJson(res, 200, { feeds, lastRun });
  }

  return sendJson(res, 404, { error: 'Unknown endpoint' });
}

async function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.join(PUBLIC_DIR, path.normalize(pathname).replace(/^(\.\.[/\\])+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  try {
    const data = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': 'no-cache'
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      await serveStatic(req, res, url);
    }
  } catch (err) {
    console.error('[server]', err);
    if (!res.headersSent) sendJson(res, 500, { error: 'Internal error' });
    else res.end();
  }
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    const url = `http://localhost:${PORT}`;
    console.log(`\n  Pulse is already running at ${url}\n  Opening it in your browser...\n`);
    if (process.platform === 'win32') {
      exec(`start "" "${url}"`, () => process.exit(0));
      setTimeout(() => process.exit(0), 1500);
      return;
    }
    process.exit(0);
  }
  throw err;
});

server.listen(PORT, HOST, async () => {
  const url = `http://localhost:${PORT}`;
  console.log(`\n  Pulse \u2014 daily current affairs`);
  console.log(`  ${url}\n`);

  await store.prune(90);
  refresh(false).then(d => {
    if (d) console.log(`  ${d.items.length} stories ready for ${d.date}\n`);
  });

  setInterval(() => {
    refresh(false).catch(() => {});
  }, 30 * 60 * 1000);

  if (OPEN_BROWSER && process.platform === 'win32') {
    exec(`start "" "${url}"`, () => {});
  }
});
