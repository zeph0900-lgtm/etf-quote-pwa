/**
 * Google Apps Script 即時報價轉發器（免 API Key）
 *
 * 部署步驟（約 2 分鐘）：
 * 1. 前往 https://script.google.com/ 建立新專案，貼上本檔全部程式碼並儲存。
 * 2. 點擊右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」。
 * 3. 「執行身分」選「我」，「誰可以存取」選「所有人」→ 點「部署」。
 * 4. 複製產生的 Web App URL（結尾為 /exec），貼入 PWA 右上角「⚙ 設定」→「Google Apps Script 即時轉發」即可。
 */

function doGet(e) {
  // 支援即時關鍵字搜尋（繁中台股名稱、美股、歐股皆可）
  if (e && e.parameter && e.parameter.search) {
    return handleSearch_(e.parameter.search);
  }

  var rawSymbols = (e && e.parameter && e.parameter.symbols)
    ? e.parameter.symbols
    : 'CSPX.L,XNAS.L,SPY,QQQ,ES=F,NQ=F,TWD=X,EURUSD=X,GBPUSD=X';

  var symbols = rawSymbols
    .split(',')
    .map(function (s) { return s.trim().toUpperCase(); })
    .filter(function (s, idx, arr) { return s && arr.indexOf(s) === idx; });

  var needTxfNight = symbols.indexOf('TXF-AH') !== -1;
  var yahooSymbols = symbols.filter(function (s) { return s !== 'TXF-AH'; });

  // 每批 30 檔並行抓取，不設總數上限且避免 Yahoo 併發限流
  var responses = [];
  var batchSize = 30;
  for (var start = 0; start < yahooSymbols.length; start += batchSize) {
    var batchSyms = yahooSymbols.slice(start, start + batchSize);
    var batchReqs = batchSyms.map(function (sym) {
      return {
        url: 'https://query1.finance.yahoo.com/v8/finance/chart/' +
          encodeURIComponent(sym) +
          '?interval=5m&range=1d&includePrePost=true',
        muteHttpExceptions: true,
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      };
    });
    responses = responses.concat(UrlFetchApp.fetchAll(batchReqs));
  }
  var quotes = {};

  for (var i = 0; i < responses.length; i++) {
    var sym = yahooSymbols[i];
    var resp = responses[i];
    if (resp.getResponseCode() !== 200) continue;

    try {
      var json = JSON.parse(resp.getContentText());
      var results = (json.chart && json.chart.result) ? json.chart.result : [];
      if (!results.length) continue;

      var item = results[0];
      var meta = item.meta || {};
      var timestamps = item.timestamp || [];
      var quoteInd = (item.indicators && item.indicators.quote && item.indicators.quote[0]) || {};
      var closes = quoteInd.close || [];

      var series = [];
      for (var j = 0; j < timestamps.length; j++) {
        if (timestamps[j] != null && closes[j] != null) {
          series.push([Number(timestamps[j]), Number(closes[j].toFixed(4))]);
        }
      }
      if (series.length > 80) {
        series = series.slice(series.length - 80);
      }

      var price = meta.regularMarketPrice;
      var ts = meta.regularMarketTime;
      var session = '盤中';
      if (series.length) {
        var lastBar = series[series.length - 1];
        var periods = meta.currentTradingPeriod || {};
        var regStart = (periods.regular && periods.regular.start) || 0;
        var regEnd = (periods.regular && periods.regular.end) || 0;
        if (price == null || (ts != null && lastBar[0] > ts)) {
          ts = lastBar[0];
          price = lastBar[1];
          if (regStart && lastBar[0] < regStart) session = '盤前';
          else if (regEnd && lastBar[0] >= regEnd) session = '盤後';
        }
      }
      if (price == null) continue;

      var prevClose = meta.chartPreviousClose || meta.previousClose || price;
      var change = price - prevClose;
      var changePct = prevClose ? (change / prevClose) * 100 : 0;

      quotes[sym] = {
        symbol: sym,
        name: meta.shortName || meta.longName || sym,
        currency: meta.currency || 'USD',
        exchange: meta.exchangeName || '',
        session: session,
        price: Number(price.toFixed(4)),
        prevClose: Number(prevClose.toFixed(4)),
        change: Number(change.toFixed(4)),
        changePct: Number(changePct.toFixed(4)),
        timestamp: ts || Math.floor(Date.now() / 1000),
        series: series
      };
    } catch (err) {
      // 忽略單一標的解析失敗
    }
  }

  if (needTxfNight) {
    var txfAh = fetchTaifexTxf_('1', 'TXF-AH');
    if (txfAh) quotes['TXF-AH'] = txfAh;
  }

  var payload = {
    generatedAt: new Date().toISOString(),
    source: 'google-apps-script-yahoo-taifex',
    fx: {
      USD_TWD: quotes['TWD=X'] ? quotes['TWD=X'].price : null,
      EUR_USD: quotes['EURUSD=X'] ? quotes['EURUSD=X'].price : null,
      GBP_USD: quotes['GBPUSD=X'] ? quotes['GBPUSD=X'].price : null
    },
    quotes: quotes
  };

  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function fetchTaifexTxf_(marketType, outSymbol) {
  try {
    var resp = UrlFetchApp.fetch('https://mis.taifex.com.tw/futures/api/getQuoteList', {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Origin': 'https://mis.taifex.com.tw'
      },
      payload: JSON.stringify({
        MarketType: marketType,
        SymbolType: 'F',
        KindID: '1',
        CID: 'TXF',
        ExpireMonth: '',
        RowSize: '全部',
        PageNo: '',
        SortColumn: '',
        AscDesc: 'A'
      })
    });
    if (resp.getResponseCode() !== 200) return null;
    var json = JSON.parse(resp.getContentText());
    var list = (json.RtData && json.RtData.QuoteList) ? json.RtData.QuoteList : [];
    var expectedSuffix = marketType === '1' ? '-M' : '-F';
    for (var i = 0; i < list.length; i++) {
      var row = list[i];
      var sid = String(row.SymbolID || '');
      if (sid.indexOf('/') !== -1 || sid.indexOf('TXF') !== 0 || sid.slice(-2) !== expectedSuffix) continue;
      var price = parseFloat(String(row.CLastPrice || row.CRefPrice || '').replace(/,/g, ''));
      if (isNaN(price)) continue;
      var prev = parseFloat(String(row.CRefPrice || price).replace(/,/g, ''));
      var diff = parseFloat(String(row.CDiff || (price - prev)).replace(/,/g, ''));
      var diffRate = parseFloat(String(row.CDiffRate || (prev ? (diff / prev) * 100 : 0)).replace(/,/g, ''));
      return {
        symbol: outSymbol,
        name: (row.DispCName || '臺股期貨') + (marketType === '1' ? '（夜盤）' : '（日盤）'),
        contract: sid,
        currency: 'PTS',
        exchange: 'TAIFEX',
        price: price,
        prevClose: prev,
        change: diff,
        changePct: diffRate,
        high: parseFloat(String(row.CHighPrice || '').replace(/,/g, '')) || null,
        low: parseFloat(String(row.CLowPrice || '').replace(/,/g, '')) || null,
        volume: parseFloat(String(row.CTotalVolume || '').replace(/,/g, '')) || null,
        timestamp: Math.floor(Date.now() / 1000),
        series: []
      };
    }
  } catch (err) {
    return null;
  }
  return null;
}

function handleSearch_(query) {
  var results = [];
  try {
    var url = 'https://query1.finance.yahoo.com/v1/finance/search?q=' +
      encodeURIComponent(String(query || '').trim()) +
      '&quotesCount=8&newsCount=0&lang=zh-Hant-TW&region=TW';
    var resp = UrlFetchApp.fetch(url, {
      muteHttpExceptions: true,
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (resp.getResponseCode() === 200) {
      var json = JSON.parse(resp.getContentText());
      var quotes = json.quotes || [];
      for (var i = 0; i < quotes.length; i++) {
        var q = quotes[i];
        if (!q.symbol) continue;
        results.push({
          symbol: q.symbol,
          name: q.shortname || q.longname || q.symbol,
          exchange: q.exchDisp || q.exchange || ''
        });
      }
    }
  } catch (err) {
    // 忽略搜尋失敗
  }
  return ContentService
    .createTextOutput(JSON.stringify({ results: results }))
    .setMimeType(ContentService.MimeType.JSON);
}
