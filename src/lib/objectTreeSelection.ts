import type { Drawing } from "../chart/types.ts";

/** Toggle one row, or apply its new state to the range from the previous anchor. */
export function selectObjectTreeRows(
  selected: readonly string[],
  orderedIds: readonly string[],
  id: string,
  checked: boolean,
  anchorId?: string | null,
): string[] {
  const next = new Set(selected);
  const end = orderedIds.indexOf(id);
  if (end < 0) return [...selected];
  const start = anchorId ? orderedIds.indexOf(anchorId) : -1;
  const ids =
    start >= 0
      ? orderedIds.slice(Math.min(start, end), Math.max(start, end) + 1)
      : [id];
  for (const item of ids) {
    if (checked) next.add(item);
    else next.delete(item);
  }
  return [...next];
}

export function deletableObjectTreeIds(
  drawings: readonly Drawing[],
  selected: readonly string[],
  lockDrawings = false,
): string[] {
  if (lockDrawings) return [];
  const ids = new Set(selected);
  return drawings.filter((d) => ids.has(d.id) && !d.locked).map((d) => d.id);
}

export function deleteObjectTreeDrawings(
  drawings: Drawing[],
  selected: readonly string[],
  lockDrawings = false,
): Drawing[] {
  const ids = new Set(deletableObjectTreeIds(drawings, selected, lockDrawings));
  if (!ids.size) return drawings;
  return drawings.filter((d) => !ids.has(d.id));
}
