import { createContext, useContext } from "react";
import type { FlowNode, NodeDefinition, Port } from "../core/types";
import { DefaultNode } from "./DefaultNode";
import { StickyNode } from "./StickyNode";

// component renderers are contravariant on props.data; relax to any here so
// users can register typed NodeDefinition<TData> in the same map.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NodeRegistry = Record<string, NodeDefinition<any>>;

const DEFAULT_NODE_PORTS: Port[] = [
  { id: "in", side: "left", direction: "in" },
  { id: "out", side: "right", direction: "out" },
];

export const defaultRegistry: NodeRegistry = {
  default: { kind: "default", render: DefaultNode, ports: () => DEFAULT_NODE_PORTS },
  sticky: { kind: "sticky", render: StickyNode },
};

export const NodeRegistryContext = createContext<NodeRegistry>(defaultRegistry);

export function useNodeRegistry(): NodeRegistry {
  return useContext(NodeRegistryContext);
}

/** helper to create a typed node definition */
export function defineNode<TData = unknown>(def: NodeDefinition<TData>): NodeDefinition<TData> {
  return def;
}

/**
 * Resolve a node's ports by merging static `node.ports` with any ports the
 * registered kind supplies via `def.ports(data)`. Static ports win on id.
 */
export function getNodePorts(node: FlowNode, registry: NodeRegistry): Port[] {
  const def = registry[node.kind] ?? registry.default;
  const fromDef = def?.ports?.(node.data) ?? [];
  const fromNode = node.ports ?? [];
  if (!fromDef.length) return fromNode;
  if (!fromNode.length) return fromDef;
  const seen = new Set(fromNode.map((p) => p.id));
  return [...fromNode, ...fromDef.filter((p) => !seen.has(p.id))];
}
