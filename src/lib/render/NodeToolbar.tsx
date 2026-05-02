import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { nodesBounds } from "../core/geometry";
import type { FlowNode, Rect, Viewport, XY } from "../core/types";
import { useEditor, type EditorApi } from "../hooks/useEditor";
import { useNodeRegistry } from "../nodes/registry";
import { useFlow } from "./context";

export type NodeToolbarPlacement = "top" | "right" | "bottom" | "left";

export type NodeToolbarProps = {
  /**
   * Where to anchor the toolbar relative to the selection bounding box.
   * Default: `"top"`.
   */
  placement?: NodeToolbarPlacement;
  /**
   * Pixel gap between the toolbar and the selection in screen space.
   * Default: 8.
   */
  offset?: number;
  /**
   * Override the rendered toolbar contents. Receives the same context as the
   * per-kind `renderToolbar` registry hook (the selected nodes + the editor
   * API). When omitted, the toolbar falls back to the per-kind override (if
   * all selected nodes share a kind that defines `renderToolbar`) and then
   * to the built-in default actions.
   */
  children?: ReactNode | ((ctx: NodeToolbarContext) => ReactNode);
  /** Optional className appended to the toolbar root for app-level styling. */
  className?: string;
};

/** Context passed to per-kind `renderToolbar` overrides and to the
 *  `<NodeToolbar>` `children` render prop. */
export type NodeToolbarContext = {
  nodes: FlowNode[];
  editor: EditorApi;
};

const DEFAULT_OFFSET = 8;

/**
 * Floating action strip anchored above (or beside) the current node
 * selection. Re-uses the editor `<FastNode>` overlay slot — either through
 * `<FastNode nodeToolbar />` (the default placement) or by mounting
 * `<NodeToolbar />` as a child for advanced consumers.
 *
 * Positioning approach
 * --------------------
 * The toolbar is a DOM overlay sibling of the canvas (it lives inside
 * `.fn-overlay`, the same slot used by `<Controls/>` / `<Panel/>`), not a
 * transformed div under `<WorldLayer/>`. We compute the screen-space anchor
 * by mapping the selection's world-space bounding rect through the current
 * viewport, so the toolbar follows pan/zoom without itself scaling. This
 * matches the pattern used by `<ContextMenu/>` (also screen-space, also
 * outside the world transform).
 *
 * Z-index sits at 4 — above `.fn-overlay` (z=2) and `<Panel/>`/`<Controls/>`
 * (z=3) so it is reliably clickable while a panel is mounted, but below
 * `<ContextMenu/>` (z=1000) so a right-click menu always wins focus.
 */
export function NodeToolbar({
  placement = "top",
  offset = DEFAULT_OFFSET,
  children,
  className,
}: NodeToolbarProps) {
  const editor = useEditor();
  const registry = useNodeRegistry();
  const nodes = useFlow((s) => s.nodes);
  const selectedNodes = useMemo(() => nodes.filter((n) => n.selected), [nodes]);
  const sizes = useFlow((s) => s.sizes);
  const viewport = useFlow((s) => s.viewport);
  const interaction = useFlow((s) => s.interaction);

  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // Hide while a drag/marquee is in progress — the anchor would lag the
  // pointer and the chrome gets in the way of the hot path.
  const hidden = interaction.type === "dragging" || interaction.type === "selecting";

  // Compute anchor in world space, then map through the viewport. We also
  // factor in the latest measured size from the `sizes` map for nodes whose
  // ResizeObserver tick beat ours (prevents the toolbar lagging by a frame
  // when a sticky note resizes while typing).
  const bounds = useMemo<Rect | null>(() => {
    if (selectedNodes.length === 0) return null;
    const measured = selectedNodes.map((n) => ({
      position: n.position,
      width: n.width ?? sizes[n.id]?.width,
      height: n.height ?? sizes[n.id]?.height,
    }));
    return nodesBounds(measured);
  }, [selectedNodes, sizes]);

  // Measure ourselves so we can subtract our own width/height from the
  // anchor (so "top" actually sits *above* the selection regardless of
  // toolbar size).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      setSize((prev) =>
        prev.width === r.width && prev.height === r.height
          ? prev
          : { width: r.width, height: r.height },
      );
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [bounds, placement]);

  if (selectedNodes.length === 0 || hidden || !bounds) return null;

  const anchor = anchorForBounds(bounds, viewport, size, placement, offset);

  const ctx: NodeToolbarContext = { nodes: selectedNodes, editor };

  let body: ReactNode;
  if (typeof children === "function") {
    body = children(ctx);
  } else if (children !== undefined) {
    body = children;
  } else {
    // Per-kind override: every selected node must share a kind whose
    // registered definition defines `renderToolbar`. Mixed-kind selection or
    // a kind that doesn't opt in falls back to the default actions.
    const override = pickKindOverride(selectedNodes, registry);
    body = override ? override(ctx) : <DefaultToolbarActions ctx={ctx} />;
  }

  const cls = `fn-node-toolbar fn-node-toolbar--${placement}${className ? ` ${className}` : ""}`;
  const style: CSSProperties = {
    position: "absolute",
    left: anchor.x,
    top: anchor.y,
    pointerEvents: "auto",
  };

  return (
    <div ref={ref} className={cls} role="toolbar" aria-label="Selection toolbar" style={style}>
      {body}
    </div>
  );
}

