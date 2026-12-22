import crypto from 'node:crypto';
import { FEEDS } from './feeds.js';
import { fetchFeed, truncate } from './rss.js';
import {
  CATEGORIES,
  CATEGORY_ORDER,
  classify,
  gsFor,
  scoreItem,
  tagsFor
} from './classify.js';

const STOPWORDS = new Set(
  ('the a an of in on at to for from with by as is are was were be been this that these those it its ' +
    'and or but not no will would can could may might has have had says said after before over under ' +
    'amid into out up down new news today yesterday report update live watch video photos').split(' ')
);

function keyTokens(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w));
}

function isDuplicate(aTokens, bTokens) {
  if (!aTokens.length || !bTokens.length) return false;
  const b = new Set(bTokens);
  let shared = 0;
  const a = new Set(aTokens);
  for (const w of a) if (b.has(w)) shared++;
  if (shared < 3) return false;
  // Containment (not strict Jaccard): syndicated versions of a story often
  // have a very different word count but share the same core entities.
  return shared / Math.min(a.size, b.size) >= 0.6;
}

async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (cursor < list.length) {
      const index = cursor++;
      out[index] = await fn(list[index], index);
    }
  });
  await Promise.all(workers);
  return out;
}

export function istDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

function isJunk(title) {
  if (title.length < 20) return true;
  if (/^(watch|video|photos?|in pics|live updates?|live:|explained:?$)/i.test(title)) return true;
  if (/^APOD\b/i.test(title)) return true;
  if (/\b(horoscope|zodiac sign|quiz|quizzes|crossword|trivia|santa claus|reindeer|april fools|viral video)\b/i.test(title)) return true;
  // Digest is for English-medium exam prep: skip Devanagari / other non-Latin headlines.
  if (/[\u0900-\u097F]/.test(title)) return true;
  return false;
}

export async function collectFeeds() {
  const results = await mapLimit(FEEDS, 8, feed => fetchFeed(feed));
  return results;
}

export async function buildDigest(date) {
  const results = await collectFeeds();
  const now = Date.now();
  const isToday = date === istDateString();
  const windowHours = 44;

  const raw = [];
  for (const result of results) {
    const feed = result.feed;
    for (const item of result.items) {
      if (isJunk(item.title)) continue;

      if (item.published) {
        const ts = new Date(item.published).getTime();
        const ageHours = (now - ts) / 36e5;
        if (ageHours < -3) continue; // clearly wrong future timestamp
        if (isToday) {
          if (ageHours > windowHours) continue;
        } else {
          const itemDate = istDateString(new Date(item.published));
          if (itemDate !== date) continue;
        }
      } else if (!isToday) {
        continue;
      }

      const text = `${item.title} ${item.summary}`;
      const category = classify(item.title, feed.category);
      const score = scoreItem({ ...item, feed });

      raw.push({
        id: crypto.createHash('sha1').update(item.link).digest('hex').slice(0, 12),
        title: item.title,
        summary: item.summary.length >= 40 ? truncate(item.summary, 260) : '',
        link: item.link,
        source: feed.name,
        sourceId: feed.id,
        category,
        published: item.published,
        score: Math.round(score * 10) / 10,
        tags: tagsFor(text),
        gs: gsFor(category)
      });
    }
  }

  // De-duplicate near-identical headlines across sources.
  raw.sort((a, b) => b.score - a.score);
  const unique = [];
  const keys = [];
  for (const item of raw) {
    const tokens = keyTokens(item.title);
    if (keys.some(k => isDuplicate(tokens, k))) continue;
    keys.push(tokens);
    unique.push(item);
  }

  // Keep the digest readable: cap per source, per category, and overall.
  const CAPS = {
    national: 16, international: 12, economy: 10, science: 12,
    tech: 10, environment: 8, defence: 8, sports: 8, awards: 6
  };
  const perFeed = new Map();
  const perCategory = new Map();
  const perFeedCap = unique.length > 40 ? 5 : 8;
  const picked = [];

  for (const item of unique) {
    if (picked.length >= 70) break;
    const feedCount = perFeed.get(item.sourceId) || 0;
    if (feedCount >= perFeedCap) continue;
    const catCount = perCategory.get(item.category) || 0;
    if (catCount >= (CAPS[item.category] || 8)) continue;
    perFeed.set(item.sourceId, feedCount + 1);
    perCategory.set(item.category, catCount + 1);
    picked.push(item);
  }

  picked.sort((a, b) => b.score - a.score);

  const byCategory = {};
  for (const item of picked) byCategory[item.category] = (byCategory[item.category] || 0) + 1;

  const feeds = results.map(r => ({
    id: r.feed.id,
    name: r.feed.name,
    category: r.feed.category,
    count: r.items.length,
    error: r.error
  }));

  return {
    date,
    generatedAt: new Date().toISOString(),
    categories: CATEGORIES,
    order: CATEGORY_ORDER,
    stats: {
      total: picked.length,
      sources: new Set(picked.map(i => i.sourceId)).size,
      categories: Object.keys(byCategory).length,
      feedsOk: feeds.filter(f => !f.error).length,
      feedsTotal: feeds.length
    },
    byCategory,
    feeds,
    top: picked.slice(0, 6).map(i => i.id),
    items: picked
  };
}
