import { useMemo } from "react";
import type { Bar } from "../data/ohlc";
import { defaultBarFeed } from "../feeds/defaultFeed";
import { extendDemoBarsForTweets } from "../lib/tweetTimeline";
import type { DeskState } from "./useDeskState";

export function useTweetChartBars(bars: Bar[], desk: DeskState, enabled = true): Bar[] {
  const key = enabled && desk.barFeed === defaultBarFeed
    ? desk.drawings
        .filter((d) => d.kind === "tweet" && d.tweet)
        .map((d) => d.tweet!.postedAt)
        .join(",")
    : "";
  return useMemo(() => {
    if (!key) return bars;
    const drawings = key.split(",").map((value, i) => ({
      id: String(i),
      kind: "tweet" as const,
      a: { time: Number(value) as Bar["time"], price: 1 },
      b: { time: Number(value) as Bar["time"], price: 1 },
      color: "",
      tweet: { id: String(i), url: "", text: "", postedAt: Number(value) },
    }));
    return extendDemoBarsForTweets(bars, drawings, desk.interval);
  }, [bars, key, desk.interval]);
}
