import { useState } from "react";
import { FastNode, type FlowEdge, type FlowNode } from "../../lib";

const seedNodes: FlowNode[] = [
  {
    id: "a",
    kind: "default",
    position: { x: 80, y: 80 },
    data: { label: "Start" },
  },
  {
    id: "b",
    kind: "sticky",
    position: { x: 320, y: 160 },
    data: { text: "Drag me, edit me." },
  },
];

const seedEdges: FlowEdge[] = [];

function makeBox(nodes: FlowNode[]): FlowNode {
  const n = nodes.length;
  return {
    id: `n${n + 1}-${Date.now().toString(36)}`,
    kind: "default",
    position: { x: 240 + n * 30, y: 200 + n * 30 },
    data: { label: `Box ${n + 1}` },
  };
}

function makeNote(nodes: FlowNode[]): FlowNode {
  const n = nodes.length;
  return {
    id: `n${n + 1}-${Date.now().toString(36)}`,
    kind: "sticky",
    position: { x: 320 + n * 30, y: 280 + n * 30 },
    data: { text: "" },
  };
}

export default function PaletteAndToolbar() {
  const [nodes, setNodes] = useState<FlowNode[]>(seedNodes);
  const [edges, setEdges] = useState<FlowEdge[]>(seedEdges);
  // bumped only when we mutate from *outside* the editor (palette buttons),
  // forcing a remount so the new initialNodes/initialEdges seed the store.
  // Internal edits (drag, connect, sticky text) update `nodes`/`edges`
  // via onNodesChange/onEdgesChange but do not bump this counter.
  const [externalVersion, setExternalVersion] = useState(0);

  const addBox = () => {
    setNodes((prev) => [...prev, makeBox(prev)]);
    setExternalVersion((v) => v + 1);
  };

  const addNote = () => {
    setNodes((prev) => [...prev, makeNote(prev)]);
    setExternalVersion((v) => v + 1);
  };

  const reset = () => {
    setNodes(seedNodes);
    setEdges(seedEdges);
    setExternalVersion((v) => v + 1);
  };

  return (
    <div className="pal-shell">
      <style>{styles}</style>
      <header className="pal-toolbar">
        <span className="pal-toolbar__brand">fast-node</span>
        <span className="pal-toolbar__divider" />
        <span className="pal-toolbar__counters">
          <strong>{nodes.length}</strong> nodes
          <span className="pal-toolbar__sep">/</span>
          <strong>{edges.length}</strong> edges
        </span>
        <span className="pal-toolbar__spacer" />
        <span className="pal-toolbar__hint">
          palette + toolbar shell &middot; pragmatic version
        </span>
      </header>
      <div className="pal-body">
        <aside className="pal-palette">
          <div className="pal-palette__group-label">Add</div>
          <button type="button" className="pal-palette__btn" onClick={addBox}>
            + Box
          </button>
          <button type="button" className="pal-palette__btn" onClick={addNote}>
            + Note
          </button>
          <div className="pal-palette__spacer" />
          <button
            type="button"
            className="pal-palette__btn pal-palette__btn--ghost"
            onClick={reset}
          >
            Reset
          </button>
        </aside>
        <main className="pal-editor">
          <FastNode
            key={externalVersion}
            initialNodes={nodes}
            initialEdges={edges}
            onNodesChange={setNodes}
            onEdgesChange={setEdges}
          />
        </main>
      </div>
    </div>
  );
}

const styles = `
.pal-shell {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #0f1217;
  color: #e6e8ec;
  font: 13px/1.4 ui-sans-serif, system-ui, sans-serif;
}

.pal-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 14px;
  background: #14171c;
  border-bottom: 1px solid #2a2f38;
  flex: 0 0 auto;
}
.pal-toolbar__brand {
  font-weight: 700;
  letter-spacing: 0.2px;
  color: #e6e8ec;
}
.pal-toolbar__divider {
  width: 1px;
  height: 16px;
  background: #2a2f38;
}
.pal-toolbar__counters {
  color: #9aa3b2;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}
.pal-toolbar__counters strong {
  color: #e6e8ec;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.pal-toolbar__sep {
  color: #4a525e;
}
.pal-toolbar__spacer {
  flex: 1;
}
.pal-toolbar__hint {
  color: #9aa3b2;
  font-size: 12px;
}

.pal-body {
  flex: 1;
  display: flex;
  flex-direction: row;
  min-height: 0;
}

.pal-palette {
  flex: 0 0 168px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  background: #14171c;
  border-right: 1px solid #2a2f38;
  overflow: auto;
}
.pal-palette__group-label {
  text-transform: uppercase;
  letter-spacing: 0.6px;
  font-size: 10px;
  color: #6a7383;
  margin: 4px 2px 2px;
}
.pal-palette__btn {
  appearance: none;
  background: #1a1d24;
  color: #e6e8ec;
  border: 1px solid #2a2f38;
  border-radius: 6px;
  padding: 6px 10px;
  cursor: pointer;
  font: inherit;
  text-align: left;
  transition:
    background 80ms ease,
    border-color 80ms ease;
}
.pal-palette__btn:hover {
  background: #232730;
  border-color: #3a414d;
}
.pal-palette__btn:active {
  background: #1f232b;
}
.pal-palette__btn--ghost {
  background: transparent;
  color: #9aa3b2;
}
.pal-palette__btn--ghost:hover {
  color: #e6e8ec;
}
.pal-palette__spacer {
  flex: 1;
}

.pal-editor {
  flex: 1;
  position: relative;
  min-width: 0;
  min-height: 0;
}
.pal-editor > .fn-root {
  position: absolute;
  inset: 0;
}
`;
