import { useEffect, useState } from "react";
import { LenaChart } from "lena-view/chart";
import type { Bar } from "lena-view/data";
import { chartDefaults } from "./common";
import { jsonFeed } from "./jsonFeed";

type State =
  | { key: string; status: "ready"; bars: Bar[] }
  | { key: string; status: "error"; message: string };

export function CustomFeedEmbed() {
  const [symbol, setSymbol] = useState("ALPHA");
  const [interval, setInterval] = useState("1H");
  const [state, setState] = useState<State | null>(null);
  const key = `${symbol}|${interval}`;

  useEffect(() => {
    const controller = new AbortController();
    jsonFeed({ symbol, interval, signal: controller.signal }).then(
      (bars) => {
        if (!controller.signal.aborted) setState({ key: `${symbol}|${interval}`, status: "ready", bars });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            key: `${symbol}|${interval}`,
            status: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      },
    );
    return () => controller.abort();
  }, [symbol, interval]);

  const current = state?.key === key ? state : null;
  return (
    <>
      <div className="controls">
        <label>
          Symbol{" "}
          <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
            <option>ALPHA</option>
            <option>BETA</option>
            <option value="EMPTY">Empty data</option>
            <option value="ERROR">Feed error</option>
          </select>
        </label>
        <label>
          Interval{" "}
          <select value={interval} onChange={(e) => setInterval(e.target.value)}>
            <option>1H</option>
            <option>1D</option>
          </select>
        </label>
      </div>
      {!current && <p role="status">Loading bars…</p>}
      {current?.status === "error" && <p role="alert">{current.message}</p>}
      {current?.status === "ready" && current.bars.length === 0 && <p role="status">No bars available.</p>}
      {current?.status === "ready" && current.bars.length > 0 && (
        <>
          <p role="status">Loaded {current.bars.length} bars for {symbol} ({interval}).</p>
          <div className="chart">
            <LenaChart {...chartDefaults} bars={current.bars} symbol={symbol} interval={interval} />
          </div>
        </>
      )}
    </>
  );
}
