// 科技简报 / 财经简报 · 通用抓取与聚合引擎
// 用法: node fetcher.js [tech|finance|all]   （默认 all；npm run fetch 等价）
// 栏目配置: briefs/*.js（源、主题规则、评分、产出路径）
// 产出: 各栏目 dataFile（JSON）+ snapshotFile（window.__NEWS__ 快照）

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Parser = require('rss-parser');
const { fetchMarkets } = require('./markets');

const ROOT = __dirname;
const BRIEFS = {
  tech: require('./briefs/tech'),
  finance: require('./briefs/finance'),
};

const FETCH_TIMEOUT = 15000;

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

function classify(text, profile) {
  const hits = [];
  for (const [topic, patterns] of profile.topicRules) {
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

function extractImage(item, profile) {
  const url = extractImageRaw(item);
  if (!url) return '';
  try {
    const host = new URL(url).hostname;
    const blocklist = profile.imageBlocklist || [];
    if (blocklist.some((h) => host === h || host.endsWith('.' + h))) return '';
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

function normalizeItem(item, src, profile) {
  const title = cleanText(item.title || '');
  if (!title) return null;

  const link = String(item.link || item.guid || '').trim();
  if (!link) return null;

  const rawContent = item.contentSnippet || item.summary || item.content || item.contentEncoded || '';
  let summary = cleanText(rawContent);
  // 有些源的摘要就是标题本身，去掉
  if (normalizeTitle(summary) === normalizeTitle(title)) summary = '';
  summary = truncate(summary, profile.summaryMax || 170);

  const published = pickDate(item);
  const topics = classify(title + ' ' + summary, profile);
  const image = extractImage(item, profile);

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

async function fetchSource(src, profile) {
  const xml = await fetchText(src.url);
  const feed = await parser.parseString(xml);
  const raw = (feed.items || []).slice(0, profile.maxPerSource || 30);
  return raw.map((it) => normalizeItem(it, src, profile)).filter(Boolean);
}

/* ───────────────────────── 聚合 ───────────────────────── */

function beijingDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(d);
}

function highlightScore(it, profile) {
  const sc = profile.scoring || {};
  const t = (it.title + ' ' + it.summary).toLowerCase();
  let s = 0;
  if (sc.hot && sc.hot.test(t)) s += sc.hotBonus != null ? sc.hotBonus : 3;
  // 新闻价值：主主题属于该栏目的重点主题时优先
  const main = it.topics[0];
  const primary = sc.primaryTopics || [];
  if (primary.includes(main)) s += sc.primaryBonus != null ? sc.primaryBonus : 3;
  else if (main && main !== '综合') s += sc.secondaryBonus != null ? sc.secondaryBonus : 1.5;
  if (it.summary) s += sc.summaryBonus != null ? sc.summaryBonus : 1.5;
  if (it.image) s += sc.imageBonus != null ? sc.imageBonus : 0.5;
  if (it.publishedAt) {
    const ageH = (Date.now() - new Date(it.publishedAt).getTime()) / 3600000;
    const base = sc.recencyBase != null ? sc.recencyBase : 2.5;
    const decay = sc.recencyDecayHours != null ? sc.recencyDecayHours : 10;
    s += Math.max(0, base - ageH / decay);
  }
  return s;
}

function pickHighlights(items, profile) {
  const n = profile.highlightCount || 5;
  const exclude = profile.scoring && profile.scoring.excludeFromHighlights;
  const scored = items
    .map((it) => ({ it, s: highlightScore(it, profile) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.it);
  const eligible = exclude ? scored.filter((it) => !exclude.test(it.title)) : scored;

  const picked = [];
  const usedSources = new Set();
  const pickRound = (pool) => {
    for (const it of pool) {
      if (picked.length >= n) break;
      if (picked.includes(it)) continue;
      if (usedSources.has(it.sourceId)) continue;
      picked.push(it);
      usedSources.add(it.sourceId);
    }
  };
  const fill = (pool) => {
    for (const it of pool) {
      if (picked.length >= n) break;
      if (!picked.includes(it)) picked.push(it);
    }
  };

  pickRound(eligible);              // 第一轮：每个来源最多 1 条
  fill(eligible);                   // 第二轮：来源不够时从高分补齐
  if (picked.length < n) fill(scored); // 兜底：可选池不足时不再排除
  return picked.slice(0, n).map((it) => it.id);
}

async function fetchBrief(profile) {
  const fetchedAt = new Date();
  const windowHours = profile.windowHours || 72;
  const cutoff = fetchedAt.getTime() - windowHours * 3600 * 1000;

  const results = await Promise.allSettled(profile.sources.map((src) => fetchSource(src, profile)));

  const sourceStatus = [];
  const all = [];

  results.forEach((r, i) => {
    const src = profile.sources[i];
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
      console.warn(`[warn] ${profile.id}/${src.name}: ${msg}`);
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
    sourceCount: profile.sources.length,
    sourceOk: sourceStatus.filter((s) => s.ok && s.count > 0).length,
    topicCounts,
  };

  const payload = {
    generatedAt: fetchedAt.toISOString(),
    date: beijingDate(fetchedAt),
    windowHours,
    stats,
    sources: sourceStatus,
    highlights: pickHighlights(unique, profile),
    items: unique,
  };

  // 可选：行情快照（失败只告警，不影响新闻数据）
  if (profile.markets) {
    try {
      const m = await fetchMarkets(profile.markets);
      if (m) payload.markets = m;
    } catch (e) {
      console.warn(`[warn] ${profile.id}/行情快照失败: ${(e && e.message) || e}`);
    }
  }

  const dataFile = path.join(ROOT, profile.dataFile);
  const snapshotFile = path.join(ROOT, profile.snapshotFile);
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.mkdirSync(path.dirname(snapshotFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.writeFileSync(snapshotFile, `${profile.snapshotVar || 'window.__NEWS__'} = ${JSON.stringify(payload)};\n`, 'utf8');

  return payload;
}

// 抓取全部栏目（并行），返回 { tech: payload, finance: payload }
async function fetchAllBriefs() {
  const ids = Object.keys(BRIEFS);
  const payloads = await Promise.all(ids.map((id) => fetchBrief(BRIEFS[id])));
  const out = {};
  ids.forEach((id, i) => { out[id] = payloads[i]; });
  return out;
}

// 兼容旧调用：只抓科技栏目
function fetchAll() {
  return fetchBrief(BRIEFS.tech);
}

module.exports = { fetchBrief, fetchAllBriefs, fetchAll, BRIEFS };

/* ───────────────────────── CLI ───────────────────────── */

function printBrief(id, p) {
  console.log(`[${id}] ${p.date} 共收录 ${p.stats.total} 条（国内 ${p.stats.cn} / 国外 ${p.stats.intl}），来源 ${p.stats.sourceOk}/${p.stats.sourceCount} 可用`);
  for (const s of p.sources) {
    console.log(`  ${s.ok && s.count > 0 ? '✓' : '✗'} ${s.name.padEnd(12)} ${s.ok ? s.count + ' 条' : (s.error || '失败')}`);
  }
  if (p.markets) {
    console.log(`  行情快照 ${p.markets.items.length} 项（${p.markets.source}）：` + p.markets.items.map((x) => `${x.name} ${x.price} (${x.changePct > 0 ? '+' : ''}${x.changePct}%)`).join('  '));
  }
  const tc = Object.entries(p.stats.topicCounts).map(([k, v]) => `${k} ${v}`).join(' / ');
  console.log(`  主题分布：${tc}`);
}

if (require.main === module) {
  const arg = (process.argv[2] || 'all').toLowerCase();
  const ids = arg === 'all' ? Object.keys(BRIEFS) : [arg];
  if (!ids.every((id) => BRIEFS[id])) {
    console.error(`未知栏目: ${arg}（可选: ${Object.keys(BRIEFS).join(' / ')} / all）`);
    process.exit(1);
  }
  const t0 = Date.now();
  Promise.all(ids.map((id) => fetchBrief(BRIEFS[id]).then((p) => [id, p])))
    .then((pairs) => {
      for (const [id, p] of pairs) printBrief(id, p);
      console.log(`[ok] 用时 ${Date.now() - t0}ms`);
    })
    .catch((err) => {
      console.error('[fatal]', err);
      process.exit(1);
    });
}
