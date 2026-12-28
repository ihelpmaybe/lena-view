import { useMemo, useState } from "react";
import { LenaChart, type ActiveIndicator } from "lena-view/chart";
import { chartDefaults } from "./common";

export function IndicatorsEmbed() {
  const [sma, setSma] = useState(true);
  const [rsi, setRsi] = useState(false);
  const [volume, setVolume] = useState(true);
  const indicators = useMemo<ActiveIndicator[]>(() => {
    const list: ActiveIndicator[] = [];
    if (sma) list.push({ id: "sma", name: "SMA", pane: "overlay", period: 20 });
    if (rsi) list.push({ id: "rsi", name: "RSI", pane: "separate", period: 14 });
    if (volume) list.push({ id: "vol", name: "Volume", pane: "separate" });
    return list;
  }, [sma, rsi, volume]);

  function remove(id: string) {
    if (id === "sma") setSma(false);
    if (id === "rsi") setRsi(false);
    if (id === "vol") setVolume(false);
  }

  return (
    <>
      <div className="controls">
        <label><input type="checkbox" checked={sma} onChange={(e) => setSma(e.target.checked)} /> SMA</label>
        <label><input type="checkbox" checked={rsi} onChange={(e) => setRsi(e.target.checked)} /> RSI</label>
        <label><input type="checkbox" checked={volume} onChange={(e) => setVolume(e.target.checked)} /> Volume</label>
      </div>
      <div className="chart">
        <LenaChart {...chartDefaults} indicators={indicators} onRemoveIndicator={remove} />
      </div>
    </>
  );
}
