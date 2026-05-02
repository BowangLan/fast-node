import { useCallback, useEffect, useRef, useState } from "react";
import { FastNode, type FlowEdge, type FlowNode } from "../../lib";

type DocId = "doc-a" | "doc-b";

type Doc = {
  id: DocId;
  title: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
};

const DOCS: Record<DocId, Doc> = {
  "doc-a": {
    id: "doc-a",
    title: "Doc A — pipeline",
    nodes: [
      {
        id: "a1",
        kind: "default",
        position: { x: 80, y: 80 },
        data: { label: "Source", description: "load.csv" },
      },
      {
        id: "a2",
        kind: "default",
        position: { x: 320, y: 80 },
        data: { label: "Transform", description: "normalize" },
      },
      {
        id: "a3",
        kind: "default",
        position: { x: 560, y: 80 },
        data: { label: "Sink", description: "write.parquet" },
      },
    ],
    edges: [
      { id: "a-e1", source: "a1", target: "a2" },
      { id: "a-e2", source: "a2", target: "a3" },
    ],
  },
  "doc-b": {
    id: "doc-b",
    title: "Doc B — fan-out",
    nodes: [
      {
        id: "b1",
        kind: "default",
        position: { x: 120, y: 160 },
        data: { label: "Ingest", description: "events" },
      },
      {
        id: "b2",
        kind: "default",
        position: { x: 380, y: 60 },
        data: { label: "Branch A", description: "fast path" },
      },
      {
        id: "b3",
        kind: "default",
        position: { x: 380, y: 260 },
        data: { label: "Branch B", description: "slow path" },
      },
      {
        id: "b4",
        kind: "sticky",
        position: { x: 620, y: 160 },
        data: { text: "remember to merge results downstream" },
      },
    ],
    edges: [
      { id: "b-e1", source: "b1", target: "b2" },
      { id: "b-e2", source: "b1", target: "b3" },
    ],
  },
};

// debounce save calls — keyed by the function reference, per the doc.
const debounceMap = new WeakMap<(...args: never[]) => unknown, number>();
function debouncedSave(
  fn: (doc: { nodes: FlowNode[]; edges: FlowEdge[] }) => unknown,
  doc: { nodes: FlowNode[]; edges: FlowEdge[] },
) {
  const prev = debounceMap.get(fn as (...args: never[]) => unknown);
  if (prev) clearTimeout(prev);
  debounceMap.set(
    fn as (...args: never[]) => unknown,
    window.setTimeout(() => fn(doc), 400),
  );
}

type SaveStatus = "idle" | "dirty" | "saving" | "saved";

const styles = `
.controlled-flow-root {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.controlled-flow-panel {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  background: var(--fn-bg, #1a1a1f);
  border-bottom: 1px solid var(--fn-grid, #2a2a32);
  color: var(--fn-fg, #e7e7ec);
  font: 13px/1.4 system-ui, sans-serif;
  flex: 0 0 auto;
}

.controlled-flow-panel__group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.controlled-flow-panel__title {
  font-weight: 600;
  margin-right: 4px;
  opacity: 0.85;
}

.controlled-flow-panel button {
  background: var(--fn-port-bg, #2c2c34);
  color: var(--fn-fg, #e7e7ec);
  border: 1px solid transparent;
  border-radius: 6px;
  padding: 6px 12px;
  font: inherit;
  cursor: pointer;
}

.controlled-flow-panel button[aria-pressed="true"] {
  border-color: #4c8dff;
}

.controlled-flow-panel button:hover {
  background: #3a3a44;
}

.controlled-flow-panel__status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  font-variant-numeric: tabular-nums;
}

.controlled-flow-panel__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #6b6b78;
}

.controlled-flow-panel__dot[data-status="dirty"] {
  background: #f5b400;
}
.controlled-flow-panel__dot[data-status="saving"] {
  background: #4c8dff;
  animation: controlled-flow-pulse 1s ease-in-out infinite;
}
.controlled-flow-panel__dot[data-status="saved"] {
  background: #4cd862;
}

.controlled-flow-panel__counts {
  margin-left: auto;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}

.controlled-flow-editor {
  flex: 1;
  min-height: 0;
  position: relative;
}

@keyframes controlled-flow-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}
`;

