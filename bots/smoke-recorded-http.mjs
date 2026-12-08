#!/usr/bin/env node
import { createRecordedHttpBarFeedFromFixtures } from "../src/feeds/recordedHttpFeed.ts";

const feed = createRecordedHttpBarFeedFromFixtures();
const bars = await feed({ symbol: "BTCUSD", interval: "1H" });
if (!bars.length) {
  console.error("FAIL: recorded feed returned no bars");
  process.exit(1);
}
console.log(
  `smoke-recorded-http: ok n=${bars.length} t0=${bars[0].time} tN=${bars[bars.length - 1].time}`,
);