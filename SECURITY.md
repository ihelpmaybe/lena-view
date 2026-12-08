# Security

Lena View is a **local** chart UI and importable React library.

## Claims (product reality)

- **Local-only** — no Lena cloud backend, no accounts, no broker rails in this repo.
- **No telemetry** — this package does not phone home.
- **No cloud push** — drawings, layouts, and alerts stay on the host machine unless *you* wire storage.
- **No broker / order routing** — charting only; never send secrets to smoke bots.

## Operator hygiene

- Do not paste seeds, RPC keys, or tokens into issues or commits.
- Dev `smoke:server` binds to `127.0.0.1` by default — do not expose it on a public interface.
- Tweet pin uses snowflake time math only — **no X API keys**.
- Chart data you load (fixtures, HTTP adapters, DEX) is your responsibility.

## Reporting

Use GitHub issues on the product repo. Assume untrusted data feeds.
