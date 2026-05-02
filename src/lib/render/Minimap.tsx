import {
  type CSSProperties,
  type PointerEvent as RPointerEvent,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { nodesBounds, padRect } from "../core/geometry";
import type { FlowNode, Rect, Size, Viewport } from "../core/types";
import { useEditor } from "../hooks/useEditor";
import { useFlow } from "./context";

export type MinimapPosition = "top-right" | "top-left" | "bottom-right" | "bottom-left";

export type MinimapProps = {
  /**
   * Where to dock the minimap inside the editor. Default: `"bottom-left"` —
   * picked so the default placement does not collide with `<Panel/>`
   * (defaults top-left) or `<Controls/>` (defaults bottom-right).
   */
  position?: MinimapPosition;
  /** Outer width of the minimap chrome in CSS pixels. Default: 200. */
  width?: number;
  /** Outer height of the minimap chrome in CSS pixels. Default: 150. */
  height?: number;
  /** Padding inside the minimap viewBox, in world units. Default: 24. */
  padding?: number;
  /** Optional extra class on the wrapper. */
  className?: string;
};

const DEFAULT_W = 200;
const DEFAULT_H = 150;
const DEFAULT_PADDING_WORLD = 24;
const DEFAULT_NODE_W = 180;
const DEFAULT_NODE_H = 60;
/** Empty-frame fallback world rect when there are no nodes — prevents the
 *  viewport rect from collapsing to a point and gives drag interactions a
 *  sensible scale. Sized so the rect is visible at default 200x150. */
const EMPTY_WORLD_RECT: Rect = { x: -200, y: -150, width: 400, height: 300 };

/**
 * Pure helper: project a world-space rect into the minimap's screen-space
 * viewBox. Exported for tests.
 *
 * The transform fits `world` (already padded) into a (mmW × mmH) box while
 * preserving aspect ratio, then centers the result. Returns the resulting
 * scale factor (world → minimap px) plus the minimap-space rect for `world`.
 */
export function computeMinimapTransform(
  worldBounds: Rect,
  size: Size,
): { scale: number; offset: { x: number; y: number } } {
  const sx = size.width / Math.max(1e-6, worldBounds.width);
  const sy = size.height / Math.max(1e-6, worldBounds.height);
  const scale = Math.min(sx, sy);
  // Letterbox: center the scaled bounds inside the minimap.
  const offsetX = (size.width - worldBounds.width * scale) / 2 - worldBounds.x * scale;
  const offsetY = (size.height - worldBounds.height * scale) / 2 - worldBounds.y * scale;
  return { scale, offset: { x: offsetX, y: offsetY } };
}

/**
 * Pure helper: compute the world-space rect currently visible in the main
 * viewport given the editor's `containerSize` and `viewport`. Exported for
 * tests so the math is independently verifiable.
 *
 * Inverse of `world * zoom + viewport.x = screen`, applied to (0,0) and
 * (containerW, containerH).
 */
export function viewportWorldRect(viewport: Viewport, container: Size): Rect {
  const zoom = viewport.zoom || 1;
  // Adding 0 normalizes `-0` to `+0` for clean equality in consumers that
  // compare strictly (`Object.is(x, 0)` returns false for `-0`).
  const worldX = -viewport.x / zoom + 0;
  const worldY = -viewport.y / zoom + 0;
  return {
    x: worldX,
    y: worldY,
    width: container.width / zoom,
    height: container.height / zoom,
  };
}

/**
 * Floating SVG minimap anchored to a corner of the editor. Renders a muted
 * rect for each node and an outlined rect for the visible viewport. Click
 * anywhere on the minimap to pan the main viewport so that point is
 * centered; drag the viewport rect to pan continuously.
 *
 * Mount via `<FastNode minimap />` for the default placement, or mount
 * `<Minimap />` as a child of `<FastNode>` for a custom corner / size.
 *
 * Coordinate spaces in play
 * -------------------------
 * - **world**: graph coordinates. Nodes live here. `nodesBounds` returns a
 *   world rect.
 * - **minimap**: screen pixels inside the SVG (0..width × 0..height). Built
 *   by `computeMinimapTransform`, which fits a padded world bounds into the
 *   svg with aspect-preserving scale.
 * - **viewport (main canvas)**: the part of world space currently visible
 *   in the main editor — `viewportWorldRect(viewport, containerSize)`.
 *
 * Edges are intentionally skipped at this size — the cost of bezier
 * sampling outweighs the visual value at ~150px tall.
 */
export function Minimap({
  position = "bottom-left",
  width = DEFAULT_W,
  height = DEFAULT_H,
  padding = DEFAULT_PADDING_WORLD,
  className,
}: MinimapProps) {
  const editor = useEditor();
  const nodes = useFlow((s) => s.nodes);
  const viewport = useFlow((s) => s.viewport);
  const container = useFlow((s) => s.containerSize);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startMM: { x: number; y: number };
    startCenter: { x: number; y: number };
    scale: number;
  } | null>(null);

  const size = useMemo<Size>(() => ({ width, height }), [width, height]);

  // Pad the world bounds so nodes don't sit flush against the edge of the
  // minimap. When there are no nodes we use a fixed fallback rect so the
  // viewport indicator still has something to scale against.
  const worldBounds = useMemo<Rect>(() => {
    const raw = nodesBounds(nodes);
    return padRect(raw ?? EMPTY_WORLD_RECT, padding);
  }, [nodes, padding]);

  const { scale, offset } = useMemo(
    () => computeMinimapTransform(worldBounds, size),
    [worldBounds, size],
  );

  // Visible viewport in world space → minimap space.
  const vpWorld = useMemo(() => viewportWorldRect(viewport, container), [viewport, container]);
  const vpMM = useMemo(
    () => ({
      x: vpWorld.x * scale + offset.x,
      y: vpWorld.y * scale + offset.y,
      width: vpWorld.width * scale,
      height: vpWorld.height * scale,
    }),
    [vpWorld, scale, offset],
  );

  // Map a pointer event's client coords → minimap-space (svg-local) coords.
  const eventToMinimap = useCallback(
    (ev: { clientX: number; clientY: number }) => {
      const el = svgRef.current;
      if (!el) return { x: 0, y: 0 };
      const r = el.getBoundingClientRect();
      // Account for non-square scale: the svg viewBox matches `size`, so the
      // ratio of clientRect to size is the px-per-mm-unit factor.
      const sx = size.width / Math.max(1e-6, r.width);
      const sy = size.height / Math.max(1e-6, r.height);
      return {
        x: (ev.clientX - r.left) * sx,
        y: (ev.clientY - r.top) * sy,
      };
    },
    [size.width, size.height],
  );

  // Convert minimap-space → world-space (inverse of computeMinimapTransform).
  const minimapToWorld = useCallback(
    (p: { x: number; y: number }) => ({
      x: (p.x - offset.x) / scale,
      y: (p.y - offset.y) / scale,
    }),
    [scale, offset],
  );

  const onPointerDown = (ev: RPointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const mm = eventToMinimap(ev);
    const insideRect =
      mm.x >= vpMM.x &&
      mm.x <= vpMM.x + vpMM.width &&
      mm.y >= vpMM.y &&
      mm.y <= vpMM.y + vpMM.height;

    if (insideRect) {
      // Drag-to-pan: remember the starting viewport center in world space
      // so subsequent pointer moves can re-center continuously without
      // accumulating rounding error.
      const centerWorld = {
        x: vpWorld.x + vpWorld.width / 2,
        y: vpWorld.y + vpWorld.height / 2,
      };
      dragRef.current = {
        pointerId: ev.pointerId,
        startMM: mm,
        startCenter: centerWorld,
        scale,
      };
      svgRef.current?.setPointerCapture(ev.pointerId);
    } else {
      // Click-to-center: pan so the clicked world point is at the center.
      const world = minimapToWorld(mm);
      editor.center(world);
    }
  };

  const onPointerMove = (ev: RPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    ev.preventDefault();
    const mm = eventToMinimap(ev);
    const dxMM = mm.x - drag.startMM.x;
    const dyMM = mm.y - drag.startMM.y;
    // Inverse scale: minimap delta → world delta.
    const dxW = dxMM / drag.scale;
    const dyW = dyMM / drag.scale;
    editor.center({
      x: drag.startCenter.x + dxW,
      y: drag.startCenter.y + dyW,
    });
  };

  const onPointerUp = (ev: RPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    dragRef.current = null;
    svgRef.current?.releasePointerCapture(ev.pointerId);
  };

  // Hover cursor — pointer-over-rect uses the SVG `cursor` style; the
  // outer wrapper stays default. We rely on per-element cursor rules below.
  const cls = `fn-minimap fn-minimap--${position}${className ? ` ${className}` : ""}`;
  const style: CSSProperties = { width, height };

  return (
    <div
      className={cls}
      style={style}
      role="presentation"
      aria-label="Minimap"
      // Block right-click so the editor's context menu (which fires off the
      // viewport background underneath) doesn't open over the minimap.
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg
        ref={svgRef}
        className="fn-minimap__svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {/* Background — themed via CSS, fills the entire SVG */}
        <rect x={0} y={0} width={width} height={height} className="fn-minimap__bg" />
        {/* Node rects */}
        {nodes.map((n) => renderNodeRect(n, scale, offset))}
        {/* Viewport indicator */}
        <rect
          className="fn-minimap__viewport"
          x={vpMM.x}
          y={vpMM.y}
          width={Math.max(0, vpMM.width)}
          height={Math.max(0, vpMM.height)}
        />
      </svg>
    </div>
  );
}

function renderNodeRect(node: FlowNode, scale: number, offset: { x: number; y: number }) {
  const w = node.width ?? DEFAULT_NODE_W;
  const h = node.height ?? DEFAULT_NODE_H;
  const x = node.position.x * scale + offset.x;
  const y = node.position.y * scale + offset.y;
  const sw = Math.max(1, w * scale);
  const sh = Math.max(1, h * scale);
  return (
    <rect
      key={node.id}
      className={node.selected ? "fn-minimap__node is-selected" : "fn-minimap__node"}
      x={x}
      y={y}
      width={sw}
      height={sh}
      rx={1}
    />
  );
}
