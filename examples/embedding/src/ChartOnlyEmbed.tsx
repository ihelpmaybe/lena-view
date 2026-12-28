import { useState } from "react";
import { LenaChart } from "lena-view/chart";
import { chartDefaults } from "./common";

export function ChartOnlyEmbed() {
  const [chartOnly, setChartOnly] = useState(true);
  return (
    <>
      <div className="controls">
        <label>
          <input type="checkbox" checked={chartOnly} onChange={(e) => setChartOnly(e.target.checked)} />
          Chart only
        </label>
      </div>
      <div className="chart">
        <LenaChart {...chartDefaults} chartOnly={chartOnly} />
      </div>
    </>
  );
}
