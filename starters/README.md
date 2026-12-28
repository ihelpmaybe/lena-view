# Starter files = the queue

**Not a todo table.** Each open file under `starters/open/` *is* the job. Instructions live in the file. Agents do not invent work from essays or skim giant BACKLOG/TODO tables.

## Layout

| Folder | Lane |
|--------|------|
| `open/` | Active jobs (minted from BACKLOG.md / TODO.md) |
| `_done/` | Finished starters moved here (keep the file; don’t delete) |
| `_already_true/` | Starters whose requested behavior already existed |

## Agent loop

1. Read `AGENTS.md` (or README agent section).
2. Pick **one** open starter under `starters/open/`. If any `INFRA-*` starter is open, choose the lowest `burn_order`; otherwise choose the `ST-*` starter with the lowest `rank`.
3. The old `priority: defer-until-burn-order` value no longer defers work, because all 15 infrastructure starters are complete.
4. Read **only that file** + paths it names. Ship the smallest real slice.
5. Move completed work into `starters/_done/`, or into `starters/_already_true/` if it was already implemented. Stop when the operator says stop or no shippable starters remain open.

**Priority law:** Agents consume `starters/open/`, as described in `AGENTS.md`. `TODO.md` sets the priority ranks used when creating starters. `ROADMAP.md` is an overview, and `todos/00-NOW.md` is an optional shortlist.

## Mint / refresh

Warehouse file (`BACKLOG.md` / `TODO.md`) stays for humans. Agents consume `starters/open/`.

```powershell
powershell -NoProfile -File scripts/mint-starters.ps1
```

Idempotent: skips ids already in `open/` or `_done/`.
