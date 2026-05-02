import { useState } from "react";
import { FastNode, type FlowNode, type StickyNodeData } from "../../lib";

const initialNodes: FlowNode<StickyNodeData>[] = [
  {
    id: "s1",
    kind: "sticky",
    position: { x: 80, y: 80 },
    data: { text: "Project goals", color: "#ffe599" },
  },
  {
    id: "s2",
    kind: "sticky",
    position: { x: 320, y: 80 },
    data: { text: "Open questions", color: "#fbc4d4" },
  },
  {
    id: "s3",
    kind: "sticky",
    position: { x: 80, y: 280 },
    data: { text: "Decisions made", color: "#b6e3a3" },
  },
];

const STICKY_PALETTE = ["#ffe599", "#fbc4d4", "#b6e3a3"] as const;

export default function Whiteboard() {
  const [nodes, setNodes] = useState<FlowNode<StickyNodeData>[]>(initialNodes);

  const addNote = () => {
    setNodes((cur) => {
      const next: FlowNode<StickyNodeData> = {
        id: `s${cur.length + 1}-${Date.now()}`,
        kind: "sticky",
        position: {
          x: 200 + cur.length * 24,
          y: 200 + cur.length * 24,
        },
        data: {
          text: "",
          color: STICKY_PALETTE[cur.length % STICKY_PALETTE.length],
        },
      };
      return [...cur, next];
    });
  };

  const handleNodesChange = (next: FlowNode[]) => {
    setNodes(next as FlowNode<StickyNodeData>[]);
  };

  return (
    <>
      <style>{`
        .whiteboard-shell {
          position: relative;
          width: 100%;
          height: 100%;
          background: #f6f4ef;
          --fn-bg: transparent;
          --fn-bg-grid-dot: rgba(0, 0, 0, 0.08);
          --fn-fg: #333;
          --fn-selection-bg: rgba(0, 0, 0, 0.04);
          --fn-selection-border: rgba(0, 0, 0, 0.4);
        }
        .whiteboard-shell .fn-root {
          width: 100%;
          height: 100%;
        }
        .whiteboard-fab {
          position: absolute;
          top: 16px;
          right: 16px;
          z-index: 10;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          font: 500 13px/1 -apple-system, BlinkMacSystemFont, "Segoe UI",
            sans-serif;
          color: #2a2a2a;
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.12);
          border-radius: 999px;
          box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.06),
            0 4px 12px rgba(0, 0, 0, 0.08);
          cursor: pointer;
          transition:
            transform 120ms ease,
            box-shadow 120ms ease,
            background 120ms ease;
        }
        .whiteboard-fab:hover {
          background: #fafaf7;
          transform: translateY(-1px);
          box-shadow:
            0 2px 4px rgba(0, 0, 0, 0.06),
            0 8px 18px rgba(0, 0, 0, 0.1);
        }
        .whiteboard-fab:active {
          transform: translateY(0);
          box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.06),
            0 2px 6px rgba(0, 0, 0, 0.08);
        }
        .whiteboard-fab:focus-visible {
          outline: 2px solid #2a2a2a;
          outline-offset: 2px;
        }
      `}</style>
      <div className="whiteboard-shell">
        <FastNode
          key={nodes.length}
          theme="light"
          initialNodes={nodes}
          initialEdges={[]}
          onNodesChange={handleNodesChange}
        />
        <button
          type="button"
          className="whiteboard-fab"
          onClick={addNote}
          aria-label="Add sticky note"
        >
          + Note
        </button>
      </div>
    </>
  );
}
