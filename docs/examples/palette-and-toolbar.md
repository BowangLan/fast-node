# Example: Palette and toolbar

A common shell: a left-side palette of node templates, a top toolbar with undo/redo and node count.

## Layout

```
┌────────────────────────────────────────────┐
│ Toolbar:  ↶  ↷    3 nodes / 2 edges         │
├──────┬─────────────────────────────────────┤
│      │                                      │
│ +Box │                                      │
│ +Note│        <FastNode />                  │
│ +Sum │                                      │
│      │                                      │
└──────┴─────────────────────────────────────┘
```

All of this needs to be inside `<FastNode />`'s subtree to use the hooks. The simplest pattern: render the editor in the center area, and put both palette and toolbar as siblings _within_ a wrapping component that provides the editor's context. That requires a small structural change — render the editor's children explicitly:

Today, `<FastNode />` doesn't accept children. The recommended workaround is to put your toolbar + palette **inside** the editor by composing it yourself. Or simpler: read state from outside via callbacks.

## The pragmatic version

Render toolbar + palette as DOM siblings of the editor. Use `onNodesChange` / `onEdgesChange` to keep counters in sync, and a ref to the editor to call imperative methods.

```tsx
import { useState } from "react";
import { FastNode, type FlowEdge, type FlowNode } from "fast-node";

const seedNodes: FlowNode[] = [
  { id: "a", kind: "default", position: { x: 80, y: 80 }, data: { label: "Start" } },
];

export function App() {
  const [nodes, setNodes] = useState<FlowNode[]>(seedNodes);
  const [edges, setEdges] = useState<FlowEdge[]>([]);

  return (
    <div className="shell">
      <header className="toolbar">
        <span>
          {nodes.length} nodes / {edges.length} edges
        </span>
      </header>
      <div className="body">
        <aside className="palette">
          <button onClick={() => setNodes([...nodes, makeBox(nodes)])}>+ Box</button>
          <button onClick={() => setNodes([...nodes, makeNote(nodes)])}>+ Note</button>
        </aside>
        <main className="editor">
          <FastNode
            key={nodes.length === seedNodes.length ? "seed" : "live"}
            initialNodes={nodes}
            initialEdges={edges}
            onNodesChange={setNodes}
            onEdgesChange={setEdges}
          />
        </main>
      </div>
    </div>
  );
}

function makeBox(nodes: FlowNode[]): FlowNode {
  return {
    id: `n${nodes.length + 1}`,
    kind: "default",
    position: { x: 240 + nodes.length * 30, y: 200 + nodes.length * 30 },
    data: { label: `Box ${nodes.length + 1}` },
  };
}

function makeNote(nodes: FlowNode[]): FlowNode {
  return {
    id: `n${nodes.length + 1}`,
    kind: "sticky",
    position: { x: 320 + nodes.length * 30, y: 280 + nodes.length * 30 },
    data: { text: "" },
  };
}
```

## The cleaner version (using hooks)

When you want the palette + toolbar to share the editor's hooks (e.g. for undo/redo buttons that reflect `canUndo`), render them inside the editor's tree. The current public surface doesn't accept children directly, so this requires composing with `StoreContext` — a small ergonomic gap to be closed in v1.

Once child support lands, this is the shape:

```tsx
<FastNode initialNodes={...} initialEdges={...}>
  <Toolbar />
  <Palette />
</FastNode>

function Toolbar() {
  const editor = useEditor()
  const nodes = useNodes()
  return (
    <header className="toolbar">
      <button disabled={!editor.canUndo()} onClick={editor.undo}>↶</button>
      <button disabled={!editor.canRedo()} onClick={editor.redo}>↷</button>
      <span>{nodes.length} nodes</span>
    </header>
  )
}

function Palette() {
  const editor = useEditor()
  return (
    <aside className="palette">
      <button onClick={() => editor.addNode(makeBox())}>+ Box</button>
      <button onClick={() => editor.addNode(makeNote())}>+ Note</button>
    </aside>
  )
}
```

`canUndo()` / `canRedo()` aren't reactive — they're plain methods on the imperative API. Today you'd re-derive them by listening to `onNodesChange` (which fires for every push). When v1 lands a `useHistory()` hook, the buttons will auto-update.

## Tip: don't put the palette over the canvas

The viewport handles pointerdown on its full bounds. If you absolutely position your palette _on top_ of the canvas, clicks land on the palette's children — which is fine for buttons, but be aware that the editor's `space + drag` pan mode also works while hovering over a non-button area of an absolutely-positioned overlay unless you set `pointer-events: none` on the overlay's empty regions.

## See also

- [Interactions](../concepts/interactions.md)
- [State and hooks](../concepts/state-and-hooks.md)
