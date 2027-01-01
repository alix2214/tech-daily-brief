// 科技简报 · 抓取与聚合引擎
// 用法: node fetcher.js
// 产出: data/news.json + public/data.js

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Parser = require('rss-parser');
const SOURCES = require('./sources');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const PUBLIC_DIR = path.join(ROOT, 'public');
const NEWS_FILE = path.join(DATA_DIR, 'news.json');
const DATA_JS_FILE = path.join(PUBLIC_DIR, 'data.js');

const WINDOW_HOURS = 72;      // 只保留最近 72 小时的新闻
const MAX_PER_SOURCE = 30;    // 每个源最多取多少条
const FETCH_TIMEOUT = 15000;

// 无法从当前网络加载的图片域名，直接丢弃，避免前端留白
const IMAGE_HOST_BLOCKLIST = ['cdn.arstechnica.net'];

const parser = new Parser({
  customFields: {
    item: [
      ['media:content', 'mediaContent', { keepArray: false }],
      ['media:thumbnail', 'mediaThumbnail', { keepArray: false }],
      ['content:encoded', 'contentEncoded', { keepArray: false }],
    ],
  },
});

/* ───────────────────────── 文本工具 ───────────────────────── */

function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => safeCodePoint(Number(n)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&hellip;/g, '…')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rsquo;/g, '’')
    .replace(/&middot;/g, '·')
    .replace(/&copy;/g, '©');
}

function safeCodePoint(n) {
  if (!Number.isFinite(n) || n < 0 || n > 0x10ffff) return '';
  try { return String.fromCodePoint(n); } catch { return ''; }
}

function cleanText(s) {
  if (!s) return '';
  return decodeEntities(
    String(s)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(s, max) {
  if (!s) return '';
  if (s.length <= max) return s;
  const cut = s.slice(0, max).replace(/[\s,，、;；:：.。!！?？…—\-]+$/, '');
  return cut + '…';
}

function normalizeTitle(t) {
  return String(t || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
}

function hashId(str) {
  return crypto.createHash('md5').update(str).digest('hex').slice(0, 10);
}

/* ───────────────────────── 主题分类 ───────────────────────── */

const TOPIC_RULES = [
  ['AI', [
    /\bAI\b/, /人工智能/, /大模型/, /大语言模型/, /生成式/, /机器学习/, /深度学习/,
    /智能体/, /OpenAI/, /Anthropic/, /Claude/, /ChatGPT/, /GPT-?[0-9]/i, /Gemini/,
    /DeepSeek/i, /通义/, /文心/, /豆包/, /Kimi/i, /\bLLM\b/, /算力/, /智算/, /AIGC/i,
    /Neuralink/i, /Copilot/i, /模型/, /推理/, /训练/,
  ]],
  ['芯片', [
    /芯片/, /半导体/, /晶圆/, /光刻/, /台积电/, /\bTSMC\b/i, /英伟达/, /\bNVIDIA\b/i,
    /\bAMD\b/, /英特尔/, /\bIntel\b/i, /高通/, /联发科/, /\bARM\b/, /RISC-V/i, /HBM/i,
    /制程/, /\bSoC\b/i, /闪存/, /\bDDR\b/i, /\bEUV\b/i, /GPU/i, /处理器/, /晶片/,
  ]],
  ['消费电子', [
    /手机/, /iPhone/i, /iPad/i, /\bMac\b/, /MacBook/i, /华为/, /小米/, /\bOPPO\b/i, /\bvivo\b/i,
    /荣耀/, /平板/, /耳机/, /智能手表/, /可穿戴/, /笔记本/, /电脑/, /相机/, /苹果/,
    /\bApple\b/i, /三星/, /Samsung/i, /索尼/, /\bSony\b/i, /Pixel/i, /Galaxy/i, /鸿蒙/,
    /HarmonyOS/i, /折叠屏/, /智能家居/, /AR\s*眼镜|VR\s*头显|\bXR\b/i, /音箱/, /电视/,
  ]],
  ['汽车出行', [
    /汽车/, /电动车/, /\bEV\b/, /特斯拉/, /Tesla/i, /比亚迪/, /蔚来/, /小鹏/, /理想汽车/,
    /自动驾驶/, /智驾/, /Robotaxi/i, /动力电池/, /充电桩/, /车企/, /车机/, /低空/,
    /飞行汽车/, /eVTOL/i, /Waymo/i, /Uber/i, /滴滴/, /网约车/, /辅助驾驶/, /车载/,
  ]],
  ['航天探索', [
    /航天/, /火箭/, /卫星/, /太空/, /\bNASA\b/, /SpaceX/i, /星舰/, /Starship/i, /月球/,
    /火星/, /空间站/, /探月/, /商业航天/, /蓝箭/, /星际/, /载人飞船/, /轨道/, /探测器/,
    /Rocket/i, /Spaceflight/i, /卫星互联网/,
  ]],
  ['科学前沿', [
    /量子/, /基因/, /临床/, /脑机/, /癌症/, /疫苗/, /物理学/, /天文学家/, /诺贝尔/,
    /科研/, /实验室/, /论文/, /期刊/, /Nature/i, /Science/i, /生物学/, /材料科学/,
    /核聚变/, /核钟|光钟|胶球/, /暗物质/, /中微子/, /天文/, /古生物/, /医学/, /新药/,
  ]],
  ['互联网商业', [
    /融资/, /上市/, /\bIPO\b/, /收购/, /并购/, /财报/, /营收/, /估值/, /电商/, /抖音/,
    /TikTok/i, /微信/, /腾讯/, /阿里/, /字节/, /美团/, /京东/, /拼多多/, /小红书/,
    /社交/, /\bMeta\b/, /\bGoogle\b/i, /谷歌/, /微软/, /Microsoft/i, /亚马逊/, /Amazon/i,
    /百度/, /网易/, /订阅/, /广告/, /会员/, /创业/, /独角兽/, /裁员/, /市值/, /股价/,
  ]],
  ['软件开源', [
    /开源/, /GitHub/i, /\bLinux\b/, /Windows/i, /Android/i, /安卓/, /\biOS\b/, /浏览器/,
    /Chrome/i, /Firefox/i, /软件/, /系统更新/, /系统升级/, /\bAPI\b/, /\bSDK\b/, /开发者/,
    /编程/, /代码/, /程序员/, /\bPython\b/, /\bRust\b/, /JavaScript/i, /应用商店/,
    /开源模型|开源社区|开源项目/, /补丁/, /客户端/,
  ]],
  ['网络安全', [
    /网络安全/, /漏洞/, /黑客/, /勒索/, /诈骗/, /隐私/, /木马/, /病毒/, /钓鱼/, /数据泄露/,
    /零日/, /0day/i, /CVE-\d+/i, /后量子/, /加密/, /密码/, /安全厂商/, /攻击者/, /反诈/,
  ]],
];

function classify(text) {
  const hits = [];
  for (const [topic, patterns] of TOPIC_RULES) {
    if (hits.length >= 3) break;
    if (patterns.some((p) => p.test(text))) hits.push(topic);
  }
  if (!hits.length) hits.push('综合');
  return hits;
}

/* ───────────────────────── 抓取 ───────────────────────── */

function decodeXml(buffer) {
  const head = buffer.subarray(0, 300).toString('latin1');
  const m = head.match(/encoding=["']([^"']+)["']/i);
  let enc = (m ? m[1] : 'utf-8').toLowerCase().trim();
  if (enc === 'gb2312' || enc === 'gb18030') enc = 'gbk';
  try {
    return new TextDecoder(enc, { fatal: false }).decode(buffer);
  } catch {
    return new TextDecoder('utf-8').decode(buffer);
  }
}

async function fetchText(url, timeoutMs = FETCH_TIMEOUT) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) throw new Error('空响应');
    return decodeXml(buf);
  } finally {
    clearTimeout(timer);
  }
}

