/**
 * Long / Short Position — risk/reward box with editable R multiples.
 * Meta lives in Drawing.text so placement stays thin.
 */

export const DEFAULT_POSITION_R = 1;
export const POSITION_R_MIN = 0.25;
export const POSITION_R_MAX = 20;

const POS_RE = /^@lena:pos:r=([0-9]*\.?[0-9]+)(?:\|(.*))?$/i;
const FORECAST_R_RE = /^Forecast(?:@r=([0-9]*\.?[0-9]+))?$/i;

export type PositionMeta = {
  r: number;
  /** Optional face tag (e.g. Forecast). */
  tag?: string;
};

export function clampPositionR(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_POSITION_R;
  const stepped = Math.round(raw * 100) / 100;
  return Math.min(POSITION_R_MAX, Math.max(POSITION_R_MIN, stepped));
}

export function parsePositionMeta(text?: string): PositionMeta {
  if (!text) return { r: DEFAULT_POSITION_R };
  const pos = text.match(POS_RE);
  if (pos) {
    return {
      r: clampPositionR(Number(pos[1])),
      tag: pos[2]?.trim() || undefined,
    };
  }
  const fc = text.match(FORECAST_R_RE);
  if (fc) {
    return {
      r: fc[1] != null ? clampPositionR(Number(fc[1])) : DEFAULT_POSITION_R,
      tag: "Forecast",
    };
  }
  if (text === "Forecast") return { r: DEFAULT_POSITION_R, tag: "Forecast" };
  return { r: DEFAULT_POSITION_R };
}

export function encodePositionMeta(meta: PositionMeta): string {
  const r = clampPositionR(meta.r);
  if (meta.tag === "Forecast") {
    return r === DEFAULT_POSITION_R ? "Forecast" : `Forecast@r=${r}`;
  }
  if (meta.tag) return `@lena:pos:r=${r}|${meta.tag}`;
  return `@lena:pos:r=${r}`;
}

/** Screen Y of the reward edge for a given entry/risk and R multiple. */
export function positionRewardScreenY(entryY: number, riskY: number, r: number): number {
  const riskDelta = riskY - entryY;
  return entryY - riskDelta * clampPositionR(r);
}

export function positionRLabel(r: number): string {
  const n = clampPositionR(r);
  return Number.isInteger(n) ? `${n}R` : `${n}R`;
}
