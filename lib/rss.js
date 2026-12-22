// Minimal dependency-free RSS / Atom / RDF reader.
// Handles CDATA, HTML entities, Atom <link href>, and messy real-world dates.

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', middot: '\u00b7',
  lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d',
  laquo: '\u00ab', raquo: '\u00bb', bull: '\u2022', copy: '\u00a9',
  reg: '\u00ae', trade: '\u2122', euro: '\u20ac', pound: '\u00a3',
  yen: '\u00a5', deg: '\u00b0', plusmn: '\u00b1', times: '\u00d7',
  divide: '\u00f7', frac12: '\u00bd', frac14: '\u00bc', frac34: '\u00be',
  sup2: '\u00b2', sup3: '\u00b3', micro: '\u00b5', shy: '',
  ensp: ' ', emsp: ' ', thinsp: ' ', zwnj: '', zwj: '',
  aacute: '\u00e1', eacute: '\u00e9', iacute: '\u00ed', oacute: '\u00f3',
  uacute: '\u00fa', agrave: '\u00e0', egrave: '\u00e8', ntilde: '\u00f1',
  ouml: '\u00f6', uuml: '\u00fc', auml: '\u00e4', szlig: '\u00df',
  ccedil: '\u00e7', aring: '\u00e5', oslash: '\u00f8', aelig: '\u00e6'
};

export function decodeEntities(input = '') {
  return String(input).replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (match, body) => {
    if (body[0] === '#') {
      const hex = body[1] === 'x' || body[1] === 'X';
      const code = parseInt(hex ? body.slice(2) : body.slice(1), hex ? 16 : 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return match;
      try { return String.fromCodePoint(code); } catch { return match; }
    }
    const key = body.toLowerCase();
    return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : match;
  });
}

export function stripHtml(html = '') {
  // Decode first: many feeds double-escape markup (&lt;a href="..."&gt;),
  // so tags only appear after entity decoding and must be stripped afterwards.
  const decoded = decodeEntities(String(html).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
  const text = decoded
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

export function truncate(text = '', max = 240) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  const body = cut.slice(0, space > max * 0.55 ? space : max).replace(/[,;:\-\u2013\u2014]$/, '');
  return body + '\u2026';
}

function tagValue(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  return m[1]
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
    .trim();
}

function atomLink(block) {
  const links = [...block.matchAll(/<link\b([^>]*?)\/?>/gi)];
  let fallback = '';
  for (const [, attrs] of links) {
    const href = (attrs.match(/href\s*=\s*["']([^"']+)["']/i) || [])[1];
    if (!href) continue;
    const rel = ((attrs.match(/rel\s*=\s*["']([^"']+)["']/i) || [])[1] || 'alternate').toLowerCase();
    if (rel === 'alternate') return decodeEntities(href);
    if (!fallback) fallback = decodeEntities(href);
  }
  return fallback;
}

function parseDate(raw) {
  if (!raw) return null;
  let s = String(raw).trim();
  s = s.replace(/\bIST\b/gi, '+0530').replace(/\bGMT\b/gi, '+0000').replace(/\bUTC\b/gi, '+0000');
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s)) s = s.replace(' ', 'T');
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const ACRONYMS = new Set(('isro nasa drdo gst msme msmed pm cm sc st obc ews ai gdp rbi sebi un unsc who imf wto nato eu uk us usa uae ' +
  'niti upi ipo cbi ed nia pib mea mha iit nit aiims ncert cbse upsc ipl bcci icc t20 odi dna rna hiv ' +
  'fdi cpi wpi psu lpg cng ev 5g 6g sco brics g20 g7 cop ncr jnu du cag eci neft rtgs msp apmc frbm nep rte ' +
  'mgnrega nrega uidai npci irdai trai cci nclt nclat ibc sarfaesi nbfc bpl apl pds fci nsso mospi cso nss ' +
  'nfhs srs crs imr mmr tfr hdi sdg sdgs setu orf').split(' '));

const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'by', 'as', 'is', 'are', 'be', 'vs']);

// PIB and some wire feeds shout in ALL CAPS. Convert those to readable title case
// while keeping real acronyms (ISRO, GST, MSME...) intact.
function smartTitle(title) {
  const letters = title.replace(/[^A-Za-z]/g, '');
  if (!letters.length || title.length < 25) return title;
  const upperRatio = letters.replace(/[^A-Z]/g, '').length / letters.length;
  if (upperRatio < 0.85) return title;

  return title.split(/(\s+)/).map((chunk, index) => {
    if (!chunk.trim()) return chunk;
    const parts = chunk.split(/(-)/);
    return parts.map((part, partIndex) => {
      if (part === '-') return part;
      const core = part.replace(/[^A-Za-z0-9]/g, '');
      if (!core) return part;
      if (ACRONYMS.has(core.toLowerCase()) && core.length <= 12) return part;
      if (index > 0 && SMALL_WORDS.has(core.toLowerCase())) return part.toLowerCase();
      if (/^\d/.test(part)) return part;
      if (partIndex > 0 && ACRONYMS.has(core.toLowerCase())) return part;
      const letterAt = part.search(/[A-Za-z]/);
      if (letterAt < 0) return part;
      return part.slice(0, letterAt) + part[letterAt].toUpperCase() + part.slice(letterAt + 1).toLowerCase();
    }).join('');
  }).join('');
}

