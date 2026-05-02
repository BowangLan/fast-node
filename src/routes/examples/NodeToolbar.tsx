import {
  FastNode,
  defineNode,
  useEditor,
  type FlowEdge,
  type FlowNode,
  type NodeRenderProps,
} from "../../lib";

/**
 * Demonstrates the floating `<NodeToolbar/>` (P1).
 *
 * Try:
 * - Click any node → the toolbar appears above it with Duplicate / Delete.
 * - Shift-click to grow the selection → the toolbar follows the bounding
 *   box of the multi-selection.
 * - Click a "swatch" sticky → its kind defines `renderToolbar`, so the
 *   toolbar swaps to a custom palette of color buttons.
 * - Shift-click a swatch + a default node together → the selection is
 *   mixed-kind so the default Duplicate/Delete actions render instead.
 * - Drag a node or marquee-select → the toolbar hides while interactions
 *   are in progress, then re-anchors when the gesture ends.
 *
 * The toolbar is wired via `<FastNode nodeToolbar />` (the default — pass
 * `false` to opt out). Advanced consumers can mount `<NodeToolbar />` as a
 * child for custom placement or fully replace contents via children.
 */

type SwatchData = {
  text?: string;
  color?: string;
};

const SWATCH_COLORS = [
  { id: "yellow", value: "#f5d76e" },
  { id: "pink", value: "#f7a4c7" },
  { id: "green", value: "#a4e0a8" },
  { id: "blue", value: "#9bc8f7" },
];

function SwatchRenderer({ node }: NodeRenderProps<SwatchData>) {
  const editor = useEditor();
  const data = node.data ?? {};
  return (
    <div className="swatch-node" style={{ background: data.color ?? SWATCH_COLORS[0].value }}>
      <textarea
        className="swatch-node__text"
        value={data.text ?? ""}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => {
          // No `updateNode` API in v0; replace-in-place to persist the edit.
          const next = e.target.value;
          editor.removeNodes([node.id]);
          editor.addNode({
            ...node,
            data: { ...data, text: next },
          });
        }}
        placeholder="Sticky note…"
      />
    </div>
  );
}

const SwatchNode = defineNode<SwatchData>({
  kind: "swatch",
  render: SwatchRenderer,
  // Per-kind toolbar override: same shell as the default toolbar (so the
  // chrome stays consistent), but the contents are color swatches that
  // mutate every selected swatch in one batch.
  renderToolbar: ({ nodes, editor }) => {
    return (
      <>
        {SWATCH_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            className="fn-node-toolbar__btn swatch-toolbar__color"
            title={`Set color: ${c.id}`}
            aria-label={`Set color: ${c.id}`}
            style={{ background: c.value }}
            onClick={() => {
              // No `updateNode` API in v0; replace-in-place to preserve ids.
              for (const n of nodes) {
                editor.removeNodes([n.id]);
                editor.addNode({
                  ...n,
                  data: { ...(n.data as SwatchData), color: c.value },
                });
              }
            }}
          />
        ))}
        <span className="fn-node-toolbar__divider" aria-hidden="true" />
        <button
          type="button"
          className="fn-node-toolbar__btn fn-node-toolbar__btn--danger"
          title="Delete"
          aria-label="Delete"
          onClick={() => editor.removeNodes(nodes.map((n) => n.id))}
        >
          ×
        </button>
      </>
    );
  },
});

const initialNodes: FlowNode[] = [
  {
    id: "a",
    kind: "default",
    position: { x: 80, y: 100 },
    data: { label: "Default node", description: "Toolbar shows Duplicate / Delete" },
  },
  {
    id: "b",
    kind: "default",
    position: { x: 360, y: 100 },
    data: { label: "Another default" },
  },
  {
    id: "s1",
    kind: "swatch",
    position: { x: 100, y: 280 },
    data: { text: "Pick a color →", color: SWATCH_COLORS[0].value },
  },
  {
    id: "s2",
    kind: "swatch",
    position: { x: 320, y: 280 },
    data: { text: "Multi-select swatches\nto re-color in batch.", color: SWATCH_COLORS[2].value },
  },
];

const initialEdges: FlowEdge[] = [{ id: "e1", source: "a", target: "b" }];

const styles = `
.nt-shell { position: relative; width: 100%; height: 100%; }
.nt-shell > .fn-root { position: absolute; inset: 0; }
.nt-help {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  padding: 10px 14px;
  background: rgba(20, 23, 28, 0.92);
  color: #e6e8ec;
  border: 1px solid #2a2f38;
  border-radius: 8px;
  font: 12px/1.5 ui-sans-serif, system-ui, sans-serif;
  pointer-events: none;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
  max-width: 720px;
}
.nt-help b { color: #4d9cff; }
.nt-help code {
  background: #1f242c;
  border: 1px solid #2a2f38;
  border-radius: 4px;
  padding: 1px 5px;
}

.swatch-node {
  border-radius: 6px;
  padding: 8px;
  width: 180px;
  height: 120px;
  box-shadow: 2px 2px 6px rgba(0, 0, 0, 0.18);
  color: #2a2410;
}
.swatch-node__text {
  width: 100%;
  height: 100%;
  background: transparent;
  border: none;
  resize: none;
  outline: none;
  color: inherit;
  font: inherit;
  font-size: 13px;
}
.fn-node--swatch {
  background: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.swatch-toolbar__color {
  width: 22px !important;
  height: 22px !important;
  border-radius: 50% !important;
  border: 1px solid rgba(0, 0, 0, 0.2) !important;
  padding: 0;
}
.swatch-toolbar__color:hover {
  transform: scale(1.08);
}
`;

export default function NodeToolbarExample() {
  return (
    <div className="nt-shell">
      <style>{styles}</style>
      <FastNode
        initialNodes={initialNodes}
        initialEdges={initialEdges}
        nodeKinds={{ swatch: SwatchNode }}
        panel
      />
      <div className="nt-help">
        <b>Try:</b> select a default node and use <code>Duplicate</code> / <code>Delete</code>.
        Select a swatch sticky to see its <code>renderToolbar</code> override (color palette).
        Shift-click a swatch + a default node together → mixed-kind selection falls back to the
        default toolbar.
      </div>
    </div>
  );
}
