# Agent loop cadence

For unattended agents watching this repo:

1. Read `bots/BUILD-NEXT.json`. If `items.length > 0`, do the first `next: true` item.
2. Else open `todos/00-NOW.md` and take the first unchecked leaf.
3. Implement → smoke → check the box → commit.
4. **Cadence:** poll every ~10s while findings are `open`; when clean, sleep a **long heartbeat** (2–5 min) so you don’t spam.
5. Stop only on explicit human “stop” or empty NOW + empty BUILD-NEXT + all P0 lanes checked.
