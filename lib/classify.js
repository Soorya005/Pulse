// Categorisation + exam-importance scoring.
// The goal: surface the stories a UPSC / quiz aspirant should actually remember,
// and bury celebrity, gallery and match-report noise.

export const CATEGORIES = {
  national:      { label: 'National',      color: '#6366f1', gs: 'GS-II \u00b7 Polity & Governance' },
  international: { label: 'International', color: '#0ea5e9', gs: 'GS-II \u00b7 International Relations' },
  economy:       { label: 'Economy',       color: '#10b981', gs: 'GS-III \u00b7 Economy' },
  science:       { label: 'Science',       color: '#a855f7', gs: 'GS-III \u00b7 Science & Technology' },
  tech:          { label: 'Technology',    color: '#06b6d4', gs: 'GS-III \u00b7 Science & Technology' },
  environment:   { label: 'Environment',   color: '#22c55e', gs: 'GS-III \u00b7 Environment' },
  defence:       { label: 'Defence',       color: '#ef4444', gs: 'GS-III \u00b7 Internal Security' },
  sports:        { label: 'Sports',        color: '#f59e0b', gs: 'Prelims \u00b7 Sports' },
  awards:        { label: 'Awards',        color: '#d946ef', gs: 'Prelims \u00b7 Awards & Honours' }
};

export const CATEGORY_ORDER = [
  'national', 'international', 'economy', 'science',
  'tech', 'environment', 'defence', 'sports', 'awards'
];

// Checked top to bottom; first match wins. Applied to the headline only:
// summaries tend to mention unrelated words and wreck the category.
const RULES = [
  {
    category: 'sports',
    re: /\b(cricket|test match|odi|t20|ipl|olympics?|asian games|commonwealth games|world cup|wimbledon|french open|us open|australian open|fifa|uefa|la liga|premier league|khelo india|grand slam|chess|badminton|hockey|kabaddi|athletics|marathon|medal|champion(?:ship)?|playing xi|wicket|century|hat-trick|footballer|striker)\b/i
  },
  {
    category: 'defence',
    re: /\b(missile|drdo|defence ministry|ministry of defence|indian army|indian navy|indian air force|air force|navy|army|ceasefire|airstrike|air strike|submarine|fighter jet|brahmos|agni-?\d|prithvi|tejas|ins [a-z]+|border clash|war exercise|military exercise)\b/i
  },
  {
    category: 'science',
    re: /\b(isro|nasa|esa|spacex|satellite|rocket|launch vehicle|gaganyaan|chandrayaan|aditya-?l1|mangalyaan|exoplanet|telescope|quantum|particle|genome|gene editing|crispr|vaccine|clinical trial|new species|fossil|asteroid|solar flare|black hole|physics|chemistry|biology|neuroscience|researchers?|scientists?|study finds|astronomers?)\b/i
  },
  {
    category: 'tech',
    re: /\b(artificial intelligence|machine learning|deepfake|semiconductor|chip(?:s|maker)?|smartphone|5g|6g|cyber ?(?:attack|security|fraud)|hacking|data breach|start-?up|software|robotics?|drone|electric vehicle|battery|quantum comput\w*|data centre|data center|social media|app store)\b/i
  },
  {
    category: 'environment',
    re: /\b(climate change|carbon emission\w*|net zero|emissions?|cop\d+|biodiversity|deforestation|pollution|air quality|aqi|wildlife|tiger|elephant|leopard|national park|ramsar|wetland|glacier|heatwave|heat wave|monsoon|renewable|solar power|wind energy|green hydrogen)\b/i
  },
  {
    category: 'economy',
    re: /\b(rbi|reserve bank|repo rate|inflation|gdp|gst|budget|fiscal deficit|trade deficit|current account|exports?|imports?|rupee|sensex|nifty|ipo|sebi|bank(?:ing)?|loan|subsidy|tariff|unemployment|msme|pmi|manufacturing|fdi|disinvestment|taxation|income tax)\b/i
  },
  {
    category: 'national',
    re: /\b(supreme court|high court|constitution|amendment|parliament|lok sabha|rajya sabha|president of india|governor|election commission|eci|cag|chief justice|ordinance|cabinet approves|bill passed|bill cleared|panchayat|municipal|judiciary|verdict|plea|petition|scheme|yojana)\b/i
  },
  {
    category: 'awards',
    re: /\b(nobel|padma|bharat ratna|oscar|booker prize|grammy|dronacharya|arjuna award|khel ratna|sahitya akademi|gallantry award|honou?red with|conferred with)\b/i
  },
  {
    category: 'international',
    re: /\b(united nations|un security council|unsc|g20|g7|brics|sco\b|imf|world bank|wto|nato|european union|bilateral|treaty|sanctions|summit|foreign minister|white house|kremlin|state visit|diplomatic|ambassador|refugees?)\b/i
  }
];

export function classify(title, fallbackCategory = 'national') {
  for (const rule of RULES) {
    if (rule.re.test(title)) return rule.category;
  }
  return CATEGORIES[fallbackCategory] ? fallbackCategory : 'national';
}

// ---- importance scoring -------------------------------------------------

