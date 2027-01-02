// 科技简报 / 财经简报 · 本地服务
// 启动: node server.js  →  http://localhost:3737
// 栏目:
//   /          科技简报（GET /api/news、POST /api/refresh、GET /data/news.json）
//   /finance/  财经简报（GET /api/finance、POST /api/refresh?brief=finance、GET /data/finance.json）

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fetchBrief, BRIEFS } = require('./fetcher');

const PORT = Number(process.env.PORT) || 3737;
const HOST = process.env.HOST || '0.0.0.0';   // 默认允许局域网访问；仅本机用 HOST=127.0.0.1
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const STALE_MS = 30 * 60 * 1000;

// 栏目 → 本地数据文件 / 接口 / 公共数据路径 / 页面
const BRIEF_ROUTES = {
  tech: {
    label: '科技简报',
    dataFile: path.join(ROOT, 'data', 'news.json'),
    api: '/api/news',
    dataPath: '/data/news.json',
    page: '/',
  },
  finance: {
    label: '财经简报',
    dataFile: path.join(ROOT, 'data', 'finance.json'),
    api: '/api/finance',
    dataPath: '/data/finance.json',
    page: '/finance/',
  },
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

// 每个栏目独立的“单飞”刷新锁：并发调用共享同一个 Promise
const refreshing = new Map();

function refresh(briefId = 'tech') {
  if (!refreshing.has(briefId)) {
    const p = fetchBrief(BRIEFS[briefId]).finally(() => refreshing.delete(briefId));
    refreshing.set(briefId, p);
  }
  return refreshing.get(briefId);
}

function readNews(briefId = 'tech') {
  try {
    return JSON.parse(fs.readFileSync(BRIEF_ROUTES[briefId].dataFile, 'utf8'));
  } catch {
    return null;
  }
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendNotFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

function sendFile(res, filePath) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return sendNotFound(res);
    const ext = path.extname(filePath).toLowerCase();
    const noStore = filePath.endsWith('data.js') || filePath.endsWith('index.html');
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': noStore ? 'no-store' : 'public, max-age=300',
      'Content-Length': stat.size,
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveStatic(req, res, pathname, search) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  // 防路径穿越：目标必须严格位于 public/ 之内
  if (filePath !== PUBLIC_DIR && !filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err) return sendNotFound(res);
    if (stat.isDirectory()) {
      // 目录：无尾斜杠先 301 规范化；有尾斜杠则返回目录下的 index.html
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { Location: encodeURI(pathname) + '/' + (search || '') });
        return res.end();
      }
      return sendFile(res, path.join(filePath, 'index.html'));
    }
    return sendFile(res, filePath);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }

  // 读取某栏目的当前简报（读盘上的最新数据；无数据时现场抓一次）
  const apiEntry = Object.entries(BRIEF_ROUTES).find(([, r]) => r.api === pathname);
  if (apiEntry && req.method === 'GET') {
    const [briefId] = apiEntry;
    let data = readNews(briefId);
    if (!data) {
      try {
        data = await refresh(briefId);
      } catch (e) {
        return sendJson(res, 502, { error: '抓取失败: ' + e.message });
      }
    }
    return sendJson(res, 200, data);
  }

  // 手动刷新：默认科技栏目，POST /api/refresh?brief=finance 刷新财经栏目
  if (pathname === '/api/refresh' && req.method === 'POST') {
    const briefId = url.searchParams.get('brief') || 'tech';
    if (!BRIEF_ROUTES[briefId]) {
      return sendJson(res, 400, { error: '未知栏目: ' + briefId });
    }
    try {
      const data = await refresh(briefId);
      return sendJson(res, 200, data);
    } catch (e) {
      return sendJson(res, 500, { error: '刷新失败: ' + e.message });
    }
  }

  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, port: PORT, briefs: Object.keys(BRIEF_ROUTES) });
  }

  // 公共数据文件（路径与 GitHub Pages 上的 /data/*.json 保持一致）
  const dataEntry = Object.entries(BRIEF_ROUTES).find(([, r]) => r.dataPath === pathname);
  if (dataEntry && req.method === 'GET') {
    const [briefId] = dataEntry;
    const data = readNews(briefId);
    if (!data) {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: '暂无数据，请先执行 npm run fetch' }));
    }
    return sendJson(res, 200, data);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end();
  }

  serveStatic(req, res, pathname, url.search);
});

server.listen(PORT, HOST, () => {
  console.log(`科技简报 / 财经简报 已启动: http://localhost:${PORT}`);
  console.log(`  科技简报: http://localhost:${PORT}/`);
  console.log(`  财经简报: http://localhost:${PORT}/finance/`);
  if (HOST === '0.0.0.0' || HOST === '::') {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const a of addrs || []) {
        if (a.family === 'IPv4' && !a.internal) {
          console.log(`  局域网访问: http://${a.address}:${PORT}/`);
        }
      }
    }
  }

  // 启动时：每个栏目数据不存在或超过 30 分钟，后台静默刷新
  for (const [briefId, r] of Object.entries(BRIEF_ROUTES)) {
    const d = readNews(briefId);
    const stale = !d || Date.now() - new Date(d.generatedAt).getTime() > STALE_MS;
    if (stale) {
      refresh(briefId)
        .then((p) => console.log(`[auto] ${r.label} 已更新 ${p.date}，共 ${p.stats.total} 条`))
        .catch((e) => console.warn(`[auto] ${r.label} 刷新失败:`, e.message));
    }
  }

  // 每 30 分钟检查一次两个栏目数据的新鲜度
  setInterval(() => {
    for (const [briefId, r] of Object.entries(BRIEF_ROUTES)) {
      const cur = readNews(briefId);
      if (!cur || Date.now() - new Date(cur.generatedAt).getTime() > STALE_MS) {
        refresh(briefId).catch((e) => console.warn(`[auto] ${r.label} 刷新失败:`, e.message));
      }
    }
  }, STALE_MS).unref();
});
