# Lena View theme tokens

Dark-first only. Import desk styles or map these roles in your host.

| Role | CSS (`:root`) | TS (`LENA_THEME_TOKENS`) |
|------|----------------|---------------------------|
| Background | `--lena-token-bg` | `bg` |
| Ink | `--lena-token-ink` | `ink` |
| Line | `--lena-token-line` | `line` |
| Accent | `--lena-token-accent` | `accent` |

**Package**

```ts
import { LENA_THEME_TOKENS, LENA_CHART_DEFAULTS } from "lena-view";
import "lena-view/styles.css";
```

**Files**

- `lena-tokens.css` — custom properties + component aliases (`--lena-bg`, …)
- `themeTokens.ts` — same palette for native canvas defaults and embeds

First paint: host `index.html` should set `html`/`body`/`#root` background `#000` and `color-scheme: dark` before JS loads (see app `index.html`).