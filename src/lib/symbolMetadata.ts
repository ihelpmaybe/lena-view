import type { WatchItem } from "../data/markets";
import type { Bar } from "../data/ohlc";

export type SymbolMetadata = {
  name: string;
  assetType: string;
  exchange: string;
  baseAsset: string;
  quoteCurrency: string;
  timezone: string;
  tradingHours: string;
  description: string;
};

export type SymbolMetadataOverrides = Partial<SymbolMetadata>;

export const SYMBOL_METADATA_FIELDS: { key: keyof SymbolMetadata; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "assetType", label: "Asset type" },
  { key: "exchange", label: "Exchange" },
  { key: "baseAsset", label: "Base asset" },
  { key: "quoteCurrency", label: "Quote currency" },
  { key: "timezone", label: "Market timezone" },
  { key: "tradingHours", label: "Trading hours" },
  { key: "description", label: "Description" },
];

const UNKNOWN = "—";

export function symbolMetadata(item: WatchItem): SymbolMetadata {
  const symbol = item.symbol.toUpperCase();
  const exchange = item.exchange?.trim() || UNKNOWN;
  const ex = exchange.toUpperCase();
  const meta: SymbolMetadata = {
    name: item.name || symbol,
    assetType: UNKNOWN,
    exchange,
    baseAsset: UNKNOWN,
    quoteCurrency: UNKNOWN,
    timezone: UNKNOWN,
    tradingHours: UNKNOWN,
    description: "",
  };

  const splitPair = () => {
    const quote = ["USDT", "USDC", "USD", "EUR", "JPY", "GBP", "BTC"].find(
      (q) => symbol.endsWith(q) && symbol.length > q.length,
    );
    if (quote) {
      meta.baseAsset = symbol.slice(0, -quote.length);
      meta.quoteCurrency = quote;
    }
  };

  if (ex === "CRYPTO") {
    splitPair();
    Object.assign(meta, {
      assetType: "Cryptocurrency",
      timezone: "UTC",
      tradingHours: "24 hours, 7 days",
      description: `${item.name || symbol} cryptocurrency${meta.quoteCurrency !== UNKNOWN ? ` quoted in ${meta.quoteCurrency}` : ""}.`,
    });
  } else if (["NASDAQ", "NYSE", "AMEX", "NYSEARCA"].includes(ex)) {
    const etf = symbol === "SPY" || symbol === "QQQ" || /\bETF\b/i.test(item.name);
    Object.assign(meta, {
      assetType: etf ? "Exchange-traded fund" : "Stock",
      baseAsset: symbol,
      quoteCurrency: "USD",
      timezone: "America/New_York",
      tradingHours: "Mon–Fri 09:30–16:00",
      description: etf
        ? `${item.name}, an exchange-traded fund listed on ${exchange}.`
        : `${item.name}, an equity listed on ${exchange}.`,
    });
  } else if (ex === "FX") {
    splitPair();
    Object.assign(meta, {
      assetType: symbol === "XAUUSD" ? "Precious metal" : "Foreign exchange",
      timezone: "America/New_York",
      tradingHours: "Sun 17:00–Fri 17:00",
      description:
        symbol === "XAUUSD"
          ? "Gold priced in U.S. dollars per troy ounce."
          : `${item.name || symbol} currency pair.`,
    });
  } else if (symbol === "USOIL") {
    Object.assign(meta, {
      assetType: "Commodity",
      baseAsset: "WTI",
      quoteCurrency: "USD",
      description: "West Texas Intermediate crude oil priced in U.S. dollars per barrel.",
    });
  } else if (symbol === "NKY") {
    Object.assign(meta, {
      assetType: "Index",
      baseAsset: "Nikkei 225",
      quoteCurrency: "JPY",
      timezone: "Asia/Tokyo",
      tradingHours: "Mon–Fri 09:00–11:30, 12:30–15:30",
      description: "Nikkei 225 Japanese stock market index.",
    });
  } else if (symbol === "DXY") {
    Object.assign(meta, {
      assetType: "Index",
      baseAsset: "USD",
      quoteCurrency: "Index points",
      description: "U.S. Dollar Index measuring the dollar against a basket of major currencies.",
    });
  }
  return meta;
}

const storageKey = (symbol: string) => `lena-view.symbol-metadata.v1.${symbol.toUpperCase()}`;

export function loadSymbolMetadataOverrides(symbol: string): SymbolMetadataOverrides {
  try {
    const raw = localStorage.getItem(storageKey(symbol));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const row = parsed as Record<string, unknown>;
    const out: SymbolMetadataOverrides = {};
    for (const { key } of SYMBOL_METADATA_FIELDS) {
      const value = row[key];
      if (typeof value === "string" && value.trim()) out[key] = value.trim().slice(0, 500);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveSymbolMetadataOverrides(symbol: string, values: SymbolMetadataOverrides): void {
  const baseKey = storageKey(symbol);
  const clean: SymbolMetadataOverrides = {};
  for (const { key } of SYMBOL_METADATA_FIELDS) {
    const value = values[key]?.trim();
    if (value) clean[key] = value.slice(0, 500);
  }
  if (Object.keys(clean).length) localStorage.setItem(baseKey, JSON.stringify(clean));
  else localStorage.removeItem(baseKey);
}

export function summarizeSymbolBars(bars: Bar[]) {
  if (!bars.length) return null;
  let high = -Infinity;
  let low = Infinity;
  let volume = 0;
  for (const b of bars) {
    if (Number.isFinite(b.high)) high = Math.max(high, b.high);
    if (Number.isFinite(b.low)) low = Math.min(low, b.low);
    if (Number.isFinite(b.volume) && b.volume > 0) volume += b.volume;
  }
  return {
    count: bars.length,
    firstTime: Number(bars[0]!.time),
    lastTime: Number(bars[bars.length - 1]!.time),
    high,
    low,
    volume,
    averageVolume: volume / bars.length,
  };
}
