// Free, public RSS feeds. No API keys required.
// weight = how much a story from this source matters for exam preparation.

export const FEEDS = [
  // ---- India: national / polity / explained ----
  {
    id: 'thehindu-national',
    name: 'The Hindu',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss',
    category: 'national',
    weight: 1.35
  },
  {
    id: 'ie-india',
    name: 'The Indian Express',
    url: 'https://indianexpress.com/section/india/feed/',
    category: 'national',
    weight: 1.3
  },
  {
    id: 'ie-explained',
    name: 'IE Explained',
    url: 'https://indianexpress.com/section/explained/feed/',
    category: 'national',
    weight: 1.5
  },
  {
    id: 'pib',
    name: 'PIB',
    url: 'https://news.google.com/rss/search?q=site%3Apib.gov.in&hl=en-IN&gl=IN&ceid=IN%3Aen',
    category: 'national',
    weight: 1.55
  },

  // ---- Economy ----
  {
    id: 'thehindu-business',
    name: 'The Hindu Business',
    url: 'https://www.thehindu.com/business/feeder/default.rss',
    category: 'economy',
    weight: 1.15
  },
  {
    id: 'livemint-economy',
    name: 'Mint',
    url: 'https://www.livemint.com/rss/economy',
    category: 'economy',
    weight: 1.1
  },

  // ---- International ----
  {
    id: 'thehindu-world',
    name: 'The Hindu',
    url: 'https://www.thehindu.com/news/international/feeder/default.rss',
    category: 'international',
    weight: 1.2
  },
  {
    id: 'ie-world',
    name: 'The Indian Express',
    url: 'https://indianexpress.com/section/world/feed/',
    category: 'international',
    weight: 1.2
  },
  {
    id: 'bbc-world',
    name: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
    category: 'international',
    weight: 1.15
  },
  {
    id: 'un-news',
    name: 'UN News',
    url: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml',
    category: 'international',
    weight: 1.25
  },

  // ---- Science & space ----
  {
    id: 'thehindu-scitech',
    name: 'The Hindu Sci-Tech',
    url: 'https://www.thehindu.com/sci-tech/feeder/default.rss',
    category: 'science',
    weight: 1.25
  },
  {
    id: 'thehindu-science',
    name: 'The Hindu Science',
    url: 'https://www.thehindu.com/sci-tech/science/feeder/default.rss',
    category: 'science',
    weight: 1.25
  },
  {
    id: 'nasa',
    name: 'NASA',
    url: 'https://www.nasa.gov/feed/',
    category: 'science',
    weight: 1.3
  },
  {
    id: 'sciencedaily',
    name: 'ScienceDaily',
    url: 'https://www.sciencedaily.com/rss/top/science.xml',
    category: 'science',
    weight: 1.1
  },
  {
    id: 'nature',
    name: 'Nature',
    url: 'https://www.nature.com/nature.rss',
    category: 'science',
    weight: 1.2
  },
  {
    id: 'phys-org',
    name: 'Phys.org',
    url: 'https://phys.org/rss-feed/',
    category: 'science',
    weight: 1.0
  },

  // ---- Technology ----
  {
    id: 'bbc-tech',
    name: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
    category: 'tech',
    weight: 1.1
  },
  {
    id: 'ie-tech',
    name: 'The Indian Express',
    url: 'https://indianexpress.com/section/technology/feed/',
    category: 'tech',
    weight: 1.1
  },
  {
    id: 'mit-tech',
    name: 'MIT Technology Review',
    url: 'https://www.technologyreview.com/feed/',
    category: 'tech',
    weight: 1.1
  },

  // ---- Environment ----
  {
    id: 'bbc-science',
    name: 'BBC News',
    url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
    category: 'environment',
    weight: 1.15
  },
  {
    id: 'thehindu-environment',
    name: 'The Hindu Environment',
    url: 'https://www.thehindu.com/sci-tech/energy-and-environment/feeder/default.rss',
    category: 'environment',
    weight: 1.25
  },
  {
    id: 'mongabay-india',
    name: 'Mongabay India',
    url: 'https://india.mongabay.com/feed/',
    category: 'environment',
    weight: 1.15
  },

  // ---- Sports ----
  {
    id: 'thehindu-sport',
    name: 'The Hindu Sport',
    url: 'https://www.thehindu.com/sport/feeder/default.rss',
    category: 'sports',
    weight: 1.05
  },
  {
    id: 'ie-sports',
    name: 'The Indian Express',
    url: 'https://indianexpress.com/section/sports/feed/',
    category: 'sports',
    weight: 1.05
  },
  {
    id: 'bbc-sport',
    name: 'BBC Sport',
    url: 'https://feeds.bbci.co.uk/sport/rss.xml',
    category: 'sports',
    weight: 1.0
  },
  {
    id: 'espncricinfo',
    name: 'ESPNcricinfo',
    url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml',
    category: 'sports',
    weight: 1.0
  }
];

export const FEED_BY_ID = new Map(FEEDS.map(f => [f.id, f]));
