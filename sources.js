// 科技简报 · 新闻源配置
// region: cn = 国内, intl = 国外
// 所有地址均已实测可抓取（2026-12）

const sources = [
  // ── 国内 ──────────────────────────────────────────────
  { id: 'ithome',   name: 'IT之家',   url: 'https://www.ithome.com/rss/',            region: 'cn',   site: 'https://www.ithome.com' },
  { id: 'ifanr',    name: '爱范儿',   url: 'https://www.ifanr.com/feed',              region: 'cn',   site: 'https://www.ifanr.com' },
  { id: 'tmtpost',  name: '钛媒体',   url: 'https://www.tmtpost.com/rss.xml',         region: 'cn',   site: 'https://www.tmtpost.com' },
  { id: 'leiphone', name: '雷锋网',   url: 'https://www.leiphone.com/feed',           region: 'cn',   site: 'https://www.leiphone.com' },
  { id: 'qbitai',   name: '量子位',   url: 'https://www.qbitai.com/feed',             region: 'cn',   site: 'https://www.qbitai.com' },
  { id: 'sspai',    name: '少数派',   url: 'https://sspai.com/feed',                  region: 'cn',   site: 'https://sspai.com' },
  { id: 'solidot',  name: 'Solidot',  url: 'https://www.solidot.org/index.rss',       region: 'cn',   site: 'https://www.solidot.org' },

  // ── 国外 ──────────────────────────────────────────────
  { id: 'techcrunch', name: 'TechCrunch',   url: 'https://techcrunch.com/feed/',                         region: 'intl', site: 'https://techcrunch.com' },
  { id: 'theverge',   name: 'The Verge',    url: 'https://www.theverge.com/rss/index.xml',               region: 'intl', site: 'https://www.theverge.com' },
  { id: 'arstechnica',name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index',      region: 'intl', site: 'https://arstechnica.com' },
  { id: 'wired',      name: 'Wired',        url: 'https://www.wired.com/feed/rss',                       region: 'intl', site: 'https://www.wired.com' },
];

module.exports = sources;
