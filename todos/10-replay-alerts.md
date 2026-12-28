# Replay & alerts

## Bar replay

- [x] Replay scrubber on time axis — ReplayScrubber
- [x] Play / pause / speed — BottomDock + useReplayPlayback
- [x] Hide future bars during replay
- [x] Replay-safe drawings (don’t snap to hidden future) — magnet clamp + placement clampToBars

## Alerts (local only)

- [x] Price cross alert (local notify / sound file)
- [x] Indicator cross alert (RSI example)
- [x] Persist alerts in localStorage
- [x] Alerts panel lists real items (replace placeholder copy)
- [x] No cloud push — documented in alert details / panel
- [x] Alert sound picker (bundled WAV or local audio file) — Chart settings
- [x] Drawing-break alert evaluator — `drawingBreakAlert.ts` (crossings of lines and exits from shapes)
