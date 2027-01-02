/* 科技简报 / 财经简报 · 前端逻辑（配置驱动，两个栏目共用） */
(function () {
  'use strict';

  // 页面注入的栏目配置：name / tagline / api / refreshApi / topicColors
  const META = window.__BRIEF_META__ || {};
  const TOPIC_COLORS = META.topicColors || {};
  const API_NEWS = META.api || '/api/news';
  const API_REFRESH = META.refreshApi || '/api/refresh';

  const PAGE_SIZE = 24;

  // 静态托管（GitHub Pages）或直接打开本地 HTML 时没有后端接口，改用 data.js 快照
  const STATIC_MODE = location.protocol === 'file:' || /\.github\.io$/i.test(location.hostname);

  const state = {
    data: null,
    region: 'all',
    topic: 'all',
    query: '',
    limit: PAGE_SIZE,
    refreshing: false,
  };

  const $ = (sel, root) => (root || document).querySelector(sel);

  const el = {
    todayPill: $('#todayPill'),
    themeBtn: $('#themeBtn'),
    refreshBtn: $('#refreshBtn'),
    dateText: $('#dateText'),
    issueText: $('#issueText'),
    updatedText: $('#updatedText'),
    stats: $('#stats'),
    markets: $('#markets'),
    hlList: $('#hlList'),
    searchInput: $('#searchInput'),
    regionSeg: $('#regionSeg'),
    topicChips: $('#topicChips'),
    resultNote: $('#resultNote'),
    feed: $('#feed'),
    moreBtn: $('#moreBtn'),
    sideTopics: $('#sideTopics'),
    sideSources: $('#sideSources'),
    footMeta: $('#footMeta'),
    freshNote: $('#freshNote'),
    toast: $('#toast'),
  };

  /* ───────────── 工具函数 ───────────── */

  const pad = (n) => (n < 10 ? '0' + n : '' + n);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function color(topic) {
    return TOPIC_COLORS[topic] || '#928b7d';
  }

  // 按北京时间拆解日期
  function bjParts(input) {
    let t = input instanceof Date ? input.getTime() : new Date(input).getTime();
    if (isNaN(t)) t = Date.now();
    const d = new Date(t + 8 * 3600 * 1000);
    return {
      y: d.getUTCFullYear(),
      m: d.getUTCMonth() + 1,
      d: d.getUTCDate(),
      hh: d.getUTCHours(),
      mm: d.getUTCMinutes(),
      wd: d.getUTCDay(),
    };
  }

  function dayOfYear(y, m, d) {
    return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  }

  function relTime(iso) {
    if (!iso) return '时间未知';
    const t = new Date(iso).getTime();
    if (isNaN(t)) return '时间未知';
    const diff = Date.now() - t;
    if (diff < 60 * 1000) return '刚刚';
    if (diff < 3600 * 1000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 24 * 3600 * 1000) return Math.floor(diff / 3600000) + ' 小时前';
    const p = bjParts(t);
    if (diff < 48 * 3600 * 1000) return `昨天 ${pad(p.hh)}:${pad(p.mm)}`;
    return `${p.m}月${p.d}日 ${pad(p.hh)}:${pad(p.mm)}`;
  }

  /* ───────────── 主题 ───────────── */

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (el.themeBtn) el.themeBtn.textContent = theme === 'dark' ? '日间' : '夜间';
  }

  function initTheme() {
    const qs = new URLSearchParams(location.search).get('theme');
    if (qs === 'dark' || qs === 'light') {
      applyTheme(qs);
      return;
    }
    let saved = null;
    try { saved = localStorage.getItem('td-theme'); } catch (_) {}
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
  }

  /* ───────────── 渲染：头部 ───────────── */

  function renderHeader() {
    const d = state.data;
    const p = bjParts(d.generatedAt);
    const wd = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][p.wd];
    const doy = dayOfYear(p.y, p.m, p.d);

    el.dateText.textContent = `${p.y}年${p.m}月${p.d}日 · ${wd}`;
    el.issueText.textContent = `第 ${doy} 期`;
    el.updatedText.textContent = `更新于 ${pad(p.hh)}:${pad(p.mm)}`;
    el.todayPill.textContent = `${p.m}月${p.d}日 · 第${doy}期`;
    el.footMeta.textContent = `数据更新于 ${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.hh)}:${pad(p.mm)}（北京时间） · 共 ${d.stats.total} 条`;
    document.title = `${p.m}月${p.d}日${META.name || '简报'} · ${META.tagline || '今日要闻'}`;
  }

  function renderStats() {
    const s = state.data.stats;
    const cells = [
      { v: s.total, l: '今日收录' },
      { v: s.cn, l: '国内报道' },
      { v: s.intl, l: '国外报道' },
      { v: `${s.sourceOk}/${s.sourceCount}`, l: '可用来源' },
    ];
    el.stats.innerHTML = cells
      .map((x) => `<div class="stat"><b>${esc(String(x.v))}</b><span>${x.l}</span></div>`)
      .join('');
  }

  /* ───────────── 渲染：行情快照（仅财经栏目有 #markets 容器） ───────────── */

  function fmtNum(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return '—';
    return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function renderMarkets() {
    if (!el.markets) return;
    const m = state.data && state.data.markets;
    const items = m && Array.isArray(m.items) ? m.items : [];
    if (!items.length) {
      el.markets.hidden = true;
      el.markets.innerHTML = '';
      return;
    }
    const p = bjParts(m.fetchedAt || state.data.generatedAt);
    const asOf = `${p.m}月${p.d}日 ${pad(p.hh)}:${pad(p.mm)}`;
    el.markets.innerHTML = `
      <div class="market-head">
        <b>行情快照</b>
        <span>${esc(m.source || '')} · 抓取于 ${asOf}（北京时间）</span>
      </div>
      <div class="market-grid">${items.map((it) => {
        const pct = Number(it.changePct);
        const chg = Number(it.change);
        const dir = pct > 0 ? 'up' : (pct < 0 ? 'down' : 'flat');
        const pctTxt = Number.isFinite(pct) ? `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%` : '—';
        const chgTxt = Number.isFinite(chg) ? `${chg > 0 ? '+' : ''}${chg.toFixed(2)}` : '—';
        return `<div class="market-card" title="${esc(it.name)}${it.time ? ' · ' + esc(it.time) : ''}">
          <span class="m-name">${esc(it.name)}</span>
          <b class="m-price">${esc(fmtNum(it.price))}</b>
          <span class="m-chg ${dir}"><span>${chgTxt}</span><span>${pctTxt}</span></span>
        </div>`;
      }).join('')}</div>
      <p class="market-note">${esc(m.note || '延迟行情，仅供参考，不构成投资建议')}</p>`;
    el.markets.hidden = false;
  }

  /* ───────────── 渲染：今日要闻 ───────────── */

  function renderHighlights() {
    const d = state.data;
    const map = new Map(d.items.map((it) => [it.id, it]));
    let list = (d.highlights || []).map((id) => map.get(id)).filter(Boolean);
    if (!list.length) list = d.items.slice(0, 5);

    el.hlList.innerHTML = list.map((it, i) => {
      const reg = it.region === 'cn' ? '国内' : '国外';
      const regCls = it.region === 'cn' ? 'reg' : 'reg intl';
      const num = pad(i + 1);
      const sum = it.summary ? `<p class="hl-sum">${esc(it.summary)}</p>` : '';
      return `<li class="hl">
        <span class="hl-no">${num}</span>
        <div class="hl-body">
          <div class="meta">
            <span class="src">${esc(it.source)}</span>
            <span class="${regCls}">${reg}</span>
            <span>·</span>
            <time>${esc(relTime(it.publishedAt))}</time>
          </div>
          <a class="hl-title" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>
          ${sum}
        </div>
      </li>`;
    }).join('');
  }

  /* ───────────── 渲染：主题筛选 ───────────── */

  function topicEntries() {
    const counts = state.data.stats.topicCounts || {};
    return Object.entries(counts)
      .filter(([, c]) => c > 0)
      .sort((a, b) => {
        const za = a[0] === '综合' ? 1 : 0;
        const zb = b[0] === '综合' ? 1 : 0;
        return za - zb || b[1] - a[1];
      });
  }

  function renderChips() {
    const entries = topicEntries();
    if (state.topic !== 'all' && !entries.some(([t]) => t === state.topic)) {
      state.topic = 'all';
    }
    const total = state.data.stats.total;
    const html = [
      `<button type="button" class="chip${state.topic === 'all' ? ' on' : ''}" data-topic="all">全部主题 <i>${total}</i></button>`,
    ];
    for (const [t, c] of entries) {
      html.push(
        `<button type="button" class="chip${state.topic === t ? ' on' : ''}" data-topic="${esc(t)}">` +
        `<span class="dot" style="--dot:${color(t)}"></span>${esc(t)} <i>${c}</i></button>`
      );
    }
    el.topicChips.innerHTML = html.join('');
  }

  function syncChips() {
    Array.from(el.topicChips.children).forEach((b) => {
      b.classList.toggle('on', b.dataset.topic === state.topic);
    });
  }

  /* ───────────── 渲染：侧栏 ───────────── */

  function renderSidebar() {
    const entries = topicEntries();
    const max = Math.max(1, ...entries.map((e) => e[1]));
    el.sideTopics.innerHTML = entries.map(([t, c]) => `
      <div class="bar-row">
        <span class="bar-label">${esc(t)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${Math.max(4, Math.round(c / max * 100))}%;--dot:${color(t)}"></span></span>
        <b>${c}</b>
      </div>`).join('');

    el.sideSources.innerHTML = (state.data.sources || []).map((s) => {
      const good = s.ok && s.count > 0;
      const tip = s.error ? ` title="${esc(s.error)}"` : '';
      return `<div class="src-row"${tip}>
        <span class="status ${good ? '' : 'bad'}"></span>
        <a class="src-name" href="${esc(s.site)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a>
        <em>${s.region === 'cn' ? '国内' : '国外'}</em>
        <b>${good ? s.count : (s.ok ? '0' : '—')}</b>
      </div>`;
    }).join('');
  }

  /* ───────────── 渲染：新闻列表 ───────────── */

  function filteredItems() {
    const q = state.query.trim().toLowerCase();
    return state.data.items.filter((it) => {
      if (state.region !== 'all' && it.region !== state.region) return false;
      if (state.topic !== 'all' && !(it.topics || []).includes(state.topic)) return false;
      if (q) {
        const hay = `${it.title} ${it.summary || ''} ${it.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function cardHtml(it) {
    const reg = it.region === 'cn' ? '国内' : '国外';
    const regCls = it.region === 'cn' ? 'reg' : 'reg intl';
    const sum = it.summary ? `<p class="sum">${esc(it.summary)}</p>` : '';
    const tags = (it.topics || []).map((t) =>
      `<span class="tag" style="--dot:${color(t)}">${esc(t)}</span>`).join('');
    const thumb = it.image
      ? `<a class="thumb" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true">` +
        `<img src="${esc(it.image)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></a>`
      : '';
    return `<article class="card">
      <div class="card-main">
        <div class="meta">
          <span class="src">${esc(it.source)}</span>
          <span class="${regCls}">${reg}</span>
          <span>·</span>
          <time datetime="${esc(it.publishedAt || '')}">${esc(relTime(it.publishedAt))}</time>
        </div>
        <a class="title" href="${esc(it.link)}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>
        ${sum}
        <div class="tags">${tags}</div>
      </div>
      ${thumb}
    </article>`;
  }

  function renderFeed() {
    if (!state.data) return;
    const list = filteredItems();
    const shown = list.slice(0, state.limit);

    if (!shown.length) {
      el.feed.innerHTML = `<div class="empty"><b>没有找到相关资讯</b>换个关键词，或清除部分筛选条件再试试</div>`;
    } else {
      el.feed.innerHTML = shown.map(cardHtml).join('');
    }

    const isFiltered = state.region !== 'all' || state.topic !== 'all' || state.query.trim() !== '';
    el.resultNote.textContent = isFiltered
      ? `筛选出 ${list.length} 条 · 共 ${state.data.stats.total} 条`
      : `共 ${state.data.stats.total} 条 · 按发布时间排序`;

    const remain = list.length - shown.length;
    if (remain > 0) {
      el.moreBtn.classList.remove('hidden');
      el.moreBtn.textContent = `加载更多 · 还有 ${remain} 条`;
    } else {
      el.moreBtn.classList.add('hidden');
    }
  }

  /* ───────────── 主渲染 ───────────── */

  function render(data) {
    if (!data || !Array.isArray(data.items) || !data.stats) return;
    if (state.data && state.data.generatedAt === data.generatedAt) return;

    state.data = data;
    renderHeader();
    renderStats();
    renderMarkets();
    renderHighlights();
    renderChips();
    renderSidebar();
    renderFeed();
  }

  /* ───────────── 数据加载 / 刷新 ───────────── */

  async function loadFromServer() {
    if (STATIC_MODE) return; // 静态站点直接使用 data.js 快照
    try {
      const res = await fetch(API_NEWS, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      render(data);
    } catch (_) {
      // 离线时保留 data.js 快照
    }
  }

  async function refreshNow() {
    if (state.refreshing) return;
    state.refreshing = true;
    el.refreshBtn.classList.add('loading');
    el.refreshBtn.disabled = true;
    try {
      if (STATIC_MODE) {
        // 静态站点没有刷新接口，重新载入页面获取最新发布的快照
        toast('正在载入最新快照…');
        setTimeout(() => location.reload(), 350);
        return;
      }
      const res = await fetch(API_REFRESH, { method: 'POST' });
      if (!res.ok) {
        let msg = '服务端返回 ' + res.status;
        try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (_) {}
        throw new Error(msg);
      }
      const data = await res.json();
      state.data = null;
      render(data);
      toast(`已更新 · ${data.date} · 共 ${data.stats.total} 条`);
    } catch (e) {
      toast('刷新失败：' + (e && e.message ? e.message : '请确认本地服务正在运行'));
    } finally {
      state.refreshing = false;
      el.refreshBtn.classList.remove('loading');
      el.refreshBtn.disabled = false;
    }
  }

  /* ───────────── 提示 ───────────── */

  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2800);
  }

  /* ───────────── 事件绑定 ───────────── */

  function bindEvents() {
    el.refreshBtn.addEventListener('click', refreshNow);

    el.themeBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      const next = cur === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('td-theme', next); } catch (_) {}
    });

    el.regionSeg.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-region]');
      if (!btn) return;
      state.region = btn.dataset.region;
      state.limit = PAGE_SIZE;
      Array.from(el.regionSeg.children).forEach((b) => b.classList.toggle('on', b === btn));
      renderFeed();
    });

    el.topicChips.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-topic]');
      if (!btn) return;
      state.topic = btn.dataset.topic;
      state.limit = PAGE_SIZE;
      syncChips();
      renderFeed();
    });

    let searchTimer = null;
    el.searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.query = el.searchInput.value;
        state.limit = PAGE_SIZE;
        renderFeed();
      }, 160);
    });

    el.moreBtn.addEventListener('click', () => {
      state.limit += PAGE_SIZE;
      renderFeed();
    });

    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === '/' && !typing) {
        e.preventDefault();
        el.searchInput.focus();
      } else if (e.key === 'Escape' && document.activeElement === el.searchInput) {
        el.searchInput.value = '';
        state.query = '';
        state.limit = PAGE_SIZE;
        renderFeed();
        el.searchInput.blur();
      }
    });
  }

  /* ───────────── 启动 ───────────── */

  function boot() {
    initTheme();
    bindEvents();
    if (window.__NEWS__) render(window.__NEWS__);
    loadFromServer();
    if (STATIC_MODE) {
      if (el.freshNote) {
        el.freshNote.textContent = '数据每日自动抓取并发布到本页；点击右上角「刷新」可重新载入最新快照。';
      }
      return;
    }
    // 每 10 分钟静默同步一次服务端数据
    setInterval(() => {
      if (!document.hidden) loadFromServer();
    }, 10 * 60 * 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
