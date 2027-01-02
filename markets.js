// 行情快照 · 腾讯行情接口（qt.gtimg.cn，免 key，一次请求返回全部标的，GBK 编码）
// 只负责取数与解析；失败时抛错，由引擎捕获后降级（不写 markets 字段）。

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

function decodeGbk(buf) {
  try {
    return new TextDecoder('gbk', { fatal: false }).decode(buf);
  } catch {
    return buf.toString('utf8');
  }
}

function round2(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round(v * 100) / 100;
}

// 指数/股票：`v_sh000001="1~上证指数~000001~3610.97~3583.57~...~时间~涨跌~涨跌幅~..."`（~ 分隔）
function parseIndex(raw) {
  const f = String(raw).split('~');
  if (f.length < 33) return null;
  const price = Number(f[3]);
  const change = Number(f[31]);
  const pct = Number(f[32]);
  if (!Number.isFinite(price)) return null;
  return { price, change: round2(change), pct: round2(pct), time: normalizeTime(f[30]) };
}

// 外盘期货/现货：`v_hf_GC="3590.27,1.60,3589.00,...,05:59:58,3533.60,...,2027-01-01,纽约黄金"`（逗号分隔）
// 字段: 0 现价 1 涨跌幅% 6 时间 7 昨收 12 日期 13 名称
function parseHf(raw) {
  const f = String(raw).split(',');
  if (f.length < 13) return null;
  const price = Number(f[0]);
  const pct = Number(f[1]);
  const prev = Number(f[7]);
  if (!Number.isFinite(price)) return null;
  const change = Number.isFinite(prev) ? round2(price - prev) : 0;
  return { price, change, pct: round2(pct), time: normalizeTime(`${f[12]} ${String(f[6] || '').slice(0, 5)}`) };
}

// 时间格式多样：20261231161427 / 2026/12/31 18:31:29 / 2026-12-31 16:30:41 → 统一为 YYYY-MM-DD HH:mm
function normalizeTime(s) {
  const t = String(s || '').trim();
  let m = t.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
  m = t.match(/^(\d{4})[/-](\d{2})[/-](\d{2})[ T](\d{2}):(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
  return t;
}

async function fetchMarkets(spec) {
  if (!spec || !Array.isArray(spec.items) || !spec.items.length) return null;

  const url = 'https://qt.gtimg.cn/q=' + spec.items.map((it) => it.code).join(',');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), spec.timeoutMs || 8000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Referer: 'https://gu.qq.com/' },
    });
    if (!res.ok) throw new Error('行情接口 HTTP ' + res.status);
    const text = decodeGbk(Buffer.from(await res.arrayBuffer()));

    // 解析 `v_xxx="...";` 形式的多行响应（行情名称一律用配置里的短名，避免 GBK 名称编码差异）
    const found = new Map();
    const re = /v_([A-Za-z0-9_]+)="([^"]*)"/g;
    let m;
    while ((m = re.exec(text))) found.set(m[1], m[2]);

    const items = [];
    for (const it of spec.items) {
      const raw = found.get(it.code);
      if (raw == null) continue;
      const p = it.code.startsWith('hf_') ? parseHf(raw) : parseIndex(raw);
      if (!p) continue;
      items.push({
        code: it.code,
        name: it.name,
        price: p.price,
        change: p.change,
        changePct: p.pct,
        time: p.time,
      });
    }
    if (!items.length) throw new Error('行情返回为空');

    return {
      source: spec.source || '腾讯行情',
      note: spec.note || '',
      fetchedAt: new Date().toISOString(),
      items,
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { fetchMarkets, parseIndex, parseHf };
