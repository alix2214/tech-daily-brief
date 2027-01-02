// 抓取最新简报（科技 + 财经）→ 提交数据 → 推送到 GitHub（触发 GitHub Pages 自动发布站点与公共数据）
// 用法: npm run publish:data

const { execFileSync } = require('child_process');
const { fetchAllBriefs } = require('./fetcher');

const ROOT = __dirname;
const DATA_FILES = [
  'data/news.json',
  'data/finance.json',
  'public/data.js',
  'public/finance/data.js',
];

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  }).trim();
}

function sleep(ms) {
  // 同步等待（Atomics.wait），避免引入额外依赖
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function briefLine(label, p) {
  if (!p) return `${label} 抓取失败`;
  const markets = p.markets ? `，行情 ${p.markets.items.length} 项` : '';
  return (
    `${label}：${p.date} · ${p.stats.total} 条（国内 ${p.stats.cn} / 国外 ${p.stats.intl}，来源 ${p.stats.sourceOk}/${p.stats.sourceCount}${markets}）`
  );
}

(async () => {
  const briefs = await fetchAllBriefs();
  const payloads = Object.values(briefs).filter(Boolean);
  const date = (briefs.tech && briefs.tech.date) || (payloads[0] && payloads[0].date) || '';

  console.log('[publish] 抓取完成');
  console.log('  ' + briefLine('科技', briefs.tech));
  console.log('  ' + briefLine('财经', briefs.finance));

  const status = git(['status', '--porcelain', '--', ...DATA_FILES]);
  if (!status) {
    console.log('[publish] 数据无变化，跳过提交与推送');
    return;
  }

  git(['add', '--', ...DATA_FILES]);
  const parts = Object.entries(briefs)
    .filter(([, p]) => p)
    .map(([id, p]) => `${id === 'tech' ? '科技' : id === 'finance' ? '财经' : id} ${p.stats.total} 条`);
  const msg = `chore: 更新 ${date} 简报数据（${parts.join(' / ')}）`;
  git(['commit', '-m', msg]);
  console.log(`[publish] 已提交：${msg}`);

  let lastErr = null;
  for (let i = 1; i <= 3; i++) {
    try {
      git(['push', 'origin', 'HEAD:main']);
      lastErr = null;
      console.log('[publish] 已推送到 origin/main，GitHub Pages 将自动发布最新数据');
      break;
    } catch (e) {
      lastErr = e;
      const detail = String((e && (e.stderr || e.message)) || '')
        .trim()
        .split('\n')
        .slice(-2)
        .join(' | ');
      console.warn(`[publish] 第 ${i} 次推送失败：${detail}`);
      if (i < 3) sleep(5000);
    }
  }

  if (lastErr) {
    console.error('[publish] 推送失败：请检查 GitHub 凭据是否仍有效（git credential 中存储的令牌）');
    process.exitCode = 1;
  }
})().catch((e) => {
  console.error('[publish] 失败：' + (e && e.message ? e.message : e));
  process.exitCode = 1;
});
