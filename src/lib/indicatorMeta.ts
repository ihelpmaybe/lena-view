/** Defaults + period parsing for local indicator chrome. */

export function defaultPeriod(name: string): number | undefined {
  const fromName = Number(name.match(/\d+/)?.[0]);
  if (fromName > 0) return fromName;
  if (/rsi/i.test(name)) return 14;
  if (/macd/i.test(name)) return 12;
  if (/bollinger/i.test(name)) return 20;
  if (/moving average|sma|ema|wma|hull|vwma|\bma\b|lsma|atr|cci|mfi|stochastic/i.test(name))
    return 14;
  if (/^volume$/i.test(name)) return undefined;
  return undefined;
}

export function defaultStdDev(name: string): number | undefined {
  if (/bollinger/i.test(name)) return 2;
  return undefined;
}

export function canTunePeriod(name: string): boolean {
  return defaultPeriod(name) != null;
}
