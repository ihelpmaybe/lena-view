# Starter files = the queue

**Not a todo table.** Each open file under `starters/open/` *is* the job. Instructions live in the file. Agents do not invent work from essays or skim giant BACKLOG/TODO tables.

## Layout

| Folder | Lane |
|--------|------|
| `open/` | Active jobs (minted from BACKLOG.md / TODO.md) |
| `_done/` | Finished starters moved here (keep the file; don’t delete) |

## Agent loop

1. Read `AGENTS.md` (or README agent section).
2. Pick **one** open starter under `starters/open/` — lowest `burn_order` per repo `BURN-ORDER.md` (~15 INFRA ships).
3. Skip all `ST-*` / `priority: defer` this window.
4. Read **only that file** + paths it names. Ship the smallest real slice.
5. Move into `starters/_done/`. After #15 or diminishing returns: **STOP**.

**Priority law:** `BURN-ORDER.md` is the only queue. Pattern/profile/replay stays parked.

## Mint / refresh

Warehouse file (`BACKLOG.md` / `TODO.md`) stays for humans. Agents consume `starters/open/`.

```powershell
powershell -NoProfile -File scripts/mint-starters.ps1
```

Idempotent: skips ids already in `open/` or `_done/`.
