import { useEffect, useRef } from "react";
import type { BottomTab, DeskState } from "../hooks/useDeskState";
import { CsvImportDropZone } from "./CsvImportDropZone";
import { createMockWebsocketTickFeeder } from "../lib/mockWebsocket";

/** Local-only panels — no brokers, no accounts, no order routing. */
const TABS: { id: BottomTab; label: string }[] = [
  { id: "notes", label: "Notes" },
  { id: "replay", label: "Bar Replay" },
  { id: "data", label: "Series info" },
];

const SPEEDS = [0.5, 1, 2, 5, 10] as const;

type Props = { desk: DeskState };

export function BottomDock({ desk }: Props) {
  const { replay, replayBarCount } = desk;
  const mockRef = useRef<ReturnType<typeof createMockWebsocketTickFeeder> | null>(null);

  useEffect(() => {
    return () => {
      mockRef.current?.stop();
      mockRef.current = null;
    };
  }, []);

  const toggleMockWs = () => {
    if (desk.mockWsRunning) {
      mockRef.current?.stop();
      mockRef.current = null;
      desk.setMockWsRunning(false);
      return;
    }
    mockRef.current?.stop();
    mockRef.current = null;
    const seed = desk.ohlc.c || desk.symbol.last;
    const feeder = createMockWebsocketTickFeeder(
      {
        onTick: () => {
          /* ticks stay local — Live wobble still owns the main series */
        },
      },
      { seedPrice: Number.isFinite(seed) && seed > 0 ? seed : 100, barInterval: desk.interval },
    );
    mockRef.current = feeder;
    feeder.start();
    desk.setMockWsRunning(true);
    desk.setLive(true);
  };
  const atEnd = replayBarCount > 0 && replay.cursor >= replayBarCount - 1;

  return (
    <div
      className={`bottom-dock${desk.bottomOpen ? "" : " collapsed"}`}
      style={desk.bottomOpen ? { height: desk.bottomHeight } : undefined}
    >
      <div className="bottom-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btab${desk.bottomTab === t.id && desk.bottomOpen ? " active" : ""}`}
            onClick={() => {
              if (desk.bottomTab === t.id && desk.bottomOpen) {
                desk.setBottomOpen(false);
              } else {
                desk.setBottomOpen(true);
                desk.setBottomTab(t.id);
              }
            }}
          >
            {t.label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button
          type="button"
          className="btab"
          title="Resize"
          onClick={() =>
            desk.setBottomHeight((h) => (h < 220 ? 260 : h > 260 ? 168 : 220))
          }
        >
          ⇅
        </button>
        <button
          type="button"
          className="btab"
          onClick={() => desk.setBottomOpen((v) => !v)}
        >
          {desk.bottomOpen ? "▾" : "▴"}
        </button>
      </div>

      {desk.bottomOpen && (
        <div className="bottom-body">
          {desk.bottomTab === "notes" && (
            <div
              className="notes-editor"
              contentEditable
              suppressContentEditableWarning
            >
              Local scratch notes for this layout. Nothing syncs to a cloud.
            </div>
          )}

          {desk.bottomTab === "replay" && (
            <div className="trade-grid">
              <div className="trade-card">
                <h4>Bar Replay (local)</h4>
                <p style={{ color: "var(--lena-muted)", fontSize: 12, margin: "0 0 8px" }}>
                  Scrubs the loaded series on this PC. Hide future bars keeps the chart honest
                  while stepping.
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    type="button"
                    className="hdr-btn"
                    title="Step back"
                    onClick={() => {
                      desk.enableReplay();
                      desk.replayStep(-1);
                    }}
                  >
                    ⏮
                  </button>
                  <button
                    type="button"
                    className={`hdr-btn${replay.playing ? "" : " primary"}`}
                    onClick={() => {
                      desk.enableReplay();
                      desk.replayTogglePlay();
                    }}
                  >
                    {replay.playing ? "⏸ Pause" : "▶ Play"}
                  </button>
                  <button
                    type="button"
                    className="hdr-btn"
                    title="Step forward"
                    onClick={() => {
                      desk.enableReplay();
                      desk.replayStep(1);
                    }}
                  >
                    ⏭
                  </button>
                  {replay.enabled && (
                    <button type="button" className="hdr-btn" onClick={() => desk.replayExit()}>
                      Exit replay
                    </button>
                  )}
                </div>
                <div className="field">
                  <label>Speed</label>
                  <select
                    value={String(replay.speed)}
                    onChange={(e) => desk.patchReplay({ speed: Number(e.target.value) })}
                  >
                    {SPEEDS.map((s) => (
                      <option key={s} value={s}>
                        {s}x
                      </option>
                    ))}
                  </select>
                </div>
                <label className="menu-item" style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <input
                    type="checkbox"
                    checked={replay.hideFuture}
                    onChange={(e) => desk.patchReplay({ hideFuture: e.target.checked })}
                  />
                  Hide future bars during replay
                </label>
                {replayBarCount > 1 && (
                  <div className="field" style={{ marginTop: 8 }}>
                    <label>Scrubber</label>
                    <input
                      type="range"
                      min={0}
                      max={replayBarCount - 1}
                      value={Math.min(replay.cursor, replayBarCount - 1)}
                      onChange={(e) => {
                        desk.enableReplay();
                        desk.patchReplay({
                          cursor: Number(e.target.value),
                          playing: false,
                          enabled: true,
                        });
                      }}
                    />
                  </div>
                )}
                {replay.enabled && replayBarCount > 0 && (
                  <p style={{ fontSize: 12, color: "var(--lena-muted)", margin: "8px 0 0" }}>
                    Bar {replay.cursor + 1} / {replayBarCount}
                    {atEnd && !replay.playing ? " · at end" : ""}
                  </p>
                )}
              </div>
            </div>
          )}

          {desk.bottomTab === "data" && (
            <div className="trade-grid">
              <div className="trade-card">
                <h4>
                  {desk.symbol.symbol} · {desk.interval}
                  {desk.csvLabel ? ` · CSV:${desk.csvLabel}` : ""}
                </h4>
                <div className="detail-grid">
                  <div className="detail-cell">
                    <label>Open</label>
                    <div>{fmt(desk.ohlc.o)}</div>
                  </div>
                  <div className="detail-cell">
                    <label>High</label>
                    <div>{fmt(desk.ohlc.h)}</div>
                  </div>
                  <div className="detail-cell">
                    <label>Low</label>
                    <div>{fmt(desk.ohlc.l)}</div>
                  </div>
                  <div className="detail-cell">
                    <label>Close</label>
                    <div>{fmt(desk.ohlc.c)}</div>
                  </div>
                </div>
                <p style={{ color: "var(--lena-muted)", fontSize: 12, margin: "8px 0 0" }}>
                  Synthetic demo series by default. CSV import replaces the BarFeed locally.
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                  <button
                    type="button"
                    className={`hdr-btn${desk.mockWsRunning ? " primary" : ""}`}
                    onClick={toggleMockWs}
                    title="Local mock tick feeder — no real websocket"
                  >
                    {desk.mockWsRunning ? "Stop mock WS" : "Start mock WS"}
                  </button>
                  {desk.csvBars && (
                    <button type="button" className="hdr-btn" onClick={() => desk.clearCsvBars()}>
                      Clear CSV feed
                    </button>
                  )}
                </div>
              </div>
              <div className="trade-card">
                <h4>CSV BarFeed import</h4>
                <CsvImportDropZone onBars={(bars, name) => desk.applyCsvBars(bars, name)} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function fmt(n: number) {
  if (!Number.isFinite(n) || !n) return "—";
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (n >= 1) return n.toFixed(4);
  return n.toPrecision(4);
}
