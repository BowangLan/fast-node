import { useEffect, useMemo } from "react";
import { useFlowStore } from "../render/context";

/**
 * A single hotkey handler. Receives the live `KeyboardEvent` so callers can
 * `preventDefault()` if desired (the default map already handles that for
 * known shortcuts).
 */
export type HotkeyHandler = (ev: KeyboardEvent) => void;

/**
 * Map of normalized shortcut strings to handlers. Use the conventional
 * lowercased segments separated by `+`:
 *
 *   "mod+z", "mod+shift+z", "mod+y", "mod+a", "mod+c", "mod+v", "mod+d",
 *   "backspace", "delete", "escape"
 *
 * `mod` is `⌘` on macOS and `Ctrl` elsewhere. Other recognised modifiers:
 * `shift`, `alt`, `meta` (always Cmd), `ctrl` (always Control). Plain keys
 * use the `KeyboardEvent.key` value lowercased ("a", "z", "arrowleft",
 * "escape", etc.).
 */
export type HotkeyMap = Record<string, HotkeyHandler>;

/**
 * Public option type for the `<FastNode hotkeys={…}>` prop.
 *
 * - `true` / `"default"` (the default) — wire the built-in map below.
 * - `false` — disable all built-in shortcuts (consumer can still call
 *   `useHotkeys` directly with a custom map).
 * - object — partial overrides merged onto the built-in map. Pass `null`
 *   for a key to suppress the default handler for that shortcut.
 */
export type HotkeysOption = boolean | "default" | Record<string, HotkeyHandler | null>;

const IS_MAC = (() => {
  if (typeof navigator === "undefined") return false;
  // userAgent is fine for "is this a Mac" — Safari, Chrome, FF all set
  // "Macintosh" or "Mac" in some form. Fallback to platform when present.
  const ua = navigator.userAgent || "";
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    "";
  return /Mac|iPhone|iPad|iPod/i.test(ua) || /Mac|iPhone|iPad|iPod/i.test(platform);
})();

/** True when the active element should swallow editor hotkeys
 *  (text inputs, textareas, contenteditable surfaces inside custom nodes). */
function isEditingTarget(target: EventTarget | null): boolean {
  const active =
    (target instanceof HTMLElement ? target : null) ??
    (typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null);
  if (!active) return false;
  const tag = active.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (active.isContentEditable) return true;
  // some custom widgets use role=textbox without contenteditable
  const role = active.getAttribute("role");
  if (role === "textbox" || role === "searchbox" || role === "combobox") return true;
  return false;
}

/** Convert a `KeyboardEvent` to the canonical "ctrl+shift+z" form. */
export function eventToShortcut(ev: KeyboardEvent): string {
  const segments: string[] = [];
  // `mod` collapses ctrl/meta to a single platform-aware token.
  const modKey = IS_MAC ? ev.metaKey : ev.ctrlKey;
  if (modKey) segments.push("mod");
  if (ev.altKey) segments.push("alt");
  if (ev.shiftKey) segments.push("shift");

  let key = ev.key.toLowerCase();
  // `KeyboardEvent.key` for "Backspace" → "backspace"; for letters it's the
  // letter (already lowercased above). Space comes through as " " — normalize.
  if (key === " ") key = "space";
  // Skip pure modifier presses
  if (key === "control" || key === "meta" || key === "alt" || key === "shift") {
    return "";
  }
  segments.push(key);
  return segments.join("+");
}

/** Normalize a user-provided shortcut into the same canonical form as
 *  `eventToShortcut`, accepting common synonyms. */
export function normalizeShortcut(input: string): string {
  const parts = input
    .toLowerCase()
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const out = new Set<string>();
  let key = "";
  for (const p of parts) {
    if (p === "cmd" || p === "command" || p === "meta") {
      out.add(IS_MAC ? "mod" : "meta");
    } else if (p === "ctrl" || p === "control") {
      out.add(IS_MAC ? "ctrl" : "mod");
    } else if (p === "mod") {
      out.add("mod");
    } else if (p === "shift" || p === "alt" || p === "option") {
      out.add(p === "option" ? "alt" : p);
    } else if (p === "del") {
      key = "delete";
    } else if (p === "esc") {
      key = "escape";
    } else {
      key = p;
    }
  }
  // emit modifiers in canonical order so the lookup matches eventToShortcut
  const mods: string[] = [];
  if (out.has("mod")) mods.push("mod");
  if (out.has("ctrl")) mods.push("ctrl");
  if (out.has("meta")) mods.push("meta");
  if (out.has("alt")) mods.push("alt");
  if (out.has("shift")) mods.push("shift");
  return [...mods, key].filter(Boolean).join("+");
}

