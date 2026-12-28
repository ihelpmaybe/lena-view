import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { tryCreateOffscreenDrawBuffer } from "../lib/offscreenDrawPrefs";
import { useOffscreenDrawPreference } from "../hooks/useOffscreenDrawPreference";
import { renderSvgDrawings } from "./offscreenDrawingRender";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
type RenderState = {
  buffer: OffscreenCanvas | null;
  key: string;
};

export function useOffscreenDrawingLayer() {
  const { enabled, supported } = useOffscreenDrawPreference();
  const [failed, setFailed] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<RenderState>({ buffer: null, key: "" });
  const active = enabled && supported && !failed;

  const restoreSvg = useCallback(() => {
    const svg = svgRef.current;
    if (svg) {
      svg.style.removeProperty("opacity");
      svg.setAttribute("data-drawing-renderer", "svg");
    }
    const canvas = canvasRef.current;
    if (canvas) canvas.style.visibility = "hidden";
  }, []);

  const paint = useCallback(() => {
    const svg = svgRef.current;
    const canvas = canvasRef.current;
    if (!active || !svg || !canvas) return;
    try {
      const rect = svg.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      if (!(width > 0) || !(height > 0)) {
        restoreSvg();
        stateRef.current.key = "";
        return;
      }
      const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
      const pixelWidth = Math.max(1, Math.round(width * dpr));
      const pixelHeight = Math.max(1, Math.round(height * dpr));
      const inherited = getComputedStyle(svg);
      const key = [
        width, height, dpr, inherited.fontFamily, inherited.fontSize, inherited.color,
        svg.innerHTML,
      ].join("\u0000");
      const state = stateRef.current;
      if (state.buffer && state.key === key && canvas.style.visibility === "visible") return;

      if (!state.buffer) {
        state.buffer = tryCreateOffscreenDrawBuffer(pixelWidth, pixelHeight);
      } else if (state.buffer.width !== pixelWidth || state.buffer.height !== pixelHeight) {
        state.buffer.width = pixelWidth;
        state.buffer.height = pixelHeight;
      }
      const buffer = state.buffer;
      const ctx = buffer?.getContext("2d");
      const display = canvas.getContext("2d");
      if (!buffer || !ctx || !display) throw new Error("Offscreen drawing context unavailable");

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, pixelWidth, pixelHeight);
      ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
      renderSvgDrawings(svg, ctx, width, height);

      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      display.setTransform(1, 0, 0, 1, 0, 0);
      display.clearRect(0, 0, pixelWidth, pixelHeight);
      display.drawImage(buffer, 0, 0);

      state.key = key;
      canvas.style.visibility = "visible";
      // Opacity hides the SVG paint while retaining its pointer hit areas.
      svg.style.opacity = "0";
      svg.setAttribute("data-drawing-renderer", "offscreen");
    } catch {
      restoreSvg();
      setFailed(true);
    }
  }, [active, restoreSvg]);

  useIsoLayoutEffect(() => {
    if (!enabled) setFailed(false);
  }, [enabled]);

  useIsoLayoutEffect(() => {
    if (active) paint();
    else restoreSvg();
  });

  useIsoLayoutEffect(() => {
    if (!active) return;
    const svg = svgRef.current;
    const state = stateRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && svg
        ? new ResizeObserver(() => paint())
        : null;
    if (svg) observer?.observe(svg);
    const repaint = () => {
      state.key = "";
      paint();
    };
    window.addEventListener("resize", repaint);
    document.fonts?.addEventListener?.("loadingdone", repaint);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", repaint);
      document.fonts?.removeEventListener?.("loadingdone", repaint);
      if (state.buffer) {
        state.buffer.width = 0;
        state.buffer.height = 0;
      }
      state.buffer = null;
      state.key = "";
      restoreSvg();
    };
  }, [active, paint, restoreSvg]);

  return { active, svgRef, canvasRef };
}
