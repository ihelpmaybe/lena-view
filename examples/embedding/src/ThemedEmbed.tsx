import { useState } from "react";
import { LenaChart } from "lena-view/chart";
import { chartDefaults } from "./common";

const darkOptions = {
  layout: { background: { type: "solid" as const, color: "#101820" }, textColor: "#c5d0dc" },
  grid: { vertLines: { color: "#243240" }, horzLines: { color: "#243240" } },
};
const lightOptions = {
  layout: { background: { type: "solid" as const, color: "#ffffff" }, textColor: "#263238" },
  grid: { vertLines: { color: "#e5e7eb" }, horzLines: { color: "#e5e7eb" } },
};

export function ThemedEmbed() {
  const [light, setLight] = useState(false);
  return (
    <>
      <div className="controls">
        <label>
          <input type="checkbox" checked={light} onChange={(e) => setLight(e.target.checked)} /> Light chart
        </label>
      </div>
      <div className={`chart ${light ? "light-chart" : "dark-chart"}`}>
        <LenaChart {...chartDefaults} chartStyle="area" chartOptions={light ? lightOptions : darkOptions} />
      </div>
    </>
  );
}