type DefaultActions = {
  undo: () => void;
  redo: () => void;
  selectAll: () => void;
  clearSelection: () => void;
  removeSelection: () => void;
  copy: () => void;
  paste: () => void;
  duplicate: () => void;
};

/** Build the built-in shortcut → handler map for a given store. */
export function defaultHotkeyMap(actions: DefaultActions): HotkeyMap {
  return {
    "mod+z": (ev) => {
      ev.preventDefault();
      actions.undo();
    },
    "mod+shift+z": (ev) => {
      ev.preventDefault();
      actions.redo();
    },
    "mod+y": (ev) => {
      ev.preventDefault();
      actions.redo();
    },
    "mod+a": (ev) => {
      ev.preventDefault();
      actions.selectAll();
    },
    "mod+c": (ev) => {
      ev.preventDefault();
      actions.copy();
    },
    "mod+v": (ev) => {
      ev.preventDefault();
      actions.paste();
    },
    "mod+d": (ev) => {
      ev.preventDefault();
      actions.duplicate();
    },
    backspace: (ev) => {
      ev.preventDefault();
      actions.removeSelection();
    },
    delete: (ev) => {
      ev.preventDefault();
      actions.removeSelection();
    },
    escape: () => {
      actions.clearSelection();
    },
  };
}

/**
 * Wire keyboard shortcuts that talk to the surrounding `<FastNode/>` store.
 *
 * - Pass nothing (or `"default"` / `true`) to enable the built-in map:
 *   ⌘Z / ⌘⇧Z / ⌘Y / ⌘A / ⌘C / ⌘V / ⌘D / Backspace / Delete / Esc.
 * - Pass an object to override or add bindings; pass `null` to disable a
 *   default. Custom values fully replace the default for that shortcut.
 * - Pass `false` to install no handlers (useful when an app wants to drive
 *   shortcuts itself).
 *
 * Handlers do **not** fire when focus is inside an `<input>`, `<textarea>`,
 * `<select>`, contenteditable surface, or `role="textbox|searchbox|combobox"`,
 * so editing inside `StickyNode` and friends keeps working.
 */
export function useHotkeys(option: HotkeysOption = "default"): void {
  const store = useFlowStore();

  const merged = useMemo<HotkeyMap | null>(() => {
    if (option === false) return null;

    const actions: DefaultActions = {
      undo: () => store.getState().undo(),
      redo: () => store.getState().redo(),
      selectAll: () => store.getState().selectAll(),
      clearSelection: () => {
        const s = store.getState();
        if (s.interaction.type === "connecting") s.setInteraction({ type: "idle" });
        s.clearSelection();
      },
      removeSelection: () => {
        const s = store.getState();
        const selectedNodes = s.nodes.filter((n) => n.selected).map((n) => n.id);
        const selectedEdges = s.edges.filter((e) => e.selected).map((e) => e.id);
        if (selectedNodes.length) s.removeNodes(selectedNodes);
        if (selectedEdges.length) s.removeEdges(selectedEdges);
      },
      copy: () => {
        void store.getState().copy();
      },
      paste: () => {
        void store.getState().paste();
      },
      duplicate: () => {
        void store.getState().duplicate();
      },
    };

    const base = defaultHotkeyMap(actions);
    if (option === true || option === "default") return base;

    const result: HotkeyMap = { ...base };
    for (const [raw, handler] of Object.entries(option)) {
      const key = normalizeShortcut(raw);
      if (!key) continue;
      if (handler === null) {
        delete result[key];
      } else if (typeof handler === "function") {
        result[key] = handler;
      }
    }
    return result;
  }, [option, store]);

  useEffect(() => {
    if (!merged) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (isEditingTarget(ev.target)) return;
      const shortcut = eventToShortcut(ev);
      if (!shortcut) return;
      const handler = merged[shortcut];
      if (handler) handler(ev);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [merged]);
}
