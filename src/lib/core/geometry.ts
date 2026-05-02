import type { Port, Rect, Size, Viewport, XY } from "./types";

/** Grid sizing prop accepted by `<FastNode>` and helpers. */
export type GridSize = number | { x: number; y: number } | false;

/** Resolve the union form into a concrete `{x,y}` step, or `null` when the
 *  grid is disabled (`false`, `0`, or non-finite). Lets call sites avoid
 *  re-checking the union shape. */
export function normalizeGridSize(g: GridSize | undefined): { x: number; y: number } | null {
  if (g === false || g === undefined || g === null) return null;
  if (typeof g === "number") {
    if (!Number.isFinite(g) || g <= 0) return null;
    return { x: g, y: g };
  }
  const x = Number.isFinite(g.x) && g.x > 0 ? g.x : 0;
  const y = Number.isFinite(g.y) && g.y > 0 ? g.y : 0;
  if (x === 0 && y === 0) return null;
  return { x: x || y, y: y || x };
}

/** Snap a point to the nearest grid intersection. `step` may be a uniform
 *  scalar or a per-axis pair. A non-positive step on either axis disables
 *  snapping along that axis. */
export function snapToGrid(p: XY, step: number | { x: number; y: number }): XY {
  const sx = typeof step === "number" ? step : step.x;
  const sy = typeof step === "number" ? step : step.y;
  return {
    x: sx > 0 ? Math.round(p.x / sx) * sx : p.x,
    y: sy > 0 ? Math.round(p.y / sy) * sy : p.y,
  };
}

/** Snap delta along a single axis to the nearest grid step. */
export function snapDelta(delta: number, step: number): number {
  if (!(step > 0)) return delta;
  return Math.round(delta / step) * step;
}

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

/**
 * Compute the axis-aligned bounding rect that encloses the given nodes.
 * Returns `null` when the input is empty (callers must decide what to do —
 * fitView falls back to a reset). Each node uses `nodeRect` so unmeasured
 * nodes contribute their default placeholder size.
 */
