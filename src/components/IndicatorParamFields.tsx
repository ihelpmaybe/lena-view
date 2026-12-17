import type { ActiveIndicator, IndicatorSource } from "../chart/types";
import {
  indicatorParams,
  paramLabel,
  paramPatch,
  paramValue,
  type IndicatorParam,
} from "../lib/indicatorMeta";

const SOURCES: { id: IndicatorSource; label: string }[] = [
  { id: "close", label: "Close" },
  { id: "open", label: "Open" },
  { id: "high", label: "High" },
  { id: "low", label: "Low" },
  { id: "hl2", label: "(H+L)/2" },
  { id: "hlc3", label: "(H+L+C)/3" },
];

type Props = {
  ind: ActiveIndicator;
  onUpdate: (
    id: string,
    patch: Partial<
      Pick<ActiveIndicator, "period" | "period2" | "signalPeriod" | "stdDev" | "source">
    >,
  ) => void;
};

function fieldBounds(param: IndicatorParam): { min: number; max: number; step?: number } {
  if (param === "stdDev") return { min: 0.5, max: 5, step: 0.1 };
  return { min: 1, max: 500 };
}

export function IndicatorParamFields({ ind, onUpdate }: Props) {
  const params = indicatorParams(ind.name);
  if (!params.length) return null;

  return (
    <>
      {params.length > 0 && (
        <label className="legend-field">
          <span>Source</span>
          <select
            value={ind.source ?? "close"}
            onChange={(e) =>
              onUpdate(ind.id, { source: e.target.value as IndicatorSource })
            }
          >
            {SOURCES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {params.map((param) => {
        const { min, max, step } = fieldBounds(param);
        const value = paramValue(ind, param);
        return (
          <label key={param} className="legend-field">
            <span>{paramLabel(ind.name, param)}</span>
            <input
              type="number"
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) return;
                const n = Number(raw);
                if (!Number.isFinite(n)) return;
                const clamped = Math.min(max, Math.max(min, n));
                onUpdate(ind.id, paramPatch(param, clamped));
              }}
            />
          </label>
        );
      })}
    </>
  );
}

export function hasIndicatorParams(name: string): boolean {
  return indicatorParams(name).length > 0;
}
