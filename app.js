(() => {
  'use strict';

  const STORAGE_KEYS = {
    settings: 'etf_pwa_settings_v1',
    lists: 'etf_pwa_lists_v6',
    activeListId: 'etf_pwa_active_list_v6',
    heroSymbols: 'etf_pwa_hero_symbols_v1',
    holdings: 'etf_pwa_holdings_v1',
    cache: 'etf_pwa_quote_cache_v1',
    quota: 'etf_pwa_gas_quota_v1'
  };

  const GAS_DAILY_LIMIT = 20000;

  // 內建熱門台股與 ETF 繁中名稱對照表（免聯網秒搜）
  const TW_STOCK_DICT = [
    { symbol: 'TXF-AH', name: '台指期夜盤（近月）' },
    { symbol: '^TWII', name: '台灣加權指數（大盤）' },
    { symbol: '2330.TW', name: '台積電' },
    { symbol: '2412.TW', name: '中華電' },
    { symbol: '2317.TW', name: '鴻海' },
    { symbol: '2454.TW', name: '聯發科' },
    { symbol: '2308.TW', name: '台達電' },
    { symbol: '2382.TW', name: '廣達' },
    { symbol: '2881.TW', name: '富邦金' },
    { symbol: '2882.TW', name: '國泰金' },
    { symbol: '2891.TW', name: '中信金' },
    { symbol: '2886.TW', name: '兆豐金' },
    { symbol: '2884.TW', name: '玉山金' },
    { symbol: '2885.TW', name: '元大金' },
    { symbol: '2892.TW', name: '第一金' },
    { symbol: '2880.TW', name: '華南金' },
    { symbol: '5880.TW', name: '合庫金' },
    { symbol: '2883.TW', name: '凱基金' },
    { symbol: '2887.TW', name: '台新金' },
    { symbol: '2890.TW', name: '永豐金' },
    { symbol: '2303.TW', name: '聯電' },
    { symbol: '3711.TW', name: '日月光投控' },
    { symbol: '3231.TW', name: '緯創' },
    { symbol: '6669.TW', name: '緯穎' },
    { symbol: '2357.TW', name: '華碩' },
    { symbol: '2356.TW', name: '英業達' },
    { symbol: '2376.TW', name: '技嘉' },
    { symbol: '2377.TW', name: '微星' },
    { symbol: '2345.TW', name: '智邦' },
    { symbol: '3017.TW', name: '奇鋐' },
    { symbol: '3008.TW', name: '大立光' },
    { symbol: '2379.TW', name: '瑞昱' },
    { symbol: '3034.TW', name: '聯詠' },
    { symbol: '2327.TW', name: '國巨' },
    { symbol: '2395.TW', name: '研華' },
    { symbol: '2301.TW', name: '光寶科' },
    { symbol: '2353.TW', name: '宏碁' },
    { symbol: '2324.TW', name: '仁寶' },
    { symbol: '2344.TW', name: '華邦電' },
    { symbol: '2408.TW', name: '南亞科' },
    { symbol: '2409.TW', name: '友達' },
    { symbol: '3481.TW', name: '群創' },
    { symbol: '2603.TW', name: '長榮' },
    { symbol: '2609.TW', name: '陽明' },
    { symbol: '2615.TW', name: '萬海' },
    { symbol: '2618.TW', name: '長榮航' },
    { symbol: '2610.TW', name: '華航' },
    { symbol: '2002.TW', name: '中鋼' },
    { symbol: '1101.TW', name: '台泥' },
    { symbol: '1216.TW', name: '統一' },
    { symbol: '2912.TW', name: '統一超' },
    { symbol: '1301.TW', name: '台塑' },
    { symbol: '1303.TW', name: '南亞' },
    { symbol: '1326.TW', name: '台化' },
    { symbol: '6505.TW', name: '台塑化' },
    { symbol: '3045.TW', name: '台灣大' },
    { symbol: '4904.TW', name: '遠傳' },
    { symbol: '2207.TW', name: '和泰車' },
    { symbol: '5871.TW', name: '中租-KY' },
    { symbol: '1519.TW', name: '華城' },
    { symbol: '1513.TW', name: '中興電' },
    { symbol: '0050.TW', name: '元大台灣50' },
    { symbol: '006208.TW', name: '富邦台50' },
    { symbol: '0056.TW', name: '元大高股息' },
    { symbol: '00878.TW', name: '國泰永續高股息' },
    { symbol: '00919.TW', name: '群益台灣精選高息' },
    { symbol: '00929.TW', name: '復華台灣科技優息' },
    { symbol: '00713.TW', name: '元大台灣高息低波' },
    { symbol: '00940.TW', name: '元大台灣價值高息' },
    { symbol: '00915.TW', name: '凱基優選高股息30' },
    { symbol: '00918.TW', name: '大華優利高填息30' },
    { symbol: '00631L.TW', name: '元大台灣50正2' },
    { symbol: '00675L.TW', name: '富邦臺灣加權正2' },
    { symbol: '00757.TW', name: '統一FANG+' },
    { symbol: '00662.TW', name: '富邦NASDAQ' },
    { symbol: '00646.TW', name: '元大S&P500' },
    { symbol: '00830.TW', name: '國泰費城半導體' },
    { symbol: '00679B.TWO', name: '元大美債20年' },
    { symbol: '00687B.TWO', name: '國泰20年美債' },
    { symbol: '00937B.TWO', name: '群益ESG投等債20+' },
    { symbol: '8069.TWO', name: '元太' },
    { symbol: '6488.TWO', name: '環球晶' },
    { symbol: '5274.TWO', name: '信驊' },
    { symbol: '3529.TWO', name: '力旺' }
  ];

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
      primaryProxy: 'QQQ',
      futuresProxy: 'NQ=F',
      currency: 'USD',
      market: 'UK'
    },
    'VWRA.L': {
      name: 'Vanguard FTSE All-World UCITS (USD)',
      primaryProxy: 'VT',
      futuresProxy: 'ES=F',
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
      primaryProxy: 'QQQ',
      futuresProxy: 'NQ=F',
      currency: 'USD',
      market: 'UK'
    },
    'EQQU.L': {
      name: 'Invesco EQQQ NASDAQ-100 UCITS (USD)',
      primaryProxy: 'QQQ',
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
        { symbol: 'EQQU.L', name: 'Invesco NASDAQ 100 (美元)' }
      ]
    },
    {
      id: 'default-tw',
      name: '台股',
      items: [
        { symbol: 'TXF-AH', name: '台指期盤後（近月）' },
        { symbol: '^TWII', name: '台灣加權股價指數' },
        { symbol: '2330.TW', name: '台積電' },
        { symbol: '2412.TW', name: '中華電' },
        { symbol: '0050.TW', name: '元大台灣50' },
        { symbol: '0056.TW', name: '元大高股息' },
        { symbol: '2317.TW', name: '鴻海' },
        { symbol: '2454.TW', name: '聯發科' },
        { symbol: '2308.TW', name: '台達電' },
        { symbol: '2382.TW', name: '廣達' },
        { symbol: '2881.TW', name: '富邦金' },
        { symbol: '2882.TW', name: '國泰金' }
      ]
    }
  ];

  const DEFAULT_SETTINGS = {
    provider: 'github', // 'github' | 'gas'
    gasUrl: '',
    finnhubKey: '',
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
    sortBy: 'default', // 'default' | 'changePct-desc' | 'changePct-asc' | 'price-desc' | 'price-asc'
    lastRenderedPrices: {},
    activeModal: null,
    timerId: null,
    loading: false,
    ws: null,
    wsConnected: false,
    wsSubscribed: new Set(),
    wsReconnectTimer: null,
    wsRenderTimer: null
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
    portfolioBar: document.getElementById('portfolioBar'),
    listHeaderBar: document.getElementById('listHeaderBar'),
    watchlist: document.getElementById('watchlist'),
    refreshBtn: document.getElementById('refreshBtn'),
    editModeBtn: document.getElementById('editModeBtn'),
    settingsBtn: document.getElementById('settingsBtn'),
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
    searchResults: document.getElementById('searchResults'),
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
    quotaText: document.getElementById('quotaText'),
    quotaFill: document.getElementById('quotaFill'),
    quotaEstimate: document.getElementById('quotaEstimate'),
    resetQuotaBtn: document.getElementById('resetQuotaBtn'),
    copyGasCodeBtn: document.getElementById('copyGasCodeBtn'),
    finnhubKeyInput: document.getElementById('finnhubKeyInput'),
    intervalSelect: document.getElementById('intervalSelect'),
    colorSchemeSelect: document.getElementById('colorSchemeSelect'),
    showTwdCheckbox: document.getElementById('showTwdCheckbox'),
    exportBackupBtn: document.getElementById('exportBackupBtn'),
    copyBackupBtn: document.getElementById('copyBackupBtn'),
    importBackupBtn: document.getElementById('importBackupBtn'),
    importFileInput: document.getElementById('importFileInput'),
    resetDefaultBtn: document.getElementById('resetDefaultBtn'),
    holdingModal: document.getElementById('holdingModal'),
    closeHoldingBtn: document.getElementById('closeHoldingBtn'),
    holdingForm: document.getElementById('holdingForm'),
    holdingTitle: document.getElementById('holdingTitle'),
    detailSubtitle: document.getElementById('detailSubtitle'),
    detailOverview: document.getElementById('detailOverview'),
    holdingSymbol: document.getElementById('holdingSymbol'),
    holdingShares: document.getElementById('holdingShares'),
    holdingCost: document.getElementById('holdingCost'),
    removeFromListBtn: document.getElementById('removeFromListBtn'),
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

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function displaySymbol(symbol) {
    if (symbol === 'TXF-AH') return '台指夜盤';
    if (symbol === '^TWII') return '加權指數';
    return symbol;
  }

  function isPointsQuote(symbol, ccy) {
    return ccy === 'PTS' || symbol === 'TXF-AH' || String(symbol || '').startsWith('^');
  }

  function detectMarket(symbol) {
    const s = String(symbol || '').toUpperCase();
    if (s === 'TXF-AH' || s === '^TWII' || s.endsWith('.TW') || s.endsWith('.TWO')) return 'TW';
    if (s.endsWith('.L')) return 'UK';
    if (/\.(DE|AS|PA|MI|SW|MC|BR|VI)$/.test(s)) return 'EU';
    return 'US';
  }

  function marketLabel(market) {
    if (market === 'TW') return '台股 TW';
    if (market === 'UK') return '英股 LSE';
    if (market === 'EU') return '歐股 EU';
    return '美股 US';
  }

  function currencySymbol() {
    // 全部市場股價統一以純數字顯示，右側對齊最乾淨（外幣另於下方顯示 ≈NT$ 換算）
    return '';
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

  // 依據時區自動判斷英、歐、美（含盤前／盤後）與台股／夜盤交易狀態
  function updateMarketStatusPills() {
    const now = new Date();
    const getZonedTime = (timeZone) => {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone,
          weekday: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).formatToParts(now);
        const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
        const hour = Number(map.hour) % 24;
        const minute = Number(map.minute);
        return { weekday: map.weekday, mins: hour * 60 + minute };
      } catch {
        return null;
      }
    };

    const isWeekday = (wd) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(wd);
    const inRange = (tz, openMin, closeMin) => {
      const z = getZonedTime(tz);
      return Boolean(z && isWeekday(z.weekday) && z.mins >= openMin && z.mins <= closeMin);
    };

    const euOpen = inRange('Europe/London', 8 * 60, 16 * 60 + 30);

    // 美股時段（美東時間）：盤前 04:00-09:29、盤中 09:30-16:00、盤後 16:01-20:00、延長夜盤（週日-週四 20:01 至 隔日 03:59）
    const usTime = getZonedTime('America/New_York');
    let usState = 'closed';
    let usText = '美股';
    if (usTime) {
      const wd = usTime.weekday;
      const m = usTime.mins;
      if (isWeekday(wd) && m >= 9 * 60 + 30 && m <= 16 * 60) {
        usState = 'open';
        usText = '美股●';
      } else if (isWeekday(wd) && m >= 4 * 60 && m < 9 * 60 + 30) {
        usState = 'extended';
        usText = '美股盤前●';
      } else if (isWeekday(wd) && m > 16 * 60 && m <= 20 * 60) {
        usState = 'extended';
        usText = '美股盤後●';
      } else if (
        (['Sun', 'Mon', 'Tue', 'Wed', 'Thu'].includes(wd) && m > 20 * 60) ||
        (isWeekday(wd) && m < 4 * 60)
      ) {
        usState = 'extended';
        usText = '美股夜盤●';
      }
    }

    // 台股日盤 09:00-13:30、台指夜盤 週一至五 15:00-23:59 及 週二至六 00:00-05:00
    const twTime = getZonedTime('Asia/Taipei');
    let twState = 'closed';
    let twText = '台股';
    if (twTime) {
      const twDay = isWeekday(twTime.weekday) && twTime.mins >= 9 * 60 && twTime.mins <= 13 * 60 + 30;
      const twNight =
        (isWeekday(twTime.weekday) && twTime.mins >= 15 * 60) ||
        (['Tue', 'Wed', 'Thu', 'Fri', 'Sat'].includes(twTime.weekday) && twTime.mins <= 5 * 60);
      if (twDay) {
        twState = 'open';
        twText = '台股●';
      } else if (twNight) {
        twState = 'open';
        twText = '夜盤●';
      }
    }

    el.marketBar.querySelectorAll('.market-pill').forEach((pill) => {
      const m = pill.dataset.market;
      pill.classList.remove('open', 'extended');
      if (m === 'EU') {
        if (euOpen) pill.classList.add('open');
        pill.textContent = euOpen ? '歐股●' : '歐股';
      } else if (m === 'US') {
        if (usState !== 'closed') pill.classList.add(usState);
        pill.textContent = usText;
      } else if (m === 'TW') {
        if (twState !== 'closed') pill.classList.add(twState);
        pill.textContent = twText;
      }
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
      !(primary && primary.wsLive) &&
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
    if (ccy === 'TWD' || ccy === 'PTS') return null;
    if (ccy === 'USD') return price * state.fx.USD_TWD;
    if (ccy === 'EUR' && state.fx.EUR_USD) return price * state.fx.EUR_USD * state.fx.USD_TWD;
    if (ccy === 'GBP' && state.fx.GBP_USD) return price * state.fx.GBP_USD * state.fx.USD_TWD;
    if (ccy === 'GBX' && state.fx.GBP_USD) return (price / 100) * state.fx.GBP_USD * state.fx.USD_TWD;
    return null;
  }

  function dirClass(val) {
    if (val == null || Math.abs(Number(val)) < 1e-6) return 'flat';
    return Number(val) > 0 ? 'up' : 'down';
  }

  function renderHeroManager() {
    el.heroManager.innerHTML = state.heroSymbols.map((sym, idx) => `
      <div class="list-manager-row">
        <div>
          <div class="list-manager-name">${escapeHtml(displaySymbol(sym))}</div>
          <div class="list-manager-sub">${escapeHtml(state.quotes[sym]?.name || marketLabel(detectMarket(sym)))}</div>
        </div>
        <div class="row-actions">
          <button class="ctrl-btn" type="button" data-hm-action="up" data-symbol="${escapeHtml(sym)}" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="ctrl-btn" type="button" data-hm-action="down" data-symbol="${escapeHtml(sym)}" ${idx === state.heroSymbols.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="ctrl-btn danger" type="button" data-hm-action="remove" data-symbol="${escapeHtml(sym)}">移除</button>
        </div>
      </div>
    `).join('');
  }

  function getTickFlashClass(key, price) {
    if (price == null) return '';
    const prev = state.lastRenderedPrices[key];
    state.lastRenderedPrices[key] = price;
    if (prev == null || Math.abs(price - prev) < 1e-6) return '';
    return price > prev ? 'tick-up' : 'tick-down';
  }

  function renderPortfolioSummary() {
    let totalMv = 0;
    let totalInvested = 0;
    let count = 0;
    for (const [sym, h] of Object.entries(state.holdings)) {
      if (!h || !(h.shares > 0)) continue;
      const q = state.quotes[sym];
      const est = computeEstimatedQuote(sym);
      const price = est ? est.displayPrice : q?.price;
      if (price == null) continue;
      const market = detectMarket(sym);
      const ccy = q?.currency || (market === 'TW' ? 'TWD' : 'USD');
      const unitTwd = ccy === 'TWD' ? price : convertToTwd(price, ccy);
      if (unitTwd == null) continue;
      totalMv += unitTwd * h.shares;
      totalInvested += Number(h.investedTwd || 0);
      count++;
    }
    if (count === 0) {
      el.portfolioBar.hidden = true;
      return;
    }
    const pnl = totalInvested > 0 ? totalMv - totalInvested : null;
    const pnlPct = pnl != null ? (pnl / totalInvested) * 100 : null;
    const dClass = dirClass(pnl);
    el.portfolioBar.hidden = false;
    el.portfolioBar.innerHTML = `
      <span class="portfolio-mv">總市值 <strong>NT$${formatNumber(totalMv, 0)}</strong></span>
      ${pnl != null ? `<span class="change-pill ${dClass}">${formatSigned(pnl, 0)} (${formatSigned(pnlPct, 2, '%')})</span>` : `<span class="portfolio-mv">${count} 檔持股</span>`}
    `;
  }

  function renderHeroCards() {
    el.heroGrid.innerHTML = state.heroSymbols.map((symbol, idx) => {
      const q = state.quotes[symbol];
      const cfg = PROXY_MAP[symbol];
      const isTxf = symbol === 'TXF-AH';
      const title = displaySymbol(symbol);

      const editBar = state.editMode ? `
        <div class="edit-controls">
          <button class="ctrl-btn" type="button" data-hero-action="up" data-symbol="${escapeHtml(symbol)}" ${idx === 0 ? 'disabled' : ''}>↑ 上移</button>
          <button class="ctrl-btn" type="button" data-hero-action="down" data-symbol="${escapeHtml(symbol)}" ${idx === state.heroSymbols.length - 1 ? 'disabled' : ''}>↓ 下移</button>
          <button class="ctrl-btn danger" type="button" data-hero-action="remove" data-symbol="${escapeHtml(symbol)}">移除</button>
        </div>
      ` : '';

      if (isTxf) {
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
          <article class="hero-card" data-open-detail="${escapeHtml(symbol)}" style="cursor:pointer;">
            <div class="hero-top-line">
              <div class="hero-title-group">
                <span class="symbol-title">${title}</span>
                <span class="badge">${escapeHtml(q.contract || '近月')}</span>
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
                <span class="symbol-title">${escapeHtml(title)}</span>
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
      const ccySym = currencySymbol(ccy, symbol);
      const heroDigits = est.isEstimated && est.displayPrice < 100 ? 3 : 2;
      const twdPrice = state.settings.showTwd && !isPointsQuote(symbol, ccy)
        ? convertToTwd(est.displayPrice, ccy)
        : null;
      const metaParts = [];
      if (est.isEstimated && est.proxySymbol && est.proxyPrice != null) {
        metaParts.push(`${est.proxySymbol} ${formatNumber(est.proxyPrice)}`);
      }
      if (est.isEstimated) metaParts.push(`官方 ${formatNumber(q.price)}`);
      else if (q.session && q.session !== '盤中') metaParts.push(q.session);
      if (twdPrice) metaParts.push(`≈NT$${formatNumber(twdPrice, 0)}`);

      const heroFlash = getTickFlashClass(`hero:${symbol}`, est.displayPrice);

      return `
        <article class="hero-card" data-open-detail="${escapeHtml(symbol)}" style="cursor:pointer;">
          <div class="hero-top-line">
            <div class="hero-title-group">
              <span class="symbol-title">${escapeHtml(title)}</span>
              <span class="badge">${est.isEstimated ? '推算' : (q.session && q.session !== '盤中' ? q.session : (isPointsQuote(symbol, ccy) ? '指數' : ccy))}</span>
            </div>
            <div class="price-main ${heroFlash}"><span class="price-currency">${ccySym}</span>${formatNumber(est.displayPrice, heroDigits)}</div>
          </div>
          <div class="hero-bottom-line">
            <span class="hero-meta-text">${escapeHtml(metaParts.join(' · ') || q.name || title)}</span>
            <span class="change-pill ${dClass}">${formatSigned(est.displayChange)} (${formatSigned(est.displayChangePct, 2, '%')})</span>
          </div>
          ${editBar}
        </article>
      `;
    }).join('');
  }

  function renderCustomListsBar() {
    const active = getActiveList();
    el.customListsBar.innerHTML = state.lists.map((list) => `
      <button
        class="list-pill ${list.id === active.id ? 'active' : ''}"
        type="button"
        role="tab"
        aria-selected="${list.id === active.id}"
        data-list-id="${escapeHtml(list.id)}"
      >
        <span>${escapeHtml(list.name)}</span>
        <span class="list-count">${list.items.length}</span>
      </button>
    `).join('');
  }

  function renderListManager() {
    el.listManager.innerHTML = state.lists.map((list) => `
      <div class="list-manager-row">
        <div class="list-manager-info">
          <div class="list-manager-name">${escapeHtml(list.name)}</div>
          <div class="list-manager-sub">${list.items.length} 檔標的</div>
        </div>
        <div class="row-actions">
          <button class="ctrl-btn" type="button" data-list-action="rename" data-list-id="${escapeHtml(list.id)}">改名</button>
          ${state.lists.length > 1 ? `<button class="ctrl-btn danger" type="button" data-list-action="delete" data-list-id="${escapeHtml(list.id)}">刪除</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  function renderWatchlist() {
    renderCustomListsBar();
    renderPortfolioSummary();
    const activeList = getActiveList();
    let items = [...activeList.items];

    if (!state.editMode && state.sortBy !== 'default') {
      const getVal = (sym, field) => {
        const est = computeEstimatedQuote(sym);
        const q = state.quotes[sym];
        if (field === 'price') return est ? est.displayPrice : (q?.price ?? -Infinity);
        return est ? est.displayChangePct : (q?.changePct ?? -Infinity);
      };
      const [field, dir] = state.sortBy.split('-');
      items.sort((a, b) => {
        const va = getVal(a.symbol, field);
        const vb = getVal(b.symbol, field);
        return dir === 'desc' ? vb - va : va - vb;
      });
    }

    el.listHeaderBar.querySelectorAll('.sort-btn').forEach((btn) => {
      const key = btn.dataset.sort;
      const isDesc = state.sortBy === `${key}-desc`;
      const isAsc = state.sortBy === `${key}-asc`;
      btn.classList.toggle('active', isDesc || isAsc);
      const label = key === 'price' ? '最新價' : '漲跌幅';
      btn.textContent = isDesc ? `${label} ↓` : isAsc ? `${label} ↑` : `${label} ⇅`;
    });

    if (items.length === 0) {
      el.watchlist.innerHTML = `<div class="empty-state">「${escapeHtml(activeList.name)}」目前沒有標的，點上方「＋ 標的」加入。</div>`;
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
      const ccy = q?.currency || (market === 'EU' ? 'EUR' : market === 'TW' ? (sym === 'TXF-AH' ? 'PTS' : 'TWD') : 'USD');
      const ccySym = currencySymbol(ccy, sym);
      const dClass = dirClass(changePct);
      const digits = sym === 'TXF-AH' ? 0 : (est?.isEstimated && price != null && price < 100 ? 3 : 2);
      const twdPrice = state.settings.showTwd && price != null && !isPointsQuote(sym, ccy)
        ? convertToTwd(price, ccy)
        : null;
      const isPinned = state.heroSymbols.includes(sym);

      let holdingLine = '';
      if (holding && holding.shares > 0 && price != null) {
        const unitTwd = ccy === 'TWD' ? price : convertToTwd(price, ccy);
        const mvTwd = unitTwd != null ? unitTwd * holding.shares : null;
        const investedTwd = Number(holding.investedTwd || 0);
        const pnlTwd = mvTwd != null && investedTwd > 0 ? mvTwd - investedTwd : null;
        const pnlPct = pnlTwd != null && investedTwd > 0 ? (pnlTwd / investedTwd) * 100 : null;
        const pnlColor = pnlTwd == null ? '' : pnlTwd > 0 ? 'color:var(--up);font-weight:700;' : pnlTwd < 0 ? 'color:var(--down);font-weight:700;' : '';
        holdingLine = `
          <div class="quote-holding-line">
            <span>持股 ${holding.shares} 股${mvTwd != null ? ` · 市值 NT$${formatNumber(mvTwd, 0)}` : ''}</span>
            ${pnlTwd != null ? `<span style="${pnlColor}">${formatSigned(pnlTwd, 0)} (${formatSigned(pnlPct, 2, '%')})</span>` : ''}
          </div>
        `;
      }

      const editBar = state.editMode ? `
        <div class="edit-controls">
          <button class="ctrl-btn" type="button" data-action="move-up" data-symbol="${escapeHtml(sym)}" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="ctrl-btn" type="button" data-action="move-down" data-symbol="${escapeHtml(sym)}" ${idx === items.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="ctrl-btn ${isPinned ? 'pinned' : ''}" type="button" data-action="pin" data-symbol="${escapeHtml(sym)}">${isPinned ? '★ 看板' : '☆ 看板'}</button>
          <button class="ctrl-btn danger" type="button" data-action="remove" data-symbol="${escapeHtml(sym)}">移除</button>
        </div>
      ` : '';

      return `
        <div class="quote-row" data-symbol="${escapeHtml(sym)}">
          <div class="quote-main-tap" data-action="holding" data-symbol="${escapeHtml(sym)}">
            <div class="quote-left">
              <div class="quote-sym-line">
                <span class="quote-sym">${escapeHtml(displaySymbol(sym))}</span>
                ${est?.isEstimated ? '<span class="market-tag">推算</span>' : ''}
                ${q?.session && q.session !== '盤中' ? `<span class="market-tag">${escapeHtml(q.session)}</span>` : ''}
              </div>
              <div class="quote-name">${escapeHtml(item.name || q?.name || sym)}</div>
            </div>

            <div class="quote-right">
              <div class="quote-price ${getTickFlashClass(`list:${sym}`, price)}">
                ${price != null ? `${ccySym}${formatNumber(price, digits)}` : '--'}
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
    el.statusDot.className = `status-dot ${state.wsConnected ? 'live' : statusType}`;
    const wsTag = state.wsConnected ? ' ＋ 美股即時推播' : '';
    el.sourceSummary.textContent = `${summaryText}${wsTag}`;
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
    if (!el.holdingModal.hidden && el.holdingSymbol.value) {
      renderDetailOverview(el.holdingSymbol.value);
    }
  }

  function isUsRegularHoursNow() {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      if (!['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(map.weekday)) return false;
      const mins = (Number(map.hour) % 24) * 60 + Number(map.minute);
      return mins >= 9 * 60 + 30 && mins <= 16 * 60;
    } catch {
      return false;
    }
  }

  function collectRequestedSymbols() {
    const activeItems = getActiveList().items.map((w) => w.symbol);
    const allNeeded = new Set([
      ...state.heroSymbols,
      ...activeItems
    ]);

    // 智慧省額度分工（僅在資料未過期且 15 分鐘內更新過時才略過）：
    // 1. 預設歐股 6 檔已由 GitHub 提供近期基準價（15 分鐘內），不重複耗 Google 額度
    // 2. 美股若已連上 Finnhub WebSocket 且處於美股盤中且已有當日昨收基準，不重複耗 Google 額度
    const nowSec = Math.floor(Date.now() / 1000);
    const skipWsUs = state.wsConnected && isUsRegularHoursNow();
    const filtered = [];
    for (const sym of allNeeded) {
      const existing = state.quotes[sym];
      const isFreshEnough = existing && !existing.fromStaleCache && existing.timestamp && (nowSec - existing.timestamp) < 1800;
      if (PROXY_MAP[sym] && existing && existing.price != null && isFreshEnough) {
        continue;
      }
      if (skipWsUs && state.wsSubscribed.has(sym) && existing && existing.prevClose != null && !existing.fromStaleCache) {
        continue;
      }
      filtered.push(sym);
    }

    return filtered;
  }

  function ingestPayload(payload, statusType, label) {
    if (!payload || !payload.quotes) return;
    let newestTs = state.meta.generatedAt ? new Date(state.meta.generatedAt).getTime() : 0;
    const incomingGenMs = payload.generatedAt ? new Date(payload.generatedAt).getTime() : Date.now();

    for (const [sym, incoming] of Object.entries(payload.quotes)) {
      const existing = state.quotes[sym];
      // 保留既有 52 週高低點與分時序列，避免證交所批次更新時洗掉 GitHub 基準資料
      const preserved = existing ? {
        high52: incoming.high52 ?? existing.high52 ?? null,
        low52: incoming.low52 ?? existing.low52 ?? null,
        series: (Array.isArray(incoming.series) && incoming.series.length > 0) ? incoming.series : (existing.series || [])
      } : {};

      // 嚴格時間戳記保護：絕不用較舊的報價覆蓋較新的報價（無論來自 GitHub、Apps Script 或 Finnhub）
      const existingIsNewer =
        existing &&
        !existing.fromStaleCache &&
        existing.timestamp &&
        incoming.timestamp &&
        existing.timestamp > incoming.timestamp;

      if (existingIsNewer) {
        const prev = incoming.prevClose || existing.prevClose || existing.price;
        const chg = existing.price - prev;
        const chgPct = prev > 0 ? (chg / prev) * 100 : 0;
        state.quotes[sym] = {
          ...incoming,
          ...preserved,
          price: existing.price,
          prevClose: prev,
          change: chg,
          changePct: chgPct,
          timestamp: existing.timestamp,
          wsLive: Boolean(existing.wsLive),
          fromStaleCache: false
        };
      } else {
        state.quotes[sym] = { ...incoming, ...preserved, fromStaleCache: false };
      }
    }

    // 更新匯率
    if (payload.fx) {
      state.fx = { ...state.fx, ...payload.fx };
    }
    if (state.quotes['TWD=X']?.price) state.fx.USD_TWD = state.quotes['TWD=X'].price;
    if (state.quotes['EURUSD=X']?.price) state.fx.EUR_USD = state.quotes['EURUSD=X'].price;
    if (state.quotes['GBPUSD=X']?.price) state.fx.GBP_USD = state.quotes['GBPUSD=X'].price;

    if (incomingGenMs >= newestTs) {
      state.meta.generatedAt = payload.generatedAt || new Date().toISOString();
      state.meta.sourceLabel = label;
    }

    saveJSON(STORAGE_KEYS.cache, {
      quotes: state.quotes,
      fx: state.fx,
      generatedAt: state.meta.generatedAt
    });

    renderHeaderStatus(statusType, state.meta.sourceLabel || label);
    renderAll();
  }

  async function fetchFromGitHubJson() {
    const res = await fetch(`./data/quotes.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    ingestPayload(data, 'cloud', 'GitHub 雲端報價');
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function loadTodayQuota() {
    const today = getTodayKey();
    const saved = loadJSON(STORAGE_KEYS.quota, { date: today, used: 0 });
    if (saved.date !== today) {
      const fresh = { date: today, used: 0 };
      saveJSON(STORAGE_KEYS.quota, fresh);
      return fresh;
    }
    return saved;
  }

  function recordGasUsage(count) {
    const q = loadTodayQuota();
    q.used = (Number(q.used) || 0) + count;
    saveJSON(STORAGE_KEYS.quota, q);
    if (!el.settingsModal.hidden) renderQuotaBox();
  }

  function estimateCallsPerPoll() {
    const syms = collectRequestedSymbols();
    const twStocks = syms.filter((s) => s.endsWith('.TW') || s.endsWith('.TWO'));
    const hasTxf = syms.includes('TXF-AH');
    const others = syms.filter((s) => !s.endsWith('.TW') && !s.endsWith('.TWO') && s !== 'TXF-AH');
    // 台股採證交所批次 API（每 30 檔只算 1 次），台指夜盤算 1 次
    return Math.ceil(twStocks.length / 30) + (hasTxf ? 1 : 0) + others.length;
  }

  function renderQuotaBox() {
    const q = loadTodayQuota();
    const used = Number(q.used) || 0;
    const pct = Math.min(100, (used / GAS_DAILY_LIMIT) * 100);
    const perCall = estimateCallsPerPoll();
    const intervalMs = Number(el.intervalSelect.value || state.settings.intervalMs || 0);

    el.quotaText.textContent = `${used.toLocaleString('en-US')} / ${GAS_DAILY_LIMIT.toLocaleString('en-US')} · ${pct.toFixed(1)}%`;
    el.quotaFill.style.width = `${pct.toFixed(1)}%`;
    el.quotaFill.classList.toggle('warn', pct >= 70 && pct < 90);
    el.quotaFill.classList.toggle('danger', pct >= 90);

    if (intervalMs > 0 && perCall > 0) {
      const remaining = Math.max(0, GAS_DAILY_LIMIT - used);
      const callsPerHour = (3600000 / intervalMs) * perCall;
      const hoursLeft = remaining / callsPerHour;
      el.quotaEstimate.textContent = hoursLeft >= 24
        ? `每次刷新耗 ${perCall} 次 · 本日額度充裕`
        : `每次刷新耗 ${perCall} 次 · 約可連續看盤 ${hoursLeft.toFixed(1)} 小時`;
    } else if (perCall === 0) {
      el.quotaEstimate.textContent = '目前由 GitHub 與即時推播運作 · 0 消耗';
    } else {
      el.quotaEstimate.textContent = `每次刷新耗 ${perCall} 次 · 手動刷新模式`;
    }
  }

  async function fetchFromGas() {
    const baseUrl = (state.settings.gasUrl || '').trim();
    if (!baseUrl) {
      showToast('尚未填寫 Google Apps Script 網址，先改用 GitHub 雲端報價');
      return fetchFromGitHubJson();
    }
    const symList = collectRequestedSymbols();
    if (symList.length === 0) {
      // 歐股與美股已全數由 GitHub 基準＋Finnhub 即時推播接管，完全 0 消耗 Google 額度
      renderHeaderStatus('live', '雲端基準');
      return;
    }
    const symbols = symList.join(',');
    const sep = baseUrl.includes('?') ? '&' : '?';
    const url = `${baseUrl}${sep}symbols=${encodeURIComponent(symbols)}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);
    const data = await res.json();
    const actualCalls = typeof data.apiCalls === 'number' ? data.apiCalls : estimateCallsPerPoll();
    recordGasUsage(actualCalls);
    ingestPayload(data, 'live', '即時轉發連線中');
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

  // ========== Finnhub WebSocket 美股逐筆即時推播（與輪詢並行） ==========
  function getUsWsSymbols() {
    const activeItems = getActiveList().items.map((w) => w.symbol);
    const candidates = new Set(['SPY', 'QQQ', 'QQQM', 'VT', ...state.heroSymbols, ...activeItems]);
    // 僅訂閱美股純英文代號（排除 .L / .TW / .TWO / 期貨 =F / 指數 ^ / 台指 TXF-AH）
    return Array.from(candidates)
      .filter((s) => /^[A-Z]{1,5}(\.[A-Z])?$/.test(s) && !s.endsWith('.L'))
      .slice(0, 50);
  }

  function closeFinnhubWs() {
    clearTimeout(state.wsReconnectTimer);
    state.wsReconnectTimer = null;
    if (state.ws) {
      try {
        state.ws.onclose = null;
        state.ws.onerror = null;
        state.ws.onmessage = null;
        state.ws.close();
      } catch {
        // 忽略關閉錯誤
      }
      state.ws = null;
    }
    state.wsConnected = false;
    state.wsSubscribed.clear();
  }

  function syncFinnhubSubscriptions() {
    if (!state.ws || state.ws.readyState !== WebSocket.OPEN) return;
    const desired = new Set(getUsWsSymbols());
    for (const oldSym of state.wsSubscribed) {
      if (!desired.has(oldSym)) {
        state.ws.send(JSON.stringify({ type: 'unsubscribe', symbol: oldSym }));
        state.wsSubscribed.delete(oldSym);
      }
    }
    for (const sym of desired) {
      if (!state.wsSubscribed.has(sym)) {
        state.ws.send(JSON.stringify({ type: 'subscribe', symbol: sym }));
        state.wsSubscribed.add(sym);
      }
    }
  }

  function connectFinnhubWs() {
    const key = (state.settings.finnhubKey || '').trim();
    closeFinnhubWs();
    if (!key || document.hidden) {
      if (state.meta.sourceLabel) {
        renderHeaderStatus(state.settings.provider === 'gas' ? 'live' : 'cloud', state.meta.sourceLabel);
      }
      return;
    }

    try {
      const ws = new WebSocket(`wss://ws.finnhub.io?token=${encodeURIComponent(key)}`);
      state.ws = ws;

      ws.onopen = () => {
        state.wsConnected = true;
        syncFinnhubSubscriptions();
        renderHeaderStatus('live', state.meta.sourceLabel || '即時連線');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type !== 'trade' || !Array.isArray(msg.data)) return;

          let changed = false;
          for (const trade of msg.data) {
            const sym = trade.s;
            const p = Number(trade.p);
            const tSec = Math.floor(Number(trade.t) / 1000);
            if (!sym || Number.isNaN(p) || p <= 0) continue;

            const existing = state.quotes[sym] || {
              symbol: sym,
              name: sym,
              currency: 'USD',
              prevClose: p,
              series: []
            };
            const prev = existing.prevClose || p;
            const chg = p - prev;
            const chgPct = prev > 0 ? (chg / prev) * 100 : 0;

            state.quotes[sym] = {
              ...existing,
              price: p,
              change: chg,
              changePct: chgPct,
              timestamp: tSec,
              session: '盤中',
              wsLive: true
            };
            changed = true;
          }

          if (changed) {
            state.meta.generatedAt = new Date().toISOString();
            if (!state.wsRenderTimer) {
              state.wsRenderTimer = setTimeout(() => {
                state.wsRenderTimer = null;
                el.lastUpdate.textContent = `資料時間 ${formatTime(state.meta.generatedAt)}`;
                renderHeroCards();
                renderWatchlist();
                if (!el.holdingModal.hidden && el.holdingSymbol.value) {
                  renderDetailOverview(el.holdingSymbol.value);
                }
              }, 250);
            }
          }
        } catch {
          // 忽略單筆解析錯誤
        }
      };

      ws.onerror = () => {
        // 由 onclose 統一處理重連
      };

      ws.onclose = () => {
        state.wsConnected = false;
        state.ws = null;
        state.wsSubscribed.clear();
        if (state.meta.sourceLabel) {
          renderHeaderStatus(state.settings.provider === 'gas' ? 'live' : 'cloud', state.meta.sourceLabel);
        }
        if (!document.hidden && (state.settings.finnhubKey || '').trim()) {
          state.wsReconnectTimer = setTimeout(connectFinnhubWs, 5000);
        }
      };
    } catch {
      state.wsConnected = false;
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
    el.finnhubKeyInput.value = state.settings.finnhubKey || '';
    el.intervalSelect.value = String(state.settings.intervalMs);
    el.colorSchemeSelect.value = state.settings.colorScheme;
    el.showTwdCheckbox.checked = Boolean(state.settings.showTwd);
    toggleProviderFields();
    renderQuotaBox();
  }

  function toggleProviderFields() {
    el.gasUrlField.hidden = el.providerSelect.value !== 'gas';
  }

  function formatVolume(vol, isFutures = false) {
    if (vol == null || Number.isNaN(Number(vol))) return '--';
    const n = Number(vol);
    if (isFutures) return `${formatNumber(n, 0)} 口`;
    if (n >= 1e8) return `${(n / 1e8).toFixed(2)} 億`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return formatNumber(n, 0);
  }

  function buildDetailChartSvg(series, prevClose, isUp) {
    if (!Array.isArray(series) || series.length < 2) return '';
    const values = series
      .map((p) => (Array.isArray(p) ? p[1] : p))
      .filter((v) => typeof v === 'number' && !Number.isNaN(v));
    if (values.length < 2) return '';

    const allVals = prevClose ? [...values, prevClose] : values;
    const min = Math.min(...allVals);
    const max = Math.max(...allVals);
    const span = max - min || 1;
    const w = 320;
    const h = 62;
    const toY = (v) => h - ((v - min) / span) * (h - 8) - 4;

    const coords = values.map((v, i) => `${((i / (values.length - 1)) * w).toFixed(1)},${toY(v).toFixed(1)}`);
    const stroke = isUp === null ? '#94a3b8' : isUp ? 'var(--up)' : 'var(--down)';
    const refY = prevClose ? toY(prevClose).toFixed(1) : null;

    const firstTs = Array.isArray(series[0]) ? formatTime(series[0][0]).slice(0, 5) : '';
    const lastTs = Array.isArray(series[series.length - 1]) ? formatTime(series[series.length - 1][0]).slice(0, 5) : '';

    return `
      <div class="detail-chart-box">
        <div class="detail-chart-axis">
          <span>高 ${formatNumber(max, 2)}</span>
          <span>盤中分時（虛線為昨收）</span>
          <span>低 ${formatNumber(min, 2)}</span>
        </div>
        <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
          ${refY ? `<line x1="0" y1="${refY}" x2="${w}" y2="${refY}" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3" opacity="0.65" />` : ''}
          <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
        </svg>
        ${firstTs && lastTs ? `<div class="detail-chart-axis"><span>${firstTs}</span><span>${lastTs}</span></div>` : ''}
      </div>
    `;
  }

  function renderDetailOverview(symbol) {
    const q = state.quotes[symbol];
    const est = computeEstimatedQuote(symbol);
    const cfg = PROXY_MAP[symbol];
    const isTxf = symbol === 'TXF-AH';
    const market = detectMarket(symbol);
    const listItem = state.lists.flatMap((l) => l.items).find((i) => i.symbol === symbol);

    el.holdingTitle.textContent = displaySymbol(symbol);
    const subParts = [listItem?.name || q?.name || symbol];
    if (q?.exchange) subParts.push(q.exchange);
    if (q?.currency && !isPointsQuote(symbol, q.currency)) subParts.push(q.currency);
    el.detailSubtitle.textContent = subParts.join(' · ');

    if (!q || q.price == null) {
      el.detailOverview.innerHTML = '<div class="empty-state" style="padding:12px;">尚無此標的報價資料</div>';
      return;
    }

    const price = est ? est.displayPrice : q.price;
    const change = est ? est.displayChange : q.change;
    const changePct = est ? est.displayChangePct : q.changePct;
    const dClass = dirClass(changePct);
    const digits = isTxf ? 0 : (est?.isEstimated && price < 100 ? 3 : 2);
    const ccy = q.currency || (market === 'TW' ? 'TWD' : 'USD');
    const twdPrice = state.settings.showTwd && !isPointsQuote(symbol, ccy) ? convertToTwd(price, ccy) : null;

    const chartSeries = q.series && q.series.length > 2
      ? q.series
      : (cfg ? (state.quotes[cfg.primaryProxy]?.series || []) : []);
    const chartHtml = buildDetailChartSvg(chartSeries, q.prevClose, dClass === 'flat' ? null : dClass === 'up');

    let range52Html = '';
    if (q.high52 != null && q.low52 != null && q.high52 > q.low52) {
      const pctPos = Math.max(0, Math.min(100, ((price - q.low52) / (q.high52 - q.low52)) * 100));
      const fromHigh = ((price - q.high52) / q.high52) * 100;
      range52Html = `
        <div class="range52-box">
          <div class="range52-head">
            <span>52 週區間（低 → 高）</span>
            <span>距 52 週高點 ${formatSigned(fromHigh, 2, '%')}</span>
          </div>
          <div class="range52-track">
            <div class="range52-dot" style="left:${pctPos.toFixed(1)}%"></div>
          </div>
          <div class="range52-ends">
            <span>${formatNumber(q.low52, 2)}</span>
            <span>${formatNumber(q.high52, 2)}</span>
          </div>
        </div>
      `;
    }

    const ampPct = (q.high != null && q.low != null && q.prevClose > 0)
      ? ((q.high - q.low) / q.prevClose) * 100
      : null;

    el.detailOverview.innerHTML = `
      <div class="detail-price-box">
        <div>
          <div class="detail-big-price">${formatNumber(price, digits)}</div>
          ${twdPrice ? `<div class="subtitle">約合台幣 NT$ ${formatNumber(twdPrice, 0)}</div>` : ''}
        </div>
        <span class="change-pill ${dClass}" style="font-size:0.86rem;padding:4px 10px;">
          ${formatSigned(change, isTxf ? 0 : 2)} (${formatSigned(changePct, 2, '%')})
        </span>
      </div>
      ${chartHtml}
      <div class="detail-stats">
        <div class="stat-cell"><span class="stat-label">今高</span><span class="stat-val">${formatNumber(q.high, isTxf ? 0 : 2)}</span></div>
        <div class="stat-cell"><span class="stat-label">今低</span><span class="stat-val">${formatNumber(q.low, isTxf ? 0 : 2)}</span></div>
        <div class="stat-cell"><span class="stat-label">昨收</span><span class="stat-val">${formatNumber(q.prevClose, isTxf ? 0 : 2)}</span></div>
        <div class="stat-cell"><span class="stat-label">成交量</span><span class="stat-val">${formatVolume(q.volume, isTxf)}</span></div>
        ${ampPct != null ? `<div class="stat-cell"><span class="stat-label">今日振幅</span><span class="stat-val">${formatNumber(ampPct, 2)}%</span></div>` : ''}
        ${est?.isEstimated ? `
          <div class="stat-cell"><span class="stat-label">LSE 官方價</span><span class="stat-val">${formatNumber(q.price, 2)}</span></div>
          <div class="stat-cell"><span class="stat-label">連動 ${escapeHtml(est.proxySymbol || '')}</span><span class="stat-val">${formatNumber(est.proxyPrice, 2)}</span></div>
        ` : ''}
      </div>
      ${range52Html}
    `;
  }

  // 統一彈窗開關：整合手機返回手勢（popstate）關閉彈窗而不退出 App
  function openModal(modalEl) {
    if (!modalEl || !modalEl.hidden) return;
    modalEl.hidden = false;
    state.activeModal = modalEl;
    try {
      history.pushState({ modalOpen: true }, '');
    } catch {
      // 忽略歷史紀錄受限環境
    }
  }

  function closeModal(modalEl, fromPopstate = false) {
    const target = modalEl || state.activeModal;
    if (!target || target.hidden) return;
    target.hidden = true;
    if (state.activeModal === target) state.activeModal = null;
    if (!fromPopstate && history.state && history.state.modalOpen) {
      try {
        history.back();
      } catch {
        // 忽略
      }
    }
  }

  function openHoldingModal(symbol) {
    const current = state.holdings[symbol] || { shares: '', investedTwd: '' };
    el.holdingSymbol.value = symbol;
    el.holdingShares.value = current.shares || '';
    el.holdingCost.value = current.investedTwd || '';
    const inActiveList = getActiveList().items.some((w) => w.symbol === symbol);
    el.removeFromListBtn.hidden = !inActiveList;
    renderDetailOverview(symbol);
    openModal(el.holdingModal);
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
      if (btn) {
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
        return;
      }
      if (!state.editMode) {
        const card = e.target.closest('[data-open-detail]');
        if (card) openHoldingModal(card.dataset.openDetail);
      }
    });

    window.addEventListener('popstate', () => {
      if (state.activeModal && !state.activeModal.hidden) {
        closeModal(state.activeModal, true);
      }
    });

    el.listHeaderBar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-sort]');
      if (!btn) return;
      const key = btn.dataset.sort;
      if (state.sortBy === `${key}-desc`) state.sortBy = `${key}-asc`;
      else if (state.sortBy === `${key}-asc`) state.sortBy = 'default';
      else state.sortBy = `${key}-desc`;
      renderWatchlist();
    });

    el.settingsBtn.addEventListener('click', () => {
      syncSettingsForm();
      openModal(el.settingsModal);
    });

    el.closeSettingsBtn.addEventListener('click', () => {
      closeModal(el.settingsModal);
    });

    el.settingsModal.addEventListener('click', (e) => {
      if (e.target === el.settingsModal) closeModal(el.settingsModal);
    });

    el.providerSelect.addEventListener('change', toggleProviderFields);
    el.intervalSelect.addEventListener('change', renderQuotaBox);

    el.resetQuotaBtn.addEventListener('click', () => {
      saveJSON(STORAGE_KEYS.quota, { date: getTodayKey(), used: 0 });
      renderQuotaBox();
      showToast('已歸零今日額度計數');
    });

    el.manageHeroBtn.addEventListener('click', () => {
      renderHeroManager();
      openModal(el.heroModal);
    });

    el.closeHeroModalBtn.addEventListener('click', () => {
      closeModal(el.heroModal);
    });

    el.heroModal.addEventListener('click', (e) => {
      if (e.target === el.heroModal) closeModal(el.heroModal);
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
      syncFinnhubSubscriptions();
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
        finnhubKey: el.finnhubKeyInput.value.trim(),
        intervalMs: Number(el.intervalSelect.value),
        colorScheme: el.colorSchemeSelect.value,
        showTwd: el.showTwdCheckbox.checked
      };
      saveJSON(STORAGE_KEYS.settings, state.settings);
      closeModal(el.settingsModal);
      applyColorScheme();
      scheduleAutoRefresh();
      connectFinnhubWs();
      refreshQuotes(true);
    });

    const buildBackupPayload = () => ({
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      heroSymbols: state.heroSymbols,
      lists: state.lists,
      activeListId: state.activeListId,
      holdings: state.holdings
    });

    const applyBackupPayload = (data) => {
      if (!data || typeof data !== 'object') throw new Error('備份格式錯誤');
      if (data.settings && typeof data.settings === 'object') {
        state.settings = { ...DEFAULT_SETTINGS, ...data.settings };
        saveJSON(STORAGE_KEYS.settings, state.settings);
      }
      if (Array.isArray(data.heroSymbols) && data.heroSymbols.length > 0) {
        state.heroSymbols = data.heroSymbols;
        saveJSON(STORAGE_KEYS.heroSymbols, state.heroSymbols);
      }
      if (Array.isArray(data.lists) && data.lists.length > 0) {
        state.lists = data.lists;
        state.activeListId = data.lists.some((l) => l.id === data.activeListId)
          ? data.activeListId
          : data.lists[0].id;
        saveLists();
      }
      if (data.holdings && typeof data.holdings === 'object') {
        state.holdings = data.holdings;
        saveJSON(STORAGE_KEYS.holdings, state.holdings);
      }
      syncSettingsForm();
      applyColorScheme();
      scheduleAutoRefresh();
      connectFinnhubWs();
      renderAll();
      refreshQuotes(false);
    };

    el.exportBackupBtn.addEventListener('click', () => {
      const jsonStr = JSON.stringify(buildBackupPayload(), null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stock-quote-backup-${getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('已下載備份檔 (.json)');
    });

    el.copyBackupBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(buildBackupPayload()));
        showToast('已複製備份碼，可貼到備忘錄或另一支手機還原');
      } catch {
        showToast('複製失敗，請改用「下載備份檔」');
      }
    });

    el.importBackupBtn.addEventListener('click', () => {
      const useText = window.confirm('按「確定」直接貼上備份碼文字還原；\n按「取消」則從手機選擇 .json 備份檔。');
      if (useText) {
        const text = window.prompt('請貼上先前複製的備份碼（JSON 文字）：');
        if (!text || !text.trim()) return;
        try {
          applyBackupPayload(JSON.parse(text.trim()));
          closeModal(el.settingsModal);
          showToast('已成功還原全部設定與清單！');
        } catch (err) {
          showToast(`還原失敗：${err.message}`);
        }
      } else {
        el.importFileInput.value = '';
        el.importFileInput.click();
      }
    });

    el.importFileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        applyBackupPayload(JSON.parse(text));
        closeModal(el.settingsModal);
        showToast('已從備份檔還原全部設定與清單！');
      } catch (err) {
        showToast(`匯入失敗：${err.message}`);
      }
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

    const addSymbolToActiveList = (rawSymbol, customName = '') => {
      let sym = String(rawSymbol || '').trim().toUpperCase();
      if (!sym) return;
      // 若輸入純數字（4-6碼台股／ETF代號如 2330、00878、00679B），自動補上 .TW
      if (/^\d{4,6}[A-Z]?$/.test(sym)) {
        const dictHit = TW_STOCK_DICT.find((d) => d.symbol.split('.')[0] === sym);
        if (dictHit) {
          sym = dictHit.symbol;
          if (!customName) customName = dictHit.name;
        } else {
          sym = `${sym}.TW`;
        }
      }
      // 若直接按送出中文名稱，優先匹配內建台股對照表
      if (/[\u4e00-\u9fff]/.test(sym)) {
        const hit = TW_STOCK_DICT.find((d) => d.name.includes(rawSymbol.trim()));
        if (hit) {
          sym = hit.symbol;
          customName = hit.name;
        } else {
          showToast('請從下方搜尋建議點選標的，或輸入股票代號');
          return;
        }
      }
      const activeList = getActiveList();
      if (activeList.items.some((w) => w.symbol === sym)) {
        showToast(`${displaySymbol(sym)} 已在「${activeList.name}」清單中`);
        return;
      }
      const dictName = TW_STOCK_DICT.find((d) => d.symbol === sym)?.name;
      activeList.items.push({ symbol: sym, name: customName || dictName || state.quotes[sym]?.name || sym });
      saveLists();
      renderWatchlist();
      syncFinnhubSubscriptions();
      showToast(`已加入 ${displaySymbol(sym)} 至「${activeList.name}」`);
      refreshQuotes(false);
    };

    let searchTimer = null;
    const renderSearchMatches = (matches) => {
      if (!matches || matches.length === 0) {
        el.searchResults.hidden = true;
        el.searchResults.innerHTML = '';
        return;
      }
      el.searchResults.innerHTML = matches.slice(0, 8).map((m) => `
        <button class="search-item" type="button" data-pick-symbol="${escapeHtml(m.symbol)}" data-pick-name="${escapeHtml(m.name)}">
          <span class="search-item-sym">${escapeHtml(displaySymbol(m.symbol))}</span>
          <span class="search-item-name">${escapeHtml(m.name)}</span>
        </button>
      `).join('');
      el.searchResults.hidden = false;
    };

    el.symbolInput.addEventListener('input', () => {
      const q = el.symbolInput.value.trim();
      clearTimeout(searchTimer);
      if (!q) {
        renderSearchMatches([]);
        return;
      }
      const upper = q.toUpperCase();
      const localMatches = TW_STOCK_DICT.filter(
        (item) => item.name.includes(q) || item.symbol.toUpperCase().includes(upper)
      );
      renderSearchMatches(localMatches);

      // 若使用 Apps Script 模式，停頓 350ms 後自動連雲端搜尋冷門台股／美歐股
      if (state.settings.provider === 'gas' && state.settings.gasUrl && q.length >= 2) {
        searchTimer = setTimeout(async () => {
          try {
            const baseUrl = state.settings.gasUrl.trim();
            const sep = baseUrl.includes('?') ? '&' : '?';
            const res = await fetch(`${baseUrl}${sep}search=${encodeURIComponent(q)}`, { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            if (!Array.isArray(data.results) || el.symbolInput.value.trim() !== q) return;
            const merged = [...localMatches];
            for (const r of data.results) {
              if (!merged.some((m) => m.symbol === r.symbol)) {
                merged.push({ symbol: r.symbol, name: r.name || r.symbol });
              }
            }
            renderSearchMatches(merged);
          } catch {
            // 忽略舊版 Code.gs 未支援 search 參數
          }
        }, 350);
      }
    });

    el.searchResults.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-pick-symbol]');
      if (!btn) return;
      addSymbolToActiveList(btn.dataset.pickSymbol, btn.dataset.pickName);
      el.symbolInput.value = '';
      renderSearchMatches([]);
      el.addForm.hidden = true;
    });

    el.toggleAddBtn.addEventListener('click', () => {
      el.addForm.hidden = !el.addForm.hidden;
      renderSearchMatches([]);
      if (!el.addForm.hidden) el.symbolInput.focus();
    });

    el.addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      addSymbolToActiveList(el.symbolInput.value);
      el.symbolInput.value = '';
      renderSearchMatches([]);
      el.addForm.hidden = true;
    });

    el.customListsBar.addEventListener('click', (e) => {
      const pill = e.target.closest('button[data-list-id]');
      if (!pill) return;
      state.activeListId = pill.dataset.listId;
      saveLists();
      renderWatchlist();
      syncFinnhubSubscriptions();
      if (state.settings.provider === 'gas') {
        refreshQuotes(false);
      }
    });

    el.manageListsBtn.addEventListener('click', () => {
      renderListManager();
      openModal(el.listModal);
    });

    el.closeListModalBtn.addEventListener('click', () => {
      closeModal(el.listModal);
    });

    el.listModal.addEventListener('click', (e) => {
      if (e.target === el.listModal) closeModal(el.listModal);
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
      closeModal(el.holdingModal);
    });

    el.holdingModal.addEventListener('click', (e) => {
      if (e.target === el.holdingModal) closeModal(el.holdingModal);
    });

    el.holdingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const sym = el.holdingSymbol.value;
      const shares = parseFloat(el.holdingShares.value);
      const investedTwd = parseFloat(el.holdingCost.value);
      if (shares > 0) {
        state.holdings[sym] = {
          shares,
          investedTwd: Number.isNaN(investedTwd) ? 0 : investedTwd
        };
      } else {
        delete state.holdings[sym];
      }
      saveJSON(STORAGE_KEYS.holdings, state.holdings);
      closeModal(el.holdingModal);
      renderAll();
      showToast(`已更新 ${displaySymbol(sym)} 持股`);
    });

    el.removeFromListBtn.addEventListener('click', () => {
      const sym = el.holdingSymbol.value;
      const activeList = getActiveList();
      activeList.items = activeList.items.filter((w) => w.symbol !== sym);
      saveLists();
      closeModal(el.holdingModal);
      renderWatchlist();
      showToast(`已從「${activeList.name}」移除 ${displaySymbol(sym)}`);
    });

    el.clearHoldingBtn.addEventListener('click', () => {
      const sym = el.holdingSymbol.value;
      delete state.holdings[sym];
      saveJSON(STORAGE_KEYS.holdings, state.holdings);
      closeModal(el.holdingModal);
      renderAll();
      showToast(`已清除 ${displaySymbol(sym)} 持股`);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        closeFinnhubWs();
      } else {
        updateMarketStatusPills();
        refreshQuotes(false);
        connectFinnhubWs();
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

    // 先渲染本機快取讓手機開啟瞬間不空白；若快取超過 5 分鐘則標記為過期，確保立刻重抓最新價
    const cached = loadJSON(STORAGE_KEYS.cache, null);
    if (cached && cached.quotes) {
      const cacheAgeMs = cached.generatedAt ? (Date.now() - new Date(cached.generatedAt).getTime()) : Infinity;
      const isStale = cacheAgeMs > 5 * 60 * 1000;
      const hydrated = {};
      for (const [sym, q] of Object.entries(cached.quotes)) {
        hydrated[sym] = { ...q, fromStaleCache: isStale };
      }
      state.quotes = hydrated;
      state.fx = cached.fx || state.fx;
      state.meta.generatedAt = cached.generatedAt;
      renderHeaderStatus('cloud', isStale ? '同步最新報價中...' : '即時連線中...');
      renderAll();
    }

    bindEvents();
    registerServiceWorker();
    // 三路完全並行啟動：不互相等待，誰先回傳就立刻顯示最新價
    connectFinnhubWs();
    refreshQuotes(false);
    if (state.settings.provider === 'gas') {
      fetchFromGitHubJson().catch(() => {});
    }
    scheduleAutoRefresh();
    setInterval(() => {
      if (!document.hidden) fetchFromGitHubJson().catch(() => {});
    }, 600000);
    setInterval(updateMarketStatusPills, 60000);
  }

  init();
})();
