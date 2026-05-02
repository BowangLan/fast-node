import { useEffect, useRef } from "react";
import type { FlowNode } from "../core/types";
import { useNodeRegistry } from "../nodes/registry";
import { useFlow, useFlowStore } from "./context";

export function NodeLayer() {
  const nodes = useFlow((s) => s.nodes);

  return (
    <div className="fn-nodes">
      {nodes.map((n) => (
        <NodeView key={n.id} node={n} />
      ))}
    </div>
  );
}

function NodeView({ node }: { node: FlowNode }) {
  const store = useFlowStore();
  const ref = useRef<HTMLDivElement>(null);
  const registry = useNodeRegistry();
  const def = registry[node.kind] ?? registry.default;

  // measure the node and write back into the store
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      store.getState().setNodeSize(node.id, { width: w, height: h });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [node.id, store]);

  if (!def) return null;
  const Render = def.render;

  return (
    <div
      ref={ref}
      data-fn-node={node.id}
      className={`fn-node fn-node--${node.kind}${node.selected ? " is-selected" : ""}`}
      style={{
        transform: `translate3d(${node.position.x}px, ${node.position.y}px, 0)`,
      }}
    >
      <Render node={node} selected={!!node.selected} />
    </div>
  );
}
