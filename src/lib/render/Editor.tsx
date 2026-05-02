import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { createFlowStore } from "../core/store";
import type { GridSize } from "../core/geometry";
import type { FlowEdge, FlowNode, Viewport as ViewportState } from "../core/types";
import { useHotkeys, type HotkeysOption } from "../hooks/useHotkeys";
import { NodeRegistryContext, defaultRegistry, type NodeRegistry } from "../nodes/registry";
import { AlignmentGuidesLayer } from "./AlignmentGuides";
import { Controls } from "./Controls";
import type { ContextMenuConfig } from "./ContextMenu";
import { EdgeLayer } from "./EdgeLayer";
import { Minimap } from "./Minimap";
import { NodeLayer } from "./NodeLayer";
import { DefaultNodeToolbarSlot } from "./NodeToolbar";
import { Panel } from "./Panel";
import { SelectionBox } from "./SelectionBox";
import { EditorOptionsContext, StoreContext, ThemeContext, type EditorOptions } from "./context";
import { Viewport, WorldLayer } from "./Viewport";

export type FastNodeProps = {
  initialNodes?: FlowNode[];
  initialEdges?: FlowEdge[];
  /** initial pan/zoom; e.g. frame content on first paint */
  initialViewport?: ViewportState;
  /** add custom node kinds — merged onto built-ins */
  nodeKinds?: NodeRegistry;
  className?: string;
  theme?: "light" | "dark";
  /**
   * Keyboard shortcuts surface. Defaults to the built-in map (undo/redo/
   * select-all/copy/paste/duplicate/delete/escape). Pass `false` to disable
   * all shortcuts, or an object to override individual bindings.
   */
  hotkeys?: HotkeysOption;
  /**
   * Optional children rendered inside the editor's StoreContext. Useful for
   * toolbars, palettes, or panels that consume `useEditor`/`useSelection`
   * alongside the canvas. Children are rendered as a sibling of the canvas
   * `.fn-root` element so they sit outside the pannable surface.
   */
  children?: ReactNode;
  /**
   * Render the default `<Controls/>` (zoom in/out, fit, reset) anchored to
   * the bottom-right of the editor. Pass `true` for the default placement,
   * `false` (the default) to omit. For custom placement, mount `<Controls/>`
   * as a child instead.
   */
  controls?: boolean;
  /**
   * Render the default `<Panel/>` (undo/redo, fit, zoom %, selection
   * summary) anchored to the top-left. Pass `true` for the default
   * placement, `false` (the default) to omit. For custom placement or extra
   * tools, mount `<Panel/>` as a child instead.
   */
  panel?: boolean;
  /**
   * Render the default `<Minimap/>` (200×150 SVG, click-to-pan, drag to
   * pan) anchored to the bottom-left so it does not collide with `<Panel/>`
   * (top-left default) or `<Controls/>` (bottom-right default). Pass `true`
   * for the default placement, `false` (the default) to omit. For custom
   * placement or sizing, mount `<Minimap/>` as a child instead.
   */
  minimap?: boolean;
  /**
   * Right-click menus on nodes, edges, and the empty viewport background.
   * Pass `false` to disable all built-in menus. Pass an object to override
   * the items rendered for each target — every callback fully replaces the
   * default item list, so re-add the defaults manually if you want to keep
   * them. The menu primitive itself is exported as `<ContextMenu/>` for
   * advanced consumers.
   */
  contextMenu?: ContextMenuConfig | false;
  /**
   * Render the default `<NodeToolbar/>` (Duplicate / Delete) anchored above
   * the current selection. Default: `true`. Pass `false` to opt out, or
   * mount `<NodeToolbar/>` as a child for custom placement / contents.
   * Per-kind overrides via `defineNode({ renderToolbar })` apply
   * automatically when the selection is uniform.
   */
  nodeToolbar?: boolean;
  /**
   * Snap node positions to a grid during drag. Pass a number for a uniform
   * step, an `{x,y}` pair for per-axis steps, or `false` (the default) to
   * disable. Enabling also renders a faint grid background that follows
   * pan/zoom. Theme via the `--fn-bg-grid-dot` / `--fn-grid-line` CSS
   * variables.
   */
  gridSize?: GridSize;
  /**
   * Render Figma-style smart guides while dragging — neighbor edges and
   * centers light up and the dragging node snaps to them within ~6 px of
   * screen tolerance. Default: `true`. Pass `false` to disable.
   */
  alignmentGuides?: boolean;
  /** subscribe to changes */
  onNodesChange?: (nodes: FlowNode[]) => void;
  onEdgesChange?: (edges: FlowEdge[]) => void;
};

export function FastNode({
  initialNodes,
  initialEdges,
  initialViewport,
  nodeKinds,
  className,
  theme = "dark",
  hotkeys = "default",
  children,
  controls = false,
  panel = false,
  minimap = false,
  contextMenu,
  nodeToolbar = true,
  gridSize = false,
  alignmentGuides = true,
  onNodesChange,
  onEdgesChange,
}: FastNodeProps) {
  // store created once per mount (stable)
  const storeRef = useRef<ReturnType<typeof createFlowStore> | null>(null);
  if (!storeRef.current) {
    storeRef.current = createFlowStore({
      nodes: initialNodes,
      edges: initialEdges,
      viewport: initialViewport,
    });
  }
  const store = storeRef.current;

  const registry = useMemo<NodeRegistry>(() => ({ ...defaultRegistry, ...nodeKinds }), [nodeKinds]);

  const editorOptions = useMemo<EditorOptions>(
    () => ({ gridSize, alignmentGuides }),
    [gridSize, alignmentGuides],
  );

  // change subscriptions
  useEffect(() => {
    if (!onNodesChange) return;
    return store.subscribe((s, prev) => {
      if (s.nodes !== prev.nodes) onNodesChange(s.nodes);
    });
  }, [store, onNodesChange]);

  useEffect(() => {
    if (!onEdgesChange) return;
    return store.subscribe((s, prev) => {
      if (s.edges !== prev.edges) onEdgesChange(s.edges);
    });
  }, [store, onEdgesChange]);

  return (
    <StoreContext.Provider value={store}>
      <NodeRegistryContext.Provider value={registry}>
        <EditorOptionsContext.Provider value={editorOptions}>
          <ThemeContext.Provider value={theme}>
            <HotkeyBridge hotkeys={hotkeys} />
            <div className={`fn-root fn-theme-${theme}${className ? ` ${className}` : ""}`}>
              <Viewport contextMenu={contextMenu}>
                <EdgeLayer />
                <WorldLayer>
                  <NodeLayer />
                  <AlignmentGuidesLayer />
                </WorldLayer>
              </Viewport>
              <SelectionBox />
              {(panel || controls || minimap || nodeToolbar || children) && (
                <div className="fn-overlay">
                  {panel ? <Panel /> : null}
                  {controls ? <Controls /> : null}
                  {minimap ? <Minimap /> : null}
                  {nodeToolbar ? <DefaultNodeToolbarSlot /> : null}
                  {children}
                </div>
              )}
            </div>
          </ThemeContext.Provider>
        </EditorOptionsContext.Provider>
      </NodeRegistryContext.Provider>
    </StoreContext.Provider>
  );
}

/** Render-only bridge so `useHotkeys` runs inside the StoreContext. */
function HotkeyBridge({ hotkeys }: { hotkeys: HotkeysOption }) {
  useHotkeys(hotkeys);
  return null;
}
