(() => {
  'use strict';

  const STORAGE_KEYS = {
    settings: 'etf_pwa_settings_v1',
    lists: 'etf_pwa_lists_v3',
    activeListId: 'etf_pwa_active_list_v3',
    heroSymbols: 'etf_pwa_hero_symbols_v1',
    holdings: 'etf_pwa_holdings_v1',
    cache: 'etf_pwa_quote_cache_v1'
  };

  // 核心 UCITS ETF 與美股即時推算對應表
  const PROXY_MAP = {
    'CSPX.L': {
      name: 'iShares Core S&P 500 UCITS ETF',
      primaryProxy: 'SPY',
      futuresProxy: 'ES=F',
      currency: 'USD',
      market: 'UK'
    },
    'XNAS.L': {
      name: 'Xtrackers NASDAQ 100 UCITS ETF (USD)',
      primaryProxy: 'QQQM',
      futuresProxy: 'NQ=F',
      currency: 'USD',
      market: 'UK'
    },
    'VUAA.L': {
      name: 'Vanguard S&P 500 UCITS ETF (USD)',
      primaryProxy: 'SPY',
      futuresProxy: 'ES=F',
      currency: 'USD',
      market: 'UK'
    },
    'CNDX.L': {
      name: 'iShares NASDAQ 100 UCITS ETF (USD)',
      primaryProxy: 'QQQM',
      futuresProxy: 'NQ=F',
      currency: 'USD',
      market: 'UK'
    },
    'EQQU.L': {
      name: 'Invesco EQQQ NASDAQ-100 UCITS (USD)',
      primaryProxy: 'QQQM',
      futuresProxy: 'NQ=F',
      currency: 'USD',
      market: 'UK'
    }
  };

  const DEFAULT_HERO_SYMBOLS = ['CSPX.L', 'XNAS.L', 'TXF-AH'];

  const DEFAULT_LISTS = [
    {
      id: 'default-us',
      name: '美股',
      items: [
        { symbol: 'QQQM', name: 'Invesco NASDAQ 100 ETF' },
        { symbol: 'SOXX', name: 'iShares Semiconductor ETF (費半)' },
        { symbol: 'NVDA', name: 'NVIDIA' },
        { symbol: 'AAPL', name: 'Apple' },
        { symbol: 'MSFT', name: 'Microsoft' },
        { symbol: 'AMZN', name: 'Amazon' },
        { symbol: 'GOOGL', name: 'Alphabet' },
        { symbol: 'META', name: 'Meta Platforms' },
        { symbol: 'AVGO', name: 'Broadcom' },
        { symbol: 'TSM', name: '台積電 ADR' }
      ]
    },
    {
      id: 'default-eu',
      name: '歐股',
      items: [
        { symbol: 'CSPX.L', name: 'iShares S&P 500 UCITS (美元)' },
        { symbol: 'XNAS.L', name: 'Xtrackers NASDAQ 100 (美元)' },
        { symbol: 'VWRA.L', name: 'Vanguard All-World (美元)' },
        { symbol: 'VUAA.L', name: 'Vanguard S&P 500 (美元)' },
        { symbol: 'CNDX.L', name: 'iShares NASDAQ 100 (美元)' },
        { symbol: 'EQQU.L', name: 'Invesco NASDAQ 100 (美元)' },
        { symbol: 'XNAS.DE', name: 'Xtrackers NASDAQ 100 (歐元)' },
        { symbol: 'ASML.AS', name: 'ASML Holding (歐元)' },
        { symbol: 'SAP.DE', name: 'SAP SE (歐元)' }
      ]
    },
    {
      id: 'default-tw-night',
      name: '台指夜盤',
      items: [
        { symbol: 'TXF-AH', name: '台指期盤後（夜盤近月）' },
        { symbol: 'TXF', name: '台指期一般（日盤近月）' },
        { symbol: '^TWII', name: '台灣加權指數' },
        { symbol: 'TSM', name: '台積電 ADR' },
        { symbol: 'NQ=F', name: '小那斯達克期貨' },
        { symbol: 'ES=F', name: '小標普 500 期貨' }
      ]
    }
  ];

  const DEFAULT_SETTINGS = {
    provider: 'github', // 'github' | 'gas'
    gasUrl: '',
    intervalMs: 60000,
    theme: 'dark', // 'dark' | 'light'
    colorScheme: 'us', // 'us' | 'tw'
    showTwd: true
  };

  const loadedLists = loadJSON(STORAGE_KEYS.lists, DEFAULT_LISTS);
  const loadedHeroes = loadJSON(STORAGE_KEYS.heroSymbols, DEFAULT_HERO_SYMBOLS);
  const savedActiveId = localStorage.getItem(STORAGE_KEYS.activeListId);

  const state = {
    settings: loadJSON(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
    lists: loadedLists.length > 0 ? loadedLists : structuredClone(DEFAULT_LISTS),
    heroSymbols: loadedHeroes.length > 0 ? loadedHeroes : structuredClone(DEFAULT_HERO_SYMBOLS),
    activeListId: loadedLists.some((l) => l.id === savedActiveId)
      ? savedActiveId
      : (loadedLists[0]?.id || DEFAULT_LISTS[0].id),
    holdings: loadJSON(STORAGE_KEYS.holdings, {}),
    quotes: {},
    fx: { USD_TWD: null, EUR_USD: null, GBP_USD: null },
    meta: { generatedAt: null, sourceLabel: '載入中...' },
    editMode: false,
    timerId: null,
    loading: false,
    deferredPrompt: null
  };

  function getActiveList() {
    let found = state.lists.find((l) => l.id === state.activeListId);
    if (!found) {
      found = state.lists[0];
      state.activeListId = found.id;
    }
    return found;
  }

  function saveLists() {
    saveJSON(STORAGE_KEYS.lists, state.lists);
    try {
      localStorage.setItem(STORAGE_KEYS.activeListId, state.activeListId);
    } catch {
      // 忽略私密瀏覽配額錯誤
    }
  }

  const el = {
    statusDot: document.getElementById('statusDot'),
    sourceSummary: document.getElementById('sourceSummary'),
    lastUpdate: document.getElementById('lastUpdate'),
    fxPill: document.getElementById('fxPill'),
    marketBar: document.getElementById('marketBar'),
    heroGrid: document.getElementById('heroGrid'),
    customListsBar: document.getElementById('customListsBar'),
    watchlist: document.getElementById('watchlist'),
    refreshBtn: document.getElementById('refreshBtn'),
    editModeBtn: document.getElementById('editModeBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
    installRow: document.getElementById('installRow'),
    installBtn: document.getElementById('installBtn'),
    manageHeroBtn: document.getElementById('manageHeroBtn'),
    heroModal: document.getElementById('heroModal'),
    closeHeroModalBtn: document.getElementById('closeHeroModalBtn'),
    addHeroForm: document.getElementById('addHeroForm'),
    newHeroSymbolInput: document.getElementById('newHeroSymbolInput'),
    heroManager: document.getElementById('heroManager'),
    manageListsBtn: document.getElementById('manageListsBtn'),
    toggleAddBtn: document.getElementById('toggleAddBtn'),
    addForm: document.getElementById('addForm'),
    symbolInput: document.getElementById('symbolInput'),
    quickPicks: document.getElementById('quickPicks'),
    listModal: document.getElementById('listModal'),
    closeListModalBtn: document.getElementById('closeListModalBtn'),
    createListForm: document.getElementById('createListForm'),
    newListNameInput: document.getElementById('newListNameInput'),
    listManager: document.getElementById('listManager'),
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    settingsForm: document.getElementById('settingsForm'),
    themeSelect: document.getElementById('themeSelect'),
    themeColorMeta: document.getElementById('themeColorMeta'),
    providerSelect: document.getElementById('providerSelect'),
    gasUrlField: document.getElementById('gasUrlField'),
    gasUrlInput: document.getElementById('gasUrlInput'),
    copyGasCodeBtn: document.getElementById('copyGasCodeBtn'),
    intervalSelect: document.getElementById('intervalSelect'),
    colorSchemeSelect: document.getElementById('colorSchemeSelect'),
    showTwdCheckbox: document.getElementById('showTwdCheckbox'),
    resetDefaultBtn: document.getElementById('resetDefaultBtn'),
    holdingModal: document.getElementById('holdingModal'),
    closeHoldingBtn: document.getElementById('closeHoldingBtn'),
    holdingForm: document.getElementById('holdingForm'),
    holdingTitle: document.getElementById('holdingTitle'),
    holdingSymbol: document.getElementById('holdingSymbol'),
    holdingShares: document.getElementById('holdingShares'),
    holdingCost: document.getElementById('holdingCost'),
    clearHoldingBtn: document.getElementById('clearHoldingBtn'),
    toast: document.getElementById('toast')
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return structuredClone(fallback);
      const parsed = JSON.parse(raw);
      return Array.isArray(fallback)
        ? (Array.isArray(parsed) ? parsed : structuredClone(fallback))
        : { ...fallback, ...parsed };
    } catch {
      return structuredClone(fallback);
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 忽略私密瀏覽配額錯誤
    }
  }

  function detectMarket(symbol) {
    const s = String(symbol || '').toUpperCase();
    if (s === 'TXF-AH' || s === 'TXF' || s === '^TWII' || s.endsWith('.TW') || s.endsWith('.TWO')) return 'TW';
    if (s.endsWith('.L')) return 'UK';
    if (/\.(DE|AS|PA|MI|SW|MC|BR|VI)$/.test(s)) return 'EU';
    return 'US';
  }

  function marketLabel(market) {
    if (market === 'TW') return '台指 TW';
    if (market === 'UK') return '英股 LSE';
    if (market === 'EU') return '歐股 EU';
    return '美股 US';
  }

  function currencySymbol(ccy) {
    if (ccy === 'PTS') return '';
    if (ccy === 'TWD') return 'NT$';
    if (ccy === 'EUR') return '€';
    if (ccy === 'GBP') return '£';
    if (ccy === 'GBp' || ccy === 'GBX') return 'p';
    return '$';
  }

  function formatNumber(val, digits = 2) {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '--';
    return Number(val).toLocaleString('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function formatSigned(val, digits = 2, suffix = '') {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return '--';
    const num = Number(val);
    const sign = num > 0 ? '+' : '';
    return `${sign}${formatNumber(num, digits)}${suffix}`;
  }

  function formatTime(ts) {
    if (!ts) return '--:--';
    const d = typeof ts === 'number'
      ? new Date(ts > 1e12 ? ts : ts * 1000)
      : new Date(ts);
    if (Number.isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString('zh-TW', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function formatShortDateTime(ts) {
    if (!ts) return '--';
    const d = typeof ts === 'number'
      ? new Date(ts > 1e12 ? ts : ts * 1000)
      : new Date(ts);
    if (Number.isNaN(d.getTime())) return '--';
    return d.toLocaleString('zh-TW', {
      hour12: false,
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  function applyColorScheme() {
    const isLight = state.settings.theme === 'light';
    document.body.classList.toggle('theme-light', isLight);
    document.body.classList.toggle('theme-dark', !isLight);
    document.body.classList.toggle('scheme-tw', state.settings.colorScheme === 'tw');
    document.body.classList.toggle('scheme-us', state.settings.colorScheme !== 'tw');
    if (el.themeColorMeta) {
      el.themeColorMeta.setAttribute('content', isLight ? '#ffffff' : '#080d1a');
    }
  }

  // 依據時區自動判斷英、歐、美股是否處於一般開盤時段
  function updateMarketStatusPills() {
    const now = new Date();
    const checkOpen = (timeZone, openMin, closeMin) => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone,
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).formatToParts(now);
        const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
        if (map.weekday === 'Sat' || map.weekday === 'Sun') return false;
        const mins = Number(map.hour) * 60 + Number(map.minute);
        return mins >= openMin && mins <= closeMin;
      } catch {
        return false;
      }
    };

    const checkTwNightOpen = () => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Taipei',
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).formatToParts(now);
        const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
        const mins = Number(map.hour) * 60 + Number(map.minute);
        // 台指期夜盤：週一至週五 15:00-23:59、週二至週六 00:00-05:00
        if (['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(map.weekday) && mins >= 15 * 60) return true;
        if (['Tue', 'Wed', 'Thu', 'Fri', 'Sat'].includes(map.weekday) && mins <= 5 * 60) return true;
        return false;
      } catch {
        return false;
      }
    };

    const status = {
      UK: checkOpen('Europe/London', 8 * 60, 16 * 60 + 30),
      EU: checkOpen('Europe/Berlin', 9 * 60, 17 * 60 + 30),
      US: checkOpen('America/New_York', 9 * 60 + 30, 16 * 60),
      TW: checkTwNightOpen()
    };

    el.marketBar.querySelectorAll('.market-pill').forEach((pill) => {
      const m = pill.dataset.market;
      const isOpen = status[m];
      pill.classList.toggle('open', isOpen);
      const base = m === 'UK' ? '英股' : m === 'EU' ? '歐股' : m === 'TW' ? '夜盤' : '美股';
      pill.textContent = `${base}${isOpen ? '●' : ''}`;
    });
  }

  // 計算 LSE UCITS ETF 即時推算價（優先使用時間錨點校正）
  function computeEstimatedQuote(symbol) {
    const base = state.quotes[symbol];
    if (!base || base.price == null) return null;

    const cfg = PROXY_MAP[symbol];
    if (!cfg) {
      return {
        displayPrice: base.price,
        displayChange: base.change,
        displayChangePct: base.changePct,
        isEstimated: false,
        methodText: null
      };
    }

    // 優先挑有時間戳記更新、且比 LSE 報價更新的 proxy（美股 ETF 優先，盤外/美股休市可改用期貨）
    const primary = state.quotes[cfg.primaryProxy];
    const futures = state.quotes[cfg.futuresProxy];

    let proxy = null;
    if (primary && primary.price != null) proxy = primary;
    if (
      futures &&
      futures.price != null &&
      (!proxy || (futures.timestamp && (!proxy.timestamp || futures.timestamp > proxy.timestamp + 60)))
    ) {
      proxy = futures;
    }

    if (!proxy || proxy.price == null) {
      return {
        displayPrice: base.price,
        displayChange: base.change,
        displayChangePct: base.changePct,
        isEstimated: false,
        methodText: '尚無美股對照報價，暫顯示官方價'
      };
    }

    // 方法 1：若資料源提供精準時間錨點（anchorPrice = 同一時間戳的 proxy 價格）
    let estPrice = null;
    let methodText = '';

    const anchorPrice = findProxyPriceAtTimestamp(proxy, base.timestamp);
    if (anchorPrice && anchorPrice > 0 && proxy.timestamp && base.timestamp && proxy.timestamp > base.timestamp) {
      const ratio = proxy.price / anchorPrice;
      estPrice = base.price * ratio;
      const deltaPct = (ratio - 1) * 100;
      methodText = `錨點校正 · ${proxy.symbol} 同期變動 ${formatSigned(deltaPct, 2, '%')}`;
    } else if (base.prevClose && proxy.changePct != null) {
      // 方法 2：備援公式（以前收價搭配美股當日漲跌幅推算）
      estPrice = base.prevClose * (1 + proxy.changePct / 100);
      methodText = `漲跌幅連動 · ${proxy.symbol} (${formatSigned(proxy.changePct, 2, '%')})`;
    } else {
      return {
        displayPrice: base.price,
        displayChange: base.change,
        displayChangePct: base.changePct,
        isEstimated: false,
        methodText: null
      };
    }

    const prev = base.prevClose || base.price;
    const estChange = estPrice - prev;
    const estChangePct = prev > 0 ? (estChange / prev) * 100 : 0;

    return {
      displayPrice: estPrice,
      displayChange: estChange,
      displayChangePct: estChangePct,
      isEstimated: true,
      methodText,
      proxySymbol: proxy.symbol,
      proxyPrice: proxy.price,
      proxyChangePct: proxy.changePct
    };
  }

  function findProxyPriceAtTimestamp(proxyQuote, targetTs) {
    if (!proxyQuote || !targetTs) return null;
    if (proxyQuote.anchorPrices && proxyQuote.anchorPrices[targetTs]) {
      return proxyQuote.anchorPrices[targetTs];
    }
    const series = proxyQuote.series;
    if (!Array.isArray(series) || series.length === 0) return null;

    // series 元素格式為 [unixSec, closePrice]
    let best = null;
    let minDiff = Infinity;
    for (const point of series) {
      if (!Array.isArray(point) || point.length < 2) continue;
      const [ts, price] = point;
      if (price == null) continue;
      const diff = Math.abs(ts - targetTs);
      if (diff < minDiff) {
        minDiff = diff;
        best = price;
      }
    }
    // 允許最多誤差 30 分鐘以內視為有效錨點
    return minDiff <= 1800 ? best : null;
  }

  function convertToTwd(price, currency) {
    if (price == null || !state.fx.USD_TWD) return null;
    const ccy = (currency || 'USD').toUpperCase();
    if (ccy === 'USD') return price * state.fx.USD_TWD;
    if (ccy === 'EUR' && state.fx.EUR_USD) return price * state.fx.EUR_USD * state.fx.USD_TWD;
    if (ccy === 'GBP' && state.fx.GBP_USD) return price * state.fx.GBP_USD * state.fx.USD_TWD;
    if (ccy === 'GBX' && state.fx.GBP_USD) return (price / 100) * state.fx.GBP_USD * state.fx.USD_TWD;
    return null;
  }

  function renderSparkline(series, isUp) {
    if (!Array.isArray(series) || series.length < 2) {
      return '<div class="sparkline-wrap"></div>';
    }
    const values = series
      .map((p) => (Array.isArray(p) ? p[1] : p))
      .filter((v) => typeof v === 'number' && !Number.isNaN(v));
    if (values.length < 2) return '<div class="sparkline-wrap"></div>';

    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const width = 260;
    const height = 44;

    const coords = values.map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / span) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const stroke = isUp === null ? '#94a3b8' : isUp ? 'var(--up)' : 'var(--down)';
    return `
      <div class="sparkline-wrap" aria-hidden="true">
        <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
          <polyline
            fill="none"
            stroke="${stroke}"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            points="${coords.join(' ')}"
          />
        </svg>
      </div>
    `;
  }

  function dirClass(val) {
    if (val == null || Math.abs(Number(val)) < 1e-6) return 'flat';
    return Number(val) > 0 ? 'up' : 'down';
  }

  function renderHeroManager() {
    el.heroManager.innerHTML = state.heroSymbols.map((sym, idx) => `
      <div class="list-manager-row">
        <div>
          <div class="list-manager-name">${sym === 'TXF-AH' ? '台指夜盤 (TXF-AH)' : sym === 'TXF' ? '台指日盤 (TXF)' : sym}</div>
          <div class="list-manager-sub">${state.quotes[sym]?.name || marketLabel(detectMarket(sym))}</div>
        </div>
        <div class="row-actions">
          <button class="ctrl-btn" type="button" data-hm-action="up" data-symbol="${sym}" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="ctrl-btn" type="button" data-hm-action="down" data-symbol="${sym}" ${idx === state.heroSymbols.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="ctrl-btn danger" type="button" data-hm-action="remove" data-symbol="${sym}">移除</button>
        </div>
      </div>
    `).join('');
  }

  function renderHeroCards() {
    el.heroGrid.innerHTML = state.heroSymbols.map((symbol, idx) => {
      const q = state.quotes[symbol];
      const cfg = PROXY_MAP[symbol];
      const isTxf = symbol === 'TXF-AH' || symbol === 'TXF';

      const editBar = state.editMode ? `
        <div class="edit-controls">
          <button class="ctrl-btn" type="button" data-hero-action="up" data-symbol="${symbol}" ${idx === 0 ? 'disabled' : ''}>↑ 上移</button>
          <button class="ctrl-btn" type="button" data-hero-action="down" data-symbol="${symbol}" ${idx === state.heroSymbols.length - 1 ? 'disabled' : ''}>↓ 下移</button>
          <button class="ctrl-btn danger" type="button" data-hero-action="remove" data-symbol="${symbol}">移除</button>
        </div>
      ` : '';

      if (isTxf) {
        const title = symbol === 'TXF-AH' ? '台指夜盤' : '台指日盤';
        if (!q || q.price == null) {
          return `
            <article class="hero-card">
              <div class="hero-top-line">
                <div class="hero-title-group">
                  <span class="symbol-title">${title}</span>
                  <span class="badge">TAIFEX</span>
                </div>
                <div class="price-main">--</div>
              </div>
              ${editBar}
            </article>
          `;
        }
        const dClass = dirClass(q.change);
        const hiLo = q.high != null && q.low != null
          ? `高低 ${formatNumber(q.high, 0)} / ${formatNumber(q.low, 0)}${q.volume != null ? ` · ${formatNumber(q.volume, 0)}口` : ''}`
          : `昨收 ${formatNumber(q.prevClose, 0)}`;

        return `
          <article class="hero-card">
            <div class="hero-top-line">
              <div class="hero-title-group">
                <span class="symbol-title">${title}</span>
                <span class="badge">${q.contract || '近月'}</span>
              </div>
              <div class="price-main">${formatNumber(q.price, 0)}</div>
            </div>
            <div class="hero-bottom-line">
              <span class="hero-meta-text">${hiLo}</span>
              <span class="change-pill ${dClass}">${formatSigned(q.change, 0)} (${formatSigned(q.changePct, 2, '%')})</span>
            </div>
            ${editBar}
          </article>
        `;
      }

      const est = computeEstimatedQuote(symbol);
      const market = detectMarket(symbol);

      if (!q || q.price == null) {
        return `
          <article class="hero-card">
            <div class="hero-top-line">
              <div class="hero-title-group">
                <span class="symbol-title">${symbol}</span>
                <span class="badge">${marketLabel(market)}</span>
              </div>
              <div class="price-main">--</div>
            </div>
            ${editBar}
          </article>
        `;
      }

      const dClass = dirClass(est?.displayChangePct);
      const ccy = q.currency || cfg?.currency || 'USD';
      const twdPrice = state.settings.showTwd ? convertToTwd(est.displayPrice, ccy) : null;
      const metaParts = [];
      if (est.isEstimated) metaParts.push(`官方 ${currencySymbol(ccy)}${formatNumber(q.price)}`);
      else if (q.session && q.session !== '盤中') metaParts.push(q.session);
      if (twdPrice) metaParts.push(`≈NT$${formatNumber(twdPrice, 0)}`);

      return `
        <article class="hero-card">
          <div class="hero-top-line">
            <div class="hero-title-group">
              <span class="symbol-title">${symbol}</span>
              <span class="badge">${est.isEstimated ? '推算' : (q.session && q.session !== '盤中' ? q.session : ccy)}</span>
            </div>
            <div class="price-main"><span class="price-currency">${currencySymbol(ccy)}</span>${formatNumber(est.displayPrice)}</div>
          </div>
          <div class="hero-bottom-line">
            <span class="hero-meta-text">${metaParts.join(' · ') || q.name || symbol}</span>
            <span class="change-pill ${dClass}">${formatSigned(est.displayChange)} (${formatSigned(est.displayChangePct, 2, '%')})</span>
          </div>
          ${editBar}
        </article>
      `;
    }).join('');
  }

  function renderCustomListsBar() {
    const active = getActiveList();
    const pills = state.lists.map((list) => `
      <button
        class="list-pill ${list.id === active.id ? 'active' : ''}"
        type="button"
        role="tab"
        aria-selected="${list.id === active.id}"
        data-list-id="${list.id}"
      >
        <span>${list.name}</span>
        <span class="list-count">${list.items.length}</span>
      </button>
    `).join('');

    el.customListsBar.innerHTML = `${pills}<button class="list-pill add-list-pill" type="button" data-action="new-list">＋</button>`;
  }

  function renderListManager() {
    el.listManager.innerHTML = state.lists.map((list) => `
      <div class="list-manager-row">
        <div class="list-manager-info">
          <div class="list-manager-name">${list.name}</div>
          <div class="list-manager-sub">${list.items.length} 檔標的</div>
        </div>
        <div class="row-actions">
          <button class="mini-btn" type="button" data-list-action="rename" data-list-id="${list.id}">改名</button>
          ${state.lists.length > 1 ? `<button class="mini-btn danger" type="button" data-list-action="delete" data-list-id="${list.id}">刪除</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  function renderWatchlist() {
    renderCustomListsBar();
    const activeList = getActiveList();
    const items = activeList.items;

    if (items.length === 0) {
      el.watchlist.innerHTML = `<div class="empty-state">「${activeList.name}」目前沒有標的，點上方「＋ 標的」加入。</div>`;
      return;
    }

    el.watchlist.innerHTML = items.map((item, idx) => {
      const sym = item.symbol;
      const q = state.quotes[sym];
      const market = detectMarket(sym);
      const est = computeEstimatedQuote(sym);
      const holding = state.holdings[sym];

      const price = est ? est.displayPrice : q?.price;
      const changePct = est ? est.displayChangePct : q?.changePct;
      const change = est ? est.displayChange : q?.change;
      const ccy = q?.currency || (market === 'EU' ? 'EUR' : market === 'TW' ? 'PTS' : 'USD');
      const dClass = dirClass(changePct);
      const digits = ccy === 'PTS' ? 0 : 2;
      const twdPrice = state.settings.showTwd && price != null ? convertToTwd(price, ccy) : null;
      const isPinned = state.heroSymbols.includes(sym);

      let holdingLine = '';
      if (holding && holding.shares > 0 && price != null) {
        const mv = price * holding.shares;
        const pnl = holding.cost > 0 ? mv - holding.cost * holding.shares : null;
        holdingLine = `
          <div class="quote-holding-line">
            <span>持股 ${holding.shares} 股 · 市值 ${currencySymbol(ccy)}${formatNumber(mv)}</span>
            ${pnl !== null ? `<span>損益 ${formatSigned(pnl)}</span>` : ''}
          </div>
        `;
      }

      const editBar = state.editMode ? `
        <div class="edit-controls">
          <button class="ctrl-btn" type="button" data-action="move-up" data-symbol="${sym}" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="ctrl-btn" type="button" data-action="move-down" data-symbol="${sym}" ${idx === items.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="ctrl-btn ${isPinned ? 'pinned' : ''}" type="button" data-action="pin" data-symbol="${sym}">${isPinned ? '★ 看板' : '☆ 看板'}</button>
          <button class="ctrl-btn danger" type="button" data-action="remove" data-symbol="${sym}">移除</button>
        </div>
      ` : '';

      return `
        <div class="quote-row" data-symbol="${sym}">
          <div class="quote-main-tap" data-action="holding" data-symbol="${sym}">
            <div class="quote-left">
              <div class="quote-sym-line">
                <span class="quote-sym">${sym === 'TXF-AH' ? '台指夜盤' : sym === 'TXF' ? '台指日盤' : sym}</span>
                ${est?.isEstimated ? '<span class="market-tag">推算</span>' : ''}
                ${q?.session && q.session !== '盤中' ? `<span class="market-tag">${q.session}</span>` : ''}
              </div>
              <div class="quote-name">${item.name || q?.name || sym}</div>
            </div>

            <div class="quote-right">
              <div class="quote-price">
                ${price != null ? `${currencySymbol(ccy)}${formatNumber(price, digits)}` : '--'}
              </div>
              <div class="quote-change-row">
                ${twdPrice ? `<span class="quote-twd">≈NT$${formatNumber(twdPrice, 0)}</span>` : ''}
                <span class="change-pill ${dClass}" style="padding:2px 7px;font-size:0.74rem;">
                  ${changePct != null ? formatSigned(changePct, 2, '%') : '--'}
                </span>
              </div>
            </div>
          </div>
          ${holdingLine}
          ${editBar}
        </div>
      `;
    }).join('');
  }

  function renderHeaderStatus(statusType, summaryText) {
    el.statusDot.className = `status-dot ${statusType}`;
    el.sourceSummary.textContent = summaryText;
    el.lastUpdate.textContent = state.meta.generatedAt
      ? `資料時間 ${formatTime(state.meta.generatedAt)}`
      : `更新 ${formatTime(Date.now())}`;
    el.fxPill.textContent = state.fx.USD_TWD
      ? `匯率 ${formatNumber(state.fx.USD_TWD, 2)}`
      : '匯率 --';
  }

  function renderAll() {
    applyColorScheme();
    updateMarketStatusPills();
    renderHeroCards();
    renderWatchlist();
  }

  function collectRequestedSymbols() {
    const allListSymbols = state.lists.flatMap((l) => l.items.map((w) => w.symbol));
    const set = new Set([
      ...state.heroSymbols,
      ...allListSymbols,
      'SPY', 'QQQM', 'QQQ', 'ES=F', 'NQ=F',
      'TXF-AH', 'TXF', '^TWII',
      'TWD=X', 'EURUSD=X', 'GBPUSD=X'
    ]);
    return Array.from(set);
  }

  function ingestPayload(payload, statusType, label) {
    if (!payload || !payload.quotes) return;
    state.quotes = { ...state.quotes, ...payload.quotes };

    // 更新匯率
    if (payload.fx) {
      state.fx = { ...state.fx, ...payload.fx };
    }
    if (state.quotes['TWD=X']?.price) state.fx.USD_TWD = state.quotes['TWD=X'].price;
    if (state.quotes['EURUSD=X']?.price) state.fx.EUR_USD = state.quotes['EURUSD=X'].price;
    if (state.quotes['GBPUSD=X']?.price) state.fx.GBP_USD = state.quotes['GBPUSD=X'].price;

    state.meta.generatedAt = payload.generatedAt || new Date().toISOString();
    state.meta.sourceLabel = label;

    saveJSON(STORAGE_KEYS.cache, {
      quotes: state.quotes,
      fx: state.fx,
      generatedAt: state.meta.generatedAt
    });

    renderHeaderStatus(statusType, label);
    renderAll();
  }

  async function fetchFromGitHubJson() {
    const res = await fetch(`./data/quotes.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    ingestPayload(data, 'cloud', 'GitHub 雲端定時報價');
  }

  async function fetchFromGas() {
    const baseUrl = (state.settings.gasUrl || '').trim();
    if (!baseUrl) {
      showToast('尚未填寫 Google Apps Script 網址，先改用 GitHub 雲端報價');
      return fetchFromGitHubJson();
    }
    const symbols = collectRequestedSymbols().join(',');
    const sep = baseUrl.includes('?') ? '&' : '?';
    const url = `${baseUrl}${sep}symbols=${encodeURIComponent(symbols)}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
    const data = await res.json();
    ingestPayload(data, 'live', 'Apps Script 即時轉發（Yahoo Finance）');
  }

  async function refreshQuotes(manual = false) {
    if (state.loading) return;
    state.loading = true;
    if (manual) el.refreshBtn.classList.add('spinning');

    try {
      if (state.settings.provider === 'gas') {
        await fetchFromGas();
      } else {
        await fetchFromGitHubJson();
      }
      if (manual) showToast('報價已更新');
    } catch (err) {
      console.error(err);
      renderHeaderStatus('warn', '連線異常，顯示本機快取');
      if (manual) showToast(`更新失敗：${err.message}`);
    } finally {
      state.loading = false;
      el.refreshBtn.classList.remove('spinning');
    }
  }

  function scheduleAutoRefresh() {
    if (state.timerId) clearInterval(state.timerId);
    const ms = Number(state.settings.intervalMs || 0);
    if (ms > 0) {
      state.timerId = setInterval(() => {
        if (!document.hidden) refreshQuotes(false);
      }, ms);
    }
  }

  function syncSettingsForm() {
    el.themeSelect.value = state.settings.theme === 'light' ? 'light' : 'dark';
    el.providerSelect.value = state.settings.provider === 'gas' ? 'gas' : 'github';
    el.gasUrlInput.value = state.settings.gasUrl || '';
    el.intervalSelect.value = String(state.settings.intervalMs);
    el.colorSchemeSelect.value = state.settings.colorScheme;
    el.showTwdCheckbox.checked = Boolean(state.settings.showTwd);
    toggleProviderFields();
  }

  function toggleProviderFields() {
    el.gasUrlField.hidden = el.providerSelect.value !== 'gas';
  }

  function openHoldingModal(symbol) {
    const current = state.holdings[symbol] || { shares: '', cost: '' };
    el.holdingTitle.textContent = `${symbol} 持股試算`;
    el.holdingSymbol.value = symbol;
    el.holdingShares.value = current.shares || '';
    el.holdingCost.value = current.cost || '';
    el.holdingModal.hidden = false;
  }

  function bindEvents() {
    el.refreshBtn.addEventListener('click', () => refreshQuotes(true));

    el.editModeBtn.addEventListener('click', () => {
      state.editMode = !state.editMode;
      el.editModeBtn.classList.toggle('active', state.editMode);
      el.editModeBtn.textContent = state.editMode ? '完成' : '編輯';
      renderAll();
    });

    el.heroGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hero-action]');
      if (!btn) return;
      const { heroAction, symbol } = btn.dataset;
      const idx = state.heroSymbols.indexOf(symbol);
      if (idx < 0) return;

      if (heroAction === 'remove') {
        if (state.heroSymbols.length <= 1) {
          showToast('核心看板至少須保留 1 檔標的');
          return;
        }
        state.heroSymbols.splice(idx, 1);
      } else if (heroAction === 'up' && idx > 0) {
        [state.heroSymbols[idx - 1], state.heroSymbols[idx]] = [state.heroSymbols[idx], state.heroSymbols[idx - 1]];
      } else if (heroAction === 'down' && idx < state.heroSymbols.length - 1) {
        [state.heroSymbols[idx + 1], state.heroSymbols[idx]] = [state.heroSymbols[idx], state.heroSymbols[idx + 1]];
      }
      saveJSON(STORAGE_KEYS.heroSymbols, state.heroSymbols);
      renderAll();
    });

    el.settingsBtn.addEventListener('click', () => {
      syncSettingsForm();
      el.settingsModal.hidden = false;
    });

    el.closeSettingsBtn.addEventListener('click', () => {
      el.settingsModal.hidden = true;
    });

    el.settingsModal.addEventListener('click', (e) => {
      if (e.target === el.settingsModal) el.settingsModal.hidden = true;
    });

    el.providerSelect.addEventListener('change', toggleProviderFields);

    el.manageHeroBtn.addEventListener('click', () => {
      renderHeroManager();
      el.heroModal.hidden = false;
    });

    el.closeHeroModalBtn.addEventListener('click', () => {
      el.heroModal.hidden = true;
    });

    el.heroModal.addEventListener('click', (e) => {
      if (e.target === el.heroModal) el.heroModal.hidden = true;
    });

    el.addHeroForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const sym = el.newHeroSymbolInput.value.trim().toUpperCase();
      if (!sym) return;
      if (state.heroSymbols.includes(sym)) {
        showToast(`${sym} 已在核心看板中`);
        return;
      }
      state.heroSymbols.push(sym);
      saveJSON(STORAGE_KEYS.heroSymbols, state.heroSymbols);
      el.newHeroSymbolInput.value = '';
      renderHeroManager();
      renderAll();
      showToast(`已加入 ${sym} 至核心看板`);
      refreshQuotes(false);
    });

    el.heroManager.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hm-action]');
      if (!btn) return;
      const { hmAction, symbol } = btn.dataset;
      const idx = state.heroSymbols.indexOf(symbol);
      if (idx < 0) return;

      if (hmAction === 'remove') {
        if (state.heroSymbols.length <= 1) {
          showToast('核心看板至少須保留 1 檔標的');
          return;
        }
        state.heroSymbols.splice(idx, 1);
      } else if (hmAction === 'up' && idx > 0) {
        [state.heroSymbols[idx - 1], state.heroSymbols[idx]] = [state.heroSymbols[idx], state.heroSymbols[idx - 1]];
      } else if (hmAction === 'down' && idx < state.heroSymbols.length - 1) {
        [state.heroSymbols[idx + 1], state.heroSymbols[idx]] = [state.heroSymbols[idx], state.heroSymbols[idx + 1]];
      }
      saveJSON(STORAGE_KEYS.heroSymbols, state.heroSymbols);
      renderHeroManager();
      renderAll();
    });

    el.settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      state.settings = {
        theme: el.themeSelect.value,
        provider: el.providerSelect.value,
        gasUrl: el.gasUrlInput.value.trim(),
        intervalMs: Number(el.intervalSelect.value),
        colorScheme: el.colorSchemeSelect.value,
        showTwd: el.showTwdCheckbox.checked
      };
      saveJSON(STORAGE_KEYS.settings, state.settings);
      el.settingsModal.hidden = true;
      applyColorScheme();
      scheduleAutoRefresh();
      refreshQuotes(true);
    });

    el.resetDefaultBtn.addEventListener('click', () => {
      state.lists = structuredClone(DEFAULT_LISTS);
      state.heroSymbols = structuredClone(DEFAULT_HERO_SYMBOLS);
      state.activeListId = state.lists[0].id;
      saveLists();
      saveJSON(STORAGE_KEYS.heroSymbols, state.heroSymbols);
      renderAll();
      showToast('已恢復預設清單與核心看板');
    });

    el.copyGasCodeBtn.addEventListener('click', async () => {
      try {
        const res = await fetch('./gas/Code.gs', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const codeText = await res.text();
        await navigator.clipboard.writeText(codeText);
        showToast('已複製 Code.gs！請貼到 script.google.com 部署');
      } catch (err) {
        showToast('複製失敗，請從 GitHub 專案內的 gas/Code.gs 複製');
      }
    });

    const addSymbolToActiveList = (rawSymbol) => {
      const sym = String(rawSymbol || '').trim().toUpperCase();
      if (!sym) return;
      const activeList = getActiveList();
      if (activeList.items.some((w) => w.symbol === sym)) {
        showToast(`${sym} 已在「${activeList.name}」清單中`);
        return;
      }
      activeList.items.push({ symbol: sym, name: state.quotes[sym]?.name || sym });
      saveLists();
      renderWatchlist();
      showToast(`已加入 ${sym} 至「${activeList.name}」`);
      refreshQuotes(false);
    };

    el.toggleAddBtn.addEventListener('click', () => {
      el.addForm.hidden = !el.addForm.hidden;
      if (!el.addForm.hidden) el.symbolInput.focus();
    });

    el.addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      addSymbolToActiveList(el.symbolInput.value);
      el.symbolInput.value = '';
      el.addForm.hidden = true;
    });

    el.quickPicks.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-quick]');
      if (!btn) return;
      addSymbolToActiveList(btn.dataset.quick);
    });

    el.customListsBar.addEventListener('click', (e) => {
      const addBtn = e.target.closest('button[data-action="new-list"]');
      if (addBtn) {
        renderListManager();
        el.listModal.hidden = false;
        el.newListNameInput.focus();
        return;
      }
      const pill = e.target.closest('button[data-list-id]');
      if (!pill) return;
      state.activeListId = pill.dataset.listId;
      saveLists();
      renderWatchlist();
    });

    el.manageListsBtn.addEventListener('click', () => {
      renderListManager();
      el.listModal.hidden = false;
    });

    el.closeListModalBtn.addEventListener('click', () => {
      el.listModal.hidden = true;
    });

    el.listModal.addEventListener('click', (e) => {
      if (e.target === el.listModal) el.listModal.hidden = true;
    });

    el.createListForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el.newListNameInput.value.trim();
      if (!name) return;
      const newList = {
        id: `list-${Date.now()}`,
        name,
        items: []
      };
      state.lists.push(newList);
      state.activeListId = newList.id;
      saveLists();
      el.newListNameInput.value = '';
      renderListManager();
      renderWatchlist();
      showToast(`已建立清單「${name}」`);
    });

    el.listManager.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-list-action]');
      if (!btn) return;
      const { listAction, listId } = btn.dataset;
      const target = state.lists.find((l) => l.id === listId);
      if (!target) return;

      if (listAction === 'rename') {
        const nextName = window.prompt('輸入新的清單名稱：', target.name);
        if (nextName && nextName.trim()) {
          target.name = nextName.trim().slice(0, 24);
          saveLists();
          renderListManager();
          renderWatchlist();
          showToast('已更新清單名稱');
        }
      } else if (listAction === 'delete') {
        if (state.lists.length <= 1) {
          showToast('至少須保留一個清單');
          return;
        }
        state.lists = state.lists.filter((l) => l.id !== listId);
        if (state.activeListId === listId) {
          state.activeListId = state.lists[0].id;
        }
        saveLists();
        renderListManager();
        renderWatchlist();
        showToast(`已刪除清單「${target.name}」`);
      }
    });

    el.watchlist.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const { action, symbol } = target.dataset;
      const activeList = getActiveList();

      if (action === 'remove') {
        activeList.items = activeList.items.filter((w) => w.symbol !== symbol);
        saveLists();
        renderWatchlist();
        showToast(`已從「${activeList.name}」移除 ${symbol}`);
      } else if (action === 'holding') {
        if (state.editMode) return;
        openHoldingModal(symbol);
      } else if (action === 'pin') {
        const idx = state.heroSymbols.indexOf(symbol);
        if (idx >= 0) {
          if (state.heroSymbols.length <= 1) {
            showToast('頂部看板至少須保留 1 檔標的');
            return;
          }
          state.heroSymbols.splice(idx, 1);
          showToast(`已將 ${symbol} 移出頂部看板`);
        } else {
          state.heroSymbols.push(symbol);
          showToast(`已將 ${symbol} 釘選至頂部看板`);
        }
        saveJSON(STORAGE_KEYS.heroSymbols, state.heroSymbols);
        renderAll();
      } else if (action === 'move-up' || action === 'move-down') {
        const idx = activeList.items.findIndex((w) => w.symbol === symbol);
        if (idx < 0) return;
        const swapIdx = action === 'move-up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= activeList.items.length) return;
        const temp = activeList.items[idx];
        activeList.items[idx] = activeList.items[swapIdx];
        activeList.items[swapIdx] = temp;
        saveLists();
        renderWatchlist();
      }
    });

    el.closeHoldingBtn.addEventListener('click', () => {
      el.holdingModal.hidden = true;
    });

    el.holdingModal.addEventListener('click', (e) => {
      if (e.target === el.holdingModal) el.holdingModal.hidden = true;
    });

    el.holdingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const sym = el.holdingSymbol.value;
      const shares = parseFloat(el.holdingShares.value);
      const cost = parseFloat(el.holdingCost.value);
      if (shares > 0) {
        state.holdings[sym] = { shares, cost: Number.isNaN(cost) ? 0 : cost };
      } else {
        delete state.holdings[sym];
      }
      saveJSON(STORAGE_KEYS.holdings, state.holdings);
      el.holdingModal.hidden = true;
      renderAll();
      showToast(`已更新 ${sym} 持股`);
    });

    el.clearHoldingBtn.addEventListener('click', () => {
      const sym = el.holdingSymbol.value;
      delete state.holdings[sym];
      saveJSON(STORAGE_KEYS.holdings, state.holdings);
      el.holdingModal.hidden = true;
      renderAll();
      showToast(`已清除 ${sym} 持股`);
    });

    // PWA 安裝按鈕（移至設定面板內，不佔頂部空間）
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredPrompt = e;
      if (el.installRow) el.installRow.hidden = false;
    });

    el.installBtn.addEventListener('click', async () => {
      if (!state.deferredPrompt) return;
      state.deferredPrompt.prompt();
      await state.deferredPrompt.userChoice;
      state.deferredPrompt = null;
      if (el.installRow) el.installRow.hidden = true;
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        updateMarketStatusPills();
        refreshQuotes(false);
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker 註冊失敗:', err);
      });
    }
  }

  function init() {
    applyColorScheme();
    updateMarketStatusPills();

    // 先渲染本機快取讓手機開啟瞬間不空白
    const cached = loadJSON(STORAGE_KEYS.cache, null);
    if (cached && cached.quotes) {
      state.quotes = cached.quotes;
      state.fx = cached.fx || state.fx;
      state.meta.generatedAt = cached.generatedAt;
      renderHeaderStatus('cloud', '顯示快取，同步最新報價中...');
      renderAll();
    }

    bindEvents();
    registerServiceWorker();
    refreshQuotes(false);
    scheduleAutoRefresh();
    setInterval(updateMarketStatusPills, 60000);
  }

  init();
})();
