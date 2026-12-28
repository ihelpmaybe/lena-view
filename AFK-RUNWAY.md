# AFK runway — press go

| Queue | Path | Depth |
|---|---|---|
| INFRA burn | `starters/open/INFRA-*.md` | 0 open; all 15 completed in `starters/_done/` |
| ST cook | `starters/open/ST-*.md` | 0 open |
| Already-true | `starters/_already_true/` | picker skip |

Pick open `INFRA-*` starters by lowest `burn_order`, then `ST-*` starters by lowest `rank`, as described in `AGENTS.md`. Stop when no open starters remain unless the operator requests additional work.

See `bots/BUILD-NEXT.json` for build and smoke findings, and `todos/00-NOW.md` for the current maintenance shortlist.
