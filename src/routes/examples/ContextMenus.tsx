import {
  FastNode,
  defaultEdgeMenu,
  defaultNodeMenu,
  defaultViewportMenu,
  type ContextMenuConfig,
  type FlowEdge,
  type FlowNode,
} from "../../lib";

/**
 * Demonstrates the right-click context menu surface (P1) on nodes, edges,
 * and the empty viewport background.
 *
 * Try:
 * - Right-click a node → Duplicate / Copy / Delete (selection-aware).
 * - Right-click an unselected node → it gets selected first, then the menu opens.
 * - Right-click an edge → Delete edge.
 * - Right-click empty canvas → Add node here / Paste / Fit view.
 * - Right-click inside the sticky's textarea → native browser menu (we step
 *   out so spell-check + native paste keep working).
 *
 * The bottom-right area shows an OVERRIDE: a custom node menu that keeps
 * the defaults and adds a "Log node id" entry on top.
 */

const initialNodes: FlowNode[] = [
  {
    id: "a",
    kind: "default",
    position: { x: 80, y: 80 },
    data: { label: "Right-click me" },
  },
  {
    id: "b",
    kind: "default",
    position: { x: 320, y: 80 },
    data: { label: "Or me" },
  },
  {
    id: "c",
    kind: "default",
    position: { x: 200, y: 240 },
    data: { label: "Override demo" },
  },
  {
    id: "note",
    kind: "sticky",
    position: { x: 520, y: 200 },
    data: { text: "Right-click in this textarea — native menu shows up." },
  },
];

const initialEdges: FlowEdge[] = [
  { id: "e1", source: "a", target: "b" },
  { id: "e2", source: "b", target: "c" },
];

const styles = `
.cm-shell { position: relative; width: 100%; height: 100%; }
.cm-shell > .fn-root { position: absolute; inset: 0; }
.cm-help {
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
}
.cm-help b { color: #4d9cff; }
.cm-help code {
  background: #1f242c;
  border: 1px solid #2a2f38;
  border-radius: 4px;
  padding: 1px 5px;
}
`;

export default function ContextMenusExample() {
  // Override config: node menu prepends a custom entry, edge menu adds a
  // "Reverse direction" placeholder, viewport menu keeps defaults +
  // "Add 5 nodes" demo.
  const contextMenu: ContextMenuConfig = {
    node: ({ node, selection, editor }) => [
      {
        label: `Log "${node.id}" → console`,
        onSelect: () => console.log("Right-clicked node:", node, "selection:", selection),
      },
      { separator: true },
      ...defaultNodeMenu(editor, selection.nodeIds),
    ],
    edge: ({ edge, selection, editor }) => [
      {
        label: `Edge ${edge.source} → ${edge.target}`,
        disabled: true,
      },
      { separator: true },
      ...defaultEdgeMenu(editor, selection.edgeIds),
    ],
    viewport: ({ editor, worldPoint, selection }) => {
      const defaults = defaultViewportMenu(editor, { default: { kind: "default" } }, worldPoint);
      return [
        ...defaults,
        { separator: true },
        {
          label: "Add 5 nodes here (override demo)",
          onSelect: () => {
            for (let i = 0; i < 5; i++) {
              editor.addNode({
                id: `n_${Date.now().toString(36)}_${i}`,
                kind: "default",
                position: { x: worldPoint.x + i * 30, y: worldPoint.y + i * 30 },
                data: { label: `Node ${i + 1}` },
              });
            }
          },
        },
        {
          label: `Selection: ${selection.nodeIds.length} nodes / ${selection.edgeIds.length} edges`,
          disabled: true,
        },
      ];
    },
  };

  return (
    <div className="cm-shell">
      <style>{styles}</style>
      <FastNode
        initialNodes={initialNodes}
        initialEdges={initialEdges}
        contextMenu={contextMenu}
        panel
      />
      <div className="cm-help">
        <b>Try:</b> right-click a node, an edge, or the empty canvas. Right-click inside the
        sticky's textarea to see the browser menu instead — context menus step out of editable
        elements. Override hooks let you prepend or replace items per target — see the source.
      </div>
    </div>
  );
}
