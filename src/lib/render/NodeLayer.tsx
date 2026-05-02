import { memo, useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { useNodeRegistry } from "../nodes/registry";
import { useFlow, useFlowStore } from "./context";

export function NodeLayer() {
  const ids = useFlow(useShallow((s) => s.nodes.map((n) => n.id)));

  return (
    <div className="fn-nodes">
      {ids.map((id) => (
        <NodeView key={id} id={id} />
      ))}
    </div>
  );
}

const NodeView = memo(function NodeView({ id }: { id: string }) {
  const store = useFlowStore();
  const ref = useRef<HTMLDivElement>(null);
  const registry = useNodeRegistry();
  // immer preserves refs for untouched nodes, so this only re-renders when this node changes
  const node = useFlow((s) => s.nodes.find((n) => n.id === id));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      store.getState().setNodeSize(id, { width: w, height: h });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [id, store]);

  if (!node) return null;
  const def = registry[node.kind] ?? registry.default;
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
});
