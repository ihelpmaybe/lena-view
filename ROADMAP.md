# Lena View — zoomed-out roadmap

Priority truth is **`TODO.md` (Rank 1→7)**. This file is the wide map only.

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

1. Follow **TODO.md ranks** — never jump Rank 5 while Rank 2 is empty.
2. Empty `00-NOW` → refill ≤5 leaves from the highest open rank.
3. Stop only on human `stop` / `pause` / `freeze roadmap`.

## Anti-goals

- External cloud charting / brokers / accounts
- Bots in the product UI
- WebGL engine (keep the in-house 2D canvas renderer)
