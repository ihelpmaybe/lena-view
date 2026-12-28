import { tryCreateOffscreenDrawBuffer } from "../lib/offscreenDrawPrefs";

type Ctx = OffscreenCanvasRenderingContext2D;

const NUMBERS = /[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi;

function numbers(value: string | null | undefined): number[] {
  return (value?.match(NUMBERS) ?? []).map(Number);
}

function reference(svg: SVGSVGElement, value: string | null): Element | null {
  if (!value || value === "none") return null;
  const match = /url\(\s*["']?[^#)"']*#([^"')]+)["']?\s*\)/.exec(value);
  if (!match) return null;
  const id = match[1]!;
  return Array.from(svg.querySelectorAll("[id]")).find((el) => el.id === id) ?? null;
}

function applyTransform(ctx: Ctx, value: string | null): void {
  if (!value) return;
  for (const m of value.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    const n = numbers(m[2]);
    switch (m[1]) {
      case "translate":
        ctx.translate(n[0] ?? 0, n[1] ?? 0);
        break;
      case "scale":
        ctx.scale(n[0] ?? 1, n[1] ?? n[0] ?? 1);
        break;
      case "rotate": {
        const cx = n[1] ?? 0;
        const cy = n[2] ?? 0;
        ctx.translate(cx, cy);
        ctx.rotate(((n[0] ?? 0) * Math.PI) / 180);
        ctx.translate(-cx, -cy);
        break;
      }
      case "matrix":
        if (n.length === 6) ctx.transform(n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]!);
        break;
      case "skewX":
        ctx.transform(1, 0, Math.tan(((n[0] ?? 0) * Math.PI) / 180), 1, 0, 0);
        break;
      case "skewY":
        ctx.transform(1, Math.tan(((n[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0);
        break;
      default:
        throw new Error(`Unsupported SVG transform: ${m[1]}`);
    }
  }
}

function visiblePaint(paint: string): boolean {
  return Boolean(paint) && paint !== "none" && paint !== "transparent" &&
    !/^rgba\([^)]*,\s*0(?:\.0+)?\s*\)$/.test(paint);
}

function resolvePaint(paint: string, style: CSSStyleDeclaration): string {
  return paint === "currentColor" || paint === "currentcolor" ? style.color : paint;
}

/** Paint the drawing layer's SVG geometry into an offscreen 2D context. */
export function renderSvgDrawings(
  svg: SVGSVGElement,
  ctx: Ctx,
  width: number,
  height: number,
): void {
  const length = (el: Element, name: string, axis: "x" | "y" = "x", fallback = 0): number => {
    const raw = el.getAttribute(name);
    if (raw == null || raw === "") return fallback;
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) return fallback;
    return raw.trim().endsWith("%") ? (value / 100) * (axis === "x" ? width : height) : value;
  };
  const x = (el: Element, name: string, fallback = 0) => length(el, name, "x", fallback);
  const y = (el: Element, name: string, fallback = 0) => length(el, name, "y", fallback);

  function shape(el: Element): Path2D | null {
    const p = new Path2D();
    switch (el.localName) {
      case "line":
        p.moveTo(x(el, "x1"), y(el, "y1"));
        p.lineTo(x(el, "x2"), y(el, "y2"));
        return p;
      case "rect": {
        const rx0 = x(el, "x");
        const ry0 = y(el, "y");
        const w = x(el, "width");
        const h = y(el, "height");
        if (w <= 0 || h <= 0) return null;
        let rx = el.hasAttribute("rx") ? x(el, "rx") : y(el, "ry");
        let ry = el.hasAttribute("ry") ? y(el, "ry") : rx;
        rx = Math.min(Math.max(0, rx), w / 2);
        ry = Math.min(Math.max(0, ry), h / 2);
        if (rx > 0 && ry > 0) {
          p.moveTo(rx0 + rx, ry0);
          p.lineTo(rx0 + w - rx, ry0);
          p.ellipse(rx0 + w - rx, ry0 + ry, rx, ry, 0, -Math.PI / 2, 0);
          p.lineTo(rx0 + w, ry0 + h - ry);
          p.ellipse(rx0 + w - rx, ry0 + h - ry, rx, ry, 0, 0, Math.PI / 2);
          p.lineTo(rx0 + rx, ry0 + h);
          p.ellipse(rx0 + rx, ry0 + h - ry, rx, ry, 0, Math.PI / 2, Math.PI);
          p.lineTo(rx0, ry0 + ry);
          p.ellipse(rx0 + rx, ry0 + ry, rx, ry, 0, Math.PI, Math.PI * 1.5);
          p.closePath();
        } else {
          p.rect(rx0, ry0, w, h);
        }
        return p;
      }
      case "circle":
      case "ellipse": {
        const cx = x(el, "cx");
        const cy = y(el, "cy");
        const rx = el.localName === "circle" ? x(el, "r") : x(el, "rx");
        const ry = el.localName === "circle" ? rx : y(el, "ry");
        if (rx <= 0 || ry <= 0) return null;
        p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        return p;
      }
      case "polyline":
      case "polygon": {
        const pts = numbers(el.getAttribute("points"));
        if (pts.length < 4) return null;
        p.moveTo(pts[0]!, pts[1]!);
        for (let i = 2; i + 1 < pts.length; i += 2) p.lineTo(pts[i]!, pts[i + 1]!);
        if (el.localName === "polygon") p.closePath();
        return p;
      }
      case "path": {
        const d = el.getAttribute("d");
        return d ? new Path2D(d) : null;
      }
      default:
        throw new Error(`Unsupported drawing element: ${el.localName}`);
    }
  }

  function drawMarker(el: Element, target: Ctx, style: CSSStyleDeclaration): void {
    const marker = reference(svg, el.getAttribute("marker-end") || style.markerEnd);
    if (!marker) return;
    let end: [number, number] | null = null;
    let prev: [number, number] | null = null;
    if (el.localName === "line") {
      prev = [x(el, "x1"), y(el, "y1")];
      end = [x(el, "x2"), y(el, "y2")];
    } else if (el.localName === "polyline" || el.localName === "polygon") {
      const pts = numbers(el.getAttribute("points"));
      if (pts.length >= 4) {
        end = [pts[pts.length - 2]!, pts[pts.length - 1]!];
        prev = [pts[pts.length - 4]!, pts[pts.length - 3]!];
      }
    }
    if (!end || !prev) return;
    const orient = marker.getAttribute("orient");
    const angle =
      orient === "auto" || orient === "auto-start-reverse"
        ? Math.atan2(end[1] - prev[1], end[0] - prev[0])
        : ((parseFloat(orient ?? "0") || 0) * Math.PI) / 180;
    const scale =
      marker.getAttribute("markerUnits") === "userSpaceOnUse"
        ? 1
        : parseFloat(style.strokeWidth) || 1;
    target.save();
    try {
      target.translate(end[0], end[1]);
      target.rotate(angle);
      target.scale(scale, scale);
      target.translate(-x(marker, "refX"), -y(marker, "refY"));
      for (const child of Array.from(marker.children)) draw(child, target);
    } finally {
      target.restore();
    }
  }

  function draw(el: Element, target: Ctx): void {
    const tag = el.localName;
    if (tag === "defs" || tag === "clipPath" || tag === "marker" || tag === "title" || tag === "desc") {
      return;
    }
    const style = getComputedStyle(el);
    if (style.display === "none") return;
    const opacity = style.opacity === "" ? 1 : parseFloat(style.opacity);
    if (opacity <= 0) return;

    target.save();
    try {
      applyTransform(target, el.getAttribute("transform"));
      const clip = reference(svg, el.getAttribute("clip-path"));
      if (clip) {
        const clipPath = new Path2D();
        for (const child of Array.from(clip.children)) {
          const p = shape(child);
          if (p) clipPath.addPath(p);
        }
        target.clip(clipPath);
      }

      if (tag === "g" || tag === "svg") {
        if (opacity < 1) {
          // Composite translucent groups as a whole, matching SVG group opacity.
          const buffer = tryCreateOffscreenDrawBuffer(target.canvas.width, target.canvas.height);
          const group = buffer?.getContext("2d");
          if (!buffer || !group) throw new Error("OffscreenCanvas group context unavailable");
          group.setTransform(target.getTransform());
          for (const child of Array.from(el.children)) draw(child, group);
          target.save();
          target.setTransform(1, 0, 0, 1, 0, 0);
          target.globalAlpha *= opacity;
          target.drawImage(buffer, 0, 0);
          target.restore();
          buffer.width = 0;
          buffer.height = 0;
        } else {
          for (const child of Array.from(el.children)) draw(child, target);
        }
        return;
      }

      if (style.visibility === "hidden" || style.visibility === "collapse") return;
      const fill = resolvePaint(style.fill, style);
      const stroke = resolvePaint(style.stroke, style);
      const fillAlpha = opacity * (parseFloat(style.fillOpacity) || (style.fillOpacity === "0" ? 0 : 1));
      const strokeAlpha =
        opacity * (parseFloat(style.strokeOpacity) || (style.strokeOpacity === "0" ? 0 : 1));
      const baseAlpha = target.globalAlpha;
      const lineWidth = parseFloat(style.strokeWidth);
      const canStroke = visiblePaint(stroke) && lineWidth > 0 && strokeAlpha > 0;
      const canFill = tag !== "line" && visiblePaint(fill) && fillAlpha > 0;

      const setStroke = () => {
        target.globalAlpha = baseAlpha * strokeAlpha;
        target.strokeStyle = stroke;
        target.lineWidth = lineWidth;
        target.lineCap = (style.strokeLinecap || "butt") as CanvasLineCap;
        target.lineJoin = (style.strokeLinejoin === "miter-clip" || style.strokeLinejoin === "arcs"
          ? "miter"
          : style.strokeLinejoin || "miter") as CanvasLineJoin;
        target.miterLimit = parseFloat(style.strokeMiterlimit) || 4;
        const dash = style.strokeDasharray && style.strokeDasharray !== "none"
          ? numbers(style.strokeDasharray)
          : [];
        target.setLineDash(dash.some((v) => v < 0) ? [] : dash);
        target.lineDashOffset = parseFloat(style.strokeDashoffset) || 0;
      };

      if (tag === "text") {
        const content = (el.textContent ?? "").replace(/\s+/g, " ").trim();
        if (!content) return;
        target.font = `${style.fontStyle || "normal"} ${style.fontWeight || "normal"} ${style.fontSize || "16px"} ${style.fontFamily || "sans-serif"}`;
        const rtl = style.direction === "rtl";
        target.direction = rtl ? "rtl" : "ltr";
        target.textAlign =
          style.textAnchor === "middle"
            ? "center"
            : style.textAnchor === "end"
              ? rtl ? "left" : "right"
              : rtl ? "right" : "left";
        const baseline = style.dominantBaseline;
        target.textBaseline =
          baseline === "middle" || baseline === "central"
            ? "middle"
            : baseline === "hanging"
              ? "hanging"
              : baseline === "text-before-edge"
                ? "top"
                : "alphabetic";
        const tx = x(el, "x") + x(el, "dx");
        const ty = y(el, "y") + y(el, "dy");
        if (canFill) {
          target.globalAlpha = baseAlpha * fillAlpha;
          target.fillStyle = fill;
          target.fillText(content, tx, ty);
        }
        if (canStroke) {
          setStroke();
          target.strokeText(content, tx, ty);
        }
        return;
      }

      const p = shape(el);
      if (p) {
        if (canFill) {
          target.globalAlpha = baseAlpha * fillAlpha;
          target.fillStyle = fill;
          target.fill(p, style.fillRule === "evenodd" ? "evenodd" : "nonzero");
        }
        if (canStroke) {
          setStroke();
          target.stroke(p);
        }
      }
      target.globalAlpha = baseAlpha * opacity;
      if (el.hasAttribute("marker-end")) drawMarker(el, target, style);
    } finally {
      target.restore();
    }
  }

  for (const child of Array.from(svg.children)) draw(child, ctx);
}
