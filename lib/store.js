import { mkdir, readFile, writeFile, rename, readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');

const DATE_RE = /^\d{4}-\d{2}-\d{2}\.json$/;

async function ensureDir() {
  await mkdir(DATA_DIR, { recursive: true });
}

function fileFor(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date');
  return path.join(DATA_DIR, `${date}.json`);
}

export async function get(date) {
  try {
    const text = await readFile(fileFor(date), 'utf8');
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function save(date, digest) {
  await ensureDir();
  const target = fileFor(date);
  const tmp = `${target}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(digest, null, 2), 'utf8');
  await rename(tmp, target);
  return target;
}

export async function listDates() {
  try {
    const files = await readdir(DATA_DIR);
    return files
      .filter(f => DATE_RE.test(f))
      .map(f => f.replace('.json', ''))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

export async function prune(keepDays = 90) {
  const dates = await listDates();
  const cutoff = new Date(Date.now() - keepDays * 864e5).toISOString().slice(0, 10);
  let removed = 0;
  for (const date of dates) {
    if (date < cutoff) {
      try {
        await unlink(fileFor(date));
        removed++;
      } catch { /* ignore */ }
    }
  }
  return removed;
}

export { DATA_DIR };
