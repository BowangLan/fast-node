import { useCallback, useEffect, useRef, useState } from "react";
import {
  FastNode,
  FastNodeSerializationError,
  deserialize,
  serialize,
  type FlowEdge,
  type FlowNode,
  type SerializedFlow,
} from "../../lib";

/**
 * Save / load helpers (Wave 8).
 *
 * Keeps the editor authoritative — we mirror its `onNodesChange` /
 * `onEdgesChange` into a ref, then `Save` calls `serialize()` on that
 * snapshot and writes it to localStorage. `Load` reads, runs `deserialize()`,
 * and remounts the editor with the restored slice as the new initial state
 * (the `<FastNode/>` `key` bumps to force a clean store).
 *
 * The envelope is versioned (`{ kind, version, nodes, edges, viewport }`)
 * so tomorrow's schema changes can ship a migrator without breaking saved
 * docs in the wild.
 */

const STORAGE_KEY = "fast-node:save-and-load:v1";

const initialNodes: FlowNode[] = [
  { id: "n1", kind: "default", position: { x: 80, y: 80 }, data: { label: "Source" } },
  {
    id: "n2",
    kind: "default",
    position: { x: 320, y: 80 },
    data: { label: "Transform" },
  },
  { id: "n3", kind: "default", position: { x: 560, y: 80 }, data: { label: "Sink" } },
  {
    id: "s1",
    kind: "sticky",
    position: { x: 240, y: 240 },
    data: { text: "Edit, then Save → reload the page → Load." },
  },
];

const initialEdges: FlowEdge[] = [
  { id: "e1", source: "n1", target: "n2" },
  { id: "e2", source: "n2", target: "n3" },
];

const styles = `
.save-load-shell { position: relative; width: 100%; height: 100%; }
.save-load-shell > .fn-root { position: absolute; inset: 0; }
.save-load-bar {
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
  background: rgba(20, 23, 28, 0.9);
  backdrop-filter: blur(6px);
  color: #cfd4dc;
  border: 1px solid #2a2f38;
  border-radius: 8px;
  font: 12px/1.3 ui-sans-serif, system-ui, sans-serif;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
  z-index: 10;
}
.save-load-bar button {
  background: #1f242c;
  color: #e6e8ec;
  border: 1px solid #2a2f38;
  border-radius: 6px;
  padding: 5px 10px;
  font: inherit;
  cursor: pointer;
}
.save-load-bar button:hover:not(:disabled) { background: #262c35; }
.save-load-bar button:disabled { opacity: 0.45; cursor: not-allowed; }
.save-load-bar__sep { width: 1px; height: 16px; background: #2a2f38; }
.save-load-bar__status {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  font-variant-numeric: tabular-nums;
}
.save-load-bar__status[data-tone="error"] { background: rgba(255, 100, 100, 0.18); color: #ffd0d0; }
.save-load-bar__status[data-tone="ok"] { background: rgba(80, 200, 120, 0.18); color: #c8f5d6; }
`;

type Status = { tone: "idle" | "ok" | "error"; text: string };

export default function SaveAndLoad() {
  const [seed, setSeed] = useState<{ nodes: FlowNode[]; edges: FlowEdge[] }>({
    nodes: initialNodes,
    edges: initialEdges,
  });
  // bump on Load to force the editor to remount with the loaded data.
  const [key, setKey] = useState<number>(0);
  const [status, setStatus] = useState<Status>({ tone: "idle", text: "no changes saved yet" });
  const [hasSaved, setHasSaved] = useState<boolean>(() => {
    try {
      return typeof localStorage !== "undefined" && !!localStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  });

  // mirror live editor state for the Save button
  const liveRef = useRef<{ nodes: FlowNode[]; edges: FlowEdge[] }>(seed);

  useEffect(() => {
    liveRef.current = seed;
  }, [seed]);

  const handleSave = useCallback(() => {
    try {
      const envelope = serialize({
        nodes: liveRef.current.nodes,
        edges: liveRef.current.edges,
        viewport: { x: 0, y: 0, zoom: 1 },
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
      setHasSaved(true);
      setStatus({
        tone: "ok",
        text: `saved ${envelope.nodes.length} nodes / ${envelope.edges.length} edges (v${envelope.version})`,
      });
    } catch (err) {
      setStatus({ tone: "error", text: `save failed: ${(err as Error).message}` });
    }
  }, []);

  const handleLoad = useCallback(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setStatus({ tone: "error", text: "nothing in storage yet — Save first" });
        return;
      }
      const parsed = JSON.parse(raw) as SerializedFlow;
      const slice = deserialize(parsed);
      setSeed({ nodes: slice.nodes, edges: slice.edges });
      setKey((k) => k + 1);
      setStatus({
        tone: "ok",
        text: `loaded ${slice.nodes.length} nodes / ${slice.edges.length} edges`,
      });
    } catch (err) {
      const msg =
        err instanceof FastNodeSerializationError
          ? `bad envelope: ${err.message}`
          : `load failed: ${(err as Error).message}`;
      setStatus({ tone: "error", text: msg });
    }
  }, []);

  const handleClear = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setHasSaved(false);
      setStatus({ tone: "idle", text: "storage cleared" });
    } catch (err) {
      setStatus({ tone: "error", text: `clear failed: ${(err as Error).message}` });
    }
  }, []);

  return (
    <div className="save-load-shell">
      <style>{styles}</style>
      <div className="save-load-bar">
        <button type="button" onClick={handleSave}>
          Save to localStorage
        </button>
        <button type="button" onClick={handleLoad} disabled={!hasSaved}>
          Load from localStorage
        </button>
        <span className="save-load-bar__sep" />
        <button type="button" onClick={handleClear} disabled={!hasSaved}>
          Clear
        </button>
        <span className="save-load-bar__status" data-tone={status.tone} aria-live="polite">
          {status.text}
        </span>
      </div>
      <FastNode
        key={key}
        initialNodes={seed.nodes}
        initialEdges={seed.edges}
        onNodesChange={(nodes) => {
          liveRef.current = { ...liveRef.current, nodes };
        }}
        onEdgesChange={(edges) => {
          liveRef.current = { ...liveRef.current, edges };
        }}
      />
    </div>
  );
}
