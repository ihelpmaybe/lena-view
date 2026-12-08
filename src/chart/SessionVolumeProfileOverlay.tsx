import type { IChartApi, ISeriesApi } from "lightweight-charts";
import type { ProfileBin } from "../lib/volumeProfile";
import { VolumeProfileHistogramOverlay } from "./VolumeProfileHistogramOverlay";

type AnySeries = ISeriesApi<"Candlestick" | "Bar" | "Line" | "Area" | "Baseline">;

type Props = {
  chart: IChartApi | null;
  series: AnySeries | null;
  bins: ProfileBin[];
  enabled: boolean;
  version: number;
};

/** Session VP histogram docked to the right inside the plot (local bins only). */
export function SessionVolumeProfileOverlay(props: Props) {
  return <VolumeProfileHistogramOverlay {...props} className="session-vp" />;
}