/**
 * Dark-first theme tokens for hosts embedding Lena View.
 * Pair with `import "lena-view/styles.css"` or map `--lena-token-*` in your shell.
 */
export const LENA_THEME_TOKENS = {
  bg: "#000000",
  bgRaised: "#131722",
  bgChrome: "#1e222d",
  bgElevated: "#2a2e39",
  ink: "#d1d4dc",
  inkMuted: "#787b86",
  inkDim: "#50535e",
  line: "#2a2e39",
  lineSoft: "rgba(255, 255, 255, 0.06)",
  accent: "#7c4dff",
  accentHover: "#6a3de8",
  accentSoft: "rgba(124, 77, 255, 0.2)",
  up: "#089981",
  down: "#f23645",
  warn: "#f0b90b",
  hover: "rgba(255, 255, 255, 0.06)",
  chartGrid: "rgba(42, 46, 57, 0.65)",
  crosshair: "rgba(178, 181, 190, 0.45)",
} as const;

export type LenaThemeTokens = typeof LENA_THEME_TOKENS;

/** CSS custom properties on `:root` — same names as `lena-tokens.css`. */
export const LENA_CSS_VARS = {
  bg: "--lena-token-bg",
  bgRaised: "--lena-token-bg-raised",
  bgChrome: "--lena-token-bg-chrome",
  ink: "--lena-token-ink",
  inkMuted: "--lena-token-ink-muted",
  inkDim: "--lena-token-ink-dim",
  line: "--lena-token-line",
  lineSoft: "--lena-token-line-soft",
  accent: "--lena-token-accent",
  accentHover: "--lena-token-accent-hover",
  up: "--lena-token-up",
  down: "--lena-token-down",
  warn: "--lena-token-warn",
  chartGrid: "--lena-token-chart-grid",
  crosshair: "--lena-token-crosshair",
} as const;