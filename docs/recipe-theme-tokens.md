# Recipe — theme tokens CSS import

Host apps can skin Lena View chrome without forking components.

## Package exports

```tsx
import "lena-view/styles.css"; // full desk chrome
import "lena-view/tokens.css"; // `--lena-token-*` only
```

`tokens.css` mirrors `src/styles/lena-tokens.css` and matches `LENA_THEME_TOKENS` in
`lena-view/chart` (`themeTokens.ts`) for programmatic overrides.

## Minimal embed

In `examples/minimal`, add tokens before your host shell rules:

```tsx
import "lena-view/tokens.css";
import "lena-view/styles.css";
```

Override on `:root` in your host CSS:

```css
:root {
  --lena-token-accent: #2962ff;
  --lena-token-bg: #000000;
}
```

## Dark-first

Keep `#000` in HTML `<head>` before scripts (`recipe-dark-host.md`). Tokens assume dark
surfaces; light hosts should remap `--lena-token-bg` and `--lena-token-ink` together.