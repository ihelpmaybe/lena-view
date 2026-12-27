/** Composite native canvas chart canvases inside a host node and download PNG. */

function triggerDownload(href: string, filename: string): void {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Finds descendant canvas elements (native canvas creates one or more), composites to one PNG.
 */
export async function downloadChartStagePng(
  stageRoot: HTMLElement | null,
  filename: string,
): Promise<boolean> {
  if (!stageRoot) return false;
  const host = stageRoot.querySelector<HTMLElement>(".chart-host");
  if (!host) return false;
  const canvases = [...host.querySelectorAll("canvas")];
  if (!canvases.length) return false;

  const w = Math.max(...canvases.map((c) => c.width));
  const h = Math.max(...canvases.map((c) => c.height));
  if (w <= 0 || h <= 0) return false;

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return false;

  ctx.fillStyle = "#0b0e11";
  ctx.fillRect(0, 0, w, h);

  for (const c of canvases) {
    const left = Number.parseFloat(c.style.left || "0") || 0;
    const top = Number.parseFloat(c.style.top || "0") || 0;
    try {
      ctx.drawImage(c, left, top);
    } catch {
      return false;
    }
  }

  const dataUrl = out.toDataURL("image/png");
  triggerDownload(dataUrl, filename);
  return true;
}