function formatRelative(ms: number | null, now: number): string {
  if (ms === null) return "never";
  const seconds = Math.max(0, Math.floor((now - ms) / 1000));
  if (seconds < 1) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export default function ControlledFlow() {
  const [docId, setDocId] = useState<DocId>("doc-a");
  const doc = DOCS[docId];

  // Live counts mirror the editor's current state via the change callbacks.
  const [nodeCount, setNodeCount] = useState<number>(doc.nodes.length);
  const [edgeCount, setEdgeCount] = useState<number>(doc.edges.length);

  // Most recent snapshot we've seen from the editor — what we'd save.
  const latestRef = useRef<{ nodes: FlowNode[]; edges: FlowEdge[] }>({
    nodes: doc.nodes,
    edges: doc.edges,
  });

  const [status, setStatus] = useState<SaveStatus>("idle");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const savingTimerRef = useRef<number | null>(null);

  // Reset bookkeeping whenever we switch docs (the editor itself remounts via key).
  useEffect(() => {
    latestRef.current = { nodes: doc.nodes, edges: doc.edges };
    setNodeCount(doc.nodes.length);
    setEdgeCount(doc.edges.length);
    setStatus("idle");
    setSavedAt(null);
    if (savingTimerRef.current !== null) {
      clearTimeout(savingTimerRef.current);
      savingTimerRef.current = null;
    }
  }, [doc]);

  // Tick once a second so "saved Ns ago" stays fresh.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Fake server-side persist. Flips status saving -> saved after a short delay.
  const saveDoc = useCallback((next: { nodes: FlowNode[]; edges: FlowEdge[] }) => {
    latestRef.current = next;
    setStatus("saving");
    if (savingTimerRef.current !== null) clearTimeout(savingTimerRef.current);
    savingTimerRef.current = window.setTimeout(() => {
      setStatus("saved");
      setSavedAt(Date.now());
      savingTimerRef.current = null;
    }, 350);
  }, []);

  const handleNodesChange = useCallback(
    (nodes: FlowNode[]) => {
      setNodeCount(nodes.length);
      setStatus("dirty");
      latestRef.current = { ...latestRef.current, nodes };
      debouncedSave(saveDoc, { nodes, edges: latestRef.current.edges });
    },
    [saveDoc],
  );

  const handleEdgesChange = useCallback(
    (edges: FlowEdge[]) => {
      setEdgeCount(edges.length);
      setStatus("dirty");
      latestRef.current = { ...latestRef.current, edges };
      debouncedSave(saveDoc, { nodes: latestRef.current.nodes, edges });
    },
    [saveDoc],
  );

  const statusLabel: string =
    status === "idle"
      ? savedAt === null
        ? "no changes"
        : `saved ${formatRelative(savedAt, now)}`
      : status === "dirty"
        ? "unsaved changes"
        : status === "saving"
          ? "saving…"
          : `saved ${formatRelative(savedAt, now)}`;

  return (
    <div className="controlled-flow-root">
      <style>{styles}</style>
      <div className="controlled-flow-panel">
        <span className="controlled-flow-panel__title">Doc:</span>
        <div className="controlled-flow-panel__group">
          <button type="button" aria-pressed={docId === "doc-a"} onClick={() => setDocId("doc-a")}>
            Load Doc A
          </button>
          <button type="button" aria-pressed={docId === "doc-b"} onClick={() => setDocId("doc-b")}>
            Load Doc B
          </button>
        </div>
        <span className="controlled-flow-panel__status" aria-live="polite">
          <span className="controlled-flow-panel__dot" data-status={status} />
          {statusLabel}
        </span>
        <span className="controlled-flow-panel__counts">
          {nodeCount} nodes · {edgeCount} edges · {doc.title}
        </span>
      </div>
      <div className="controlled-flow-editor">
        <FastNode
          key={docId}
          initialNodes={doc.nodes}
          initialEdges={doc.edges}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
        />
      </div>
    </div>
  );
}
