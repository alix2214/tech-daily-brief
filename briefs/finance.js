// 财经简报 · 栏目配置
// 与 briefs/tech.js 同构；所有源均在 2027-01 实测可抓取。

module.exports = {
  id: 'finance',
  name: '财经简报',

  windowHours: 72,
  maxPerSource: 40,       // 东方财富/经济学家等单次输出较多
  summaryMax: 170,
  highlightCount: 5,

  imageBlocklist: [],

  dataFile: 'data/finance.json',
  snapshotFile: 'public/finance/data.js',
  snapshotVar: 'window.__NEWS__',

  // ── 新闻源 ──────────────────────────────────────────────
  sources: [
    { id: 'wallstreetcn', name: '华尔街见闻', url: 'https://dedicated.wallstreetcn.com/rss.xml',      region: 'cn',   site: 'https://wallstreetcn.com' },
    { id: 'eastmoney',    name: '东方财富',   url: 'https://rss.eastmoney.com/rss_partener.xml',       region: 'cn',   site: 'https://finance.eastmoney.com' },
    { id: 'ftchinese',    name: 'FT中文网',   url: 'https://www.ftchinese.com/rss/feed',               region: 'cn',   site: 'https://www.ftchinese.com' },
    { id: 'cnbc',         name: 'CNBC',       url: 'https://www.cnbc.com/id/10001147/device/rss/rss.html', region: 'intl', site: 'https://www.cnbc.com/business' },
    { id: 'marketwatch',  name: 'MarketWatch', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories', region: 'intl', site: 'https://www.marketwatch.com' },
    { id: 'bloomberg',    name: 'Bloomberg',  url: 'https://feeds.bloomberg.com/markets/news.rss',     region: 'intl', site: 'https://www.bloomberg.com/markets' },
    { id: 'ftcompanies',  name: 'FT Companies', url: 'https://www.ft.com/companies?format=rss',        region: 'intl', site: 'https://www.ft.com/companies' },
    { id: 'bbc',          name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', region: 'intl', site: 'https://www.bbc.com/business' },
    { id: 'economist',    name: 'The Economist', url: 'https://www.economist.com/finance-and-economics/rss.xml', region: 'intl', site: 'https://www.economist.com/finance-and-economics' },
  ],

  // ── 主题分类规则（顺序即优先级；最多命中 3 个，未命中归“综合”）──
  topicRules: [
    ['宏观政策', [
      /央行/, /美联储/, /\bFed\b/i, /欧洲央行/, /日本央行/, /英国央行/, /加息/, /降息/, /降准/,
      /利率/, /\bLPR\b/i, /\bMLF\b/i, /逆回购/, /公开市场/, /\bCPI\b/i, /\bPPI\b/i, /\bGDP\b/i,
      /\bPMI\b/i, /非农/, /就业数据/, /失业率/, /通胀/, /通缩/, /财政政策/, /减税/, /退税/,
      /财政赤字/, /预算/, /国债/, /专项债/, /国务院/, /发改委/, /财政部/, /证监会/, /金融监管/,
      /监管总局/, /外汇局/, /货币政策/, /经济数据/, /社融/, /\bM1\b/, /\bM2\b/, /信贷/, /宽松/,
      /刺激政策/, /经济刺激/, /中央经济工作会议/, /经济工作会议/, /政策文件/, /指导意见/,
      /regulator/i, /Treasury/i, /inflation/i, /rate cut/i, /rate hike/i, /federal reserve/i,
      /\bECB\b/, /\bBOJ\b/, /stimulus/i, /fiscal/i,
      /\beconom(y|ic|ies)\b/i, /\bcentral bank/i, /\binterest rates?\b/i, /\bmonetary\b/i,
      /\bunemployment\b/i, /\bwages?\b/i, /\bdeflation\b/i, /\brecession\b/i, /\bbudget\b/i,
      /\bdebt ceiling\b/i, /\beconomic growth\b/i,
    ]],
    ['市场行情', [
      /A股/, /港股/, /美股/, /欧股/, /日股/, /股市/, /上证/, /深证/, /创业板指/, /科创50/, /科创板/,
      /沪指/, /深成指/, /恒指/, /恒生指数/, /道琼斯/, /纳斯达克/, /标普/, /收评/, /午评/, /早盘/,
      /收盘/, /开盘/, /涨停/, /跌停/, /板块/, /大盘/, /指数/, /债市/, /国债收益率/, /汇市/, /汇率/,
      /人民币/, /离岸/, /美元指数/, /金价/, /黄金/, /白银/, /原油/, /布油/, /美油/, /期货/,
      /大宗商品/, /牛市/, /熊市/, /反弹/, /回调/, /抛售/, /油价/, /金价/, /银价/, /跳水/, /拉升/,
      /收涨/, /收跌/, /飙升/, /重挫/, /走低/, /走高/, /涨超/, /跌超/, /risk-on/i, /stock market/i, /stocks/i,
      /S&P/i, /Nasdaq/i, /Dow Jones/i, /bond yield/i, /Treasury yield/i, /oil price/i, /gold price/i,
      /dollar/i, /forex/i,
      /wall street/i, /\bshares\b/i, /\bbonds?\b/i, /\byields?\b/i, /\bcommodit(y|ies)\b/i,
      /\bcrude\b/i, /\bgold\b/i, /\bsilver\b/i, /\bcopper\b/i, /\bnatural gas\b/i, /\brally\b/i,
      /\bselloff\b/i, /\bbull market\b/i, /\bbear market\b/i, /\bcurrenc(y|ies)\b/i, /\byuan\b/i,
      /\brenminbi\b/i, /\byen\b/i, /\bfutures\b/i, /\bindex\b/i, /\bmarket index/i, /\bclosing\b/i,
    ]],
    ['公司财报', [
      /财报/, /业绩/, /营收/, /净利润/, /利润/, /亏损/, /预增/, /预减/, /预亏/, /季报/, /年报/,
      /半年报/, /中报/, /\bIPO\b/, /上市申请/, /招股/, /破发/, /解禁/, /减持/, /增持/, /回购/,
      /分红/, /并购/, /收购/, /重组/, /私有化/, /退市/, /破产/, /清算/, /重整/, /裁员/, /高管/,
      /辞职/, /卸任/, /\bCEO\b/, /创始人/, /市值/, /股价/, /子公司/, /控股/, /参股/, /分拆/,
      /订单/, /合同/, /财报季/, /earnings/i, /revenue/i, /profit/i, /acquisition/i, /merger/i,
      /buyout/i, /bankruptcy/i, /layoff/i, /\bIPO\b/, /stake/i, /quarterly/i, /share buyback/i,
      /\bresults\b/i, /\blosses\b/i, /\bmargins?\b/i, /\bquarter\b/i, /\bacquire\b/i,
      /\bmergers?\b/i, /\bbuybacks?\b/i, /\bdividends?\b/i, /\bexecutives?\b/i, /\brestructur\w*/i,
      /\bspinoff\b/i, /\bdeals?\b/i, /\bto buy\b/i, /\bto sell\b/i,
    ]],
    ['金融行业', [
      /银行/, /保险/, /券商/, /基金/, /信托/, /资管/, /理财/, /公募/, /私募/, /存款/, /贷款/,
      /按揭/, /不良率/, /息差/, /保费/, /理赔/, /证券/, /投行/, /交易所/, /北交所/, /上交所/,
      /深交所/, /港交所/, /纽交所/, /\bbank/i, /insurer/i, /insurance/i, /broker/i,
      /asset management/i, /hedge fund/i, /mutual fund/i, /lender/i, /lending/i,
      /\bfunds?\b/i, /\bloans?\b/i, /\bcredit\b/i, /\bpensions?\b/i, /\bprivate equity\b/i,
      /\bbrokerage\b/i, /\basset managers?\b/i, /\bunderwriting\b/i,
    ]],
    ['创投融资', [
      /融资/, /天使轮/, /种子轮/, /Pre-A/i, /A轮/, /B轮/, /C轮/, /D轮/, /E轮/, /轮融资/, /估值/,
      /创投/, /风投/, /\bVC\b/, /\bPE\b/, /独角兽/, /募资/, /基金募集/, /投资退出/, /venture/i,
      /startup funding/i, /valuation/i, /unicorn/i,
      /\bstartups?\b/i, /\bventure capital\b/i, /\bfunding round\b/i, /\bseries [a-e]\b/i,
      /\bseed round\b/i, /\bfundraising\b/i, /\binvestors?\b/i,
    ]],
    ['房地产', [
      /房地产/, /楼市/, /房价/, /房贷/, /房企/, /地产/, /土拍/, /土地出让/, /土地市场/, /物业/,
      /住房/, /公积金/, /保障房/, /城中村/, /新房/, /二手房/, /商品房/, /万科/, /碧桂园/, /恒大/,
      /融创/, /real estate/i, /property market/i, /housing/i, /mortgage/i, /homebuilder/i,
      /home sales/i,
      /\bproperty\b/i, /\bhome prices?\b/i, /\brents?\b/i, /\blandlords?\b/i, /\bhousing market\b/i,
      /\bcommercial real estate\b/i,
    ]],
    ['消费商业', [
      /消费/, /零售/, /电商/, /超市/, /百货/, /餐饮/, /旅游/, /酒店/, /免税/, /品牌/, /茅台/,
      /白酒/, /销量/, /门店/, /连锁/, /咖啡/, /茶饮/, /外卖/, /直播带货/, /双十一/, /假期消费/,
      /社会消费品零售/, /消费者/, /consumer/i, /retail/i, /e-commerce/i, /brand/i, /restaurant/i,
      /airline/i, /travel/i, /sales/i,
      /\bconsumers?\b/i, /\bshoppers?\b/i, /\bairlines?\b/i, /\bhotels?\b/i, /\bstores?\b/i,
      /\bauto(makers?|mobile|s)?\b/i, /\bcar industry\b/i, /\bconsumer goods\b/i, /\bluxury\b/i,
      /\bfast food\b/i, /\bdelivery\b/i, /\bcoffee\b/i, /\bretailers?\b/i,
    ]],
    ['国际贸易', [
      /关税/, /贸易/, /进出口/, /出口/, /进口/, /顺差/, /逆差/, /贸易战/, /制裁/, /出口管制/,
      /实体清单/, /供应链/, /反倾销/, /反补贴/, /\bWTO\b/i, /自贸/, /外贸/, /关税战/, /贸易协定/,
      /tariff/i, /trade war/i, /sanction/i, /export/i, /import/i, /supply chain/i, /embargo/i,
      /\btrade\b/i, /\bexports?\b/i, /\bimports?\b/i, /\bsanctions?\b/i, /\bcustoms\b/i,
      /\bquotas?\b/i, /\bexporters?\b/i, /\bimporters?\b/i, /\bglobal trade\b/i,
    ]],
    ['加密货币', [
      /比特币/, /以太坊/, /加密货币/, /加密资产/, /稳定币/, /数字货币/, /数字资产/, /\bBTC\b/,
      /\bETH\b/, /Solana/i, /币安/, /Coinbase/i, /爆仓/, /挖矿/, /Web3/i, /\bNFT\b/i, /bitcoin/i,
      /crypto/i, /stablecoin/i, /ethereum/i, /binance/i, /dogecoin/i,
      /\bdigital assets?\b/i, /\bblockchain\b/i, /\bcryptocurrenc(y|ies)\b/i,
    ]],
  ],

  topicColors: {
    '宏观政策': '#b4532a',
    '市场行情': '#1f6f8b',
    '公司财报': '#3b6ea5',
    '金融行业': '#6b5bb5',
    '创投融资': '#b0537a',
    '房地产': '#8a6d3b',
    '消费商业': '#c08a1e',
    '国际贸易': '#3f7d4f',
    '加密货币': '#9a5b13',
    '综合': '#928b7d',
  },

  // 今日要闻评分
  scoring: {
    hot: /降息|加息|降准|央行|美联储|关税|制裁|暴涨|暴跌|大涨|大跌|涨停|跌停|熔断|新高|新低|爆仓|爆雷|暴雷|违约|破产|历史首次|史上首次|重磅|突发|官宣|出台|落地|暂停|重启|救市|回购|增持|减持|重组|并购|退市|私有化|财报|预增|预亏|预警|rate cut|rate hike|tariff|sanction|surge|plunge|crash|record high|record low|bankrupt|default|bailout|stimulus/i,
    primaryTopics: ['宏观政策', '市场行情', '公司财报', '国际贸易'],
    // 摘要/音频栏目类标题不参与要闻评选（条目仍保留在列表中）
    excludeFromHighlights: /FM-?Radio|早餐|早报|晚报|午报|周报|速览|一文读懂|一文速览|汇总|盘点|榜单|日历/i,
    hotBonus: 3,
    primaryBonus: 3,
    secondaryBonus: 1.5,
    summaryBonus: 1.5,
    imageBonus: 0.5,
    recencyBase: 2.5,
    recencyDecayHours: 10,
  },

  // 行情快照（抓取时一并写入 data/finance.json 的 markets 字段）
  markets: {
    source: '腾讯行情',
    note: '延迟行情，仅供参考，不构成投资建议',
    timeoutMs: 8000,
    items: [
      { code: 'sh000001', name: '上证指数' },
      { code: 'sz399001', name: '深证成指' },
      { code: 'sz399006', name: '创业板指' },
      { code: 'hkHSI',    name: '恒生指数' },
      { code: 'usDJI',    name: '道琼斯' },
      { code: 'usIXIC',   name: '纳斯达克' },
      { code: 'usINX',    name: '标普500' },
      { code: 'hf_GC',    name: 'COMEX黄金' },
      { code: 'hf_CL',    name: 'WTI原油' },
    ],
  },
};
