import { useFlow } from "../render/context";

export type Selection = {
  nodeIds: string[];
  edgeIds: string[];
};

export function useSelection(): Selection {
  return useFlow((s) => ({
    nodeIds: s.nodes.filter((n) => n.selected).map((n) => n.id),
    edgeIds: s.edges.filter((e) => e.selected).map((e) => e.id),
  }));
}