export function nodesBounds(
  nodes: { position: XY; width?: number; height?: number }[],
): Rect | null {
  if (!nodes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    const r = nodeRect(node);
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.width > maxX) maxX = r.x + r.width;
    if (r.y + r.height > maxY) maxY = r.y + r.height;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Inflate a rect by a uniform `pad` on every side. Pad may be negative. */
export function padRect(rect: Rect, pad: number): Rect {
  return {
    x: rect.x - pad,
    y: rect.y - pad,
    width: rect.width + pad * 2,
    height: rect.height + pad * 2,
  };
}

/**
 * Compute the viewport that frames `world` rect inside the given screen-space
 * `container` size. Honors min/max zoom (defaults match `clampZoom`).
 *
 * - When `world` has zero area on either axis, falls back to `1` zoom and
 *   centers the rect's center in the container.
 * - When the container has zero area, returns the input viewport unchanged
 *   (caller likely hit a layout race; safer than producing NaN).
 */
export function viewportForRect(
  world: Rect,
  container: Size,
  opts?: { minZoom?: number; maxZoom?: number },
): Viewport {
  const minZoom = opts?.minZoom ?? 0.1;
  const maxZoom = opts?.maxZoom ?? 4;
  if (container.width <= 0 || container.height <= 0) {
    return { x: 0, y: 0, zoom: 1 };
  }
  let zoom: number;
  if (world.width <= 0 || world.height <= 0) {
    zoom = 1;
  } else {
    zoom = Math.min(container.width / world.width, container.height / world.height);
  }
  zoom = Math.min(maxZoom, Math.max(minZoom, zoom));
  const cx = world.x + world.width / 2;
  const cy = world.y + world.height / 2;
  return {
    zoom,
    x: container.width / 2 - cx * zoom,
    y: container.height / 2 - cy * zoom,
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

/** Unit outward vector for a port side ("right" -> +x, "top" -> -y, etc.). */
function sideVector(side: Port["side"]): XY {
  switch (side) {
    case "right":
      return { x: 1, y: 0 };
    case "left":
      return { x: -1, y: 0 };
    case "bottom":
      return { x: 0, y: 1 };
    case "top":
      return { x: 0, y: -1 };
  }
}

/** Control-arm length for a bezier. Uses the dominant axis distance, but
 *  borrows from the perpendicular axis when nodes are stacked off the port's
 *  natural direction so the curve still has a visible bow. */
function controlOffset(a: XY, aSide: Port["side"], b: XY, bSide: Port["side"]): number {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  const horizontal = aSide === "left" || aSide === "right" || bSide === "left" || bSide === "right";
  const primary = horizontal ? dx : dy;
  const secondary = horizontal ? dy : dx;
  return Math.max(40, primary * 0.5, secondary * 0.25);
}

/** cubic bezier control points for an edge between two world points */
export function bezierPath(a: XY, aSide: Port["side"], b: XY, bSide: Port["side"]): string {
  const { c1, c2 } = bezierControls(a, aSide, b, bSide);
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`;
}

/** draw a cubic bezier directly to a 2d canvas */
export function drawBezier(
  ctx: CanvasRenderingContext2D,
  a: XY,
  aSide: Port["side"],
  b: XY,
  bSide: Port["side"],
): void {
  const { c1, c2 } = bezierControls(a, aSide, b, bSide);
  ctx.moveTo(a.x, a.y);
  ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, b.x, b.y);
}

export function sideAxis(side: Port["side"]): "h" | "v" {
  return side === "left" || side === "right" ? "h" : "v";
}

/** the four control points used by drawBezier/bezierPath. Each control extends
 *  outward from its port along the port's own facing direction, so the tangent
 *  at each endpoint always matches the port's side regardless of where the
 *  other endpoint sits — this prevents the S-curve that appears when the
 *  target is "behind" the source on the port axis. */
export function bezierControls(
  a: XY,
  aSide: Port["side"],
  b: XY,
  bSide: Port["side"],
): { c1: XY; c2: XY } {
  const k = controlOffset(a, aSide, b, bSide);
  const va = sideVector(aSide);
  const vb = sideVector(bSide);
  return {
    c1: { x: a.x + va.x * k, y: a.y + va.y * k },
    c2: { x: b.x + vb.x * k, y: b.y + vb.y * k },
  };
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
  aSide: Port["side"],
  b: XY,
  bSide: Port["side"],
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
  aSide: Port["side"],
  b: XY,
  bSide: Port["side"],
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

// ---------------------------------------------------------------------------
// Alignment guides (Figma-style)
// ---------------------------------------------------------------------------

/** A single alignment guide line, in world coords. Vertical guides have a
 *  constant `x`; horizontal guides a constant `y`. The span describes how
 *  far the guide should be drawn (min..max along the perpendicular axis). */
export type AlignmentGuide =
  | { axis: "x"; x: number; min: number; max: number; kind: AlignmentKind }
  | { axis: "y"; y: number; min: number; max: number; kind: AlignmentKind };

export type AlignmentKind = "edge-start" | "edge-end" | "center";

/** Result of running the alignment-detection pass during a drag. */
export type AlignmentResult = {
  /** Axis-correction in world units. Apply by adding to the candidate rect. */
  delta: XY;
  /** Guides that should be drawn while dragging. Empty when nothing aligns. */
  guides: AlignmentGuide[];
};

/** Vertical (x-axis) alignment candidates for a rect: left, center, right. */
function xLines(r: Rect): { value: number; kind: AlignmentKind }[] {
  return [
    { value: r.x, kind: "edge-start" },
    { value: r.x + r.width / 2, kind: "center" },
    { value: r.x + r.width, kind: "edge-end" },
  ];
}

/** Horizontal (y-axis) alignment candidates for a rect: top, middle, bottom. */
function yLines(r: Rect): { value: number; kind: AlignmentKind }[] {
  return [
    { value: r.y, kind: "edge-start" },
    { value: r.y + r.height / 2, kind: "center" },
    { value: r.y + r.height, kind: "edge-end" },
  ];
}

/**
 * Detect alignment between a moving rect and a list of stationary rects.
 *
 * Picks the closest neighbor edge / center on each axis (within `tolerance`
 * world units) and returns the snap correction + every guide line that ties.
 * Ties on the same axis are kept so multi-line guides render naturally
 * (Figma shows every neighbor that lines up at the same coordinate).
 *
 * `tolerance` is in world units — callers should divide their screen
 * tolerance by the current viewport zoom before calling.
 */
export function detectAlignment(moving: Rect, others: Rect[], tolerance: number): AlignmentResult {
  if (tolerance <= 0 || others.length === 0) return { delta: { x: 0, y: 0 }, guides: [] };

  const movingX = xLines(moving);
  const movingY = yLines(moving);

  let bestDX = Infinity;
  let chosenDX = 0;
  // delay collecting guides until we know the chosen target, so we can
  // include every neighbor that ties on that exact target value.
  let chosenXValue: number | null = null;
  let chosenXKind: AlignmentKind = "edge-start";

  for (const other of others) {
    for (const m of movingX) {
      for (const o of xLines(other)) {
        const d = o.value - m.value;
        const ad = Math.abs(d);
        if (ad <= tolerance && ad < bestDX) {
          bestDX = ad;
          chosenDX = d;
          chosenXValue = o.value;
          chosenXKind = m.kind;
        }
      }
    }
  }

  let bestDY = Infinity;
  let chosenDY = 0;
  let chosenYValue: number | null = null;
  let chosenYKind: AlignmentKind = "edge-start";

  for (const other of others) {
    for (const m of movingY) {
      for (const o of yLines(other)) {
        const d = o.value - m.value;
        const ad = Math.abs(d);
        if (ad <= tolerance && ad < bestDY) {
          bestDY = ad;
          chosenDY = d;
          chosenYValue = o.value;
          chosenYKind = m.kind;
        }
      }
    }
  }

  const guides: AlignmentGuide[] = [];

  if (chosenXValue !== null) {
    // span: union of moving rect (post-snap) and every neighbor whose x-line ties
    let min = moving.y + chosenDY;
    let max = moving.y + moving.height + chosenDY;
    for (const other of others) {
      for (const o of xLines(other)) {
        if (Math.abs(o.value - chosenXValue) < 1e-6) {
          if (other.y < min) min = other.y;
          if (other.y + other.height > max) max = other.y + other.height;
        }
      }
    }
    guides.push({ axis: "x", x: chosenXValue, min, max, kind: chosenXKind });
  }

  if (chosenYValue !== null) {
    let min = moving.x + chosenDX;
    let max = moving.x + moving.width + chosenDX;
    for (const other of others) {
      for (const o of yLines(other)) {
        if (Math.abs(o.value - chosenYValue) < 1e-6) {
          if (other.x < min) min = other.x;
          if (other.x + other.width > max) max = other.x + other.width;
        }
      }
    }
    guides.push({ axis: "y", y: chosenYValue, min, max, kind: chosenYKind });
  }

  return {
    delta: {
      x: chosenXValue !== null ? chosenDX : 0,
      y: chosenYValue !== null ? chosenDY : 0,
    },
    guides,
  };
}
