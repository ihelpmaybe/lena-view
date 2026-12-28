export type WatchItem = {
  symbol: string;
  name: string;
  last: number;
  changePct: number;
  exchange: string;
};

export type IntervalId =
  | "1s"
  | "5s"
  | "15s"
  | "30s"
  | "1m"
  | "3m"
  | "5m"
  | "15m"
  | "30m"
  | "45m"
  | "1H"
  | "2H"
  | "3H"
  | "4H"
  | "6H"
  | "8H"
  | "1D"
  | "1W"
  | "1M"
  | "3M"
  | "6M"
  | "12M"
  | `${number}s`
  | `${number}m`;

export type ChartStyleId =
  | "candles"
  | "hollow"
  | "bars"
  | "line"
  | "lineMarkers"
  | "step"
  | "area"
  | "hlc"
  | "baseline"
  | "columns"
  | "highLow"
  | "heikin"
  | "renko"
  | "kagi"
  | "pnf"
  | "linebreak";

export const INTERVALS: { id: IntervalId; label: string; pin?: boolean }[] = [
  { id: "1s", label: "1s" },
  { id: "5s", label: "5s" },
  { id: "15s", label: "15s" },
  { id: "30s", label: "30s" },
  { id: "1m", label: "1m", pin: true },
  { id: "3m", label: "3m" },
  { id: "5m", label: "5m", pin: true },
  { id: "15m", label: "15m", pin: true },
  { id: "30m", label: "30m" },
  { id: "45m", label: "45m" },
  { id: "1H", label: "1H", pin: true },
  { id: "2H", label: "2h" },
  { id: "3H", label: "3h" },
  { id: "4H", label: "4H", pin: true },
  { id: "6H", label: "6h" },
  { id: "8H", label: "8h" },
  { id: "1D", label: "1D", pin: true },
  { id: "1W", label: "1W", pin: true },
  { id: "1M", label: "1M", pin: true },
  { id: "3M", label: "3M" },
  { id: "6M", label: "6M" },
  { id: "12M", label: "12M" },
];

export const CHART_STYLES: { id: ChartStyleId; label: string }[] = [
  { id: "bars", label: "Bars" },
  { id: "candles", label: "Candles" },
  { id: "hollow", label: "Hollow candles" },
  { id: "line", label: "Line" },
  { id: "lineMarkers", label: "Line with markers" },
  { id: "step", label: "Step line" },
  { id: "area", label: "Area" },
  { id: "hlc", label: "HLC area" },
  { id: "baseline", label: "Baseline" },
  { id: "columns", label: "Columns" },
  { id: "highLow", label: "High-low" },
  { id: "heikin", label: "Heikin Ashi" },
  { id: "renko", label: "Renko" },
  { id: "linebreak", label: "Line break" },
  { id: "kagi", label: "Kagi" },
  { id: "pnf", label: "Point & figure" },
];

export const INDICATORS = [
  { group: "Moving Average", items: ["Moving Average", "MA with EMA Cross", "MA Cross", "SMA", "EMA", "WMA", "Hull MA", "VWMA", "LSMA"] },
  { group: "Trend", items: ["Ichimoku Cloud", "Supertrend", "Parabolic SAR", "ADX", "Aroon", "Linear Regression"] },
  { group: "Oscillators", items: ["RSI", "Stochastic", "Stochastic RSI", "MACD", "CCI", "Momentum", "Williams %R", "Awesome Oscillator", "Fisher Transform", "Ultimate Oscillator"] },
  { group: "Volatility", items: ["Bollinger Bands", "ATR", "Keltner Channels", "Donchian Channels", "Standard Deviation", "Historical Volatility"] },
  {
    group: "Volume",
    items: [
      "Volume",
      "VWAP",
      "Anchored VWAP",
      "OBV",
      "Chaikin Money Flow",
      "Money Flow Index",
      "Accumulation/Distribution",
      "Volume Profile Visible Range",
      "Volume Profile Fixed Range",
    ],
  },
  { group: "Levels", items: ["Pivot Points Standard", "Pivot Points Fibonacci", "Previous Day High/Low", "Session Volume Profile"] },
];

export const WATCHLIST: WatchItem[] = [
  { symbol: "BTCUSD", name: "Bitcoin", last: 97240.5, changePct: 1.42, exchange: "CRYPTO" },
  { symbol: "ETHUSD", name: "Ethereum", last: 3421.18, changePct: -0.64, exchange: "CRYPTO" },
  { symbol: "SOLUSD", name: "Solana", last: 198.42, changePct: 2.11, exchange: "CRYPTO" },
  { symbol: "HEXUSD", name: "HEX", last: 0.006412, changePct: 3.28, exchange: "CRYPTO" },
  { symbol: "PLSUSD", name: "PulseChain", last: 0.00004821, changePct: -1.05, exchange: "CRYPTO" },
  { symbol: "AAPL", name: "Apple Inc", last: 228.14, changePct: 0.38, exchange: "NASDAQ" },
  { symbol: "NVDA", name: "NVIDIA", last: 139.52, changePct: 1.87, exchange: "NASDAQ" },
  { symbol: "TSLA", name: "Tesla", last: 348.9, changePct: -0.92, exchange: "NASDAQ" },
  { symbol: "SPY", name: "S&P 500 ETF", last: 598.22, changePct: 0.21, exchange: "AMEX" },
  { symbol: "QQQ", name: "Nasdaq 100 ETF", last: 521.07, changePct: 0.45, exchange: "NASDAQ" },
  { symbol: "EURUSD", name: "Euro / U.S. Dollar", last: 1.0842, changePct: -0.12, exchange: "FX" },
  { symbol: "XAUUSD", name: "Gold", last: 2654.3, changePct: 0.55, exchange: "FX" },
  { symbol: "USOIL", name: "Crude Oil", last: 71.28, changePct: -0.33, exchange: "TVC" },
  { symbol: "NKY", name: "Nikkei 225", last: 39240, changePct: 0.74, exchange: "TVC" },
  { symbol: "DXY", name: "U.S. Dollar Index", last: 104.18, changePct: 0.08, exchange: "TVC" },
];

export const NEWS = [
  { time: "12:41", title: "Fed speakers lean hawkish into year-end; yields firm", source: "Reuters" },
  { time: "12:18", title: "BTC holds above 97k as ETF inflows stabilize", source: "CoinDesk" },
  { time: "11:55", title: "NVDA suppliers guide higher on data-center demand", source: "Bloomberg" },
  { time: "11:22", title: "EUR/USD soft after mixed Eurozone prints", source: "FXStreet" },
  { time: "10:47", title: "Crude inventory draw smaller than expected", source: "EIA" },
  { time: "10:05", title: "HEX staking flows tick up on weekly reset", source: "On-chain" },
];

export const CALENDAR = [
  { time: "08:30", impact: "high", event: "US CPI YoY", actual: "2.7%", forecast: "2.6%", prior: "2.6%" },
  { time: "10:00", impact: "med", event: "US Consumer Confidence", actual: "—", forecast: "98.4", prior: "99.1" },
  { time: "14:00", impact: "high", event: "FOMC Member speech", actual: "—", forecast: "—", prior: "—" },
  { time: "15:30", impact: "low", event: "API Crude Inventory", actual: "—", forecast: "-1.2M", prior: "-0.8M" },
];
