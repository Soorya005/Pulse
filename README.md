# Pulse — Daily Current Affairs

A local web app that collects the day's most exam-worthy news and turns it into a
digest, a one-line revision sheet, and an auto-generated quiz. Built for school
students and UPSC / quiz aspirants.

No accounts, no API keys, no npm packages. It runs on your machine and stores each
day's digest as a JSON file you can revisit later.

---

## Start it

Double-click **`start.bat`** (or run `npm start` in this folder).
Your browser opens at <http://localhost:4321>.

The first load takes a few seconds while it fetches the feeds.

## Live site (GitHub Pages)

**https://soorya005.github.io/Pulse/** — already deployed and public, no login
for students. Repo: <https://github.com/Soorya005/Pulse>.

The hosted site is plain static files, and GitHub's free servers rebuild it
**every day at 07:00 IST** (and whenever you push) using
`.github/workflows/deploy.yml`, so nobody's computer needs to stay on. The
local git repo is already set up with `origin` pointing at the repo above —
push to `main` (or click **Run workflow** in the repo's **Actions** tab) to
publish any change.

If you ever recreate the site elsewhere:

1. Create a **public** repository on GitHub.
   In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. In this folder, push the code:
   ```
   git init
   git add .
   git commit -m "Pulse: daily current affairs"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo>.git
   git push -u origin main
   ```
3. Open the repo's **Actions** tab. "Update digest and deploy" runs on the push
   (or click **Run workflow**). When it turns green, the site is live at
   `https://<your-username>.github.io/<repo>/` — share that link.

How the hosted version behaves:

- `scripts/build-site.js` fetches the news and writes `dist/` (HTML/CSS/JS +
  `data/latest.json`, `data/YYYY-MM-DD.json`, `data/dates.json`).
- The page detects it is static (`<meta name="pulse-host" content="static">`),
  reads those JSON files, and hides the Refresh button. The date dropdown browses
  the last 30 days (kept between runs with `actions/cache`).
- If a day's fetch fails, the build stops and the previously deployed site stays
  online.
- Saved stories, quiz progress and theme live in each visitor's own browser
  (`localStorage`) — no accounts, no cookies, no tracking.
- Change the update time by editing the `cron:` line in the workflow (it is in UTC;
  `30 1 * * *` = 07:00 IST). GitHub may start scheduled runs a few minutes late,
  and automatically pauses schedules in public repos after 60 days with no pushes
  — just push any commit (or re-enable it in the Actions tab) to resume.

Other hosts: anything that serves a folder works. On **Netlify / Cloudflare Pages**
use build command `node scripts/build-site.js` and output directory `dist` (you'll
still want the GitHub Action for the daily rebuild). For a quick no-account test,
`npm run site` then drag the `dist` folder onto Netlify Drop — that's a one-time
snapshot. You can preview the exact hosted build locally with `npm run preview`
(<http://localhost:4322>).

A traditional Node host (Render, Railway, Fly.io…) can instead run `npm start`
directly; free tiers there usually sleep when idle and lose local disk on redeploy,
so the static route above is simpler and faster for students.

## What you get

**Digest** — Today's stories grouped by National, International, Economy, Science,
Technology, Environment, Defence, Sports and Awards. Each card has the headline, a
short summary, the source, a "GS paper" hint and topic tags. The top six are marked
**Must read**.

**Revision** — The same day as compact one-liners grouped by subject. Use the
Print button to save it as a PDF and revise offline.

**Quiz** — Up to 10 fill-in-the-blank MCQs generated from today's headlines
("The ______ mission: ISRO completes…"). Answers link back to the source story.

**Saved** — Star any story to keep it. Saved stories persist across days in your
browser, so your revision list doesn't disappear when the digest rolls over.

**Export** — Download the current selection as a Markdown file.

Press `/` to search, `Esc` to clear.

---

## How stories are chosen

Every feed is fetched in parallel, then:

1. **Cleaned** — HTML stripped, titles normalised, non-English and junk items dropped.
2. **De-duplicated** — the same story from three outlets appears once.
3. **Categorised** — matched against subject keyword rules, falling back to the feed's section.
4. **Ranked** — weighted by source quality, exam keywords (schemes, courts, RBI, ISRO,
   UN, climate…) and freshness, with penalties for galleries, quizzes, gadget reviews,
   celebrity and crime filler.
5. **Balanced** — capped per source and per category so one outlet can't dominate.

It refreshes automatically when you open the app (if the data is more than 2 hours
old) and every 30 minutes while it's running. The **Refresh** button forces a rebuild.

## Sources

The Hindu, The Indian Express (incl. Explained), PIB, Mint, BBC News, UN News,
NASA, Nature, ScienceDaily, Phys.org, MIT Technology Review, Mongabay India and
ESPNcricinfo — all free public RSS.

Feeds change and sometimes block automated requests; a failing source is skipped
without breaking the digest. Check health anytime with:

```
npm run feeds
```

## Files

```
server.js            tiny HTTP server + API + auto-refresh (local mode)
scripts/build-site.js builds the static site into dist/ (hosted mode)
scripts/preview.js   serves dist/ locally at :4322
scripts/daily.js     headless fetch for a local scheduled task (npm run daily)
.github/workflows/   GitHub Actions: daily rebuild + Pages deploy
lib/feeds.js         the feed list (add your own here)
lib/rss.js           RSS/Atom parser, HTML cleaning, title fixing
lib/classify.js      categories, exam scoring, tags
lib/digest.js        fetch, dedupe, rank, balance
lib/store.js         daily JSON archive in data/
public/              the interface (no framework)
data/YYYY-MM-DD.json one file per day, kept for 90 days (local)
dist/                generated website (npm run site)
```

## Changing it

- **Add a source** — append an entry to `lib/feeds.js` with `id`, `name`, `url`,
  `category` and `weight` (1.0 normal, 1.5 high value). Then run `npm run feeds`.
- **Tune what counts as important** — edit `BOOSTS` and `PENALTIES` in `lib/classify.js`.
- **Change the look** — colours and spacing live at the top of `public/styles.css`.
- **Different port** — `set PORT=4400 && npm start`.

## Notes

- Ranking is automatic and imperfect: it can surface a weak story or miss a good one.
  Always open the original article for full context.
- Summaries are the publisher's own RSS description, truncated.
- The archive is local only. Delete `data/` to start fresh.
