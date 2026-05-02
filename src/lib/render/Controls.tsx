import { useEditor } from "../hooks/useEditor";

export type ControlsPosition = "top-right" | "top-left" | "bottom-right" | "bottom-left";

export type ControlsProps = {
  /** Where to dock the panel inside the editor. Default: "bottom-right". */
  position?: ControlsPosition;
  /** Animate viewport transitions when buttons are pressed. Default: true. */
  animate?: boolean;
  /** Optional extra class on the wrapper. */
  className?: string;
};

/**
 * Floating zoom + fit controls anchored to a corner of the editor. Renders
 * inside the `<FastNode>` overlay slot — either via `<FastNode controls />`
 * (the default placement) or by mounting `<Controls />` as a child for a
 * custom corner.
 *
 * Theming: re-uses the `--fn-*` tokens from `base.css`. The component owns
 * its layout-only styles via a scoped <style> tag so consumers don't need
 * to import a separate stylesheet.
 */
export function Controls({ position = "bottom-right", animate = true, className }: ControlsProps) {
  const editor = useEditor();
  const cls = `fn-controls fn-controls--${position}${className ? ` ${className}` : ""}`;

  return (
    <div className={cls} role="toolbar" aria-label="Viewport controls">
      <button
        type="button"
        className="fn-controls__btn"
        title="Zoom in"
        aria-label="Zoom in"
        onClick={() => editor.zoomIn({ animate })}
      >
        <IconZoomIn />
      </button>
      <button
        type="button"
        className="fn-controls__btn"
        title="Zoom out"
        aria-label="Zoom out"
        onClick={() => editor.zoomOut({ animate })}
      >
        <IconZoomOut />
      </button>
      <button
        type="button"
        className="fn-controls__btn"
        title="Fit view"
        aria-label="Fit view"
        onClick={() => editor.fitView({ animate })}
      >
        <IconFit />
      </button>
      <button
        type="button"
        className="fn-controls__btn"
        title="Reset view"
        aria-label="Reset view"
        onClick={() => editor.resetView({ animate })}
      >
        <IconReset />
      </button>
    </div>
  );
}

function IconZoomIn() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M11 11 L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M4.5 7 H9.5 M7 4.5 V9.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconZoomOut() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M11 11 L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M4.5 7 H9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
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

function IconReset() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true">
      <path
        d="M3 8 A5 5 0 1 1 8 13"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M3 5 V8 H6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
