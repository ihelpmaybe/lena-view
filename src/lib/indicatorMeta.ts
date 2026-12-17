/** Defaults + period parsing for local indicator chrome. */

import type { ActiveIndicator } from "../chart/types";

export type IndicatorParam = "period" | "period2" | "signalPeriod" | "stdDev";

export function defaultPeriod(name: string): number | undefined {
  const fromName = Number(name.match(/\d+/)?.[0]);
  if (fromName > 0) return fromName;
  if (/^rsi$/i.test(name)) return 14;
  if (/macd/i.test(name)) return 12;
  if (/bollinger/i.test(name)) return 20;
  if (/donchian/i.test(name)) return 20;
  if (/keltner/i.test(name)) return 20;
  if (/ichimoku/i.test(name)) return 9;
  if (/parabolic\s*sar/i.test(name)) return undefined;
  if (/^stochastic$/i.test(name)) return 14;
  if (/stochastic rsi/i.test(name)) return 14;
  if (/^cci$/i.test(name)) return 20;
  if (/^atr$/i.test(name) || /^adx$/i.test(name)) return 14;
  if (/money flow index/i.test(name)) return 14;
  if (/williams\s*%?\s*r/i.test(name)) return 14;
  if (/fisher transform/i.test(name)) return 9;
  if (/awesome oscillator/i.test(name)) return undefined;
  if (/^obv$/i.test(name)) return undefined;
  if (/^momentum$/i.test(name)) return 10;
  if (/chaikin/i.test(name)) return 20;
  if (/ultimate oscillator/i.test(name)) return 7;
  if (/supertrend/i.test(name)) return 10;
  if (/moving average|sma|ema|wma|hull|vwma|\bma\b|lsma|stochastic/i.test(name)) return 14;
  if (/^volume$/i.test(name)) return undefined;
  if (/anchored\s*vwap/i.test(name)) return 1;
  if (/^vwap$/i.test(name)) return undefined;
  return undefined;
}

export function defaultPeriod2(name: string): number | undefined {
  if (/macd/i.test(name)) return 26;
  if (/^stochastic$/i.test(name)) return 3;
  if (/stochastic rsi/i.test(name)) return 3;
  if (/keltner/i.test(name)) return 10;
  if (/ichimoku/i.test(name)) return 26;
  if (/parabolic\s*sar/i.test(name)) return 20; // AF max ×100 (0.20)
  if (/ultimate oscillator/i.test(name)) return 14;
  return undefined;
}

export function defaultSignalPeriod(name: string): number | undefined {
  if (/macd/i.test(name)) return 9;
  if (/stochastic rsi/i.test(name)) return 14;
  if (/ichimoku/i.test(name)) return 52;
  if (/ultimate oscillator/i.test(name)) return 28;
  return undefined;
}

export function defaultStdDev(name: string): number | undefined {
  if (/bollinger/i.test(name)) return 2;
  if (/keltner/i.test(name)) return 1.5;
  if (/parabolic\s*sar/i.test(name)) return 0.02;
  if (/supertrend/i.test(name)) return 3;
  return undefined;
}

export function canTunePeriod(name: string): boolean {
  return defaultPeriod(name) != null;
}

export function indicatorParams(name: string): IndicatorParam[] {
  if (/macd/i.test(name)) return ["period", "period2", "signalPeriod"];
  if (/stochastic rsi/i.test(name)) return ["period", "signalPeriod", "period2"];
  if (/^stochastic$/i.test(name)) return ["period", "period2"];
  if (/bollinger/i.test(name)) return ["period", "stdDev"];
  if (/keltner/i.test(name)) return ["period", "period2", "stdDev"];
  if (/donchian/i.test(name)) return ["period"];
  if (/ichimoku/i.test(name)) return ["period", "period2", "signalPeriod"];
  if (/parabolic\s*sar/i.test(name)) return ["stdDev", "period2"];
  if (/supertrend/i.test(name)) return ["period", "stdDev"];
  if (/ultimate oscillator/i.test(name)) return ["period", "period2", "signalPeriod"];
  if (/anchored\s*vwap/i.test(name)) return ["period"];
  if (canTunePeriod(name)) return ["period"];
  return [];
}

export function paramLabel(name: string, param: IndicatorParam): string {
  if (/macd/i.test(name)) {
    if (param === "period") return "Fast";
    if (param === "period2") return "Slow";
    if (param === "signalPeriod") return "Signal";
  }
  if (/^stochastic$/i.test(name)) {
    if (param === "period") return "%K";
    if (param === "period2") return "%D";
  }
  if (/stochastic rsi/i.test(name)) {
    if (param === "period") return "RSI";
    if (param === "signalPeriod") return "Stoch";
    if (param === "period2") return "%D";
  }
  if (/anchored\s*vwap/i.test(name) && param === "period") return "Anchor bar";
  if (/keltner/i.test(name)) {
    if (param === "period") return "EMA";
    if (param === "period2") return "ATR";
    if (param === "stdDev") return "Mult";
  }
  if (/ichimoku/i.test(name)) {
    if (param === "period") return "Tenkan";
    if (param === "period2") return "Kijun";
    if (param === "signalPeriod") return "Senkou B";
  }
  if (/parabolic\s*sar/i.test(name)) {
    if (param === "stdDev") return "AF step";
    if (param === "period2") return "AF max×100";
  }
  if (param === "period") return "Period";
  if (param === "period2") return "Period 2";
  if (param === "signalPeriod") return "Signal";
  if (param === "stdDev") return "StdDev";
  return param;
}

export function paramDefault(name: string, param: IndicatorParam): number {
  if (param === "period") return defaultPeriod(name) ?? 14;
  if (param === "period2") {
    if (/parabolic\s*sar/i.test(name)) return 20; // AF max 0.20 stored as ×100
    return defaultPeriod2(name) ?? 3;
  }
  if (param === "signalPeriod") return defaultSignalPeriod(name) ?? 9;
  if (param === "stdDev") return defaultStdDev(name) ?? 2;
  return 14;
}

export function paramValue(ind: ActiveIndicator, param: IndicatorParam): number {
  if (param === "period") return ind.period ?? paramDefault(ind.name, param);
  if (param === "period2") return ind.period2 ?? paramDefault(ind.name, param);
  if (param === "signalPeriod") return ind.signalPeriod ?? paramDefault(ind.name, param);
  if (param === "stdDev") return ind.stdDev ?? paramDefault(ind.name, param);
  return paramDefault(ind.name, param);
}

export function paramPatch(
  param: IndicatorParam,
  raw: number,
): Partial<Pick<ActiveIndicator, "period" | "period2" | "signalPeriod" | "stdDev">> {
  if (param === "stdDev") {
    if (!Number.isFinite(raw) || raw <= 0) return { stdDev: 2 };
    // SAR AF step is typically 0.01–0.05; channels use 0.5–5.
    if (raw < 0.5) return { stdDev: Math.max(0.005, Math.min(0.2, raw)) };
    return { stdDev: Math.max(0.5, Math.min(5, raw)) };
  }
  const n = Number.isFinite(raw) ? Math.max(1, Math.min(500, Math.round(raw))) : 1;
  if (param === "period") return { period: n };
  if (param === "period2") return { period2: n };
  return { signalPeriod: n };
}