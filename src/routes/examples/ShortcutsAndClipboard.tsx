import { useEffect, useState } from "react";
import { FastNode, useEditor, useSelection, type FlowEdge, type FlowNode } from "../../lib";

/**
 * Demonstrates the keyboard shortcuts surface (P0) and copy/paste/duplicate
 * (P1) shipped together. `<FastNode hotkeys="default">` (the default) wires
 * the standard map: ⌘Z / ⌘⇧Z / ⌘Y / ⌘A / ⌘C / ⌘V / ⌘D / Backspace /
 * Delete / Esc. The toolbar mirrors the same actions through `useEditor`
 * to make the wiring observable.
 *
 * Try: select a few nodes, ⌘C, ⌘V, ⌘Z. Or ⌘D to duplicate in place. Focus
 * the sticky and type — shortcuts step out of the way while editing text.
 */

const initialNodes: FlowNode[] = [
  {
    id: "n1",
    kind: "default",
    position: { x: 80, y: 80 },
    data: { label: "Source" },
  },
  {
    id: "n2",
    kind: "default",
    position: { x: 320, y: 80 },
    data: { label: "Transform" },
    selected: true,
  },
  {
    id: "n3",
    kind: "default",
    position: { x: 560, y: 80 },
    data: { label: "Sink" },
  },
  {
    id: "s1",
    kind: "sticky",
    position: { x: 80, y: 240 },
    data: { text: "Click me, then type — shortcuts won't fire while editing." },
  },
];

const initialEdges: FlowEdge[] = [
  { id: "e1", source: "n1", target: "n2" },
  { id: "e2", source: "n2", target: "n3" },
];

const styles = `
.shortcut-shell { position: relative; width: 100%; height: 100%; }
.shortcut-shell > .fn-root { position: absolute; inset: 0; }
.shortcut-bar {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  background: rgba(20, 23, 28, 0.9);
  backdrop-filter: blur(6px);
  color: #cfd4dc;
  border: 1px solid #2a2f38;
  border-radius: 8px;
  font: 12px/1.3 ui-sans-serif, system-ui, sans-serif;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
}
.shortcut-bar button {
  background: #1f242c;
  color: #e6e8ec;
  border: 1px solid #2a2f38;
  border-radius: 6px;
  padding: 5px 10px;
  font: inherit;
  cursor: pointer;
}
.shortcut-bar button:hover:not(:disabled) { background: #262c35; }
.shortcut-bar button:disabled { opacity: 0.45; cursor: not-allowed; }
.shortcut-bar code {
  background: #1f242c;
  border: 1px solid #2a2f38;
  border-radius: 4px;
  padding: 1px 5px;
  color: #e6e8ec;
}
.shortcut-bar .spacer { flex: 1; }
.shortcut-bar .shortcut-tally { color: #9aa3b2; }
`;

export default function ShortcutsAndClipboard() {
  return (
    <div className="shortcut-shell">
      <style>{styles}</style>
      <FastNode initialNodes={initialNodes} initialEdges={initialEdges}>
        <Toolbar />
      </FastNode>
    </div>
  );
}

function Toolbar() {
  const editor = useEditor();
  const selection = useSelection();
  const selCount = selection.nodeIds.length + selection.edgeIds.length;
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Poll undo/redo availability — cheap, avoids subscribing internals
  useEffect(() => {
    const id = window.setInterval(() => {
      setCanUndo(editor.canUndo());
      setCanRedo(editor.canRedo());
    }, 120);
    return () => window.clearInterval(id);
  }, [editor]);

  return (
    <div className="shortcut-bar">
      <strong>Try:</strong>
      <code>⌘Z</code> undo · <code>⌘⇧Z</code> redo · <code>⌘A</code> all · <code>⌘C</code>/
      <code>⌘V</code> copy/paste · <code>⌘D</code> duplicate · <code>⌫</code> delete ·{" "}
      <code>Esc</code> clear
      <span className="spacer" />
      <span className="shortcut-tally">{selCount} selected</span>
      <button type="button" onClick={() => editor.undo()} disabled={!canUndo}>
        Undo
      </button>
      <button type="button" onClick={() => editor.redo()} disabled={!canRedo}>
        Redo
      </button>
      <button
        type="button"
        onClick={() => {
          void editor.copy();
        }}
        disabled={selection.nodeIds.length === 0}
      >
        Copy
      </button>
      <button
        type="button"
        onClick={() => {
          void editor.paste();
        }}
      >
        Paste
      </button>
      <button
        type="button"
        onClick={() => {
          void editor.duplicate();
        }}
        disabled={selection.nodeIds.length === 0}
      >
        Duplicate
      </button>
    </div>
  );
}
