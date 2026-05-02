# Interactions

The interaction model is Figma-inspired: pointer-and-key shortcuts that feel natural for design tools, biased toward trackpad users.

## Pointer

| Action                             | Result                    |
| ---------------------------------- | ------------------------- |
| Click empty area                   | Clear selection           |
| Click node                         | Select that node only     |
| Shift + click node                 | Toggle node in selection  |
| Drag empty area                    | Box-select                |
| Shift + drag empty area            | Box-select additive       |
| Drag node                          | Move all selected nodes   |
| Two-finger trackpad scroll         | Pan                       |
| Pinch on trackpad / `ctrl` + wheel | Zoom (pivot under cursor) |
| Middle-mouse drag                  | Pan                       |
| `space` + drag                     | Pan                       |

Drag has a 3-pixel threshold — small jitters on click won't trigger a drag.

## Keyboard

| Key                    | Action                                           |
| ---------------------- | ------------------------------------------------ |
| `⌘Z` / `ctrl+Z`        | Undo                                             |
| `⌘⇧Z` / `ctrl+shift+Z` | Redo                                             |
| `⌘A` / `ctrl+A`        | Select all nodes                                 |
| `delete` / `backspace` | Delete selected nodes (and their attached edges) |
| `escape`               | Clear selection                                  |
| `space` (hold)         | Pan mode                                         |

Keyboard handlers are attached to `window` and ignore events whose target is inside an `<input>`, `<textarea>`, or `contentEditable` element — so typing in a sticky note's text field won't trigger undo or delete.

## Undo/Redo

The store's mutating methods (`addNode`, `removeNodes`, `addEdge`, `removeEdges`, `connect`, `updateNodePosition`) push entries onto a per-editor history stack.

**Coalescing.** Consecutive entries with the same `coalesceKey` within 400ms merge into one. Drag-move uses `drag:<ids>` as its key so the entire drag is a single undo entry, not one-per-pixel.

**What's _not_ undoable:**

- Selection — undoing a delete doesn't restore the selection state from before the delete
- Sticky note text edits — text is mutated directly; treat `data` as ephemeral until the user blurs (you can wire blur-to-history yourself)
- Viewport changes — pan/zoom doesn't push history

History is capped at 100 entries.

## Customizing keybindings

The default key handlers are baked into `Viewport`. To override or extend, attach your own listeners to `window` (or to a parent of the editor) and call `useEditor()` methods. Native handlers fire first — call `ev.stopPropagation()` from your own handler if you want to suppress them.

```tsx
function Shortcuts() {
  const editor = useEditor();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "d" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        // duplicate selected
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor]);
  return null;
}
```

## What's not built yet

- Connecting edges by dragging from a port to another port
- Resizing groups and stickies via drag handles
- Tap / pinch on touch (works through `wheel` events; multitouch is not yet wired)

## See also

- [State and hooks](./state-and-hooks.md)
- [Theming](./theming.md)