function capsPhrase(phrase) {
  return phrase.split(/(\s+)/).map((chunk, index) => {
    if (!chunk.trim()) return chunk;
    const core = chunk.replace(/[^A-Za-z0-9]/g, '');
    if (!core) return chunk;
    if (ACRONYMS.has(core.toLowerCase()) && core.length <= 12) return chunk;
    if (index > 0 && SMALL_WORDS.has(core.toLowerCase())) return chunk.toLowerCase();
    const at = chunk.search(/[A-Za-z]/);
    if (at < 0) return chunk;
    return chunk.slice(0, at) + chunk[at].toUpperCase() + chunk.slice(at + 1).toLowerCase();
  }).join('');
}

function cleanTitle(title, feedName) {
  let t = stripHtml(title);
  t = t.replace(/\s+/g, ' ').trim();
  // Strip trailing site suffixes such as " - The Hindu" / " | BBC News"
  const suffix = /^(the hindu|the indian express|bbc news|bbc|al jazeera|the guardian|reuters|nasa|the print|livemint|mint|dw|un news|nature|science ?daily|espncricinfo|pib|press information bureau|pti|ani)$/i;
  const m = t.match(/\s+[-|\u2013\u2014]\s+([^-|\u2013\u2014]{2,40})$/);
  if (m && (
    suffix.test(m[1].trim()) ||
    m[1].trim().toLowerCase() === String(feedName).toLowerCase() ||
    m[1].trim().toLowerCase().startsWith(String(feedName).toLowerCase())
  )) {
    t = t.slice(0, m.index).trim();
  }
  t = smartTitle(t);
  // Mixed titles can still start with a shouted label: "PARLIAMENT QUESTION: ..."
  t = t.replace(/^([A-Z][A-Z0-9 &,'.\-]{7,}?):\s+/, (_, prefix) => capsPhrase(prefix) + ': ');
  return t;
}

export function parseFeed(xml, feed) {
  const text = String(xml || '');
  const isAtom = /<feed[\s>]/i.test(text) && /<entry[\s>]/i.test(text);
  const blockTag = isAtom ? 'entry' : 'item';
  const blocks = [...text.matchAll(new RegExp(`<${blockTag}\\b[^>]*>([\\s\\S]*?)<\\/${blockTag}>`, 'gi'))]
    .map(m => m[1]);

  const items = [];
  for (const block of blocks) {
    const title = cleanTitle(tagValue(block, 'title'), feed.name);
    if (!title) continue;

    let link = isAtom ? atomLink(block) : stripHtml(tagValue(block, 'link'));
    if (!link) link = atomLink(block);
    if (!link) link = stripHtml(tagValue(block, 'guid')) || stripHtml(tagValue(block, 'id'));
    if (!/^https?:\/\//i.test(link)) continue;

    const rawDesc =
      tagValue(block, 'description') ||
      tagValue(block, 'summary') ||
      tagValue(block, 'content:encoded') ||
      tagValue(block, 'content');
    let summary = stripHtml(rawDesc);
    if (summary.length > 600) summary = summary.slice(0, 600);
    if (summary.toLowerCase() === title.toLowerCase()) summary = '';

    const published =
      parseDate(tagValue(block, 'pubDate')) ||
      parseDate(tagValue(block, 'published')) ||
      parseDate(tagValue(block, 'updated')) ||
      parseDate(tagValue(block, 'dc:date')) ||
      parseDate(tagValue(block, 'date'));

    items.push({
      title,
      link,
      summary,
      published: published ? published.toISOString() : null
    });
  }
  return { items };
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36 PulseDigest/1.0';

export async function fetchFeed(feed, { timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'user-agent': USER_AGENT,
        accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.8',
        'accept-language': 'en-IN,en;q=0.9'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    if (!/<(item|entry)\b/i.test(xml)) throw new Error('No feed items found');
    const parsed = parseFeed(xml, feed);
    return { feed, items: parsed.items, error: null };
  } catch (err) {
    const message = err?.name === 'AbortError' ? 'Timed out' : (err?.message || 'Failed');
    return { feed, items: [], error: message };
  } finally {
    clearTimeout(timer);
  }
}
