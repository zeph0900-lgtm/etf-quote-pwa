#!/usr/bin/env python3
"""
從 Yahoo Finance 抓取英、美、歐股與匯率最新報價與盤中時間序列，
並從台灣期交所（TAIFEX）官方行情 API 抓取台指期盤後（夜盤）與日盤近月報價，
輸出至 data/quotes.json 供 GitHub Pages 上的 PWA 開箱即用。
僅使用 Python 3 標準函式庫，無任何外部套件依賴。
"""

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

SYMBOLS = [
    # 核心英股／歐股 UCITS ETF（美元計價）
    "CSPX.L",
    "XNAS.L",
    "VWRA.L",
    "VUAA.L",
    "CNDX.L",
    "EQQU.L",
    # 美股對照標的與期貨（用於即時推算校正）
    "SPY",
    "QQQM",
    "QQQ",
    "VT",
    "ES=F",
    "NQ=F",
    # 美股科技精選 10 檔（含 QQQM）
    "SOXX",
    "NVDA",
    "AAPL",
    "MSFT",
    "AMZN",
    "GOOGL",
    "META",
    "AVGO",
    "TSM",
    # 台灣加權指數與精選台股 10 檔
    "^TWII",
    "2330.TW",
    "2412.TW",
    "0050.TW",
    "0056.TW",
    "2317.TW",
    "2454.TW",
    "2308.TW",
    "2382.TW",
    "2881.TW",
    "2882.TW",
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

    # 若延伸時段（美股盤前／盤後）有比一般盤更新的成交價，自動採用最新延伸價並標註時段
    session = "盤中"
    if series:
        last_bar_ts, last_bar_price = series[-1]
        periods = meta.get("currentTradingPeriod") or {}
        reg_start = (periods.get("regular") or {}).get("start") or 0
        reg_end = (periods.get("regular") or {}).get("end") or 0
        if price is None or (ts is not None and last_bar_ts > int(ts)):
            price = last_bar_price
            ts = last_bar_ts
            if reg_start and last_bar_ts < reg_start:
                session = "盤前"
            elif reg_end and last_bar_ts >= reg_end:
                session = "盤後"
    if price is None:
        return None

    price = float(price)
    prev_close = float(prev_close) if prev_close is not None else price
    change = price - prev_close
    change_pct = (change / prev_close * 100.0) if prev_close else 0.0

    if len(series) > 80:
        series = series[-80:]

    return {
        "symbol": symbol,
        "name": meta.get("shortName") or meta.get("longName") or symbol,
        "currency": meta.get("currency") or "USD",
        "exchange": meta.get("exchangeName") or "",
        "session": session,
        "price": round(price, 4),
        "prevClose": round(prev_close, 4),
        "change": round(change, 4),
        "changePct": round(change_pct, 4),
        "high": round(float(meta["regularMarketDayHigh"]), 4) if meta.get("regularMarketDayHigh") is not None else None,
        "low": round(float(meta["regularMarketDayLow"]), 4) if meta.get("regularMarketDayLow") is not None else None,
        "high52": round(float(meta["fiftyTwoWeekHigh"]), 4) if meta.get("fiftyTwoWeekHigh") is not None else None,
        "low52": round(float(meta["fiftyTwoWeekLow"]), 4) if meta.get("fiftyTwoWeekLow") is not None else None,
        "volume": int(meta["regularMarketVolume"]) if meta.get("regularMarketVolume") is not None else None,
        "timestamp": int(ts) if ts else int(time.time()),
        "series": series,
    }


def parse_float(val) -> float | None:
    if val is None:
        return None
    s = str(val).replace(",", "").strip()
    if not s or s == "-":
        return None
    try:
        return float(s)
    except ValueError:
        return None


def parse_taifex_time(date_str: str, time_str: str) -> int:
    try:
        d = (date_str or "").strip()
        t = (time_str or "").strip().zfill(6)
        if len(d) == 8 and len(t) >= 6:
            dt = datetime(
                int(d[0:4]), int(d[4:6]), int(d[6:8]),
                int(t[0:2]), int(t[2:4]), int(t[4:6]),
                tzinfo=timezone(timedelta(hours=8)),
            )
            return int(dt.timestamp())
    except ValueError:
        pass
    return int(time.time())


def fetch_taifex_txf(market_type: str, out_symbol: str, label: str) -> dict | None:
    """
    market_type: "1" = 盤後（夜盤）, "0" = 一般（日盤）
    """
    url = "https://mis.taifex.com.tw/futures/api/getQuoteList"
    body = json.dumps({
        "MarketType": market_type,
        "SymbolType": "F",
        "KindID": "1",
        "CID": "TXF",
        "ExpireMonth": "",
        "RowSize": "全部",
        "PageNo": "",
        "SortColumn": "",
        "AscDesc": "A",
    }).encode("utf-8")

    headers = {
        **HEADERS,
        "Content-Type": "application/json",
        "Origin": "https://mis.taifex.com.tw",
        "Referer": "https://mis.taifex.com.tw/futures/RegularSession/EquityIndices/FuturesDomestic/",
    }
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        print(f"[WARN] 抓取 TAIFEX {out_symbol} 失敗: {exc}")
        return None

    quote_list = payload.get("RtData", {}).get("QuoteList") or []
    # 挑出近月單式合約：夜盤結尾為 -M（如 TXFL6-M），日盤結尾為 -F（如 TXFL6-F），排除現貨 -S / -P 與價差 '/'
    expected_suffix = "-M" if market_type == "1" else "-F"
    target = None
    for row in quote_list:
        sym_id = str(row.get("SymbolID") or "")
        if "/" in sym_id or not sym_id.startswith("TXF"):
            continue
        if not sym_id.endswith(expected_suffix):
            continue
        last_p = parse_float(row.get("CLastPrice"))
        ref_p = parse_float(row.get("CRefPrice"))
        if last_p is not None or ref_p is not None:
            target = row
            break

    if not target:
        print(f"[WARN] TAIFEX {out_symbol} 找不到近月合約")
        return None

    price = parse_float(target.get("CLastPrice")) or parse_float(target.get("CRefPrice"))
    prev_close = parse_float(target.get("CRefPrice")) or price
    if price is None:
        return None

    change = parse_float(target.get("CDiff"))
    if change is None:
        change = price - prev_close
    change_pct = parse_float(target.get("CDiffRate"))
    if change_pct is None:
        change_pct = (change / prev_close * 100.0) if prev_close else 0.0

    ts = parse_taifex_time(target.get("CDate", ""), target.get("CTime", ""))
    disp_name = str(target.get("DispCName") or label).strip()
    contract = str(target.get("SymbolID") or "TXF").strip()

    return {
        "symbol": out_symbol,
        "name": f"{disp_name}（{'夜盤' if market_type == '1' else '日盤'}）",
        "contract": contract,
        "currency": "PTS",
        "exchange": "TAIFEX",
        "price": round(price, 2),
        "prevClose": round(prev_close, 2),
        "change": round(change, 2),
        "changePct": round(change_pct, 2),
        "high": parse_float(target.get("CHighPrice")),
        "low": parse_float(target.get("CLowPrice")),
        "volume": parse_float(target.get("CTotalVolume")),
        "timestamp": ts,
        "series": [],
    }


def main() -> None:
    quotes = {}
    for sym in SYMBOLS:
        data = fetch_symbol(sym)
        if data:
            quotes[sym] = data
        time.sleep(0.18)

    txf_night = fetch_taifex_txf("1", "TXF-AH", "臺股期貨")
    if txf_night:
        quotes["TXF-AH"] = txf_night

    fx = {
        "USD_TWD": quotes.get("TWD=X", {}).get("price"),
        "EUR_USD": quotes.get("EURUSD=X", {}).get("price"),
        "GBP_USD": quotes.get("GBPUSD=X", {}).get("price"),
    }

    output = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "github-actions-yahoo-taifex",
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
