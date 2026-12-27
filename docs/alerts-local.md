# Alerts (local only)

Lena View evaluates price and indicator cross rules **in the browser** on the loaded bar series.

- Alerts persist in `localStorage` (`lena-view.alerts.v1`).
- Firing uses the **Notification API** (when permitted) and a short **beep** — still no background push service.
- There is no external charting cloud, email, SMS, or webhook delivery. Tab must be open for evaluation.

To arm rules: use the Alerts panel rows seeded for the active symbol.

**Alert sound:** Settings → *Alert sound* — bundled `/sounds/alert.wav` or a local audio file (browser `blob:` URL in `localStorage`, no upload).

**Drawing break:** `drawing_break` rules exist in the evaluator but always return `false` until rail geometry ships (`src/lib/drawingBreakAlert.ts`). Seeded channel rows stay `inactive`.