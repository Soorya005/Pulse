const SAVE_KEY = 'pulse:bookmarks';
const THEME_KEY = 'pulse:theme';

const STAR_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
const COPY_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a2.5 2.5 0 0 0-2.5 2.5V13A2.5 2.5 0 0 0 6 15.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const CHECK_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const state = {
  digest: null,
  cats: {},
  order: [],
  date: null,
  category: 'all',
  query: '',
  view: 'digest',
  saved: [],
  loading: true,
  error: null,
  dates: [],
  static: false
};

const $ = sel => document.querySelector(sel);
const content = $('#content');

/* ─────────────────────────────  Boot  ───────────────────────────── */

init();

async function init() {
  applyTheme();
  loadSaved();
  bindUI();
  renderTabs();
  await detectMode();
  loadDigest();
}

// Static builds (GitHub Pages, Netlify...) stamp <meta name="pulse-host" content="static">
// so the page reads data/*.json directly. The local Node server leaves it as
// "auto" and the page probes api/dates to decide.
async function detectMode() {
  const hint = document.querySelector('meta[name="pulse-host"]')?.content;
  if (hint === 'static') state.static = true;
  else if (hint === 'local') state.static = false;
  else {
    try {
      const res = await fetch('api/dates', { cache: 'no-store' });
      const type = res.headers.get('content-type') || '';
      state.static = !(res.ok && type.includes('application/json'));
    } catch {
      state.static = true;
    }
  }
  if (state.static) {
    const btn = $('#btn-refresh');
    if (btn) btn.hidden = true;
  }
}

function applyTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = stored || (prefersDark ? 'dark' : 'light');
}

function loadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || '[]');
    state.saved = Array.isArray(raw) ? raw.filter(x => x && x.id && x.title) : [];
  } catch {
    state.saved = [];
  }
}

function persistSaved() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state.saved.slice(0, 300)));
}

/* ─────────────────────────────  Data  ───────────────────────────── */

