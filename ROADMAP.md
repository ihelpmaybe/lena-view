# Lena View — zoomed-out roadmap

**`TODO.md` (Rank 1→7)** defines planning priorities. Agents select work from `starters/open/` using the rules in `AGENTS.md`. This file is the wide map only.

```
ROADMAP (horizons)
  └─ TODO.md          ← ranked board (follow this)
       └─ todos/*.md  ← leaves
            └─ bots/BUILD-NEXT.json  ← smoker override
```

## Horizons ↔ ranks

| Horizon | Maps to rank | Intent |
|---------|--------------|--------|
| H0 | Rank 1 | Desk doesn’t lie; bots CLI |
| H1a | Rank 2.3 | Common draw tools only |
| H1b | Rank 5.1 | Deep fib/pattern catalog |
| H2 | Rank 3.1 | Indicator pack |
| H3 | Rank 2.1 + 4.1 | BarFeed + multi-symbol |
| H4 | Rank 2.2 + 6.3 | Package + recipes |
| H5 | Rank 4.2 | UX polish |
| H6 | Rank 5.2–5.3 | Measure / replay / alerts |
| H7 | Rank 6.1 | Performance |
| H8 | Rank 3.2 + 6.2 | Eval + release harden |
| H9 | Rank 7 | Optional Pulse/DEX |

## Forever-loop rule

1. Select open starters by the rules in `AGENTS.md`: open infrastructure first, then the lowest `rank`. Use `TODO.md` ranks when adding new starters.
2. Keep `todos/00-NOW.md` to at most five tasks from the highest open priority.
3. Stop when the operator says stop or pause, or when no shippable starters remain open.

## Anti-goals

- External cloud charting / brokers / accounts
- Bots in the product UI
- WebGL engine (keep the in-house 2D canvas renderer)
