import { useEffect, useMemo, useRef } from "react";
import { createFlowStore } from "../core/store";
import type { FlowEdge, FlowNode, Viewport as ViewportState } from "../core/types";
import { NodeRegistryContext, defaultRegistry, type NodeRegistry } from "../nodes/registry";
import { EdgeLayer } from "./EdgeLayer";
import { NodeLayer } from "./NodeLayer";
import { SelectionBox } from "./SelectionBox";
import { StoreContext } from "./context";
import { Viewport, WorldLayer } from "./Viewport";

export type FastNodeProps = {
  initialNodes?: FlowNode[];
  initialEdges?: FlowEdge[];
  /** initial pan/zoom; e.g. frame content on first paint */
  initialViewport?: ViewportState;
  /** add custom node kinds — merged onto built-ins */
  nodeKinds?: NodeRegistry;
  className?: string;
  theme?: "light" | "dark";
  /** subscribe to changes */
  onNodesChange?: (nodes: FlowNode[]) => void;
  onEdgesChange?: (edges: FlowEdge[]) => void;
};

export function FastNode({
  initialNodes,
  initialEdges,
  initialViewport,
  nodeKinds,
  className,
  theme = "dark",
  onNodesChange,
  onEdgesChange,
}: FastNodeProps) {
  // store created once per mount (stable)
  const storeRef = useRef<ReturnType<typeof createFlowStore> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createFlowStore({
      nodes: initialNodes,
      edges: initialEdges,
      viewport: initialViewport,
    });
  }
  const store = storeRef.current;

  const registry = useMemo<NodeRegistry>(() => ({ ...defaultRegistry, ...nodeKinds }), [nodeKinds]);

  // change subscriptions
  useEffect(() => {
    if (!onNodesChange) return;
    return store.subscribe((s, prev) => {
      if (s.nodes !== prev.nodes) onNodesChange(s.nodes);
    });
  }, [store, onNodesChange]);

  useEffect(() => {
    if (!onEdgesChange) return;
    return store.subscribe((s, prev) => {
      if (s.edges !== prev.edges) onEdgesChange(s.edges);
    });
  }, [store, onEdgesChange]);

  return (
    <StoreContext.Provider value={store}>
      <NodeRegistryContext.Provider value={registry}>
        <div className={`fn-root fn-theme-${theme}${className ? ` ${className}` : ""}`}>
          <Viewport>
            <EdgeLayer />
            <WorldLayer>
              <NodeLayer />
            </WorldLayer>
          </Viewport>
          <SelectionBox />
        </div>
      </NodeRegistryContext.Provider>
    </StoreContext.Provider>
  );
}
