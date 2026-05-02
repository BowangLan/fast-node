import type { FlowEdge } from "../core/types";
import { useFlow } from "../render/context";

export function useEdges(): FlowEdge[] {
  return useFlow((s) => s.edges);
}