async function loadDigest(date) {
  state.loading = true;
  state.error = null;
  renderContent();

  try {
    const url = state.static
      ? (date ? `data/${encodeURIComponent(date)}.json` : 'data/latest.json')
      : 'api/digest' + (date ? `?date=${encodeURIComponent(date)}` : '');
    const res = await fetch(url, { cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not load the digest');
    applyDigest(data);
  } catch (err) {
    state.error = err.message || 'Could not load the digest';
  } finally {
    state.loading = false;
    render();
    loadDates();
  }
}

function applyDigest(data) {
  state.digest = data;
  state.cats = data.categories || {};
  state.order = data.order || Object.keys(state.cats);
  state.date = data.date;
}

async function refreshDigest() {
  if (state.static) {
    toast('This site updates automatically every morning');
    return;
  }
  const btn = $('#btn-refresh');
  btn.disabled = true;
  btn.classList.add('spinning');
  try {
    const res = await fetch('api/refresh', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Refresh failed');
    applyDigest(data);
    state.loading = false;
    state.error = null;
    state.category = 'all';
    render();
    toast(`${data.items.length} stories updated`);
  } catch (err) {
    toast(err.message || 'Refresh failed');
  } finally {
    btn.disabled = false;
    btn.classList.remove('spinning');
  }
}

async function loadDates() {
  try {
    const res = await fetch(state.static ? 'data/dates.json' : 'api/dates', { cache: 'no-store' });
    const data = await res.json();
    state.dates = data.dates || [];
  } catch {
    state.dates = [];
  }
  renderDateSelect();
}

function renderDateSelect() {
  const select = $('#date-select');
  const today = state.digest?.date;
  const dates = state.dates.slice();
  if (today && !dates.includes(today)) dates.unshift(today);
  if (dates.length < 2) {
    select.hidden = true;
    return;
  }
  select.hidden = false;
  select.innerHTML =
    `<option value="">${state.static ? 'Latest' : 'Today'}</option>` +
    dates.map(d => `<option value="${d}" ${d === state.date ? 'selected' : ''}>${shortDate(d)}</option>`).join('');
}

/* ─────────────────────────────  Rendering  ───────────────────────────── */

function render() {
  renderHero();
  renderTabs();
  renderContent();
}

function renderHero() {
  const d = state.digest;
  if (!d) {
    $('#hero-date').textContent = 'Today';
    $('#hero-title').textContent = "Today's brief";
    $('#hero-sub').textContent = 'Fetching the day\u2019s most exam-worthy stories.';
    $('#stats').innerHTML = '';
    return;
  }
  const isToday = d.date === istToday();
  $('#hero-date').textContent = fmtDate(d.date);
  $('#hero-title').textContent = isToday ? "Today's brief" : 'The brief';
  $('#hero-sub').textContent = d.items.length
    ? `${d.items.length} stories picked from ${d.stats.sources} sources, ranked for exam value.`
    : 'No stories collected for this date.';

  const updated = new Date(d.generatedAt);
  const time = updated.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  $('#stats').innerHTML = [
    ['Stories', d.items.length],
    ['Sources', d.stats.sources],
    ['Categories', d.stats.categories],
    ['Updated', time]
  ].map(([label, value]) => `<div class="stat"><dt>${label}</dt><dd>${value}</dd></div>`).join('');
}

function renderTabs() {
  const items = state.digest?.items || [];
  const counts = {};
  for (const it of items) counts[it.category] = (counts[it.category] || 0) + 1;

  const parts = [
    `<button type="button" class="tab ${state.category === 'all' ? 'active' : ''}" data-cat="all">All
      <span class="count">${items.length}</span></button>`
  ];

  for (const cat of state.order) {
    if (!counts[cat]) continue;
    const meta = state.cats[cat] || { label: cat, color: '#6366f1' };
    parts.push(
      `<button type="button" class="tab ${state.category === cat ? 'active' : ''}" data-cat="${cat}" style="--c:${meta.color}">
        <span class="dot"></span>${esc(meta.label)}
        <span class="count">${counts[cat]}</span>
      </button>`
    );
  }

  parts.push(
    `<button type="button" class="tab ${state.category === 'saved' ? 'active' : ''}" data-cat="saved">
      \u2605 Saved <span class="count">${state.saved.length}</span>
    </button>`
  );

  $('#tabs').innerHTML = parts.join('');
}

function renderContent() {
  if (state.loading) {
    content.innerHTML = `<div class="grid">${'<div class="skeleton-card"></div>'.repeat(6)}</div>`;
    return;
  }
  if (state.error) {
    content.innerHTML = stateHTML(
      '\u26a0\ufe0f',
      'Could not fetch the news',
      esc(state.error),
      '<button type="button" class="btn primary" data-retry>Try again</button>'
    );
    return;
  }

  const items = currentItems();
  if (!items.length) {
    content.innerHTML = stateHTML(
      '\u{1f50d}',
      state.query ? 'No stories match that search' : 'Nothing here yet',
      state.query
        ? `Nothing found for \u201c${esc(state.query)}\u201d. Try a shorter word, or switch category.`
        : 'Save stories with the star, or refresh to pull the latest news.',
      state.query ? '<button type="button" class="btn" data-clear>Clear search</button>' : ''
    );
    return;
  }

  if (state.view === 'revision') {
    content.innerHTML = revisionHTML(items);
    return;
  }

  const showBrief = state.category === 'all' && !state.query;
  content.innerHTML = (showBrief ? briefHTML() : '') + digestHTML(items);
}

function currentItems() {
  if (!state.digest) return [];
  let items;

  if (state.category === 'saved') items = state.saved.slice();
  else items = state.digest.items.slice();

  if (state.category !== 'all' && state.category !== 'saved') {
    items = items.filter(i => i.category === state.category);
  }

  const q = state.query.trim().toLowerCase();
  if (q) {
    items = items.filter(i =>
      `${i.title} ${i.summary || ''} ${i.source || ''}`.toLowerCase().includes(q)
    );
  }
  return items;
}

/* ─────────────────────────────  Digest view  ───────────────────────────── */

function briefHTML() {
  const d = state.digest;
  if (!d?.top?.length) return '';
  const items = d.top.map(id => d.items.find(i => i.id === id)).filter(Boolean);
  if (!items.length) return '';

  return `
    <section class="brief" aria-labelledby="brief-title">
      <div class="brief-head">
        <h2 id="brief-title"><span class="spark">\u26a1</span> The 5-minute brief</h2>
        <p>If you read nothing else today, read these.</p>
      </div>
      <ol class="brief-list">
        ${items.map((it, i) => `
          <li>
            <span class="num">${i + 1}</span>
            <div>
              <a href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">${hl(it.title)}</a>
              <span class="src">${esc(it.source)} \u00b7 ${esc(state.cats[it.category]?.label || it.category)}</span>
            </div>
          </li>`).join('')}
      </ol>
    </section>`;
}

function digestHTML(items) {
  const cats = state.category === 'all' || state.category === 'saved'
    ? state.order.filter(c => items.some(i => i.category === c))
    : [state.category];

  return cats.map(cat => {
    const list = items.filter(i => i.category === cat);
    if (!list.length) return '';
    const meta = state.cats[cat] || { label: cat, color: '#6366f1', gs: '' };
    return `
      <section class="section" style="--c:${meta.color}">
        <div class="section-head">
          <span class="dot"></span>
          <h2>${esc(meta.label)}</h2>
          <span class="n">${list.length}</span>
          <span class="gs">${esc(meta.gs || '')}</span>
        </div>
        <div class="grid">${list.map(cardHTML).join('')}</div>
      </section>`;
  }).join('');
}

function cardHTML(item) {
  const meta = state.cats[item.category] || { label: item.category, color: '#6366f1' };
  const saved = isSaved(item.id);
  const must = state.digest?.top?.includes(item.id);

  return `
    <article class="card" style="--c:${meta.color}">
      <div class="card-top">
        <span class="chip"><i></i>${esc(meta.label)}</span>
        ${must ? '<span class="must">\u2605 Must read</span>' : ''}
        <div class="card-tools">
          <button type="button" class="icon-btn star ${saved ? 'on' : ''}" data-star="${item.id}"
            title="${saved ? 'Remove from saved' : 'Save for revision'}" aria-pressed="${saved}">${STAR_ICON}</button>
          <button type="button" class="icon-btn" data-copy="${item.id}" title="Copy headline">${COPY_ICON}</button>
        </div>
      </div>
      <h3 class="headline">
        <a href="${esc(item.link)}" target="_blank" rel="noopener noreferrer">${hl(item.title)}</a>
      </h3>
      ${item.summary ? `<p class="summary">${esc(item.summary)}</p>` : ''}
      <div class="meta">
        <span class="source">${esc(item.source)}</span>
        <span class="sep">\u00b7</span>
        <span>${timeAgo(item.published)}</span>
      </div>
      <div class="tags">
        ${(item.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join('')}
        ${item.gs ? `<span class="gs">${esc(item.gs)}</span>` : ''}
      </div>
    </article>`;
}

/* ─────────────────────────────  Revision view  ───────────────────────────── */

function revisionHTML(items) {
  const cats = state.order.filter(c => items.some(i => i.category === c));
  const groups = cats.map(cat => {
    const list = items.filter(i => i.category === cat);
    const meta = state.cats[cat] || { label: cat, color: '#6366f1' };
    return `
      <div class="rev-section" style="--c:${meta.color}">
        <h3><i></i>${esc(meta.label)}</h3>
        <ul class="rev-list">
          ${list.map(i => `<li><a href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a><span class="src">${esc(i.source)}</span></li>`).join('')}
        </ul>
      </div>`;
  }).join('');

  return `
    <div class="revision">
      <div class="revision-head">
        <div>
          <h2>One-line revision</h2>
          <p>${fmtDate(state.date)} \u00b7 ${items.length} headlines \u00b7 read, cover, recall</p>
        </div>
        <button type="button" class="btn" data-print>Print / Save as PDF</button>
      </div>
      ${groups || '<p class="muted">No stories in this selection.</p>'}
    </div>`;
}

/* ─────────────────────────────  Events  ───────────────────────────── */

function bindUI() {
  $('#btn-theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(THEME_KEY, next);
  });

  $('#btn-refresh').addEventListener('click', refreshDigest);

  $('#date-select').addEventListener('change', e => {
    const value = e.target.value;
    if (!value) {
      state.category = 'all';
      loadDigest();
    } else {
      loadDigest(value);
    }
  });

  $('#tabs').addEventListener('click', e => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.category = btn.dataset.cat;
    renderTabs();
    renderContent();
    content.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  let searchTimer = null;
  $('#search').addEventListener('input', e => {
    clearTimeout(searchTimer);
    const value = e.target.value;
    searchTimer = setTimeout(() => {
      state.query = value;
      renderContent();
    }, 120);
  });

  $('#views').addEventListener('click', e => {
    const btn = e.target.closest('[data-view]');
    if (!btn) return;
    switchView(btn.dataset.view);
  });

  $('#btn-export').addEventListener('click', exportMarkdown);

  content.addEventListener('click', e => {
    const star = e.target.closest('[data-star]');
    if (star) {
      toggleSave(star.dataset.star);
      return;
    }

    const copy = e.target.closest('[data-copy]');
    if (copy) {
      copyHeadline(copy.dataset.copy, copy);
      return;
    }

    if (e.target.closest('[data-retry]')) {
      if (state.static) {
        state.loading = true;
        state.error = null;
        renderContent();
        loadDigest(state.date || undefined);
      } else {
        refreshDigest();
      }
      return;
    }

    if (e.target.closest('[data-clear]')) {
      $('#search').value = '';
      state.query = '';
      renderContent();
      return;
    }

    if (e.target.closest('[data-print]')) {
      window.print();
      return;
    }

    const catBtn = e.target.closest('#content [data-cat]');
    if (catBtn) {
      state.category = catBtn.dataset.cat;
      renderTabs();
      renderContent();
    }
  });

  document.addEventListener('keydown', e => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === '/' && !typing) {
      e.preventDefault();
      $('#search').focus();
    }
    if (e.key === 'Escape' && tag === 'INPUT') {
      $('#search').value = '';
      state.query = '';
      document.activeElement.blur();
      renderContent();
    }
  });
}

function switchView(view) {
  state.view = view;
  for (const btn of document.querySelectorAll('#views button')) {
    btn.classList.toggle('active', btn.dataset.view === view);
  }
  renderContent();
  content.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

/* ─────────────────────────────  Actions  ───────────────────────────── */

function findItem(id) {
  return state.digest?.items.find(i => i.id === id) || state.saved.find(i => i.id === id);
}

function isSaved(id) {
  return state.saved.some(i => i.id === id);
}

function toggleSave(id) {
  const item = findItem(id);
  if (!item) return;
  const index = state.saved.findIndex(i => i.id === id);
  if (index >= 0) {
    state.saved.splice(index, 1);
    toast('Removed from saved');
  } else {
    state.saved.unshift(item);
    toast('Saved for revision');
  }
  persistSaved();
  renderTabs();
  renderContent();
}

async function copyHeadline(id, button) {
  const item = findItem(id);
  if (!item) return;
  const text = `${item.title}\n${item.source} \u00b7 ${item.link}`;
  try {
    await navigator.clipboard.writeText(text);
    button.innerHTML = CHECK_ICON;
    setTimeout(() => { button.innerHTML = COPY_ICON; }, 1400);
    toast('Headline copied');
  } catch {
    toast('Could not copy');
  }
}

function exportMarkdown() {
  const items = currentItems();
  if (!items.length) {
    toast('Nothing to export');
    return;
  }

  const lines = [
    `# Current Affairs \u2014 ${fmtDate(state.date)}`,
    '',
    `_${items.length} stories \u00b7 generated by Pulse_`,
    ''
  ];

  for (const cat of state.order) {
    const list = items.filter(i => i.category === cat);
    if (!list.length) continue;
    lines.push(`## ${state.cats[cat]?.label || cat}`, '');
    for (const i of list) {
      lines.push(`- **${i.title}** \u2014 *${i.source}*. [Read](${i.link})`);
    }
    lines.push('');
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `current-affairs-${state.date || 'today'}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toast('Digest exported');
}

let toastTimer = null;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/* ─────────────────────────────  Helpers  ───────────────────────────── */

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function hl(text) {
  const q = state.query.trim();
  if (!q) return esc(text);
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    return esc(text).replace(new RegExp(`(${safe})`, 'ig'), '<mark>$1</mark>');
  } catch {
    return esc(text);
  }
}

function stateHTML(emoji, title, body, action = '') {
  return `<div class="state">
    <div class="emoji">${emoji}</div>
    <h3>${esc(title)}</h3>
    <p>${body}</p>
    ${action}
  </div>`;
}

function fmtDate(dateStr) {
  if (!dateStr) return '';
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });
}

function shortDate(dateStr) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short'
  });
}

function istToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
}

function timeAgo(iso) {
  if (!iso) return 'recent';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60e3) return 'just now';
  const mins = Math.round(diff / 60e3);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(diff / 36e5);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(diff / 864e5);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
