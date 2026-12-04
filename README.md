# 歐美英股即時報價 PWA（CSPX & XNAS）

專為手機設計的英、美、歐股與 UCITS ETF 報價 PWA，核心追蹤 **`CSPX.L`**（S&P 500 美元計價）與 **`XNAS.L`**（NASDAQ 100 美元計價）。

## 核心特色

- **混合即時推算引擎**：倫敦證交所（LSE）免費公開報價延遲約 15 分鐘，本 App 會自動比對 LSE 最新報價時間戳記與同一刻的美股對應標的（`SPY` / `QQQ` 或期貨 `ES=F` / `NQ=F`）價位，推算當下**即時參考價**。
- **自建多個觀察清單與自選標的**：可自由建立、切換、改名、刪除多個清單（如「綜合觀察」、「英股核心 ETF」、「美股科技」），並依市場（英股 UK / 美股 US / 歐股 EU）篩選。
- **持股損益試算 & 台幣換算**：可輸入持有股數與成本，自動計算市值、損益與約合台幣（資料僅存於手機本機 `localStorage`）。
- **三段式資料來源**：
  1. **GitHub 雲端定時報價（預設・免設定）**：由 GitHub Actions 在交易時段自動抓取最新報價寫入 `data/quotes.json`，手機開啟就能直接看。
  2. **Google Apps Script 即時轉發（免 API Key・推薦升級）**：將 `gas/Code.gs` 部署到自己的 Google Apps Script 後，貼上 Web App URL 即可秒級即時刷新任意自訂英／美／歐股與期貨。
  3. **Twelve Data API（前端直連）**：在設定頁填入免費 Twelve Data API Key 即可直接從瀏覽器連線查詢。

## 手機安裝方式（加入主畫面）

- **iPhone (Safari)**：開啟 GitHub Pages 網址 → 點擊底部「分享」圖示 → 選擇「加入主畫面」。
- **Android (Chrome / Edge)**：開啟網址後點擊右上角「安裝」按鈕，或選單中的「安裝應用程式」。

## 標的代號規則

| 市場 | 代號範例 |
| --- | --- |
| 英股 LSE | `CSPX.L`、`XNAS.L`、`VWRA.L`、`VUAA.L` |
| 美股 US | `SPY`、`QQQ`、`NVDA`、`AAPL`、`MSFT` |
| 德股 XETRA | `XNAS.DE`、`SXR8.DE`、`SAP.DE` |
| 荷股 / 法股 | `ASML.AS`、`MC.PA` |
