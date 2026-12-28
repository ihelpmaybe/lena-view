import { compressedSlotX, compressedUnit, type CompressedLayout } from "./priceChartLayout.ts";

type DrawArgs = {
  ctx: CanvasRenderingContext2D;
  layout: CompressedLayout;
  left: number;
  width: number;
  top: number;
  height: number;
  y: (price: number) => number | null;
  up: string;
  down: string;
};

export function drawPriceChart({ ctx, layout: m, left, width, top, height, y, up, down }: DrawArgs): void {
  const unit = compressedUnit(m, width);
  const body = Math.max(1, unit * (m.data.style === "renko" ? 0.9 : 0.78));
  ctx.setLineDash([]);

  for (let i = 0; i < m.slots.length; i++) {
    const { element: e, slot } = m.slots[i];
    const x = compressedSlotX(m, slot + 0.5, left, width);
    if (x + unit < left || x - unit > left + width) continue;
    const color = e.direction === 1 ? up : down;

    if (m.data.style === "renko" || m.data.style === "linebreak") {
      const open = y(e.open);
      const close = y(e.close);
      if (open === null || close === null) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x - body / 2, Math.min(open, close), body, Math.max(1, Math.abs(close - open)));
      continue;
    }

    if (m.data.style === "kagi") {
      const open = y(e.open);
      const close = y(e.close);
      if (open === null || close === null) continue;
      let yang = e.yang !== false;
      const stroke = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.strokeStyle = yang ? up : down;
        ctx.lineWidth = yang ? 3 : 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      const previous = i > 0 ? m.slots[i - 1] : null;
      if (previous) {
        stroke(compressedSlotX(m, previous.slot + 0.5, left, width), open, x, open);
      }
      const change = e.switchAt !== undefined ? y(e.switchAt) : null;
      if (change !== null) {
        stroke(x, open, x, change);
        yang = !yang;
        stroke(x, change, x, close);
      } else {
        stroke(x, open, x, close);
      }
      continue;
    }

    // Point & Figure: each X or O occupies one discrete price box.
    const count = Math.round(Math.abs(e.close - e.open) / m.data.size) + 1;
    const half = m.data.size / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, Math.min(2, unit / 8));
    ctx.beginPath();
    for (let n = 0; n < count; n++) {
      const price = e.open + e.direction * n * m.data.size;
      const center = y(price);
      if (center === null) continue;
      const upper = y(price + half);
      const lower = y(price - half);
      const boxHeight = upper !== null && lower !== null
        ? Math.abs(lower - upper)
        : upper !== null ? Math.abs(center - upper) * 2
          : lower !== null ? Math.abs(center - lower) * 2 : 2;
      if (center + boxHeight < top || center - boxHeight > top + height) continue;
      const rx = Math.max(0.5, Math.min(body, Math.max(8, boxHeight * 2.5)) * 0.42);
      const ry = Math.max(0.5, boxHeight * 0.42);
      if (e.direction === 1) {
        ctx.moveTo(x - rx, center - ry);
        ctx.lineTo(x + rx, center + ry);
        ctx.moveTo(x + rx, center - ry);
        ctx.lineTo(x - rx, center + ry);
      } else {
        ctx.moveTo(x + rx, center);
        ctx.ellipse(x, center, rx, ry, 0, 0, Math.PI * 2);
      }
    }
    ctx.stroke();
  }
}
