/**
 * Session color backgrounds — RTH vs ETH (visual only; local desk).
 */

export type SessionMode = "regular" | "extended";

export type SessionColorTokens = {
  /** Chart wrap backdrop tint. */
  backdrop: string;
  /** Label chip. */
  chipBg: string;
  chipFg: string;
  label: string;
};

/** Regular trading hours vs extended-hours desk tints (dark theme). */
export function sessionColorTokens(session: SessionMode): SessionColorTokens {
  if (session === "extended") {
    return {
      backdrop: "rgba(88, 64, 160, 0.12)",
      chipBg: "rgba(88, 64, 160, 0.35)",
      chipFg: "#d4c4ff",
      label: "ETH",
    };
  }
  return {
    backdrop: "rgba(8, 153, 129, 0.08)",
    chipBg: "rgba(8, 153, 129, 0.28)",
    chipFg: "#9ee4d4",
    label: "RTH",
  };
}
