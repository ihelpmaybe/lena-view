import { useEffect, useState } from "react";
import {
  barCloseCountdownForInterval,
  formatBarCloseCountdown,
} from "../lib/barCloseCountdown";

type Props = {
  interval: string;
  live?: boolean;
};

/** Thin chip: time until current bar closes for the active interval. */
export function BarCloseCountdownChip({ interval, live }: Props) {
  const [secs, setSecs] = useState(() => barCloseCountdownForInterval(interval));

  useEffect(() => {
    setSecs(barCloseCountdownForInterval(interval));
    if (!live) return;
    const id = window.setInterval(() => {
      setSecs(barCloseCountdownForInterval(interval));
    }, 1000);
    return () => window.clearInterval(id);
  }, [interval, live]);

  return (
    <span className="bar-close-chip" title="Countdown to bar close">
      {formatBarCloseCountdown(secs)}
    </span>
  );
}