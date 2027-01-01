# 科技简报 · Tech Daily Brief

每天汇总国内外主流科技媒体最新报道的网页应用：抓取 11 个科技媒体的 RSS，自动归入 AI、芯片、消费电子、汽车出行、航天探索等主题，一页读完今日科技。

> 源码怎么读？见 **[docs/源码说明.md](docs/源码说明.md)**：架构与数据流、数据契约、逐模块函数说明、扩展指南、排障手册。

## 在线访问

| 用途 | 地址 |
| --- | --- |
| 每日简报（公共站点） | <https://alix2214.github.io/tech-daily-brief/> |
| 每日数据（JSON 接口） | <https://alix2214.github.io/tech-daily-brief/data/news.json> |
| GitHub 仓库 | <https://github.com/alix2214/tech-daily-brief> |

每天自动抓取 → 提交 `data/news.json` 与 `public/data.js` → 推送触发 GitHub Actions 发布到 GitHub Pages，公共站点与 JSON 数据随之更新。

## 功能

- **今日要闻**：从当天报道中精选 5 条（多来源轮转，优先 AI、芯片、航天、科学等硬科技）
- **报头统计**：今日收录条数、国内/国外条数、可用来源数、期号与更新时间
- **筛选与搜索**：地区切换（全部 / 国内 / 国外）、主题标签、关键词搜索
- **列表**：按时间倒序，卡片含来源、时间、摘要、主题标签与缩略图，每次「加载更多」+24 条
- **侧栏**：主题分布条形图、各来源抓取状态
- **刷新**：本地模式立即抓取最新新闻；公共站点重新载入最新快照
- **深浅色主题**、手机/桌面自适应
- 无前端框架，原生 HTML / CSS / JS

## 本地运行

需要 Node.js 18+（开发环境 Node 22）。

```bash
npm install
npm start          # 打开 http://localhost:3737
```

Windows 下也可以直接双击 `start.bat`。

```bash
npm run fetch         # 只抓取一次，更新 data/news.json 和 public/data.js
npm run publish:data  # 抓取 → 提交数据 → 推送 GitHub（触发 Pages 自动发布）
```

其他用法：

- 仅本机访问：`HOST=127.0.0.1 npm start`（默认监听 `0.0.0.0`，同一局域网设备可通过本机 IP 访问）
- 修改端口：`PORT=4000 npm start`
- 本地服务同样提供 `http://localhost:3737/data/news.json` 公共数据接口
- 直接打开 `public/index.html` 也可查看最近一次抓取的数据（离线快照）

## 数据来源

| 地区 | 来源 |
| --- | --- |
| 国内 | IT之家、爱范儿、钛媒体、雷锋网、量子位、少数派、Solidot |
| 国外 | TechCrunch、The Verge、Ars Technica、Wired |

新闻源配置在 [`sources.js`](sources.js)，按格式增加一行即可扩展。

## 目录结构

```
docs/源码说明.md   详细源码说明（架构、数据契约、逐模块解析、扩展与排障）
server.js          本地服务：静态文件 + /api/news + /api/refresh + /data/news.json
fetcher.js         抓取、解析、分类、去重、生成数据（可单独运行）
sources.js         新闻源列表
publish.js         抓取后提交并推送数据，触发 Pages 重新发布
public/
  index.html       页面结构
  styles.css       样式（浅色 / 深色主题、响应式）
  app.js           前端逻辑（渲染、筛选、搜索、刷新）
  data.js          抓取时生成的离线数据快照（同时用于 Pages 静态站点）
data/
  news.json        聚合后的新闻数据（每日提交，Pages 上可公共访问）
.github/workflows/
  pages.yml        构建并发布 GitHub Pages（public + data/news.json）
```

## 工作原理

- 抓取最近 72 小时内的报道，按标题去重后按时间倒序排列
- 依据关键词规则自动打主题标签（规则见 `fetcher.js` 的 `TOPIC_RULES`）
- 数据每 30 分钟检查一次，过期则后台自动刷新
- 手动刷新通过 `POST /api/refresh` 触发
- 公共站点由 GitHub Pages 托管：每次 `data/` 或 `public/` 有推送，Actions 自动发布

## 说明

- 内容版权归原媒体所有，本应用只展示 RSS 中的标题与摘要，点击标题跳转原文
- 部分媒体（如 36氪、虎嗅）的反爬策略导致 RSS 不可用，未纳入
- `data/` 与 `public/data.js` 每日随抓取更新并提交到仓库，请勿在 `.gitignore` 中重新排除，否则 Pages 站点与公共数据接口将无法更新
