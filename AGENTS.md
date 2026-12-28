# Lena View — agent handoff

You are building **Lena View** (`lena-view`): a local chart desk
and importable React package. **No SaaS, no accounts, no brokers.**

## Queue = burn order, then ST runway (AFK)

1. Read this file + **`BURN-ORDER.md`** + `AFK-RUNWAY.md` + `starters/README.md`.
2. Pick **one** open file under `starters/open/`:
   - First: lowest `burn_order:` among `INFRA-*`.
   - After INFRA clear: lowest `rank` among `ST-*` — chart feature development. Do **not** STOP for diminishing returns while ST remain.
   - All 15 original INFRA starters are complete. Ignore the legacy `priority: defer-until-burn-order` value when no INFRA starter is open.
3. Read **only that starter** + paths it names.
4. Ship the smallest real slice. `npm run typecheck` when code touched.
5. Move the starter into `starters/_done/` (same basename). Already-true → `starters/_already_true/`.
6. STOP only on operator `stop` / empty open shippable starters / usage dead.

`TODO.md` + `todos/*.md` are warehouse. Agents consume starters, not checkbox invent.

Refresh after leaf edits:

```powershell
powershell -NoProfile -File scripts/mint-starters.ps1
```

Loop notes: `bots/AGENT-LOOP.md` (point it at starters, not checkbox invent).

## Hard bans

- No external cloud charting services, accounts, social networks, or brokers
- No bot fleet UI in the desk
- Use and extend the in-house canvas renderer in `src/chart/canvasChart.ts`; see `PROVENANCE.md`
- No Cursor Origin / secrets in commits
