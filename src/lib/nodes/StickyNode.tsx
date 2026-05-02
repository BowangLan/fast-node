import { useFlowStore } from "../render/context";
import type { NodeRenderProps } from "../core/types";

export type StickyNodeData = {
  text?: string;
  color?: string;
};

export function StickyNode({ node }: NodeRenderProps<StickyNodeData>) {
  const store = useFlowStore();
  const data = node.data ?? {};
  return (
    <div className="fn-sticky-node" style={data.color ? { background: data.color } : undefined}>
      <textarea
        className="fn-sticky-node__text"
        value={data.text ?? ""}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => {
          const next = e.target.value;
          // direct mutation — sticky text edits skip history (matches figma:
          // text-input edits are coalesced/atomic, not per-keystroke)
          store.setState((s) => {
            const n = s.nodes.find((n) => n.id === node.id);
            if (n) (n.data as StickyNodeData).text = next;
          });
        }}
        placeholder="Note…"
      />
    </div>
  );
}
