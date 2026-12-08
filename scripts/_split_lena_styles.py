#!/usr/bin/env python3
"""Split monolithic desk CSS at section boundaries (tv-base, tv-chrome, tv-stage)."""

from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STYLES = ROOT / "src" / "styles"

PARTS: dict[str, list[tuple[int, int]]] = {
    "lena-base.css": [(1, 86)],
    "lena-chrome.css": [(87, 533)],
    "lena-stage.css": [(534, 999_999)],
}

AGGREGATOR_IMPORTS = ("./lena-base.css", "./lena-chrome.css", "./lena-stage.css")

AGGREGATOR = (
    "/* Lena View desk styles — tokens, top chrome, chart workspace. */\n"
    + "\n".join(f'@import "{path}";' for path in AGGREGATOR_IMPORTS)
    + "\n"
)


def read_lines(path: Path) -> list[str]:
    text = path.read_text(encoding="utf-8")
    if not text.endswith("\n"):
        text += "\n"
    return text.splitlines(keepends=True)


def slice_ranges(lines: list[str], ranges: list[tuple[int, int]]) -> str:
    parts: list[str] = []
    n = len(lines)
    for start, end in ranges:
        i0 = max(0, start - 1)
        i1 = min(n, end)
        parts.extend(lines[i0:i1])
    return "".join(parts)


def main() -> None:
    monolith = STYLES / "lena.monolith.css"
    legacy = STYLES / "lena.css"
    if monolith.exists():
        source = monolith
    elif legacy.exists() and "@import" not in legacy.read_text(encoding="utf-8")[:400]:
        source = legacy
    else:
        raise SystemExit(
            "Need lena.monolith.css or unsplit lena.css "
            "(git show HEAD:src/styles/lena.css > src/styles/lena.monolith.css)"
        )

    lines = read_lines(source)
    for name, ranges in PARTS.items():
        body = slice_ranges(lines, ranges)
        if not body.endswith("\n"):
            body += "\n"
        (STYLES / name).write_text(body, encoding="utf-8", newline="\n")
        print(f"wrote {name}")

    legacy.write_text(AGGREGATOR, encoding="utf-8", newline="\n")
    print("wrote lena.css")


if __name__ == "__main__":
    main()