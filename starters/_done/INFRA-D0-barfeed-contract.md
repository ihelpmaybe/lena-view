---
id: INFRA-D0-barfeed-contract
sev: P0
burn_order: 3
rank: 2
phase: D0
group: infra
lane: 06-data.md
hours: 2-4
status: ready
---

# JOB
Ship the **BarFeed** contract: `{ symbol, interval, from?, to? } → Promise<Bar[]>` + OHLC fixture for offline smoke.

# WHAT THIS IS
Base data rail — adapters and Pulse DEX hang on this; not optional polish.

# WHAT IT DOES
Stable interface + `fixtures/ohlc/` mock; chart can swap demo bars for feed bars without rewriting LenaChart.

# TOUCH
- `todos/06-data.md` owner paths (`src/feeds/` or equivalent)
- Fixture JSON under `fixtures/ohlc/`
- Wire demo / host to BarFeed shape

# DONE WHEN
- [ ] BarFeed type + at least one fixture feed returns bars
- [ ] Chart renders fixture bars end-to-end
- [ ] `npm run typecheck` green

# DIRECTION AFTER
`INFRA-D0-embed-minimal` — stranger can import without the desk.

# BANS
- No paid data dependency to “finish”
- No Pulse-only hard require for package boot