const BOOSTS = [
  { re: /\b(scheme|yojana|policy|bill|ordinance|act|rules? notified|guidelines?)\b/i, w: 5 },
  { re: /\b(supreme court|high court|constitution|amendment|judgment|verdict)\b/i, w: 5 },
  { re: /\b(parliament|lok sabha|rajya sabha|cabinet|president|governor|election commission|eci|cag|chief minister)\b/i, w: 4 },
  { re: /\b(rbi|repo rate|inflation|gdp|budget|fiscal deficit|gst|sebi|trade deficit|forex|monetary policy)\b/i, w: 4 },
  { re: /\b(isro|drdo|nasa|satellite|rocket|space mission|gaganyaan|chandrayaan|aditya|launch vehicle|space station)\b/i, w: 5 },
  { re: /\b(united nations|unsc|g20|g7|brics|sco|imf|world bank|who|nato|treaty|summit|bilateral|memorandum)\b/i, w: 4 },
  { re: /\b(climate|emission|net zero|biodiversity|tiger|national park|wetland|ramsar|cop\d+)\b/i, w: 3 },
  { re: /\b(nobel|award|padma|bharat ratna|honou?r|index|report|survey|census)\b/i, w: 3 },
  { re: /\b(missile|defence|indigenous|exercise|navy|army|air force|security)\b/i, w: 3 },
  { re: /\b(first|record|historic|landmark|largest|highest|longest|milestone)\b/i, w: 2 },
  { re: /\b(cricket|olympic|asian games|world cup|medal|champion|final)\b/i, w: 2 }
];

const PENALTIES = [
  { re: /\b(photos?|in pics|images|gallery|watch:|video|live updates?|highlights|as it happened)\b/i, w: -9 },
  { re: /\b(horoscope|zodiac|astrology|numerology)\b/i, w: -25 },
  { re: /\b(quiz|quizzes|crossword|puzzle|trivia)\b/i, w: -25 },
  { re: /\b(box office|bollywood|celebrity|viral|trending|fashion|recipe|movie review|web series)\b/i, w: -18 },
  { re: /\b(match report|scorecard|playing xi|fantasy|dream11|points table)\b/i, w: -9 },
  { re: /\b(sensex|nifty|stock market|share price|q[1-4] results|earnings|ipo listing)\b/i, w: -5 },
  { re: /\b(weather today|rainfall today|temperature today|traffic)\b/i, w: -6 },
  { re: /\b(dies|passed away|obituary|condolence|tribute)\b/i, w: -4 },
  { re: /\b(sentenced|convicted|gets? \d+ years|jailed|arrested|bail|fir|assault|murder|rape|harass\w*)\b/i, w: -7 },
  { re: /\b(smartphone|tablet|laptop|phone)\b.*\b(launch|price|review|specs|sale|deal)\b/i, w: -8 }
];

const TAG_RULES = [
  { tag: 'Polity', re: /\b(parliament|lok sabha|rajya sabha|bill|act|supreme court|high court|constitution|amendment|governor|president|election commission|scheme)\b/i },
  { tag: 'Economy', re: /\b(rbi|repo rate|inflation|gdp|budget|fiscal|tax|gst|rupee|exports?|imports?|sebi|tariff)\b/i },
  { tag: 'Sci & Tech', re: /\b(isro|nasa|satellite|rocket|launch|missile|artificial intelligence|quantum|semiconductor|gene|vaccine|space)\b/i },
  { tag: 'Environment', re: /\b(climate|carbon|emission|biodiversity|tiger|elephant|national park|wildlife|pollution|renewable|solar)\b/i },
  { tag: 'Defence', re: /\b(army|navy|air force|defence|drdo|exercise|border|ceasefire|war)\b/i },
  { tag: 'World', re: /\b(united nations|unsc|g20|brics|sco|imf|world bank|who|treaty|summit|sanctions|bilateral)\b/i },
  { tag: 'Awards', re: /\b(nobel|award|honou?r|padma|bharat ratna|oscar|booker)\b/i },
  { tag: 'Sports', re: /\b(olympic|asian games|cricket|world cup|ipl|khelo india|medal|champion)\b/i },
  { tag: 'Report', re: /\b(index|report|survey|census|rank(?:ing)?)\b/i }
];

export function tagsFor(text) {
  const tags = [];
  for (const rule of TAG_RULES) {
    if (rule.re.test(text)) {
      tags.push(rule.tag);
      if (tags.length === 3) break;
    }
  }
  return tags;
}

export function scoreItem({ title, summary, published, feed }) {
  const text = `${title} ${summary}`;
  let score = (feed.weight || 1) * 10;

  for (const b of BOOSTS) if (b.re.test(text)) score += b.w;
  for (const p of PENALTIES) if (p.re.test(text)) score += p.w;

  if (published) {
    const ageHours = (Date.now() - new Date(published).getTime()) / 36e5;
    if (ageHours < 6) score += 4;
    else if (ageHours < 12) score += 2;
    else if (ageHours > 36) score -= 8;
  }

  if (title.length < 25) score -= 3;
  if (title.length > 200) score -= 2;
  if (/\?$/.test(title)) score -= 1;

  return score;
}

export function gsFor(category) {
  return CATEGORIES[category]?.gs || '';
}
