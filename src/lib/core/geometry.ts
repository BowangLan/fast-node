import type { Port, Rect, Viewport, XY } from "./types";

/** screen coords → world coords given viewport */
export function screenToWorld(p: XY, vp: Viewport): XY {
  return {
    x: (p.x - vp.x) / vp.zoom,
    y: (p.y - vp.y) / vp.zoom,
  };
}

/** world coords → screen coords given viewport */
export function worldToScreen(p: XY, vp: Viewport): XY {
  return {
    x: p.x * vp.zoom + vp.x,
    y: p.y * vp.zoom + vp.y,
  };
}

/** clamp zoom to sensible range */
export function clampZoom(z: number, min = 0.1, max = 4): number {
  return Math.min(max, Math.max(min, z));
}

/** zoom toward a screen-space point (pivot stays fixed) */
export function zoomAt(vp: Viewport, screenPivot: XY, nextZoom: number): Viewport {
  const z = clampZoom(nextZoom);
  const world = screenToWorld(screenPivot, vp);
  return {
    zoom: z,
    x: screenPivot.x - world.x * z,
    y: screenPivot.y - world.y * z,
  };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return !(
    a.x + a.width < b.x ||
    b.x + b.width < a.x ||
    a.y + a.height < b.y ||
    b.y + b.height < a.y
  );
}

export function pointInRect(p: XY, r: Rect): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

const DEFAULT_NODE_W = 180;
const DEFAULT_NODE_H = 60;

export function nodeRect(node: { position: XY; width?: number; height?: number }): Rect {
  return {
    x: node.position.x,
    y: node.position.y,
    width: node.width ?? DEFAULT_NODE_W,
    height: node.height ?? DEFAULT_NODE_H,
  };
}

/** absolute world position of a port on a node */
export function portPosition(
  node: { position: XY; width?: number; height?: number },
  port: Port,
): XY {
  const r = nodeRect(node);
  const t = port.offset ?? 0.5;
  switch (port.side) {
    case "top":
      return { x: r.x + r.width * t, y: r.y };
    case "bottom":
      return { x: r.x + r.width * t, y: r.y + r.height };
    case "left":
      return { x: r.x, y: r.y + r.height * t };
    case "right":
      return { x: r.x + r.width, y: r.y + r.height * t };
  }
}

/** cubic bezier control points for an edge between two world points */
export function bezierPath(a: XY, aSide: "h" | "v", b: XY, bSide: "h" | "v"): string {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const k = Math.max(40, (aSide === "h" ? dx : dy) * 0.5);
  const c1 =
    aSide === "h"
      ? { x: a.x + Math.sign(b.x - a.x) * k, y: a.y }
      : { x: a.x, y: a.y + Math.sign(b.y - a.y) * k };
  const c2 =
    bSide === "h"
      ? { x: b.x - Math.sign(b.x - a.x) * k, y: b.y }
      : { x: b.x, y: b.y - Math.sign(b.y - a.y) * k };
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
}

/** draw a cubic bezier directly to a 2d canvas */
export function drawBezier(
  ctx: CanvasRenderingContext2D,
  a: XY,
  aSide: "h" | "v",
  b: XY,
  bSide: "h" | "v",
): void {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const k = Math.max(40, (aSide === "h" ? dx : dy) * 0.5);
  const c1x = aSide === "h" ? a.x + Math.sign(b.x - a.x || 1) * k : a.x;
  const c1y = aSide === "h" ? a.y : a.y + Math.sign(b.y - a.y || 1) * k;
  const c2x = bSide === "h" ? b.x - Math.sign(b.x - a.x || 1) * k : b.x;
  const c2y = bSide === "h" ? b.y : b.y - Math.sign(b.y - a.y || 1) * k;
  ctx.moveTo(a.x, a.y);
  ctx.bezierCurveTo(c1x, c1y, c2x, c2y, b.x, b.y);
}

export function sideAxis(side: Port["side"]): "h" | "v" {
  return side === "left" || side === "right" ? "h" : "v";
}
