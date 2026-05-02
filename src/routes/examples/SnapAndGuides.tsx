import { useState } from "react";
import { FastNode, type FlowEdge, type FlowNode, type GridSize } from "../../lib";

/**
 * Demonstrates the P1 snap-to-grid + Figma-style alignment guides:
 *
 * - Toggle the grid step (off / 10 / 20 / 40) — when enabled, a faint
 *   SVG-pattern grid shows on the viewport and node positions snap during
 *   drag. The grid moves with pan and scales with zoom.
 * - Toggle smart guides on/off. With them on, dragging a node detects
 *   alignment with neighbors' edges (left / right / top / bottom) or
 *   centers (mid-x / mid-y) within ~6 px screen tolerance. A blue guide
 *   line lights up while the drag is locked onto the alignment.
 * - Multi-select drag (shift-click two nodes, then drag) aligns by the
 *   group's bounding box.
 * - Smart guides take precedence over the grid: when a guide locks in on
 *   one axis, the grid still snaps the other axis.
 */

const initialNodes: FlowNode[] = [
  { id: "a", kind: "default", position: { x: -240, y: -120 }, data: { label: "Alpha" } },
  { id: "b", kind: "default", position: { x: 60, y: -120 }, data: { label: "Beta" } },
  { id: "c", kind: "default", position: { x: -240, y: 40 }, data: { label: "Gamma" } },
  { id: "d", kind: "default", position: { x: 60, y: 40 }, data: { label: "Delta" } },
  {
    id: "n",
    kind: "sticky",
    position: { x: -100, y: 200 },
    data: { text: "Drag me toward another node — guides will snap to its edges or center." },
  },
];

const initialEdges: FlowEdge[] = [
  { id: "e1", source: "a", target: "b" },
  { id: "e2", source: "c", target: "d" },
];

const styles = `
.snap-shell { position: relative; width: 100%; height: 100%; }
.snap-shell > .fn-root { position: absolute; inset: 0; }

.snap-controls {
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: center;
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
.snap-controls fieldset {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  margin: 0;
  border: none;
}
.snap-controls legend {
  display: contents;
  color: var(--fn-fg-muted);
  margin-right: 4px;
}
.snap-controls button {
  background: transparent;
  color: inherit;
  border: 1px solid var(--fn-node-border);
  border-radius: 6px;
  padding: 3px 8px;
  cursor: pointer;
  font: inherit;
}
.snap-controls button.is-active {
  background: var(--fn-selection-bg);
  border-color: var(--fn-selection-border);
}
.snap-controls label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
`;

const GRID_OPTIONS: { label: string; value: GridSize }[] = [
  { label: "Off", value: false },
  { label: "10", value: 10 },
  { label: "20", value: 20 },
  { label: "40", value: 40 },
];

export default function SnapAndGuidesExample() {
  const [gridSize, setGridSize] = useState<GridSize>(20);
  const [alignmentGuides, setAlignmentGuides] = useState(true);

  return (
    <div className="snap-shell">
      <style>{styles}</style>
      <FastNode
        initialNodes={initialNodes}
        initialEdges={initialEdges}
        gridSize={gridSize}
        alignmentGuides={alignmentGuides}
        nodeToolbar={false}
      >
        <div className="snap-controls">
          <fieldset>
            <legend>Grid</legend>
            {GRID_OPTIONS.map((opt) => {
              const active = JSON.stringify(opt.value) === JSON.stringify(gridSize);
              return (
                <button
                  key={String(opt.label)}
                  type="button"
                  className={active ? "is-active" : ""}
                  onClick={() => setGridSize(opt.value)}
                >
                  {opt.label}
                </button>
              );
            })}
          </fieldset>
          <label>
            <input
              type="checkbox"
              checked={alignmentGuides}
              onChange={(e) => setAlignmentGuides(e.target.checked)}
            />
            Smart guides
          </label>
        </div>
      </FastNode>
    </div>
  );
}
