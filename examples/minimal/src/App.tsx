import { LenaChart } from "lena-view/chart";
import { generateBars } from "lena-view/data";
import "lena-view/tokens.css";
import "lena-view/styles.css";
import "./minimal.css";

const bars = generateBars(42_000, 500, 3600);

/**
 * Chart-only embed — no desk chrome (toolbars, sidebars, modals).
 * Synthetic bars until you pass your own `bars` prop.
 */
export function App() {
  return (
    <div className="minimal-host">
      <LenaChart
        bars={bars}
        symbol="DEMO"
        interval="1H"
        chartStyle="candles"
        indicators={[]}
        logScale={false}
        pctScale={false}
        invertScale={false}
        autoScale={true}
        tool="cursor"
        drawings={[]}
      />
    </div>
  );
}