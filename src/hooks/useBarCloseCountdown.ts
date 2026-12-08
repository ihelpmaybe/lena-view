import { useEffect, useState } from "react";
import {
  barCloseCountdownForInterval,
  formatBarCloseCountdown,
} from "../lib/barCloseCountdown";

/** Ticking countdown until next bar boundary for the desk interval chip. */
export function useBarCloseCountdown(interval: string): string {
  const [label, setLabel] = useState(() =>
    formatBarCloseCountdown(barCloseCountdownForInterval(interval)),
  );

  useEffect(() => {
    const tick = () =>
      setLabel(formatBarCloseCountdown(barCloseCountdownForInterval(interval)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [interval]);

  return label;
}