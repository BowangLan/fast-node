import { useFlowStore } from "../render/context";
import type { Connection, FlowEdge, FlowNode, Viewport, XY } from "../core/types";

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
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  setViewport: (v: Viewport) => void;
  panTo: (target: XY) => void;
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
    undo: () => store.getState().undo(),
    redo: () => store.getState().redo(),
    canUndo: () => store.getState().canUndo(),
    canRedo: () => store.getState().canRedo(),
    setViewport: (v) => store.getState().setViewport(v),
    panTo: (target) => {
      const { viewport } = store.getState();
      store.getState().setViewport({ ...viewport, x: -target.x, y: -target.y });
    },
  };
}
