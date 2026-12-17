export const TIME_RANGES = ["1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "All"] as const;

export type TimeRangeKey = (typeof TIME_RANGES)[number];
