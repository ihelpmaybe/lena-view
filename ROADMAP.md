# Lena View — zoomed-out roadmap

This is the **wide** map. Agents drain leaves under `todos/`; humans only
re-prioritize horizons. There is always more work — refill `todos/00-NOW.md`
from the next open horizon when the active slice empties.

```
ROADMAP (this file)
  └─ TODO.md          ← priority board (P0→P3)
       └─ todos/*.md  ← lane checklists (leaves)
            └─ bots/BUILD-NEXT.json  ← forced NEXT from smokers
```

## Horizons (do not “finish the product”)

| Horizon | Intent | Primary lanes |
|---------|--------|----------------|
| **H0** Ship desk that doesn’t lie | Chart correct, bots CLI, no fake UI | `00` `01` `04` |
| **H1** Drawing parity | Stub → live for catalog lines/fib/shapes | `02` |
| **H2** Study depth | Full oscillator/volume pack + settings | `03` |
| **H3** Real data | Pluggable feeds, multi-symbol, streaming | `06` `09` |
| **H4** Package & embed | Examples, types, size budget, changelog | `05` |
| **H5** Desk chrome | Widescreen density, a11y, keyboard | `07` |
| **H6** Replay / alerts / measure | Time travel, alert engine, profiles | `10` `11` |
| **H7** Perf & scale | 50k+ bars, workers, virtualized panes | `12` |
| **H8** Harden & release | Eval goldens, CI, docs, versioning | `08` `13` |
| **H9** Optional satellites | Pulse/DEX adapter, community recipes | `14` `15` |

## Forever-loop rule

An unattended agent **does not stop** because “it looks done.”

1. Empty `BUILD-NEXT` + empty `00-NOW` → promote ≤5 leaves from the lowest open horizon.
2. All checkboxes in a lane checked → mark that lane’s line in `TODO.md`, open the next horizon’s lane file, mint a new `00-NOW`.
3. Only stop on human: `stop` / `pause` / `freeze roadmap`.

## Anti-goals (never climb these)

- TradingView cloud clone, accounts, social feed, broker routing
- Paid data as a hard dependency
- Bots mounted inside the product desk UI
- Homemade WebGL chart engine (keep Lightweight Charts)
