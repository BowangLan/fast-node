import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { History, type Snapshot } from "./history";
import type { Connection, FlowEdge, FlowNode, Size, Viewport, XY } from "./types";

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

  // ---- pure setters ----
  setNodes: (nodes: FlowNode[]) => void;
  setEdges: (edges: FlowEdge[]) => void;
  setViewport: (vp: Viewport) => void;
  setInteraction: (mode: InteractionMode) => void;
  setNodeSize: (id: string, size: Size) => void;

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

function snapshot(s: FlowState): Snapshot {
  return {
    nodes: structuredClone(s.nodes),
    edges: structuredClone(s.edges),
  };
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
