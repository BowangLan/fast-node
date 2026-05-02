import { useFlowStore } from "../render/context";
import type { ClipboardPayload } from "../core/clipboard";
import type { CenterTarget, FitViewOpts, ZoomOpts } from "../core/store";
import type { Connection, FlowEdge, FlowNode, Rect, Viewport, XY } from "../core/types";

export type EditorApi = {
  addNode: (node: FlowNode) => void;
  removeNodes: (ids: string[]) => void;
  addEdge: (edge: FlowEdge) => void;
  removeEdges: (ids: string[]) => void;
  connect: (c: Connection) => void;
  selectNodes: (ids: string[], additive?: boolean) => void;
  selectEdges: (ids: string[], additive?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  /** Copy the current selection to the system clipboard (with in-memory
   *  fallback). Resolves to the captured payload, or null if nothing is
   *  selected. */
  copy: () => Promise<ClipboardPayload | null>;
  /** Paste the most recent clipboard payload, rewriting ids and selecting
   *  the new nodes. Resolves to the new node ids. */
  paste: (opts?: { offset?: XY }) => Promise<string[]>;
  /** Duplicate the current selection (offset by ~24px) in a single history
   *  entry. Resolves to the new node ids. */
  duplicate: (opts?: { offset?: XY }) => Promise<string[]>;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setViewport: (v: Viewport) => void;
  panTo: (target: XY) => void;
  /** Frame all nodes (or a subset by id) inside the viewport with optional
   *  padding. No-op when nothing is fittable or the container has not laid
   *  out yet. */
  fitView: (opts?: FitViewOpts) => void;
  /** Frame a world-space rect inside the viewport. */
  zoomTo: (rect: Rect, opts?: ZoomOpts) => void;
  /** Center on a node id or world-space point at the current zoom level. */
  center: (target: CenterTarget, opts?: ZoomOpts) => void;
  /** Step zoom up/down around the container center. */
  zoomIn: (opts?: ZoomOpts) => void;
  zoomOut: (opts?: ZoomOpts) => void;
  /** Reset the viewport to identity (`{ x: 0, y: 0, zoom: 1 }`). */
  resetView: (opts?: ZoomOpts) => void;
};

export function useEditor(): EditorApi {
  const store = useFlowStore();
  return {
    addNode: (node) => store.getState().addNode(node),
    removeNodes: (ids) => store.getState().removeNodes(ids),
    addEdge: (edge) => store.getState().addEdge(edge),
    removeEdges: (ids) => store.getState().removeEdges(ids),
    connect: (c) => store.getState().connect(c),
    selectNodes: (ids, additive) => store.getState().selectNodes(ids, additive),
    selectEdges: (ids, additive) => store.getState().selectEdges(ids, additive),
    selectAll: () => store.getState().selectAll(),
    clearSelection: () => store.getState().clearSelection(),
    copy: () => store.getState().copy(),
    paste: (opts) => store.getState().paste(opts),
    duplicate: (opts) => store.getState().duplicate(opts),
    undo: () => store.getState().undo(),
    redo: () => store.getState().redo(),
    canUndo: () => store.getState().canUndo(),
    canRedo: () => store.getState().canRedo(),
    setViewport: (v) => store.getState().setViewport(v),
    panTo: (target) => {
      const { viewport } = store.getState();
      store.getState().setViewport({ ...viewport, x: -target.x, y: -target.y });
    },
    fitView: (opts) => store.getState().fitView(opts),
    zoomTo: (rect, opts) => store.getState().zoomTo(rect, opts),
    center: (target, opts) => store.getState().center(target, opts),
    zoomIn: (opts) => store.getState().zoomIn(opts),
    zoomOut: (opts) => store.getState().zoomOut(opts),
    resetView: (opts) => store.getState().resetView(opts),
  };
}
