import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { FlowState, FlowStore } from "../core/store";

export const StoreContext = createContext<FlowStore | null>(null);

/** Editor theme propagated to portaled chrome (e.g. `<ContextMenu/>`) so
 *  CSS variables resolve correctly when the menu mounts under
 *  `document.body` instead of inside `.fn-root`. */
export const ThemeContext = createContext<"light" | "dark">("dark");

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
