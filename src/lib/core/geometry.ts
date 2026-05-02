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

/** the four control points used by drawBezier/bezierPath */
export function bezierControls(
  a: XY,
  aSide: "h" | "v",
  b: XY,
  bSide: "h" | "v",
): { c1: XY; c2: XY } {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const k = Math.max(40, (aSide === "h" ? dx : dy) * 0.5);
  const c1 =
    aSide === "h"
      ? { x: a.x + Math.sign(b.x - a.x || 1) * k, y: a.y }
      : { x: a.x, y: a.y + Math.sign(b.y - a.y || 1) * k };
  const c2 =
    bSide === "h"
      ? { x: b.x - Math.sign(b.x - a.x || 1) * k, y: b.y }
      : { x: b.x, y: b.y - Math.sign(b.y - a.y || 1) * k };
  return { c1, c2 };
}

/** point along a cubic bezier at parameter t in [0,1] */
export function bezierPoint(t: number, a: XY, c1: XY, c2: XY, b: XY): XY {
  const u = 1 - t;
  const w0 = u * u * u;
  const w1 = 3 * u * u * t;
  const w2 = 3 * u * t * t;
  const w3 = t * t * t;
  return {
    x: w0 * a.x + w1 * c1.x + w2 * c2.x + w3 * b.x,
    y: w0 * a.y + w1 * c1.y + w2 * c2.y + w3 * b.y,
  };
}

/**
 * Sample a bezier in `samples` segments and return the minimum squared distance
 * from `p` to any segment.
 */
export function distanceToBezier(
  p: XY,
  a: XY,
  aSide: "h" | "v",
  b: XY,
  bSide: "h" | "v",
  samples = 24,
): number {
  const { c1, c2 } = bezierControls(a, aSide, b, bSide);
  let prev = a;
  let best = Infinity;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const cur = bezierPoint(t, a, c1, c2, b);
    const d = pointSegmentDistanceSq(p, prev, cur);
    if (d < best) best = d;
    prev = cur;
  }
  return Math.sqrt(best);
}

/** does the bezier pass through the rect at any sample? cheap O(samples) */
export function bezierIntersectsRect(
  rect: Rect,
  a: XY,
  aSide: "h" | "v",
  b: XY,
  bSide: "h" | "v",
  samples = 24,
): boolean {
  const { c1, c2 } = bezierControls(a, aSide, b, bSide);
  let prev = a;
  if (pointInRect(prev, rect)) return true;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const cur = bezierPoint(t, a, c1, c2, b);
    if (pointInRect(cur, rect)) return true;
    if (segmentIntersectsRect(prev, cur, rect)) return true;
    prev = cur;
  }
  return false;
}

function pointSegmentDistanceSq(p: XY, a: XY, b: XY): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey;
  }
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  const ex = p.x - cx;
  const ey = p.y - cy;
  return ex * ex + ey * ey;
}

function segmentIntersectsRect(p1: XY, p2: XY, r: Rect): boolean {
  // quick reject by bbox
  const minX = Math.min(p1.x, p2.x);
  const maxX = Math.max(p1.x, p2.x);
  const minY = Math.min(p1.y, p2.y);
  const maxY = Math.max(p1.y, p2.y);
  if (maxX < r.x || minX > r.x + r.width || maxY < r.y || minY > r.y + r.height) return false;
  const rx2 = r.x + r.width;
  const ry2 = r.y + r.height;
  return (
    segmentsIntersect(p1, p2, { x: r.x, y: r.y }, { x: rx2, y: r.y }) ||
    segmentsIntersect(p1, p2, { x: rx2, y: r.y }, { x: rx2, y: ry2 }) ||
    segmentsIntersect(p1, p2, { x: rx2, y: ry2 }, { x: r.x, y: ry2 }) ||
    segmentsIntersect(p1, p2, { x: r.x, y: ry2 }, { x: r.x, y: r.y })
  );
}

function segmentsIntersect(a: XY, b: XY, c: XY, d: XY): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return false;
}

function cross(o: XY, p1: XY, p2: XY): number {
  return (p1.x - o.x) * (p2.y - o.y) - (p1.y - o.y) * (p2.x - o.x);
}
