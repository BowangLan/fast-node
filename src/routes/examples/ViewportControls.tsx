import { useCallback } from "react";
import { FastNode, Panel, useEditor, useSelection, type FlowEdge, type FlowNode } from "../../lib";

/**
 * Demonstrates the programmatic viewport API + the new <Controls /> and
 * <Panel /> chrome components.
 *
 * Try:
 * - Top-left panel: undo/redo light up after edits, zoom %, selection summary.
 * - Bottom-right floating controls: zoom in/out/fit/reset.
 * - "Frame selection" only fits the selected nodes.
 * - "Center on Sink" centers the viewport on a specific node id.
 */

const initialNodes: FlowNode[] = [
  {
    id: "src",
    kind: "default",
    position: { x: -200, y: -120 },
    data: { label: "Source" },
  },
  {
    id: "tx",
    kind: "default",
    position: { x: 60, y: -40 },
    data: { label: "Transform" },
    selected: true,
  },
  {
    id: "sink",
    kind: "default",
    position: { x: 320, y: 40 },
    data: { label: "Sink" },
  },
  {
    id: "note",
    kind: "sticky",
    position: { x: -80, y: 140 },
    data: { text: "Press the chrome buttons or use the actions panel below." },
  },
];

const initialEdges: FlowEdge[] = [
  { id: "e1", source: "src", target: "tx" },
  { id: "e2", source: "tx", target: "sink" },
];

const styles = `
.vp-shell { position: relative; width: 100%; height: 100%; }
.vp-shell > .fn-root { position: absolute; inset: 0; }

.vp-actions {
  position: absolute;
  bottom: 12px;
  left: 12px;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px;
  background: var(--fn-node-bg);
  border: 1px solid var(--fn-node-border);
  border-radius: 8px;
  box-shadow: var(--fn-node-shadow);
  pointer-events: auto;
  font: 12px/1.3 ui-sans-serif, system-ui, sans-serif;
  color: var(--fn-fg);
  z-index: 3;
}
.vp-actions button {
  background: transparent;
  color: inherit;
  border: 1px solid var(--fn-node-border);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
  font: inherit;
}
.vp-actions button:hover { background: color-mix(in srgb, var(--fn-fg) 10%, transparent); }
`;

export default function ViewportControlsExample() {
  return (
    <div className="vp-shell">
      <style>{styles}</style>
      <FastNode initialNodes={initialNodes} initialEdges={initialEdges} panel controls>
        <ExtraActions />
      </FastNode>
    </div>
  );
}

function ExtraActions() {
  const editor = useEditor();
  const selection = useSelection();

  const fitSelection = useCallback(() => {
    // When nothing is selected, gracefully fall back to fitting everything.
    editor.fitView({
      nodes: selection.nodeIds.length ? selection.nodeIds : undefined,
      animate: true,
    });
  }, [editor, selection.nodeIds]);

  return (
    <>
      {/* The default `<Panel />` is rendered above via `panel` prop, and
          `<Controls />` via `controls`. We also render a custom action
          strip and a custom-positioned `<Panel />` to show both modes. */}
      <Panel position="top-right" animate>
        <button
          type="button"
          className="fn-panel__btn"
          title="Center on Sink"
          aria-label="Center on Sink"
          onClick={() => editor.center("sink", { animate: true })}
        >
          ⟶
        </button>
      </Panel>

      <div className="vp-actions">
        <button type="button" onClick={() => editor.fitView({ animate: true })}>
          Fit all
        </button>
        <button type="button" onClick={fitSelection}>
          Frame selection
        </button>
        <button
          type="button"
          onClick={() =>
            editor.zoomTo({ x: -240, y: -160, width: 640, height: 360 }, { animate: true })
          }
        >
          Zoom to region
        </button>
        <button type="button" onClick={() => editor.center("src", { animate: true })}>
          Center on Source
        </button>
        <button type="button" onClick={() => editor.center("sink", { animate: true })}>
          Center on Sink
        </button>
        <button type="button" onClick={() => editor.resetView({ animate: true })}>
          Reset
        </button>
      </div>
    </>
  );
}
