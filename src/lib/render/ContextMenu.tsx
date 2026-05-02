import {
  type CSSProperties,
  type KeyboardEvent as RKeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { FlowEdge, FlowNode, XY } from "../core/types";
import type { EditorApi } from "../hooks/useEditor";
import { ThemeContext, useFlowStore } from "./context";

/**
 * A flat menu entry. Supply a `separator: true` entry to render a divider
 * (its `label` is ignored). `disabled` items render but are not invokable.
 */
export type ContextMenuItem = {
  /** Label rendered in the row. Ignored when `separator` is true. */
  label?: string;
  /** Click/Enter handler. Ignored when `separator` is true. */
  onSelect?: () => void;
  disabled?: boolean;
  separator?: boolean;
  /** Optional leading icon. Receives the row's natural color via `currentColor`. */
  icon?: ReactNode;
  /** Right-aligned hint text (e.g. shortcut "⌘D"). */
  shortcut?: string;
};

export type ContextMenuProps = {
  /** Anchor point in screen (client) coordinates. The menu is clamped
   *  inside the viewport so it does not overflow the window edges. */
  point: { x: number; y: number };
  /** Items to render. Pass an empty array to render nothing. */
  items: ContextMenuItem[];
  /** Called when the menu should dismiss. Always called for outside clicks,
   *  Esc, scroll, and after an item runs (so the parent can clear state). */
  onClose: () => void;
  /** Optional className appended to the menu root for app-level styling. */
  className?: string;
};

const MARGIN = 6;
const ITEM_HEIGHT = 28;
const SEPARATOR_HEIGHT = 9;
const VPAD = 4;
const HPAD = 4;
const DEFAULT_WIDTH = 200;

/**
 * Floating, theme-aware right-click menu. Positions itself in screen space,
 * clamps to the window so it never overflows the visible area, and dismisses
 * on outside click, Esc, scroll, blur, or any state mutation in the editor
 * store.
 *
 * Keyboard navigation: ↑/↓ to step through enabled items, Enter to invoke,
 * Esc to close. Focus is trapped inside the menu while open so the editor's
 * hotkey listener does not steal arrow keys.
 *
 * Theming: the wrapper inherits the editor's `fn-theme-*` class via
 * `<ThemeContext>`, so CSS variables resolve identically to the canvas even
 * though the menu is portaled to `document.body`.
 */
export function ContextMenu({ point, items, onClose, className }: ContextMenuProps) {
  const store = useFlowStore();
  const theme = useContext(ThemeContext);
  const rootRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: point.x, y: point.y });

  // Index of the currently focused enabled item; -1 means "no row focused".
  const enabledIdxs = useMemo(
    () =>
      items
        .map((it, i) => (it.separator || it.disabled ? -1 : i))
        .filter((i): i is number => i >= 0),
    [items],
  );
  const [activeIdx, setActiveIdx] = useState<number>(-1);

  // Re-clamp on layout — DOM-measured size is more accurate than the
  // estimate, especially for long labels.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
    const vh = typeof window !== "undefined" ? window.innerHeight : 768;
    const next = clampToViewport(point, { width: w, height: h }, { width: vw, height: vh });
    if (next.x !== position.x || next.y !== position.y) {
      setPosition(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point.x, point.y, items.length]);

  // Focus the first enabled item once mounted so keyboard nav works.
  useEffect(() => {
    if (enabledIdxs.length === 0) {
      setActiveIdx(-1);
      return;
    }
    setActiveIdx(enabledIdxs[0]);
    // Move browser focus into the menu so global keydown listeners (e.g. the
    // editor's `useHotkeys` hook) skip themselves via their editing-target
    // detection — the menu's root is focusable and the focus is "inside"
    // the menu while it's open.
    rootRef.current?.focus();
  }, [enabledIdxs]);

  // Close on outside click. Use mousedown so a click that lands on the
  // editor canvas still routes to the underlying handler after the menu
  // dismisses (matches Figma/Miro behavior).
  useEffect(() => {
    const handler = (ev: MouseEvent) => {
      const el = rootRef.current;
      if (!el) return;
      if (ev.target instanceof Node && el.contains(ev.target)) return;
      onClose();
    };
    document.addEventListener("mousedown", handler, true);
    document.addEventListener("contextmenu", handler, true);
    return () => {
      document.removeEventListener("mousedown", handler, true);
      document.removeEventListener("contextmenu", handler, true);
    };
  }, [onClose]);

  // Close on scroll/resize/blur — any of these invalidates the anchor point.
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [onClose]);

  // Close whenever the editor store mutates state — picking "Delete" should
  // close the menu and so should any unrelated action that fires while the
  // menu is open.
  useEffect(() => {
    return store.subscribe((s, prev) => {
      if (
        s.nodes !== prev.nodes ||
        s.edges !== prev.edges ||
        s.viewport !== prev.viewport ||
        s.interaction !== prev.interaction
      ) {
        onClose();
      }
    });
  }, [store, onClose]);

  const onKeyDown = useCallback(
    (ev: RKeyboardEvent<HTMLDivElement>) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        onClose();
        return;
      }
      if (enabledIdxs.length === 0) return;

      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        ev.stopPropagation();
        const dir = ev.key === "ArrowDown" ? 1 : -1;
        const cur = enabledIdxs.indexOf(activeIdx);
        const nextPos = cur < 0 ? 0 : (cur + dir + enabledIdxs.length) % enabledIdxs.length;
        setActiveIdx(enabledIdxs[nextPos]);
        return;
      }
      if (ev.key === "Home") {
        ev.preventDefault();
        setActiveIdx(enabledIdxs[0]);
        return;
      }
      if (ev.key === "End") {
        ev.preventDefault();
        setActiveIdx(enabledIdxs[enabledIdxs.length - 1]);
        return;
      }
      if (ev.key === "Enter" || ev.key === " ") {
        if (activeIdx < 0) return;
        const it = items[activeIdx];
        if (!it || it.disabled || it.separator) return;
        ev.preventDefault();
        ev.stopPropagation();
        // Run the handler then close. We close *after* the handler so the
        // store-subscription effect doesn't double-fire onClose.
        try {
          it.onSelect?.();
        } finally {
          onClose();
        }
      }
    },
    [activeIdx, enabledIdxs, items, onClose],
  );

  const style: CSSProperties = {
    position: "fixed",
    top: position.y,
    left: position.x,
    zIndex: 1000,
  };

  const cls = `fn-context-menu${className ? ` ${className}` : ""}`;
  const themeCls = theme ? `fn-theme-${theme}` : "";
  const wrapperCls = `fn-context-menu-portal${themeCls ? ` ${themeCls}` : ""}`;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className={wrapperCls}>
      <div
        ref={rootRef}
        className={cls}
        role="menu"
        tabIndex={-1}
        style={style}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        {items.map((it, idx) => {
          if (it.separator) {
            return (
              <div key={`sep-${idx}`} className="fn-context-menu__separator" role="separator" />
            );
          }
          const active = idx === activeIdx && !it.disabled;
          const itemCls = [
            "fn-context-menu__item",
            it.disabled ? "is-disabled" : "",
            active ? "is-active" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <div
              key={`${it.label ?? "item"}-${idx}`}
              className={itemCls}
              role="menuitem"
              aria-disabled={it.disabled || undefined}
              onMouseEnter={() => {
                if (!it.disabled) setActiveIdx(idx);
              }}
              onMouseDown={(e) => {
                // Prevent the outside-click handler from firing on our own
                // mousedown — we synthesize the close in the click handler
                // so the action runs first.
                e.stopPropagation();
              }}
              onClick={(e) => {
                if (it.disabled) return;
                e.stopPropagation();
                try {
                  it.onSelect?.();
                } finally {
                  onClose();
                }
              }}
            >
              {it.icon != null ? (
                <span className="fn-context-menu__icon" aria-hidden="true">
                  {it.icon}
                </span>
              ) : (
                <span className="fn-context-menu__icon" aria-hidden="true" />
              )}
              <span className="fn-context-menu__label">{it.label}</span>
              {it.shortcut ? (
                <span className="fn-context-menu__shortcut">{it.shortcut}</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Pure clamp helper exported for tests. Given an anchor point, the menu's
 * measured size, and the viewport size, return the top-left pixel coord that
 * keeps the entire menu visible (preferring the anchor and shifting up/left
 * only when there isn't room).
 */
export function clampToViewport(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { x: number; y: number } {
  let x = anchor.x;
  let y = anchor.y;
  if (x + size.width + MARGIN > viewport.width) {
    x = Math.max(MARGIN, viewport.width - size.width - MARGIN);
  }
  if (y + size.height + MARGIN > viewport.height) {
    y = Math.max(MARGIN, viewport.height - size.height - MARGIN);
  }
  if (x < MARGIN) x = MARGIN;
  if (y < MARGIN) y = MARGIN;
  return { x, y };
}

/**
 * True when the supplied event originated inside an editable element
 * (`<input>`, `<textarea>`, `<select>`, contenteditable surfaces, or ARIA
 * textbox/searchbox/combobox). Used by the right-click handlers so editing
 * inside a custom node falls through to the browser's native menu instead of
 * stealing it for editor actions. Mirrors `useHotkeys`' detection.
 */
export function isEventFromEditable(ev: { target: EventTarget | null }): boolean {
  const target = ev.target;
  if (!target) return false;
  // Duck-type the Element shape so this helper is also testable without
  // jsdom — instanceof checks against HTMLElement/Element would explode in a
  // pure-Node test env where those globals don't exist.
  type ElementLike = {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    parentElement?: ElementLike | null;
  };
  if (typeof (target as ElementLike).tagName !== "string") return false;
  let cur: ElementLike | null = target as ElementLike;
  while (cur) {
    const tag = cur.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (cur.isContentEditable) return true;
    const role = cur.getAttribute?.("role") ?? null;
    if (role === "textbox" || role === "searchbox" || role === "combobox") return true;
    cur = cur.parentElement ?? null;
  }
  return false;
}

/* ---------------------------- default item builders ---------------------- */

/** Minimal slice of EditorApi that the default menus invoke. Kept narrow so
 *  the helpers are easy to test without a real store. */
type DefaultMenuEditor = Pick<
  EditorApi,
  "addNode" | "removeNodes" | "removeEdges" | "duplicate" | "copy" | "paste" | "fitView"
>;

/** Minimal slice of NodeRegistry that the default viewport menu reads. */
type DefaultMenuRegistry = Record<
  string,
  {
    kind: string;
    defaults?: () => Partial<FlowNode>;
  }
>;

/**
 * Build the standard right-click menu for a node. Override callbacks can
 * call this to start from the defaults and append/remove items.
 */
export function defaultNodeMenu(
  editor: DefaultMenuEditor,
  selectedNodeIds: string[],
): ContextMenuItem[] {
  const count = selectedNodeIds.length || 1;
  return [
    {
      label: count > 1 ? `Duplicate ${count} nodes` : "Duplicate",
      shortcut: "⌘D",
      onSelect: () => {
        void editor.duplicate();
      },
    },
    {
      label: "Copy",
      shortcut: "⌘C",
      onSelect: () => {
        void editor.copy();
      },
    },
    { separator: true },
    {
      label: count > 1 ? `Delete ${count} nodes` : "Delete",
      shortcut: "⌫",
      onSelect: () => {
        if (selectedNodeIds.length) editor.removeNodes(selectedNodeIds);
      },
      disabled: selectedNodeIds.length === 0,
    },
  ];
}

/** Build the standard right-click menu for an edge. */
export function defaultEdgeMenu(
  editor: DefaultMenuEditor,
  selectedEdgeIds: string[],
): ContextMenuItem[] {
  const count = selectedEdgeIds.length || 1;
  return [
    {
      label: count > 1 ? `Delete ${count} edges` : "Delete edge",
      shortcut: "⌫",
      onSelect: () => {
        if (selectedEdgeIds.length) editor.removeEdges(selectedEdgeIds);
      },
      disabled: selectedEdgeIds.length === 0,
    },
  ];
}

/** Build the standard right-click menu for the empty viewport background.
 *  `worldPoint` is in graph coordinates; the "Add node here" item drops a
 *  fresh node of the first registered kind there. */
export function defaultViewportMenu(
  editor: DefaultMenuEditor,
  registry: DefaultMenuRegistry,
  worldPoint: XY,
): ContextMenuItem[] {
  const kindsOrder = Object.keys(registry);
  const preferredKind = kindsOrder.find((k) => k === "default") ?? kindsOrder[0];
  const def = preferredKind ? registry[preferredKind] : undefined;

  return [
    {
      label: def ? `Add ${def.kind} node here` : "Add node here",
      onSelect: () => {
        if (!def) return;
        const id = `n_${Math.random().toString(36).slice(2, 10)}`;
        const partial = def.defaults?.() ?? {};
        editor.addNode({
          ...partial,
          id,
          kind: def.kind,
          position: { x: worldPoint.x, y: worldPoint.y },
          data: partial.data ?? {},
        });
      },
      disabled: !def,
    },
    {
      label: "Paste",
      shortcut: "⌘V",
      onSelect: () => {
        void editor.paste();
      },
    },
    { separator: true },
    {
      label: "Fit view",
      onSelect: () => editor.fitView({ animate: true }),
    },
  ];
}

/* ---------------------------- public override types ---------------------- */

/** Selection passed to override callbacks. */
export type ContextMenuSelection = {
  nodeIds: string[];
  edgeIds: string[];
};

/** Context passed to a node-menu override callback. `node` is the node the
 *  user right-clicked. After fast-node's selection-on-right-click rule, the
 *  node is guaranteed to be in `selection.nodeIds`. */
export type NodeContextMenuCtx = {
  node: FlowNode;
  selection: ContextMenuSelection;
  editor: EditorApi;
  /** Click point in world (graph) coordinates. */
  worldPoint: XY;
  /** Click point in screen (client) coordinates. */
  screenPoint: XY;
};

/** Context passed to an edge-menu override callback. */
export type EdgeContextMenuCtx = {
  edge: FlowEdge;
  selection: ContextMenuSelection;
  editor: EditorApi;
  worldPoint: XY;
  screenPoint: XY;
};

/** Context passed to a viewport-menu override callback (right-clicked the
 *  background, not a node or edge). */
export type ViewportContextMenuCtx = {
  selection: ContextMenuSelection;
  editor: EditorApi;
  worldPoint: XY;
  screenPoint: XY;
};

/**
 * Override hook for the right-click menu. Each callback returns the items
 * to render; an empty array suppresses the menu for that target. The
 * callback fully replaces the default item list — call your own helper to
 * concat defaults if you want them back.
 */
export type ContextMenuConfig = {
  node?: (ctx: NodeContextMenuCtx) => ContextMenuItem[];
  edge?: (ctx: EdgeContextMenuCtx) => ContextMenuItem[];
  viewport?: (ctx: ViewportContextMenuCtx) => ContextMenuItem[];
};

// Exported for documentation/snapshot tests and so consumers can match the
// menu's intrinsic spacing when extending styles.
export const CONTEXT_MENU_METRICS = {
  margin: MARGIN,
  itemHeight: ITEM_HEIGHT,
  separatorHeight: SEPARATOR_HEIGHT,
  vpad: VPAD,
  hpad: HPAD,
  defaultWidth: DEFAULT_WIDTH,
} as const;
