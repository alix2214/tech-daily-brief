// 科技简报 · 栏目配置
// 引擎（fetcher.js）只认这里的字段；新增栏目照着复制一份即可。

module.exports = {
  id: 'tech',
  name: '科技简报',

  // 抓取范围
  windowHours: 72,        // 只保留最近 72 小时
  maxPerSource: 30,       // 每个源最多取多少条
  summaryMax: 170,        // 摘要截断长度
  highlightCount: 5,      // 今日要闻条数

  // 图片域名黑名单（当前网络下无法加载的 CDN，直接丢弃避免前端留白）
  imageBlocklist: ['cdn.arstechnica.net'],

  // 产出位置（相对项目根目录）
  dataFile: 'data/news.json',
  snapshotFile: 'public/data.js',
  snapshotVar: 'window.__NEWS__',

  // ── 新闻源 ──────────────────────────────────────────────
  // region: cn = 国内, intl = 国外
  sources: [
    { id: 'ithome',   name: 'IT之家',   url: 'https://www.ithome.com/rss/',            region: 'cn',   site: 'https://www.ithome.com' },
    { id: 'ifanr',    name: '爱范儿',   url: 'https://www.ifanr.com/feed',              region: 'cn',   site: 'https://www.ifanr.com' },
    { id: 'tmtpost',  name: '钛媒体',   url: 'https://www.tmtpost.com/rss.xml',         region: 'cn',   site: 'https://www.tmtpost.com' },
    { id: 'leiphone', name: '雷锋网',   url: 'https://www.leiphone.com/feed',           region: 'cn',   site: 'https://www.leiphone.com' },
    { id: 'qbitai',   name: '量子位',   url: 'https://www.qbitai.com/feed',             region: 'cn',   site: 'https://www.qbitai.com' },
    { id: 'sspai',    name: '少数派',   url: 'https://sspai.com/feed',                  region: 'cn',   site: 'https://sspai.com' },
    { id: 'solidot',  name: 'Solidot',  url: 'https://www.solidot.org/index.rss',       region: 'cn',   site: 'https://www.solidot.org' },
    { id: 'techcrunch',  name: 'TechCrunch',   url: 'https://techcrunch.com/feed/',                    region: 'intl', site: 'https://techcrunch.com' },
    { id: 'theverge',    name: 'The Verge',    url: 'https://www.theverge.com/rss/index.xml',          region: 'intl', site: 'https://www.theverge.com' },
    { id: 'arstechnica', name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', region: 'intl', site: 'https://arstechnica.com' },
    { id: 'wired',       name: 'Wired',        url: 'https://www.wired.com/feed/rss',                  region: 'intl', site: 'https://www.wired.com' },
  ],

  // ── 主题分类规则（顺序即优先级；最多命中 3 个，未命中归“综合”）──
  topicRules: [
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
  ],

  // 前端主题标签配色（[data-brief] 无关，由页面配置注入；此处作为唯一数据源）
  topicColors: {
    'AI': '#d4552f',
    '芯片': '#3b6ea5',
    '消费电子': '#b7791f',
    '汽车出行': '#2f8a68',
    '航天探索': '#6b5bb5',
    '科学前沿': '#248f8f',
    '互联网商业': '#b0537a',
    '软件开源': '#5f7d3c',
    '网络安全': '#9a4a38',
    '综合': '#928b7d',
  },

  // 今日要闻评分
  scoring: {
    hot: /重磅|突发|首个|首款|突破|发布|推出|官宣|融资|收购|上市|开源|刷新|里程碑|launch|unveil|announce|breakthrough|first|raises|acquire|exclusive|reveal/i,
    primaryTopics: ['AI', '芯片', '航天探索', '科学前沿'],   // 硬科技主主题 +3
    hotBonus: 3,
    primaryBonus: 3,
    secondaryBonus: 1.5,
    summaryBonus: 1.5,
    imageBonus: 0.5,
    recencyBase: 2.5,
    recencyDecayHours: 10,
  },

  // 行情快照：科技栏目不启
  markets: null,
};
