# Getting started

## Install

fast-node is currently developed inside this repository. To use it in another project once it ships:

```sh
npm install fast-node
# or
bun add fast-node
```

Peer dependencies: `react@^19`, `react-dom@^19`.

## Minimal example

```tsx
import { FastNode, type FlowEdge, type FlowNode } from "fast-node";

const nodes: FlowNode[] = [
  {
    id: "a",
    kind: "default",
    position: { x: 80, y: 120 },
    data: { label: "Source" },
  },
  {
    id: "b",
    kind: "default",
    position: { x: 360, y: 120 },
    data: { label: "Sink" },
  },
];

const edges: FlowEdge[] = [{ id: "e1", source: "a", target: "b" }];

export function App() {
  return (
    <div style={{ width: "100%", height: "100vh" }}>
      <FastNode initialNodes={nodes} initialEdges={edges} theme="dark" />
    </div>
  );
}
```

That's it — drag, multi-select with shift-click, undo with ⌘Z, pan with two fingers, zoom with pinch.

## Sizing the editor

`<FastNode />` fills its parent. Give the parent a defined width and height:

```tsx
<div style={{ width: 800, height: 600 }}>
  <FastNode initialNodes={nodes} initialEdges={edges} />
</div>
```

For a full-window editor, give `html`, `body`, and `#root` a height of `100%` and avoid scrolling on `body`. The default theme is `"dark"`; pass `theme="light"` if your surrounding UI is light.

## Reading state

Inside the tree rendered by `<FastNode />`, hooks let you read state and call commands:

```tsx
import { useNodes, useSelection, useEditor } from "fast-node";

function Sidebar() {
  const nodes = useNodes();
  const sel = useSelection();
  const editor = useEditor();

  return (
    <aside>
      <p>
        {nodes.length} nodes — {sel.nodeIds.length} selected
      </p>
      <button onClick={() => editor.undo()}>Undo</button>
    </aside>
  );
}
```

The hooks must be used inside a child of `<FastNode />`. To keep your sidebar outside the editor's bounds but still inside its provider, render it as a sibling _within_ `<FastNode />`'s subtree, or push state up using `onNodesChange` (see [Controlled flow](./examples/controlled-flow.md)).

## Next steps

- [Nodes](./concepts/nodes.md) — what a node is and the kinds that ship
- [Custom node kinds](./concepts/custom-node-kinds.md) — register your own renderer
- [Theming](./concepts/theming.md) — tune the look without forking CSS
- [Examples](../docs/README.md#examples) — copy-paste recipes