function extractImage(item) {
  const url = extractImageRaw(item);
  if (!url) return '';
  try {
    const host = new URL(url).hostname;
    if (IMAGE_HOST_BLOCKLIST.some((h) => host === h || host.endsWith('.' + h))) return '';
  } catch {
    return '';
  }
  return url;
}

function extractImageRaw(item) {
  const enc = item.enclosure;
  if (enc && enc.url && (!enc.type || /image/i.test(enc.type) || /\.(jpe?g|png|webp|gif|avif)/i.test(enc.url))) {
    return enc.url;
  }
  const media = item.mediaContent;
  if (media) {
    const m = Array.isArray(media) ? media[0] : media;
    const u = (m && m.$ && m.$.url) || (m && m.url);
    if (u) return u;
  }
  const thumb = item.mediaThumbnail;
  if (thumb) {
    const m = Array.isArray(thumb) ? thumb[0] : thumb;
    const u = (m && m.$ && m.$.url) || (m && m.url);
    if (u) return u;
  }
  const html = item.content || item.contentEncoded || '';
  const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (m) return decodeEntities(m[1]);
  return '';
}

function pickDate(item) {
  const raw = item.isoDate || item.pubDate || item.published || item.updated || '';
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalizeItem(item, src) {
  const title = cleanText(item.title || '');
  if (!title) return null;

  const link = String(item.link || item.guid || '').trim();
  if (!link) return null;

  const rawContent = item.contentSnippet || item.summary || item.content || item.contentEncoded || '';
  let summary = cleanText(rawContent);
  // 有些源的摘要就是标题本身，去掉
  if (normalizeTitle(summary) === normalizeTitle(title)) summary = '';
  summary = truncate(summary, 170);

  const published = pickDate(item);
  const topics = classify(title + ' ' + summary);
  const image = extractImage(item);

  return {
    id: hashId(link || title),
    title,
    link,
    source: src.name,
    sourceId: src.id,
    region: src.region,
    publishedAt: published ? published.toISOString() : null,
    summary,
    topics,
    image,
  };
}

async function fetchSource(src) {
  const xml = await fetchText(src.url);
  const feed = await parser.parseString(xml);
  const raw = (feed.items || []).slice(0, MAX_PER_SOURCE);
  return raw.map((it) => normalizeItem(it, src)).filter(Boolean);
}

/* ───────────────────────── 聚合 ───────────────────────── */

function beijingDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

function highlightScore(it) {
  const t = (it.title + ' ' + it.summary).toLowerCase();
  const hot = /重磅|突发|首个|首款|突破|发布|推出|官宣|融资|收购|上市|开源|刷新|里程碑|launch|unveil|announce|breakthrough|first|raises|acquire|exclusive|reveal/i;
  let s = 0;
  if (hot.test(t)) s += 3;
  // 新闻价值：硬科技主题优先
  const main = it.topics[0];
  if (main === 'AI' || main === '芯片' || main === '航天探索' || main === '科学前沿') s += 3;
  else if (main && main !== '综合') s += 1.5;
  if (it.summary) s += 1.5;
  if (it.image) s += 0.5;
  if (it.publishedAt) {
    const ageH = (Date.now() - new Date(it.publishedAt).getTime()) / 3600000;
    s += Math.max(0, 2.5 - ageH / 10);
  }
  return s;
}

function pickHighlights(items, n = 5) {
  const scored = items
    .map((it) => ({ it, s: highlightScore(it) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.it);
  const picked = [];
  const usedSources = new Set();
  for (const it of scored) {
    if (picked.length >= n) break;
    if (usedSources.has(it.sourceId)) continue;
    picked.push(it);
    usedSources.add(it.sourceId);
  }
  for (const it of scored) {
    if (picked.length >= n) break;
    if (!picked.includes(it)) picked.push(it);
  }
  return picked.map((it) => it.id);
}

async function fetchAll() {
  const fetchedAt = new Date();
  const cutoff = fetchedAt.getTime() - WINDOW_HOURS * 3600 * 1000;

  const results = await Promise.allSettled(SOURCES.map((src) => fetchSource(src)));

  const sourceStatus = [];
  const all = [];

  results.forEach((r, i) => {
    const src = SOURCES[i];
    if (r.status === 'fulfilled') {
      // 过滤过期新闻（无日期的保留）
      const recent = r.value.filter((it) => {
        if (!it.publishedAt) return true;
        return new Date(it.publishedAt).getTime() >= cutoff;
      });
      sourceStatus.push({ id: src.id, name: src.name, region: src.region, site: src.site, ok: true, count: recent.length, fetched: r.value.length });
      all.push(...recent);
    } else {
      const msg = (r.reason && r.reason.message) || '抓取失败';
      sourceStatus.push({ id: src.id, name: src.name, region: src.region, site: src.site, ok: false, count: 0, fetched: 0, error: msg });
      console.warn(`[warn] ${src.name}: ${msg}`);
    }
  });

  // 去重（按标题规范化）
  const seen = new Set();
  const unique = [];
  for (const it of all) {
    const key = normalizeTitle(it.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(it);
  }

  // 排序：有时间在前，按时间倒序
  unique.sort((a, b) => {
    const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return tb - ta;
  });

  // 主题统计
  const topicCounts = {};
  for (const it of unique) {
    for (const t of it.topics) topicCounts[t] = (topicCounts[t] || 0) + 1;
  }

  const stats = {
    total: unique.length,
    cn: unique.filter((x) => x.region === 'cn').length,
    intl: unique.filter((x) => x.region === 'intl').length,
    sourceCount: SOURCES.length,
    sourceOk: sourceStatus.filter((s) => s.ok && s.count > 0).length,
    topicCounts,
  };

  const payload = {
    generatedAt: fetchedAt.toISOString(),
    date: beijingDate(fetchedAt),
    windowHours: WINDOW_HOURS,
    stats,
    sources: sourceStatus,
    highlights: pickHighlights(unique, 5),
    items: unique,
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(NEWS_FILE, JSON.stringify(payload, null, 2), 'utf8');

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  fs.writeFileSync(DATA_JS_FILE, 'window.__NEWS__ = ' + JSON.stringify(payload) + ';\n', 'utf8');

  return payload;
}

module.exports = { fetchAll };

if (require.main === module) {
  const t0 = Date.now();
  fetchAll()
    .then((p) => {
      console.log(`[ok] ${p.date} 共收录 ${p.stats.total} 条（国内 ${p.stats.cn} / 国外 ${p.stats.intl}），来源 ${p.stats.sourceOk}/${p.stats.sourceCount} 可用，用时 ${Date.now() - t0}ms`);
      for (const s of p.sources) {
        console.log(`  ${s.ok && s.count > 0 ? '✓' : '✗'} ${s.name.padEnd(12)} ${s.ok ? s.count + ' 条' : (s.error || '失败')}`);
      }
    })
    .catch((err) => {
      console.error('[fatal]', err);
      process.exit(1);
    });
}
