# 每日简报 · 科技简报 & 财经简报

每天汇总国内外主流媒体最新报道的网页应用，包含两个栏目：

- **科技简报**：抓取 11 个科技媒体的 RSS，自动归入 AI、芯片、消费电子、汽车出行、航天探索等主题，一页读完今日科技。
- **财经简报**：抓取 9 个财经媒体的 RSS，自动归入宏观政策、市场行情、公司财报、金融行业等主题，并在页首附带一份指数与大宗商品行情快照（延迟行情，仅供参考）。

> 源码怎么读？见 **[docs/源码说明.md](docs/源码说明.md)**：架构与数据流、数据契约、逐模块函数说明、扩展指南、排障手册。

## 在线访问

| 栏目 | 页面 | 每日数据（JSON） |
| --- | --- | --- |
| 科技简报 | <https://alix2214.github.io/tech-daily-brief/> | <https://alix2214.github.io/tech-daily-brief/data/news.json> |
| 财经简报 | <https://alix2214.github.io/tech-daily-brief/finance/> | <https://alix2214.github.io/tech-daily-brief/data/finance.json> |
| GitHub 仓库 | <https://github.com/alix2214/tech-daily-brief> | |

每天自动抓取 → 提交 `data/*.json` 与 `public/**/data.js` → 推送触发 GitHub Actions 发布到 GitHub Pages，公共站点与 JSON 数据随之更新。

## 功能

两个栏目共用同一套页面逻辑与样式，各自有独立的配置与数据：

- **今日要闻**：从当天报道中精选 5 条（多来源轮转；科技优先 AI、芯片、航天、科学等硬科技，财经优先宏观政策、市场行情、公司财报、国际贸易，并排除早报/周报等汇总类）
- **报头统计**：今日收录条数、国内/国外条数、可用来源数、期号与更新时间
- **筛选与搜索**：地区切换（全部 / 国内 / 国外）、主题标签、关键词搜索
- **列表**：按时间倒序，卡片含来源、时间、摘要、主题标签与缩略图，每次「加载更多」+24 条
- **侧栏**：主题分布条形图、各来源抓取状态
- **刷新**：本地模式立即抓取最新新闻；公共站点重新载入最新快照
- **行情条（仅财经）**：上证、深证、创业板、恒生、道指、纳指、标普、COMEX 黄金、WTI 原油，红涨绿跌
- **栏目切换**：顶栏「科技 / 财经」一键切换，独立的强调色（科技红 / 财经墨蓝）
- **深浅色主题**、手机/桌面自适应
- 无前端框架，原生 HTML / CSS / JS

## 本地运行

需要 Node.js 18+（开发环境 Node 22）。

```bash
npm install
npm start          # 打开 http://localhost:3737 （科技）；财经在 http://localhost:3737/finance/
```

Windows 下也可以直接双击 `start.bat`。

```bash
npm run fetch          # 只抓取一次（科技 + 财经），更新 data/*.json 和 public/**/data.js
npm run fetch:tech     # 只抓科技
npm run fetch:finance  # 只抓财经（含行情快照）
npm run publish:data   # 抓取两个栏目 → 提交数据 → 推送 GitHub（触发 Pages 自动发布）
```

其他用法：

- 仅本机访问：`HOST=127.0.0.1 npm start`（默认监听 `0.0.0.0`，同一局域网设备可通过本机 IP 访问）
- 修改端口：`PORT=4000 npm start`
- 本地服务提供的接口：
  - 页面：`/`（科技）、`/finance/`（财经）
  - 数据：`/api/news`、`/data/news.json`、`/api/finance`、`/data/finance.json`
  - 刷新：`POST /api/refresh`（科技）、`POST /api/refresh?brief=finance`（财经）
  - 健康检查：`/api/health`
- 直接打开 `public/index.html` 或 `public/finance/index.html` 也可查看最近一次抓取的数据（离线快照）

## 数据来源

### 科技简报

| 地区 | 来源 |
| --- | --- |
| 国内 | IT之家、爱范儿、钛媒体、雷锋网、量子位、少数派、Solidot |
| 国外 | TechCrunch、The Verge、Ars Technica、Wired |

### 财经简报

| 地区 | 来源 |
| --- | --- |
| 国内 | 华尔街见闻、东方财富、FT 中文网 |
| 国外 | CNBC、MarketWatch、Bloomberg、Financial Times（Companies）、BBC Business、The Economist（Finance & Economics） |

行情快照来自腾讯行情公开接口（`qt.gtimg.cn`），为延迟数据，仅供参考，不构成投资建议。

每个栏目的新闻源配置在 [`briefs/tech.js`](briefs/tech.js) 与 [`briefs/finance.js`](briefs/finance.js)，按格式增加一行即可扩展。

## 目录结构

```
docs/源码说明.md        详细源码说明（架构、数据契约、逐模块解析、扩展与排障）
briefs/
  tech.js               科技简报栏目配置（来源、主题规则、配色、要闻评分）
  finance.js            财经简报栏目配置（含行情快照标的清单）
fetcher.js              通用抓取引擎：解析、分类、去重、要闻、写数据（可单独运行）
markets.js              行情快照抓取与解析（腾讯行情，GBK 解码）
sources.js              兼容旧入口（导出科技栏目的新闻源）
server.js               本地服务：静态文件 + 两个栏目的 API 与数据路由
publish.js              抓取两个栏目后提交并推送数据，触发 Pages 重新发布
public/
  index.html            科技简报页面
  styles.css            样式（两栏目共用；主题色、深浅色、响应式、行情条）
  app.js                前端逻辑（配置驱动：渲染、筛选、搜索、刷新、行情条）
  data.js               科技数据快照（抓取时生成，同时用于 Pages 静态站点）
  finance/
    index.html          财经简报页面
    data.js             财经数据快照（抓取时生成）
data/
  news.json             科技简报聚合数据（每日提交，Pages 上可公共访问）
  finance.json          财经简报聚合数据（含 markets 行情快照）
.github/workflows/
  pages.yml             构建并发布 GitHub Pages（public + data/*.json）
```

## 工作原理

- 抓取最近 72 小时内的报道，按标题去重后按时间倒序排列
- 依据栏目配置里的关键词规则自动打主题标签（`briefs/tech.js` 的 `topicRules`、`briefs/finance.js` 的 `topicRules`）
- 财经栏目额外抓取一次行情快照写入 `markets` 字段；科技栏目不抓行情
- 数据每 30 分钟检查一次，过期则后台自动刷新（两个栏目各自判断）
- 手动刷新通过 `POST /api/refresh`（可用 `?brief=finance` 指定栏目）触发
- 公共站点由 GitHub Pages 托管：每次 `data/`、`public/` 或 `briefs/` 等有推送，Actions 自动发布

## 说明

- 内容版权归原媒体所有，本应用只展示 RSS 中的标题与摘要，点击标题跳转原文
- 部分媒体（如 36氪、虎嗅、财新、第一财经等）的反爬策略或 RSS 停更导致不可用，未纳入
- 行情为延迟快照，仅供参考，不构成任何投资建议
- `data/` 与 `public/**/data.js` 每日随抓取更新并提交到仓库，请勿在 `.gitignore` 中重新排除，否则 Pages 站点与公共数据接口将无法更新
