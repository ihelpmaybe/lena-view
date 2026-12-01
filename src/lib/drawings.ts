export type Point = { x: number; y: number };

export type Drawing =
  | { id: string; kind: "trend" | "ray" | "horz" | "vert" | "measure" | "arrow"; a: Point; b: Point; color: string }
  | { id: string; kind: "rect" | "ellipse" | "triangle"; a: Point; b: Point; color: string }
  | { id: string; kind: "fib"; a: Point; b: Point; color: string }
  | { id: string; kind: "parallel"; a: Point; b: Point; color: string }
  | { id: string; kind: "text"; a: Point; text: string; color: string }
  | { id: string; kind: "long" | "short"; a: Point; b: Point; color: string };

export function newId() {
  return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
