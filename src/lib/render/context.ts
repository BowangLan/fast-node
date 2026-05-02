import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { FlowState, FlowStore } from "../core/store";
import type { GridSize } from "../core/geometry";

export const StoreContext = createContext<FlowStore | null>(null);

/** Editor theme propagated to portaled chrome (e.g. `<ContextMenu/>`) so
 *  CSS variables resolve correctly when the menu mounts under
 *  `document.body` instead of inside `.fn-root`. */
export const ThemeContext = createContext<"light" | "dark">("dark");

/** Editor-level options that influence interaction (snap-to-grid,
 *  alignment guides). Read by <Viewport/> drag math and the SVG overlays.
 *  Defaults match the public defaults documented on `<FastNode>`. */
export type EditorOptions = {
  /** Grid step. Number → uniform; object → per-axis; `false` → disabled. */
  gridSize: GridSize;
  /** Smart-guide snapping during drag. Default true. */
  alignmentGuides: boolean;
};

export const EditorOptionsContext = createContext<EditorOptions>({
  gridSize: false,
  alignmentGuides: true,
});

export function useEditorOptions(): EditorOptions {
  return useContext(EditorOptionsContext);
}

export function useFlowStore(): FlowStore {
  const s = useContext(StoreContext);
  if (!s) throw new Error("fast-node: hook used outside <FastNode/>");
  return s;
}

/**
 * Reactive selector hook. Use this in components to subscribe to slices of
 * store state. Plain `store(selector)` calls from a local var named `store`
 * are not recognized as hooks by react-compiler, which skips reactive
 * tracking and breaks re-renders. `useStore` is properly hook-named so
 * compiler recognizes it.
 */
export function useFlow<T>(selector: (s: FlowState) => T): T {
  const store = useFlowStore();
  return useStore(store, selector);
}
