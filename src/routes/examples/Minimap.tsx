import { useMemo } from "react";
import { FastNode, Minimap, type FlowEdge, type FlowNode } from "../../lib";

/**
 * Minimap demo — 50 nodes laid out in a 10×5 grid, plus a few outliers so
 * the minimap has interesting bounds. The minimap is mounted as a child so
 * we can show off custom positioning (top-right, larger size). Try:
 *
 * - Click anywhere on the minimap → main viewport recenters there.
 * - Drag the highlighted viewport rect → main viewport pans continuously.
 * - Scroll-zoom on the canvas — the minimap's viewport rect shrinks/grows.
 */

const COLS = 10;
const ROWS = 5;
const STEP_X = 220;
const STEP_Y = 120;

function buildGraph(): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const id = `n-${r}-${c}`;
      nodes.push({
        id,
        kind: "default",
        position: { x: c * STEP_X - (COLS * STEP_X) / 2, y: r * STEP_Y - (ROWS * STEP_Y) / 2 },
        data: { label: `Node ${r}·${c}`, description: `row ${r}, col ${c}` },
      });
      // chain horizontally so the minimap shows a graph, not just a grid
      if (c > 0) {
        edges.push({
          id: `e-${r}-${c - 1}-${c}`,
          source: `n-${r}-${c - 1}`,
          target: id,
        });
      }
    }
  }
  // Couple of outliers to widen the bounding box visibly on the minimap.
  nodes.push({
    id: "outlier-a",
    kind: "sticky",
    position: { x: -1800, y: -700 },
    data: { text: "Drag the highlighted rect on the minimap to pan, or click elsewhere on it." },
  });
  nodes.push({
    id: "outlier-b",
    kind: "sticky",
    position: { x: 1700, y: 600 },
    data: { text: "Far-away note → makes the minimap bounds interesting." },
  });
  return { nodes, edges };
}

const styles = `
.mm-shell { position: relative; width: 100%; height: 100%; }
.mm-shell > .fn-root { position: absolute; inset: 0; }

.mm-hint {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 8px 12px;
  background: var(--fn-node-bg);
  border: 1px solid var(--fn-node-border);
  border-radius: 8px;
  box-shadow: var(--fn-node-shadow);
  pointer-events: auto;
  font: 12px/1.4 ui-sans-serif, system-ui, sans-serif;
  color: var(--fn-fg);
  z-index: 3;
  max-width: 280px;
}
.mm-hint b { color: var(--fn-fg); }
.mm-hint p { margin: 0; color: var(--fn-fg-muted); }
`;

export default function MinimapExample() {
  const { nodes, edges } = useMemo(buildGraph, []);
  return (
    <div className="mm-shell">
      <style>{styles}</style>
      <FastNode initialNodes={nodes} initialEdges={edges} controls panel>
        <div className="mm-hint">
          <b>Minimap</b>
          <p>
            Bottom-right preview reflects all nodes. Click → recenter; drag the highlighted rect →
            pan continuously.
          </p>
        </div>
        <Minimap position="bottom-right" width={240} height={170} />
      </FastNode>
    </div>
  );
}
