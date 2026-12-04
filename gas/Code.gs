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
  var rawSymbols = (e && e.parameter && e.parameter.symbols)
    ? e.parameter.symbols
    : 'CSPX.L,XNAS.L,SPY,QQQ,ES=F,NQ=F,TWD=X,EURUSD=X,GBPUSD=X';

  var symbols = rawSymbols
    .split(',')
    .map(function (s) { return s.trim().toUpperCase(); })
    .filter(function (s, idx, arr) { return s && arr.indexOf(s) === idx; })
    .slice(0, 30);

  var requests = symbols.map(function (sym) {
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

  var responses = UrlFetchApp.fetchAll(requests);
  var quotes = {};

  for (var i = 0; i < responses.length; i++) {
    var sym = symbols[i];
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
      if (price == null && series.length) {
        ts = series[series.length - 1][0];
        price = series[series.length - 1][1];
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

  var payload = {
    generatedAt: new Date().toISOString(),
    source: 'google-apps-script-yahoo',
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
