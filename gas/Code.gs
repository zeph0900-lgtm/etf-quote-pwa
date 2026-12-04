/**
 * Google Apps Script 即時報價轉發器（免 API Key・無上限・台股證交所批次省 10 倍額度）
 *
 * 更新部署步驟（不換網址）：
 * 1. 貼上覆蓋全部程式碼並儲存。
 * 2. 點右上「部署」→「管理部署作業」→ 點右上鉛筆圖示。
 * 3. 「版本」選「建立新版本」→ 點「部署」即可。
 */

function doGet(e) {
  // 支援即時關鍵字搜尋（繁中台股名稱、美股、歐股皆可）
  if (e && e.parameter && e.parameter.search) {
    return handleSearch_(e.parameter.search);
  }

  var rawSymbols = (e && e.parameter && e.parameter.symbols)
    ? e.parameter.symbols
    : 'TXF-AH,2330.TW,2412.TW';

  var symbols = rawSymbols
    .split(',')
    .map(function (s) { return s.trim().toUpperCase(); })
    .filter(function (s, idx, arr) { return s && arr.indexOf(s) === idx; });

  var quotes = {};
  var apiCalls = 0;

  var needTxfNight = symbols.indexOf('TXF-AH') !== -1;
  var twSymbols = symbols.filter(function (s) {
    return s.slice(-3) === '.TW' || s.slice(-4) === '.TWO';
  });
  var yahooSymbols = symbols.filter(function (s) {
    return s !== 'TXF-AH' && s.slice(-3) !== '.TW' && s.slice(-4) !== '.TWO';
  });

  // 1. 台股：優先使用台灣證交所官方批次 API（每 30 檔只耗 1 次額度，官方 5 秒即時盤）
  if (twSymbols.length > 0) {
    var twResult = fetchTwseBatch_(twSymbols);
    apiCalls += twResult.calls;
    for (var k in twResult.quotes) {
      quotes[k] = twResult.quotes[k];
    }
    // 若有個別台股證交所沒回傳，再自動回退 Yahoo Finance 補齊
    for (var t = 0; t < twSymbols.length; t++) {
      if (!quotes[twSymbols[t]]) yahooSymbols.push(twSymbols[t]);
    }
  }

  // 2. 美股盤前盤後／歐股／期貨／指數：Yahoo Finance（每批 30 檔並行，不設上限）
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
        headers: { 'User-Agent': 'Mozilla/5.0' }
      };
    });
    apiCalls += batchReqs.length;
    responses = responses.concat(UrlFetchApp.fetchAll(batchReqs));
  }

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
        high: meta.regularMarketDayHigh != null ? Number(Number(meta.regularMarketDayHigh).toFixed(4)) : null,
        low: meta.regularMarketDayLow != null ? Number(Number(meta.regularMarketDayLow).toFixed(4)) : null,
        high52: meta.fiftyTwoWeekHigh != null ? Number(Number(meta.fiftyTwoWeekHigh).toFixed(4)) : null,
        low52: meta.fiftyTwoWeekLow != null ? Number(Number(meta.fiftyTwoWeekLow).toFixed(4)) : null,
        volume: meta.regularMarketVolume != null ? Number(meta.regularMarketVolume) : null,
        timestamp: ts || Math.floor(Date.now() / 1000),
        series: series
      };
    } catch (err) {
      // 忽略單一標的解析失敗
    }
  }

  // 3. 台指期盤後（夜盤近月合約）：台灣期交所官方 API（僅耗 1 次額度）
  if (needTxfNight) {
    apiCalls += 1;
    var txfAh = fetchTaifexTxf_('1', 'TXF-AH');
    if (txfAh) quotes['TXF-AH'] = txfAh;
  }

  var payload = {
    generatedAt: new Date().toISOString(),
    source: 'google-apps-script-twse-taifex-yahoo',
    apiCalls: apiCalls,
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

function fetchTwseBatch_(twSymbols) {
  var out = { quotes: {}, calls: 0 };
  var chunkSize = 30;

  for (var start = 0; start < twSymbols.length; start += chunkSize) {
    var chunk = twSymbols.slice(start, start + chunkSize);
    var mapBack = {};
    var exChList = chunk.map(function (sym) {
      var isOtc = sym.slice(-4) === '.TWO';
      var code = sym.split('.')[0];
      mapBack[code] = sym;
      return (isOtc ? 'otc_' : 'tse_') + code + '.tw';
    });

    try {
      out.calls += 1;
      var url = 'https://mis.twse.com.tw/stock/api/getStockInfo.jsp?json=1&delay=0&ex_ch=' +
        encodeURIComponent(exChList.join('|'));
      var resp = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Referer': 'https://mis.twse.com.tw/stock/fibest.jsp'
        }
      });
      if (resp.getResponseCode() !== 200) continue;

      var json = JSON.parse(resp.getContentText());
      var arr = json.msgArray || [];
      for (var i = 0; i < arr.length; i++) {
        var row = arr[i];
        var origSym = mapBack[row.c];
        if (!origSym) continue;

        var prev = parseFloat(row.y);
        var last = parseFloat(row.z);
        // 若當下盤中撮合尚未成交(z="-")，改取委買/委賣第一檔或昨收
        if (isNaN(last)) {
          var bid = row.b ? parseFloat(String(row.b).split('_')[0]) : NaN;
          var ask = row.a ? parseFloat(String(row.a).split('_')[0]) : NaN;
          last = !isNaN(bid) ? bid : (!isNaN(ask) ? ask : prev);
        }
        if (isNaN(last)) continue;
        if (isNaN(prev)) prev = last;

        var chg = last - prev;
        var chgPct = prev ? (chg / prev) * 100 : 0;
        var tsMs = Number(row.tlong);

        var highP = parseFloat(row.h);
        var lowP = parseFloat(row.l);
        var vol = parseFloat(row.v);

        out.quotes[origSym] = {
          symbol: origSym,
          name: row.n || origSym,
          currency: 'TWD',
          exchange: 'TWSE',
          session: '盤中',
          price: Number(last.toFixed(2)),
          prevClose: Number(prev.toFixed(2)),
          change: Number(chg.toFixed(2)),
          changePct: Number(chgPct.toFixed(2)),
          high: !isNaN(highP) ? Number(highP.toFixed(2)) : null,
          low: !isNaN(lowP) ? Number(lowP.toFixed(2)) : null,
          volume: !isNaN(vol) ? Math.round(vol) : null,
          timestamp: tsMs ? Math.floor(tsMs / 1000) : Math.floor(Date.now() / 1000),
          series: []
        };
      }
    } catch (err) {
      // 忽略單批失敗，外層會自動回退 Yahoo Finance
    }
  }
  return out;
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
