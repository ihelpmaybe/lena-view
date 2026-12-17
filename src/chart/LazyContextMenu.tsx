import { lazy, Suspense, type ComponentProps } from "react";
import type { ContextMenu as ContextMenuType, ContextMenuItem } from "./ContextMenu";

export type { ContextMenuItem };
export type ContextMenuProps = ComponentProps<typeof ContextMenuType>;

const InnerContextMenu = lazy(() =>
  import("./ContextMenu").then((m) => ({ default: m.ContextMenu })),
);

/** Code-split chart right-click context menu. */
export function LazyContextMenu(props: ContextMenuProps) {
  if (!props.items.length) return null;
  return (
    <Suspense fallback={null}>
      <InnerContextMenu {...props} />
    </Suspense>
  );
}
