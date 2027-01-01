// 科技简报 · 本地服务
// 启动: node server.js  →  http://localhost:3737

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fetchAll } = require('./fetcher');

const PORT = Number(process.env.PORT) || 3737;
const HOST = process.env.HOST || '0.0.0.0';   // 默认允许局域网访问；仅本机用 HOST=127.0.0.1
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const NEWS_FILE = path.join(ROOT, 'data', 'news.json');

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

let refreshing = null;

function refresh() {
  if (!refreshing) {
    refreshing = fetchAll().finally(() => { refreshing = null; });
  }
  return refreshing;
}

function readNews() {
  try {
    return JSON.parse(fs.readFileSync(NEWS_FILE, 'utf8'));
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

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }

  // 获取当前简报（读取缓存；无数据时现场抓一次）
  if (pathname === '/api/news' && req.method === 'GET') {
    let data = readNews();
    if (!data) {
      try {
        data = await refresh();
      } catch (e) {
        return sendJson(res, 502, { error: '抓取失败: ' + e.message });
      }
    }
    return sendJson(res, 200, data);
  }

  // 手动刷新
  if (pathname === '/api/refresh' && req.method === 'POST') {
    try {
      const data = await refresh();
      return sendJson(res, 200, data);
    } catch (e) {
      return sendJson(res, 500, { error: '刷新失败: ' + e.message });
    }
  }

  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, port: PORT });
  }

  // 公共数据文件（与 GitHub Pages 上的 /data/news.json 路径保持一致）
  if (pathname === '/data/news.json') {
    const data = readNews();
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

  serveStatic(req, res, pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`科技简报已启动: http://localhost:${PORT}`);
  if (HOST === '0.0.0.0' || HOST === '::') {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const a of addrs || []) {
        if (a.family === 'IPv4' && !a.internal) {
          console.log(`  局域网访问: http://${a.address}:${PORT}`);
        }
      }
    }
  }

  // 启动时若数据超过 30 分钟，后台静默刷新
  const d = readNews();
  const stale = !d || Date.now() - new Date(d.generatedAt).getTime() > 30 * 60 * 1000;
  if (stale) {
    refresh()
      .then((p) => console.log(`[auto] 已更新 ${p.date}，共 ${p.stats.total} 条`))
      .catch((e) => console.warn('[auto] 刷新失败:', e.message));
  }

  // 每 30 分钟检查一次数据新鲜度
  setInterval(() => {
    const cur = readNews();
    if (!cur || Date.now() - new Date(cur.generatedAt).getTime() > 30 * 60 * 1000) {
      refresh().catch((e) => console.warn('[auto] 刷新失败:', e.message));
    }
  }, 30 * 60 * 1000).unref();
});
