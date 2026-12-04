#!/usr/bin/env python3
"""
從 Yahoo Finance 抓取英、美、歐股與匯率最新報價與盤中時間序列，
輸出至 data/quotes.json 供 GitHub Pages 上的 PWA 開箱即用。
僅使用 Python 3 標準函式庫，無任何外部套件依賴。
"""

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

SYMBOLS = [
    # 核心英股 UCITS ETF（美元計價）
    "CSPX.L",
    "XNAS.L",
    "VWRA.L",
    "VUAA.L",
    # 美股對照標的與期貨（用於即時推算校正）
    "SPY",
    "QQQ",
    "ES=F",
    "NQ=F",
    # 熱門美股
    "NVDA",
    "AAPL",
    "MSFT",
    "GOOGL",
    "TSM",
    # 歐股與歐元計價 UCITS ETF
    "XNAS.DE",
    "SXR8.DE",
    "ASML.AS",
    "SAP.DE",
    # 匯率
    "TWD=X",
    "EURUSD=X",
    "GBPUSD=X",
]

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json",
}


def fetch_symbol(symbol: str) -> dict | None:
    encoded = urllib.parse.quote(symbol, safe="")
    url = (
        f"https://query1.finance.yahoo.com/v8/finance/chart/{encoded}"
        "?interval=5m&range=1d&includePrePost=true"
    )
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        print(f"[WARN] 抓取 {symbol} 失敗: {exc}")
        return None

    results = payload.get("chart", {}).get("result") or []
    if not results:
        print(f"[WARN] {symbol} 無 chart.result 資料")
        return None

    item = results[0]
    meta = item.get("meta") or {}
    price = meta.get("regularMarketPrice")
    prev_close = meta.get("chartPreviousClose") or meta.get("previousClose") or price
    ts = meta.get("regularMarketTime")

    timestamps = item.get("timestamp") or []
    quotes_arr = (item.get("indicators", {}).get("quote") or [{}])[0]
    closes = quotes_arr.get("close") or []

    series = []
    for t, c in zip(timestamps, closes):
        if t is not None and c is not None:
            series.append([int(t), round(float(c), 4)])

    # 若盤後／期貨有更新的最後一筆有效收盤價，取最新者
    if price is None and series:
        ts, price = series[-1]
    if price is None:
        return None

    price = float(price)
    prev_close = float(prev_close) if prev_close is not None else price
    change = price - prev_close
    change_pct = (change / prev_close * 100.0) if prev_close else 0.0

    # 僅保留最近 80 筆 K 線以節省 JSON 大小（足夠涵蓋 5 分鐘線逾 6 小時錨點對齊）
    if len(series) > 80:
        series = series[-80:]

    return {
        "symbol": symbol,
        "name": meta.get("shortName") or meta.get("longName") or symbol,
        "currency": meta.get("currency") or "USD",
        "exchange": meta.get("exchangeName") or "",
        "price": round(price, 4),
        "prevClose": round(prev_close, 4),
        "change": round(change, 4),
        "changePct": round(change_pct, 4),
        "timestamp": int(ts) if ts else int(time.time()),
        "series": series,
    }


def main() -> None:
    quotes = {}
    for sym in SYMBOLS:
        data = fetch_symbol(sym)
        if data:
            quotes[sym] = data
        time.sleep(0.2)

    fx = {
        "USD_TWD": quotes.get("TWD=X", {}).get("price"),
        "EUR_USD": quotes.get("EURUSD=X", {}).get("price"),
        "GBP_USD": quotes.get("GBPUSD=X", {}).get("price"),
    }

    output = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "github-actions-yahoo",
        "fx": fx,
        "quotes": quotes,
    }

    out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "quotes.json")

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, separators=(",", ":"))

    print(f"[OK] 已更新 {len(quotes)} 檔報價至 {out_path}")


if __name__ == "__main__":
    main()
