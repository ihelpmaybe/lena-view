/** Watchlist → chart compare drag (HTML5 DnD). */
export const LENA_COMPARE_DRAG_MIME = "application/x-lena-compare-symbol";

export function setCompareDragData(dataTransfer: DataTransfer, symbol: string) {
  dataTransfer.setData(LENA_COMPARE_DRAG_MIME, symbol);
  dataTransfer.setData("text/plain", `lena-compare:${symbol}`);
  dataTransfer.effectAllowed = "copy";
}

export function readCompareDragSymbol(dataTransfer: DataTransfer): string | null {
  const mime = dataTransfer.getData(LENA_COMPARE_DRAG_MIME);
  if (mime) return mime;
  const plain = dataTransfer.getData("text/plain");
  if (plain.startsWith("lena-compare:")) return plain.slice("lena-compare:".length);
  return null;
}

export function isCompareDragEvent(e: { dataTransfer: DataTransfer | null }): boolean {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(LENA_COMPARE_DRAG_MIME);
}