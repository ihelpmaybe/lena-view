import type { ReactNode } from "react";

type IconProps = { size?: number; className?: string };

const stroke = {
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Svg({ size = 18, children, className }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function ToolIcon({ id, size = 18 }: { id: string; size?: number }) {
  switch (id) {
    case "cursor":
      return (
        <Svg size={size}>
          <path d="M5 3l6 16 2-6 6-2L5 3z" {...stroke} />
        </Svg>
      );
    case "cross":
      return (
        <Svg size={size}>
          <path d="M12 4v16M4 12h16" {...stroke} />
        </Svg>
      );
    case "dot":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </Svg>
      );
    case "trend":
      return (
        <Svg size={size}>
          <path d="M4 18L20 6" {...stroke} />
          <circle cx="4" cy="18" r="1.6" fill="currentColor" />
          <circle cx="20" cy="6" r="1.6" fill="currentColor" />
        </Svg>
      );
    case "ray":
      return (
        <Svg size={size}>
          <path d="M4 18L18 6" {...stroke} />
          <path d="M18 6h3M18 6v3" {...stroke} />
          <circle cx="4" cy="18" r="1.6" fill="currentColor" />
        </Svg>
      );
    case "horz":
      return (
        <Svg size={size}>
          <path d="M3 12h18" {...stroke} />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </Svg>
      );
    case "horzRay":
      return (
        <Svg size={size}>
          <path d="M4 12h16" {...stroke} />
          <path d="M18 9l3 3-3 3" {...stroke} />
        </Svg>
      );
    case "vert":
      return (
        <Svg size={size}>
          <path d="M12 3v18" {...stroke} />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </Svg>
      );
    case "crossLine":
      return (
        <Svg size={size}>
          <path d="M12 3v18M3 12h18" {...stroke} />
        </Svg>
      );
    case "fibRetrace":
    case "fibExt":
    case "fibChannel":
    case "fibSpeed":
    case "fibTimezone":
      return (
        <Svg size={size}>
          <path d="M4 19V5M4 19h16" {...stroke} />
          <path d="M4 16h12M4 13h10M4 10h8M4 7h6" {...stroke} />
        </Svg>
      );
    case "fibCircles":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="3" {...stroke} />
          <circle cx="12" cy="12" r="6" {...stroke} />
          <circle cx="12" cy="12" r="9" {...stroke} />
        </Svg>
      );
    case "pitchfork":
    case "pitchfan":
    case "schiff":
    case "modifiedSchiff":
    case "insidePitchfork":
      return (
        <Svg size={size}>
          <path d="M5 19L12 5l7 14" {...stroke} />
          <path d="M7.5 14h9" {...stroke} />
        </Svg>
      );
    case "gannBox":
    case "gannFan":
    case "gannSquare":
      return (
        <Svg size={size}>
          <rect x="5" y="5" width="14" height="14" {...stroke} />
          <path d="M5 19L19 5M5 12h14M12 5v14" {...stroke} />
        </Svg>
      );
    case "parallel":
    case "regres":
    case "disjoint":
      return (
        <Svg size={size}>
          <path d="M4 16l12-10M4 20l12-10" {...stroke} />
        </Svg>
      );
    case "rect":
    case "rotatedRect":
      return (
        <Svg size={size}>
          <rect x="5" y="7" width="14" height="10" {...stroke} />
        </Svg>
      );
    case "ellipse":
      return (
        <Svg size={size}>
          <ellipse cx="12" cy="12" rx="8" ry="5.5" {...stroke} />
        </Svg>
      );
    case "triangle":
      return (
        <Svg size={size}>
          <path d="M12 5l8 14H4L12 5z" {...stroke} />
        </Svg>
      );
    case "text":
    case "anchoredText":
    case "note":
    case "callout":
    case "priceNote":
    case "signpost":
      return (
        <Svg size={size}>
          <path d="M6 7h12M12 7v11" {...stroke} />
        </Svg>
      );
    case "icon":
    case "emoji":
    case "sticker":
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="8" {...stroke} />
          <path d="M9 10h.01M15 10h.01M9 15c1 1.2 5 1.2 6 0" {...stroke} />
        </Svg>
      );
    case "arrow":
    case "arrowMarker":
    case "arrowMarkUp":
    case "arrowMarkDown":
    case "flag":
      return (
        <Svg size={size}>
          <path d="M6 18L18 6M18 6h-5M18 6v5" {...stroke} />
        </Svg>
      );
    case "longPosition":
      return (
        <Svg size={size}>
          <rect x="7" y="4" width="10" height="7" fill="rgba(8,153,129,0.35)" stroke="#089981" />
          <rect x="7" y="13" width="10" height="7" fill="rgba(242,54,69,0.25)" stroke="#f23645" />
        </Svg>
      );
    case "shortPosition":
      return (
        <Svg size={size}>
          <rect x="7" y="4" width="10" height="7" fill="rgba(242,54,69,0.35)" stroke="#f23645" />
          <rect x="7" y="13" width="10" height="7" fill="rgba(8,153,129,0.25)" stroke="#089981" />
        </Svg>
      );
    case "measure":
      return (
        <Svg size={size}>
          <path d="M5 19L19 5" {...stroke} />
          <path d="M8 16l2-2M11 13l2-2M14 10l2-2" {...stroke} />
        </Svg>
      );
    case "zoom":
      return (
        <Svg size={size}>
          <circle cx="11" cy="11" r="6" {...stroke} />
          <path d="M16 16l4 4M9 11h4M11 9v4" {...stroke} />
        </Svg>
      );
    case "tweetPin":
      return (
        <Svg size={size}>
          <path d="M4 6l6 4 4-3 6 5" {...stroke} />
          <path d="M14 8v10" {...stroke} />
          <circle cx="14" cy="7" r="2" fill="currentColor" />
        </Svg>
      );
    case "magnetWeak":
    case "magnetStrong":
      return (
        <Svg size={size}>
          <path d="M7 4v8a5 5 0 0 0 10 0V4" {...stroke} />
          <path d="M7 4h3v5H7zM14 4h3v5h-3z" fill="currentColor" opacity="0.35" />
        </Svg>
      );
    case "stay":
      return (
        <Svg size={size}>
          <path d="M12 4v10" {...stroke} />
          <circle cx="12" cy="17.5" r="1.5" fill="currentColor" />
          <path d="M9 7h6" {...stroke} />
        </Svg>
      );
    case "lock":
      return (
        <Svg size={size}>
          <rect x="6" y="11" width="12" height="9" rx="1.5" {...stroke} />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" {...stroke} />
        </Svg>
      );
    case "hide":
      return (
        <Svg size={size}>
          <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" {...stroke} />
          <circle cx="12" cy="12" r="3" {...stroke} />
        </Svg>
      );
    case "remove":
      return (
        <Svg size={size}>
          <path d="M5 8h14M9 8V6h6v2M8 8l1 12h6l1-12" {...stroke} />
        </Svg>
      );
    case "info":
    case "extended":
    case "trendAngle":
      return (
        <Svg size={size}>
          <path d="M4 18L20 6" {...stroke} />
          <path d="M4 18h16M4 18V6" {...stroke} opacity="0.4" />
        </Svg>
      );
    case "polyline":
    case "path":
    case "abcdPattern":
    case "xabcdPattern":
    case "cypherPattern":
    case "threeDrives":
    case "headShoulders":
    case "elliottImpulse":
    case "elliottCorrection":
    case "elliottTriangle":
    case "elliottDoubleCombo":
    case "elliottTripleCombo":
    case "timeCycles":
    case "cyclicLines":
    case "arc":
    case "curve":
    case "doubleCurve":
      return (
        <Svg size={size}>
          <path d="M4 16c4-10 6 2 10-4s4 0 6-4" {...stroke} />
        </Svg>
      );
    case "anchoredVwap":
      return (
        <Svg size={size}>
          <circle cx="5" cy="17" r="2" {...stroke} />
          <path d="M7 16c4-8 7-2 13-9" {...stroke} />
        </Svg>
      );
    case "forecast":
    case "barsPattern":
    case "ghostFeed":
    case "projection":
      return (
        <Svg size={size}>
          <path d="M4 16l4-6 3 3 5-8 4 4" {...stroke} />
        </Svg>
      );
    default:
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="7" {...stroke} />
        </Svg>
      );
  }
}

export function LenaLogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id="lvg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c4dff" />
          <stop offset="100%" stopColor="#00bcd4" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#lvg)" />
      <text
        x="16"
        y="21"
        textAnchor="middle"
        fill="#fff"
        fontSize="13"
        fontWeight="800"
        fontFamily='-apple-system, BlinkMacSystemFont, "Trebuchet MS", sans-serif'
      >
        LV
      </text>
    </svg>
  );
}
