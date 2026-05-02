import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import {
  type ClipboardPayload,
  decodeClipboard,
  encodeClipboard,
  getMemoryClipboard,
  rewritePayloadIds,
  setMemoryClipboard,
} from "./clipboard";
import { type AlignmentGuide, clampZoom, nodesBounds, padRect, viewportForRect } from "./geometry";
import { History, type Snapshot } from "./history";
import type { Connection, FlowEdge, FlowNode, Rect, Size, Viewport, XY } from "./types";

export type ZoomOpts = { animate?: boolean };
export type FitViewOpts = { padding?: number; nodes?: string[]; animate?: boolean };
export type CenterTarget = string | XY;
export const DEFAULT_FIT_PADDING = 48;
export const ZOOM_STEP = 1.2;
export const DEFAULT_ZOOM = 1;

export type InteractionMode =
  | { type: "idle" }
  | { type: "panning"; start: XY; viewportStart: Viewport }
  | { type: "dragging"; ids: string[]; start: XY; origins: Record<string, XY> }
  | { type: "selecting"; start: XY; current: XY }
  | {
      type: "connecting";
      source: string;
      sourcePort?: string;
      sourceType?: string;
      /** anchor of the source port in world coords */
      from: XY;
      /** current pointer position in world coords */
      current: XY;
    };

export type FlowState = {
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: Viewport;
  interaction: InteractionMode;
  /** measured node sizes keyed by id (set by NodeLayer via ResizeObserver) */
  sizes: Record<string, Size>;
  /** measured viewport container size in screen px. Set by `<Viewport/>` via
   *  ResizeObserver. Used by fitView / zoomTo / center math; falls back to
   *  zero (no-op viewport math) until layout settles. */
  containerSize: Size;
  /** Alignment guides currently visible (drawn during a drag with smart
   *  guides enabled). Cleared when interaction returns to idle. World-space. */
  activeGuides: AlignmentGuide[];

  // ---- pure setters ----
  setNodes: (nodes: FlowNode[]) => void;
  setEdges: (edges: FlowEdge[]) => void;
  setViewport: (vp: Viewport) => void;
  setInteraction: (mode: InteractionMode) => void;
  setNodeSize: (id: string, size: Size) => void;
  setContainerSize: (size: Size) => void;
  setActiveGuides: (guides: AlignmentGuide[]) => void;

  // ---- mutators that emit history ----
  addNode: (node: FlowNode) => void;
  removeNodes: (ids: string[]) => void;
  updateNodePosition: (id: string, position: XY, coalesceKey?: string) => void;
  selectNodes: (ids: string[], additive?: boolean) => void;
  selectEdges: (ids: string[], additive?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  addEdge: (edge: FlowEdge) => void;
  removeEdges: (ids: string[]) => void;
  connect: (c: Connection) => void;

  // ---- persistence ----
  /** Replace persistent state (nodes/edges/viewport) wholesale and reset
   *  ephemeral state (interaction, history, active guides, measured sizes).
   *  Used by `deserialize()` consumers to load a saved flow. Does NOT push
   *  a history entry — load is treated as a new starting point, matching
   *  Figma "open file" semantics. */
  hydrate: (input: { nodes: FlowNode[]; edges: FlowEdge[]; viewport?: Viewport }) => void;

  // ---- viewport controls ----
  /** Frame all nodes (or a subset by id) inside the viewport. Resolves
   *  silently when there is nothing to fit or container size is unknown. */
  fitView: (opts?: FitViewOpts) => void;
  /** Frame an arbitrary world-space rect inside the viewport. */
  zoomTo: (rect: Rect, opts?: ZoomOpts) => void;
  /** Center the viewport on a node (by id) or world-space point at the
   *  current zoom level. */
  center: (target: CenterTarget, opts?: ZoomOpts) => void;
  /** Multiply current zoom by ZOOM_STEP, anchoring the container center. */
  zoomIn: (opts?: ZoomOpts) => void;
  /** Divide current zoom by ZOOM_STEP, anchoring the container center. */
  zoomOut: (opts?: ZoomOpts) => void;
  /** Reset viewport to identity ({ x: 0, y: 0, zoom: 1 }). */
  resetView: (opts?: ZoomOpts) => void;

  // ---- clipboard ----
  /** Copy the current selection (nodes + internal edges) to the system
   *  clipboard. Falls back to an in-memory store when the platform
   *  clipboard is unavailable. Returns the captured payload (or null when
   *  nothing is selected). */
  copy: () => Promise<ClipboardPayload | null>;
  /** Paste the most recent clipboard payload. Generates fresh ids,
   *  preserves internal edges, drops edges with absent endpoints, and
   *  selects the new nodes. Optionally offset positions. */
  paste: (opts?: { offset?: XY }) => Promise<string[]>;
  /** Copy current selection and paste with a small offset, in a single
   *  history entry. */
  duplicate: (opts?: { offset?: XY }) => Promise<string[]>;

  // ---- history ----
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // ---- internals ----
  _commit: (label: string, mutate: () => void, coalesceKey?: string) => void;
  _history: History;
};

const initialViewport: Viewport = { x: 0, y: 0, zoom: 1 };
const ANIMATION_MS = 150;

function snapshot(s: FlowState): Snapshot {
  return {
    nodes: structuredClone(s.nodes),
    edges: structuredClone(s.edges),
  };
}

/** Zoom toward a screen-space pivot, clamped. Mirrors `zoomAt` from
 *  geometry.ts but kept inline so the store doesn't take a circular import. */
function zoomAtPoint(vp: Viewport, pivot: XY, nextZoom: number): Viewport {
  const z = clampZoom(nextZoom);
  const worldX = (pivot.x - vp.x) / vp.zoom;
  const worldY = (pivot.y - vp.y) / vp.zoom;
  return {
    zoom: z,
    x: pivot.x - worldX * z,
    y: pivot.y - worldY * z,
  };
}

type Getter = () => FlowState;

/**
 * Apply a target viewport. When `animate` is true and rAF is available we
 * lerp from the current viewport over `ANIMATION_MS` (~150ms); otherwise we
 * snap immediately. Each tick is a `setViewport` call so existing selectors
 * react naturally.
 */
function animateViewport(get: Getter, target: Viewport, animate?: boolean): void {
  if (!animate || typeof requestAnimationFrame === "undefined") {
    get().setViewport(target);
    return;
  }
  const start = { ...get().viewport };
  const t0 = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - t0) / ANIMATION_MS);
    const e = easeOutCubic(t);
    get().setViewport({
      x: start.x + (target.x - start.x) * e,
      y: start.y + (target.y - start.y) * e,
      zoom: start.zoom + (target.zoom - start.zoom) * e,
    });
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

