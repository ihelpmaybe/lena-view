# Chart renderer provenance

Date: December 26, 2026

## Lineage

1. Lena View originally rendered its charts with TradingView Lightweight Charts 5.4.0. Its tweet marker overlay, tweet paste dialog, tweet timestamp parser, and price feed adapter were ported from Lena View into the crypto-tweet-chart app at `C:\Users\punki\dev\github\ihelpmaybe\crypto-tweet-chart` (https://github.com/ihelpmaybe/crypto-tweet-chart).
2. The canvas price chart renderer — candles, axes, zoom, and pan — originated in that crypto-tweet-chart app, specifically in `src/chart/PriceChart.tsx` and `src/chart/coords.ts`. It was built from scratch as a replacement for TradingView Lightweight Charts.
3. On December 26, 2026, that canvas renderer was ported into Lena View as `src/chart/canvasChart.ts` and `src/chart/canvasCoords.ts`. It was extended to cover Lena View's chart styles, indicators, volume panes, comparison series, crosshair, and scroll and scale interactions. Existing drawing tools and tweet markers remain SVG overlays positioned through the canvas renderer's coordinates.
4. The tweet marker overlay, paste dialog (`src/components/TweetPasteModal.tsx`), timestamp parser (`src/lib/tweetTime.ts`), and price feed adapter (`src/feeds/`) are now returning home: they originated in Lena View, were ported to crypto-tweet-chart, and continue to work in Lena View with the returned canvas renderer.

## Dependency policy

The `lightweight-charts` dependency has been removed from Lena View and its minimal example. TradingView Lightweight Charts must not be reintroduced. Continue developing the in-house canvas renderer.
