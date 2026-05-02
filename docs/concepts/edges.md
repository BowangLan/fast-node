# Edges

An edge connects two nodes. Edges are rendered to a single canvas in screen space — pan, zoom, and node drag redraw them at 60fps.

## Shape

```ts
type FlowEdge = {
  id: string
  source: string            // node id
  target: string            // node id
  sourcePort?: string       // port id on source node
  targetPort?: string       // port id on target node
  kind?: "bezier" | "step" | "straight"  // default "bezier"
  selected?: boolean
  label?: string            // reserved
  data?: unknown
}
```

If `sourcePort` / `targetPort` are omitted, the edge connects from the right side of the source node to the left side of the target node.

## Edge kinds

The default is `bezier`. `step` and `straight` are reserved type literals; only `bezier` is rendered today.

## Ports

A port is an attachment point on a node. Ports live on `FlowNode.ports` and are referenced by id from edges.

```ts
type Port = {
  id: string
  side: "top" | "right" | "bottom" | "left"
  offset?: number          // 0..1 along the side, default 0.5
  type?: string            // arbitrary type tag for connection rules
  direction: "in" | "out"  // accept incoming, or produce outgoing
  label?: string
}
```

Example: a node with two outputs:

```tsx
{
  id: "split",
  kind: "default",
  position: { x: 0, y: 0 },
  data: { label: "Split" },
  ports: [
    { id: "in",  side: "left",  direction: "in" },
    { id: "ok",  side: "right", direction: "out", offset: 0.3 },
    { id: "err", side: "right", direction: "out", offset: 0.7 },
  ],
}
```

An edge connects to a specific port:

```ts
{ id: "e1", source: "split", sourcePort: "ok", target: "downstream" }
```

If a node has no `ports`, the library uses the right-of-source / left-of-target fallback.

## Drawing path

Edges render to a `<canvas>` overlaid on the viewport. The canvas is sized to the viewport rect and DPR-aware. The canvas applies the viewport transform internally so edge math stays in world coordinates.

This means:

- Edge style updates (selection, color) require a redraw — handled automatically when `nodes`, `edges`, or `viewport` change in the store.
- Edges can't be DOM-styled per element. Style them through the [theming variables](./theming.md) `--fn-edge-color` and `--fn-edge-selected`.

## What's not built yet

- **Drag-to-connect.** Ports render but you can't drag from a port to another to create an edge. v0 expects edges to be supplied via `initialEdges` or programmatically via `editor.addEdge(...)`.
- **Edge selection by click.** The selection model only handles nodes today.
- **Edge labels.** Field exists, not rendered.

## See also

- [Nodes](./nodes.md)
- [Theming → edge variables](./theming.md#edges)