export const createFlowStore = (init?: {
  nodes?: FlowNode[];
  edges?: FlowEdge[];
  viewport?: Viewport;
}) => {
  const history = new History();
  return create<FlowState>()(
    immer((set, get) => ({
      nodes: init?.nodes ?? [],
      edges: init?.edges ?? [],
      viewport: init?.viewport ?? initialViewport,
      interaction: { type: "idle" },
      sizes: {},
      containerSize: { width: 0, height: 0 },
      activeGuides: [],
      _history: history,

      setNodes: (nodes) =>
        set((s) => {
          s.nodes = nodes;
        }),
      setEdges: (edges) =>
        set((s) => {
          s.edges = edges;
        }),
      setViewport: (vp) =>
        set((s) => {
          s.viewport = vp;
        }),
      setInteraction: (mode) =>
        set((s) => {
          s.interaction = mode;
        }),
      setNodeSize: (id, size) =>
        set((s) => {
          s.sizes[id] = size;
          const n = s.nodes.find((n) => n.id === id);
          if (n) {
            n.width = size.width;
            n.height = size.height;
          }
        }),
      setContainerSize: (size) =>
        set((s) => {
          s.containerSize = size;
        }),
      setActiveGuides: (guides) =>
        set((s) => {
          s.activeGuides = guides;
        }),

      _commit: (_label, mutate, coalesceKey) => {
        const before = snapshot(get());
        mutate();
        const after = snapshot(get());
        history.push({ before, after, coalesceKey, ts: Date.now() });
      },

      addNode: (node) =>
        get()._commit("addNode", () =>
          set((s) => {
            s.nodes.push(node);
          }),
        ),

      removeNodes: (ids) =>
        get()._commit("removeNodes", () =>
          set((s) => {
            const removed = new Set(ids);
            s.nodes = s.nodes.filter((n) => !removed.has(n.id));
            s.edges = s.edges.filter((e) => !removed.has(e.source) && !removed.has(e.target));
          }),
        ),

      updateNodePosition: (id, position, coalesceKey) =>
        get()._commit(
          "movePosition",
          () =>
            set((s) => {
              const n = s.nodes.find((n) => n.id === id);
              if (n) n.position = position;
            }),
          coalesceKey,
        ),

      selectNodes: (ids, additive) =>
        // selection isn't pushed to history (matches figma — undo skips selection)
        set((s) => {
          const sel = new Set(ids);
          for (const n of s.nodes) {
            if (additive) {
              if (sel.has(n.id)) n.selected = true;
            } else {
              n.selected = sel.has(n.id);
            }
          }
          if (!additive) {
            for (const e of s.edges) e.selected = false;
          }
        }),

      selectEdges: (ids, additive) =>
        // edge selection mirrors selectNodes — not pushed to history
        set((s) => {
          const sel = new Set(ids);
          for (const e of s.edges) {
            if (additive) {
              if (sel.has(e.id)) e.selected = true;
            } else {
              e.selected = sel.has(e.id);
            }
          }
          if (!additive) {
            for (const n of s.nodes) n.selected = false;
          }
        }),

      selectAll: () =>
        set((s) => {
          for (const n of s.nodes) n.selected = true;
        }),

      clearSelection: () =>
        set((s) => {
          for (const n of s.nodes) n.selected = false;
          for (const e of s.edges) e.selected = false;
        }),

      addEdge: (edge) =>
        get()._commit("addEdge", () =>
          set((s) => {
            s.edges.push(edge);
          }),
        ),

      removeEdges: (ids) =>
        get()._commit("removeEdges", () =>
          set((s) => {
            const removed = new Set(ids);
            s.edges = s.edges.filter((e) => !removed.has(e.id));
          }),
        ),

      connect: (c) =>
        get()._commit("connect", () =>
          set((s) => {
            if (c.source === c.target) return;
            const exists = s.edges.some(
              (e) =>
                e.source === c.source &&
                e.target === c.target &&
                e.sourcePort === c.sourcePort &&
                e.targetPort === c.targetPort,
            );
            if (exists) return;
            s.edges.push({
              id: `e_${Math.random().toString(36).slice(2, 9)}`,
              source: c.source,
              sourcePort: c.sourcePort,
              target: c.target,
              targetPort: c.targetPort,
              kind: "bezier",
            });
          }),
        ),

      hydrate: (input) =>
        set((s) => {
          s.nodes = input.nodes;
          s.edges = input.edges;
          if (input.viewport) s.viewport = input.viewport;
          s.interaction = { type: "idle" };
          s.activeGuides = [];
          s.sizes = {};
          // Clear history so the load isn't undoable into a stale state.
          history.clear();
        }),

      fitView: (opts) => {
        const s = get();
        const padding = opts?.padding ?? DEFAULT_FIT_PADDING;
        const ids = opts?.nodes;
        const pool = ids?.length ? s.nodes.filter((n) => ids.includes(n.id)) : s.nodes;
        const bounds = nodesBounds(pool);
        if (!bounds) return;
        const padded = padRect(bounds, padding);
        const container = s.containerSize;
        if (container.width <= 0 || container.height <= 0) return;
        const next = viewportForRect(padded, container);
        animateViewport(get, next, opts?.animate);
      },

      zoomTo: (rect, opts) => {
        const s = get();
        const container = s.containerSize;
        if (container.width <= 0 || container.height <= 0) return;
        const next = viewportForRect(rect, container);
        animateViewport(get, next, opts?.animate);
      },

      center: (target, opts) => {
        const s = get();
        const container = s.containerSize;
        if (container.width <= 0 || container.height <= 0) return;
        let world: XY | null = null;
        if (typeof target === "string") {
          const node = s.nodes.find((n) => n.id === target);
          if (!node) return;
          const w = node.width ?? 180;
          const h = node.height ?? 60;
          world = { x: node.position.x + w / 2, y: node.position.y + h / 2 };
        } else {
          world = target;
        }
        const z = s.viewport.zoom;
        const next: Viewport = {
          zoom: z,
          x: container.width / 2 - world.x * z,
          y: container.height / 2 - world.y * z,
        };
        animateViewport(get, next, opts?.animate);
      },

      zoomIn: (opts) => {
        const s = get();
        const container = s.containerSize;
        const pivot = {
          x: container.width / 2,
          y: container.height / 2,
        };
        const next = zoomAtPoint(s.viewport, pivot, s.viewport.zoom * ZOOM_STEP);
        animateViewport(get, next, opts?.animate);
      },

      zoomOut: (opts) => {
        const s = get();
        const container = s.containerSize;
        const pivot = {
          x: container.width / 2,
          y: container.height / 2,
        };
        const next = zoomAtPoint(s.viewport, pivot, s.viewport.zoom / ZOOM_STEP);
        animateViewport(get, next, opts?.animate);
      },

      resetView: (opts) => {
        animateViewport(get, { x: 0, y: 0, zoom: DEFAULT_ZOOM }, opts?.animate);
      },

      copy: async () => {
        const s = get();
        const selectedIds = new Set(s.nodes.filter((n) => n.selected).map((n) => n.id));
        if (selectedIds.size === 0) return null;
        const nodes = s.nodes.filter((n) => selectedIds.has(n.id)).map((n) => structuredClone(n));
        const edges = s.edges
          .filter((e) => selectedIds.has(e.source) && selectedIds.has(e.target))
          .map((e) => structuredClone(e));
        const payload: ClipboardPayload = { nodes, edges };
        const text = encodeClipboard(payload);
        // Always seed the in-memory clipboard so paste works even when the
        // navigator clipboard write fails (e.g. permission denied, insecure
        // context, jsdom). Browser clipboard writes are best-effort.
        setMemoryClipboard(payload);
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
          }
        } catch {
          // ignore — memory fallback already set
        }
        return payload;
      },

      paste: async ({ offset } = {}) => {
        // Try the platform clipboard first, fall back to the in-memory copy.
        let payload: ClipboardPayload | null = null;
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
            const text = await navigator.clipboard.readText();
            payload = decodeClipboard(text);
          }
        } catch {
          payload = null;
        }
        if (!payload) payload = getMemoryClipboard();
        if (!payload || payload.nodes.length === 0) return [];

        const rewritten = rewritePayloadIds(payload, {
          offset: offset ?? { x: 24, y: 24 },
          newId: () => `n_${Math.random().toString(36).slice(2, 10)}`,
        });

        get()._commit("paste", () => {
          set((s) => {
            for (const n of rewritten.nodes) s.nodes.push(n);
            for (const e of rewritten.edges) s.edges.push(e);
            // select the freshly pasted nodes; clear previous selection
            const newIds = new Set(rewritten.nodes.map((n) => n.id));
            for (const n of s.nodes) n.selected = newIds.has(n.id);
            for (const e of s.edges) e.selected = false;
          });
        });

        return rewritten.nodes.map((n) => n.id);
      },

      duplicate: async ({ offset } = {}) => {
        // Snapshot the current selection synchronously so a concurrent
        // selection change between copy and paste cannot corrupt the
        // duplicate. Build the rewritten payload and commit in a single
        // history entry — no clipboard round-trip.
        const s = get();
        const selectedIds = new Set(s.nodes.filter((n) => n.selected).map((n) => n.id));
        if (selectedIds.size === 0) return [];
        const nodes = s.nodes.filter((n) => selectedIds.has(n.id)).map((n) => structuredClone(n));
        const edges = s.edges
          .filter((e) => selectedIds.has(e.source) && selectedIds.has(e.target))
          .map((e) => structuredClone(e));

        const rewritten = rewritePayloadIds(
          { nodes, edges },
          {
            offset: offset ?? { x: 24, y: 24 },
            newId: () => `n_${Math.random().toString(36).slice(2, 10)}`,
          },
        );

        get()._commit("duplicate", () => {
          set((store) => {
            for (const n of rewritten.nodes) store.nodes.push(n);
            for (const e of rewritten.edges) store.edges.push(e);
            const newIds = new Set(rewritten.nodes.map((n) => n.id));
            for (const n of store.nodes) n.selected = newIds.has(n.id);
            for (const e of store.edges) e.selected = false;
          });
        });

        // Also seed the system clipboard in the background so a follow-up
        // ⌘V in another tab gets the latest selection. Best-effort.
        const payload: ClipboardPayload = { nodes, edges };
        setMemoryClipboard(payload);
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(encodeClipboard(payload)).catch(() => {});
        }

        return rewritten.nodes.map((n) => n.id);
      },

      undo: () => {
        const snap = history.undo();
        if (!snap) return;
        set((s) => {
          s.nodes = snap.nodes;
          s.edges = snap.edges;
        });
      },
      redo: () => {
        const snap = history.redo();
        if (!snap) return;
        set((s) => {
          s.nodes = snap.nodes;
          s.edges = snap.edges;
        });
      },
      canUndo: () => history.canUndo(),
      canRedo: () => history.canRedo(),
    })),
  );
};

export type FlowStore = ReturnType<typeof createFlowStore>;
