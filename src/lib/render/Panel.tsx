import { type ReactNode, useEffect, useState } from "react";
import { useEditor } from "../hooks/useEditor";
import { useFlow } from "./context";

export type PanelPosition = "top-right" | "top-left" | "bottom-right" | "bottom-left";

export type PanelProps = {
  /** Where to dock the panel. Default: "top-left". */
  position?: PanelPosition;
  /** Slot for extra tools rendered after the default actions. */
  children?: ReactNode;
  /** Animate viewport changes when fit-view is invoked. Default: true. */
  animate?: boolean;
  /** Optional extra class on the wrapper. */
  className?: string;
};

/**
 * Top-corner action strip: undo, redo, fit-view, zoom-level readout, and a
 * selection summary. Designed to be rendered inside the `<FastNode>` overlay
 * slot — either via `<FastNode panel />` for the default placement or by
 * mounting `<Panel />` as a child.
 *
 * `children` is rendered after the default tools so apps can drop in extras
 * (toggles, mode pickers) without rebuilding the chrome.
 */
export function Panel({ position = "top-left", children, animate = true, className }: PanelProps) {
  const editor = useEditor();
  const zoom = useFlow((s) => s.viewport.zoom);
  const nodeCount = useFlow((s) => s.nodes.filter((n) => n.selected).length);
  const edgeCount = useFlow((s) => s.edges.filter((e) => e.selected).length);

  // Poll undo/redo availability — the History instance is mutable but the
  // store doesn't expose its version, so a cheap interval keeps the buttons
  // in sync without subscribing to internals.
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => {
      setCanUndo(editor.canUndo());
      setCanRedo(editor.canRedo());
    }, 120);
    return () => window.clearInterval(id);
  }, [editor]);

  const summary = formatSelectionSummary(nodeCount, edgeCount);
  const cls = `fn-panel fn-panel--${position}${className ? ` ${className}` : ""}`;

  return (
    <div className={cls} role="toolbar" aria-label="Editor panel">
      <button
        type="button"
        className="fn-panel__btn"
        title="Undo"
        aria-label="Undo"
        disabled={!canUndo}
        onClick={() => editor.undo()}
      >
        <IconUndo />
      </button>
      <button
        type="button"
        className="fn-panel__btn"
        title="Redo"
        aria-label="Redo"
        disabled={!canRedo}
        onClick={() => editor.redo()}
      >
        <IconRedo />
      </button>
      <span className="fn-panel__divider" aria-hidden="true" />
      <button
        type="button"
        className="fn-panel__btn"
        title="Fit view"
        aria-label="Fit view"
        onClick={() => editor.fitView({ animate })}
      >
        <IconFit />
      </button>
      <span className="fn-panel__zoom" aria-label={`Zoom ${Math.round(zoom * 100)}%`}>
        {Math.round(zoom * 100)}%
      </span>
      <span className="fn-panel__divider" aria-hidden="true" />
      <span className="fn-panel__summary">{summary}</span>
      {children ? (
        <>
          <span className="fn-panel__divider" aria-hidden="true" />
          {children}
        </>
      ) : null}
    </div>
  );
}

function formatSelectionSummary(nodes: number, edges: number): string {
  if (nodes === 0 && edges === 0) return "Nothing selected";
  const parts: string[] = [];
  if (nodes) parts.push(`${nodes} ${nodes === 1 ? "node" : "nodes"}`);
  if (edges) parts.push(`${edges} ${edges === 1 ? "edge" : "edges"}`);
  return `${parts.join(" · ")} selected`;
}

function IconUndo() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path
        d="M3 7 H10 A3 3 0 0 1 10 13 H7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 4 L2 7 L5 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconRedo() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path
        d="M13 7 H6 A3 3 0 0 0 6 13 H9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 4 L14 7 L11 10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconFit() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path
        d="M2 5 V2 H5 M11 2 H14 V5 M14 11 V14 H11 M5 14 H2 V11"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="5.5"
        y="5.5"
        width="5"
        height="5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      />
    </svg>
  );
}
