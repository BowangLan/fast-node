import { createContext, useContext } from "react";
import type { NodeDefinition } from "../core/types";
import { DefaultNode } from "./DefaultNode";
import { StickyNode } from "./StickyNode";

// component renderers are contravariant on props.data; relax to any here so
// users can register typed NodeDefinition<TData> in the same map.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NodeRegistry = Record<string, NodeDefinition<any>>;

export const defaultRegistry: NodeRegistry = {
  default: { kind: "default", render: DefaultNode },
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
