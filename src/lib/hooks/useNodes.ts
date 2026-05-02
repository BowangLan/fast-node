import type { FlowNode } from "../core/types";
import { useFlow } from "../render/context";

export function useNodes(): FlowNode[] {
  return useFlow((s) => s.nodes);
}
