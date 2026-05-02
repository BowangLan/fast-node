import { memo, useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import type { Port } from "../core/types";
import { getNodePorts, useNodeRegistry, type NodeRegistry } from "../nodes/registry";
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
  const interaction = useFlow((s) => s.interaction);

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
  const ports = getNodePorts(node, registry);

  // determine which target ports are valid drops while connecting
  let validTargetIds: Set<string> | null = null;
  let isConnectingFromThis = false;
  if (interaction.type === "connecting") {
    isConnectingFromThis = interaction.source === id;
    if (!isConnectingFromThis) {
      validTargetIds = new Set();
      const sourceType = interaction.sourceType;
      for (const p of ports) {
        if (p.direction !== "in") continue;
        if (sourceType && p.type && sourceType !== p.type) continue;
        if (sourceType && !p.type) continue;
        if (!sourceType && p.type) continue;
        validTargetIds.add(p.id);
      }
    }
  }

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
      {ports.map((p) => (
        <PortHandle
          key={p.id}
          nodeId={node.id}
          port={p}
          isConnecting={interaction.type === "connecting"}
          isSource={
            isConnectingFromThis &&
            interaction.type === "connecting" &&
            interaction.sourcePort === p.id
          }
          isValidTarget={!!validTargetIds && validTargetIds.has(p.id)}
        />
      ))}
    </div>
  );
});

function PortHandle({
  nodeId,
  port,
  isConnecting,
  isSource,
  isValidTarget,
}: {
  nodeId: string;
  port: Port;
  isConnecting: boolean;
  isSource: boolean;
  isValidTarget: boolean;
}) {
  const offset = port.offset ?? 0.5;
  const style: React.CSSProperties = {};
  switch (port.side) {
    case "left":
      style.left = 0;
      style.top = `${offset * 100}%`;
      style.transform = "translate(-50%, -50%)";
      break;
    case "right":
      style.right = 0;
      style.top = `${offset * 100}%`;
      style.transform = "translate(50%, -50%)";
      break;
    case "top":
      style.left = `${offset * 100}%`;
      style.top = 0;
      style.transform = "translate(-50%, -50%)";
      break;
    case "bottom":
      style.left = `${offset * 100}%`;
      style.bottom = 0;
      style.transform = "translate(-50%, 50%)";
      break;
  }

  const cls = [
    "fn-port",
    `fn-port--${port.direction}`,
    `fn-port--side-${port.side}`,
    isConnecting ? "is-connecting" : "",
    isSource ? "is-source" : "",
    isValidTarget ? "is-valid-target" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={cls}
      style={style}
      data-fn-port-node={nodeId}
      data-fn-port-id={port.id}
      data-fn-port-dir={port.direction}
      data-fn-port-type={port.type ?? ""}
      data-fn-port-side={port.side}
      title={port.label ?? port.id}
    />
  );
}

// re-export so pointer code can resolve ports without importing registry directly
export type { NodeRegistry };
