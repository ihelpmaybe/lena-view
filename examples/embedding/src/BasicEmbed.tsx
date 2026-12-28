import { useState } from "react";
import { LenaChart } from "lena-view/chart";
import { chartDefaults } from "./common";

export function BasicEmbed() {
  const [style, setStyle] = useState<"candles" | "line" | "area">("candles");
  return (
    <>
      <div className="controls">
        <label>
          Chart style{" "}
          <select value={style} onChange={(e) => setStyle(e.target.value as typeof style)}>
            <option value="candles">Candles</option>
            <option value="line">Line</option>
            <option value="area">Area</option>
          </select>
        </label>
      </div>
      <div className="chart">
        <LenaChart {...chartDefaults} chartStyle={style} />
      </div>
    </>
  );
}
