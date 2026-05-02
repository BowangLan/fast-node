import type { NodeRenderProps } from "../core/types";

export type DefaultNodeData = {
  label?: string;
  description?: string;
};

export function DefaultNode({ node }: NodeRenderProps<DefaultNodeData>) {
  const data = node.data ?? {};
  return (
    <div className="fn-default-node">
      <div className="fn-default-node__title">{data.label ?? "Untitled"}</div>
      {data.description && <div className="fn-default-node__desc">{data.description}</div>}
    </div>
  );
}
