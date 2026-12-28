export type HotkeyRow = { keys: string; action: string };

/** Desk hotkeys shown in the cheat-sheet panel (not exhaustive). */
export const DESK_HOTKEYS: HotkeyRow[] = [
  { keys: "Ctrl+K / /", action: "Symbol search" },
  { keys: "?", action: "Hotkey cheat sheet" },
  { keys: "Esc", action: "Close menus · cursor tool" },
  { keys: "V", action: "Cursor" },
  { keys: "T", action: "Trend line" },
  { keys: "H", action: "Horizontal line" },
  { keys: "J", action: "Vertical line" },
  { keys: "F", action: "Fib retracement" },
  { keys: "R", action: "Rectangle" },
  { keys: "E", action: "Ellipse" },
  { keys: "X", action: "Text" },
  { keys: "M", action: "Measure" },
  { keys: "A", action: "Indicators" },
  { keys: "L", action: "Toggle log scale" },
  { keys: "Ctrl+Z", action: "Undo drawing" },
  { keys: "Ctrl+Y / Ctrl+Shift+Z", action: "Redo drawing" },
  { keys: "Ctrl+D / Cmd+D", action: "Duplicate selected drawing" },
  { keys: "Delete / Backspace", action: "Remove selected drawing" },
  { keys: "Ctrl+Shift+T", action: "Tweet pin" },
];