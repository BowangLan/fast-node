import {
  FastNode,
  defineNode,
  type FlowEdge,
  type FlowNode,
  type NodeRenderProps,
  type Port,
} from "../../lib";

/**
 * Demonstrates two newly-shipped P0s:
 * - Drag from a node's right (out) port to another node's left (in) port to
 *   create an edge. Mismatched typed ports (number vs. string) reject;
 *   matching types and untyped→untyped accept.
 * - Click an edge to select it, shift-click to extend, Backspace/Delete
 *   removes selected edges. Marquee drag (on empty canvas) selects edges
 *   that intersect the box.
 */

type TypedNodeData = { label: string; kind: "number" | "string" | "any" };

function TypedNodeRenderer({ node }: NodeRenderProps<TypedNodeData>) {
  const { label, kind } = node.data;
  return (
    <div className={`typed-node typed-node--${kind}`}>
      <strong>{label}</strong>
      <small>{kind === "any" ? "untyped" : `${kind}`}</small>
    </div>
  );
}

const TypedNode = defineNode<TypedNodeData>({
  kind: "typed",
  render: TypedNodeRenderer,
  ports: (data) => {
    const t = data.kind === "any" ? undefined : data.kind;
    const ports: Port[] = [
      { id: "in", side: "left", direction: "in", type: t },
      { id: "out", side: "right", direction: "out", type: t },
    ];
    return ports;
  },
});

const initialNodes: FlowNode<TypedNodeData>[] = [
  {
    id: "n1",
    kind: "typed",
    position: { x: 60, y: 80 },
    data: { label: "Source A", kind: "number" },
  },
  {
    id: "n2",
    kind: "typed",
    position: { x: 320, y: 80 },
    data: { label: "Adder", kind: "number" },
  },
  {
    id: "n3",
    kind: "typed",
    position: { x: 60, y: 240 },
    data: { label: "Source B", kind: "string" },
  },
  {
    id: "n4",
    kind: "typed",
    position: { x: 320, y: 240 },
    data: { label: "Concat", kind: "string" },
  },
  { id: "n5", kind: "typed", position: { x: 580, y: 160 }, data: { label: "Sink", kind: "any" } },
];

const initialEdges: FlowEdge[] = [{ id: "e0", source: "n1", target: "n2" }];

const styles = `
.connect-demo-shell {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}
.connect-demo-hint {
  flex: 0 0 auto;
  padding: 10px 14px;
  background: #14171c;
  color: #cfd4dc;
  border-bottom: 1px solid #2a2f38;
  font: 12px/1.4 ui-sans-serif, system-ui, sans-serif;
}
.connect-demo-hint strong {
  color: #e6e8ec;
}
.connect-demo-hint code {
  background: #1f242c;
  border: 1px solid #2a2f38;
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 11.5px;
  color: #e6e8ec;
}
.connect-demo-editor {
  flex: 1;
  position: relative;
  min-height: 0;
}
.typed-node {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 140px;
  padding: 2px 0;
}
.typed-node small {
  color: var(--fn-fg-muted);
  font-size: 11px;
}
.typed-node--number {
  border-left: 3px solid #4d9cff;
  padding-left: 8px;
}
.typed-node--string {
  border-left: 3px solid #f5b400;
  padding-left: 8px;
}
.typed-node--any {
  border-left: 3px solid #9aa3b2;
  padding-left: 8px;
}
`;

export default function ConnectAndDelete() {
  return (
    <div className="connect-demo-shell">
      <style>{styles}</style>
      <div className="connect-demo-hint">
        <strong>Drag-to-connect:</strong> grab the right (out) port of a node and drop it on another
        node's left (in) port. Type-coloured nodes only connect to matching types — try wiring{" "}
        <code>number → string</code> (it rejects). <strong>Edge selection + delete:</strong> click
        an edge to select it, shift-click to extend; press <code>⌫</code> or <code>Delete</code>.
        Marquee on empty canvas selects intersecting edges too.
      </div>
      <div className="connect-demo-editor">
        <FastNode
          initialNodes={initialNodes}
          initialEdges={initialEdges}
          nodeKinds={{ typed: TypedNode }}
        />
      </div>
    </div>
  );
}