/**
 * Pure helper exported for tests. Given the selection's world-space bounds,
 * the current viewport, the toolbar's measured size, and a placement, return
 * the screen-space (overlay-relative) top-left pixel for the toolbar root.
 */
export function anchorForBounds(
  bounds: Rect,
  viewport: Viewport,
  toolbarSize: { width: number; height: number },
  placement: NodeToolbarPlacement,
  offset: number,
): XY {
  // Project bounds rect → screen space (overlay sits in the editor's
  // coordinate system, so screen-space here is "px relative to .fn-root").
  const sx = bounds.x * viewport.zoom + viewport.x;
  const sy = bounds.y * viewport.zoom + viewport.y;
  const sw = bounds.width * viewport.zoom;
  const sh = bounds.height * viewport.zoom;
  const cx = sx + sw / 2;
  const cy = sy + sh / 2;

  switch (placement) {
    case "top":
      return {
        x: cx - toolbarSize.width / 2,
        y: sy - toolbarSize.height - offset,
      };
    case "bottom":
      return {
        x: cx - toolbarSize.width / 2,
        y: sy + sh + offset,
      };
    case "left":
      return {
        x: sx - toolbarSize.width - offset,
        y: cy - toolbarSize.height / 2,
      };
    case "right":
      return {
        x: sx + sw + offset,
        y: cy - toolbarSize.height / 2,
      };
  }
}

/**
 * Pure helper exported for tests. Returns the per-kind `renderToolbar` hook
 * when (and only when) every selected node shares a kind whose registered
 * definition defines one. Mixed-kind selections, unregistered kinds, and
 * registered kinds without a `renderToolbar` all fall through to `null` so
 * the caller can render the default toolbar.
 */
export function pickKindOverride(
  nodes: FlowNode[],
  registry: Record<
    string,
    { renderToolbar?: (ctx: { nodes: FlowNode[]; editor: EditorApi }) => ReactNode }
  >,
): ((ctx: NodeToolbarContext) => ReactNode) | null {
  if (nodes.length === 0) return null;
  const kind = nodes[0].kind;
  for (const n of nodes) {
    if (n.kind !== kind) return null;
  }
  const def = registry[kind];
  return def?.renderToolbar ?? null;
}

/* ---------------------------- default toolbar --------------------------- */

function DefaultToolbarActions({ ctx }: { ctx: NodeToolbarContext }) {
  const ids = ctx.nodes.map((n) => n.id);
  return (
    <>
      <button
        type="button"
        className="fn-node-toolbar__btn"
        title="Duplicate"
        aria-label="Duplicate"
        onClick={() => {
          void ctx.editor.duplicate();
        }}
      >
        <IconDuplicate />
      </button>
      <button
        type="button"
        className="fn-node-toolbar__btn fn-node-toolbar__btn--danger"
        title="Delete"
        aria-label="Delete"
        onClick={() => {
          ctx.editor.removeNodes(ids);
        }}
      >
        <IconTrash />
      </button>
    </>
  );
}

/**
 * Internal helper used by `<FastNode nodeToolbar />` to mount the default
 * toolbar wiring without the consumer needing to remember to render it as a
 * child. Same component, no extra props beyond defaults — kept separate so
 * the public `<NodeToolbar/>` export stays purely declarative.
 */
export function DefaultNodeToolbarSlot() {
  // Suppress the toolbar entirely until the component has had a chance to
  // measure once (avoids a flash at (0,0) before layout settles).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  if (!ready) return null;
  return <NodeToolbar />;
}

function IconDuplicate() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <rect
        x="3"
        y="3"
        width="8"
        height="8"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="6"
        y="6"
        width="8"
        height="8"
        rx="1.5"
        fill="var(--fn-node-bg, #1a1d24)"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function IconTrash() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path d="M3 5 H13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M5 5 V13 A1 1 0 0 0 6 14 H10 A1 1 0 0 0 11 13 V5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 5 V3.5 A0.5 0.5 0 0 1 7 3 H9 A0.5 0.5 0 0 1 9.5 3.5 V5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
