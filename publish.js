// 抓取最新新闻 → 提交数据 → 推送到 GitHub（触发 GitHub Pages 自动发布公共站点与数据）
// 用法: npm run publish:data

const { execFileSync } = require('child_process');
const { fetchAll } = require('./fetcher');

const ROOT = __dirname;
const DATA_FILES = ['data/news.json', 'public/data.js'];

function git(args) {
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
  }).trim();
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

(async () => {
  const payload = await fetchAll();
  console.log(
    `[publish] 抓取完成：${payload.date} · 共 ${payload.stats.total} 条` +
      `（国内 ${payload.stats.cn} / 国外 ${payload.stats.intl}，来源 ${payload.stats.sourceOk}/${payload.stats.sourceCount}）`
  );

  const status = git(['status', '--porcelain', '--', ...DATA_FILES]);
  if (!status) {
    console.log('[publish] 数据无变化，跳过提交与推送');
    return;
  }

  git(['add', '--', ...DATA_FILES]);
  const msg = `chore: 更新 ${payload.date} 简报数据（${payload.stats.total} 条）`;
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
