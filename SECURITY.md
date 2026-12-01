# Security

Lena View is a **local** chart UI + library.

- No accounts, no cloud backend, no telemetry in this repo.
- Do not paste secrets into issues or commits.
- Dev smoke-server binds to `127.0.0.1` by default — do not expose it on a public interface.
- Tweet pin uses snowflake time math only — **no X API keys**.
- Report issues via GitHub; assume all chart data you load is your responsibility.
