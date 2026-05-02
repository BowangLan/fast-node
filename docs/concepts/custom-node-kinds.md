# Custom node kinds

The two built-in kinds (`default`, `sticky`) cover a lot, but most real apps want their own. A "kind" is a named React renderer the library calls when it encounters a node with that `kind` field.

## Define a kind

```tsx
import { defineNode, type NodeRenderProps } from "fast-node"

type ProcessData = {
  label: string
  status: "idle" | "running" | "done" | "error"
}

const ProcessNode = defineNode<ProcessData>({
  kind: "process",
  render: ({ node, selected }) => (
    <div data-status={node.data.status}>
      <strong>{node.data.label}</strong>
      <small>{node.data.status}</small>
    </div>
  ),
})
```

`defineNode` is just a typed identity helper — it doesn't register anything yet. It exists so TypeScript binds your `data` shape end-to-end.

## Register the kind

Pass a registry to `<FastNode />`:

```tsx
import { FastNode } from "fast-node"

<FastNode
  initialNodes={nodes}
  initialEdges={edges}
  nodeKinds={{
    process: ProcessNode,
  }}
/>
```

`nodeKinds` is merged onto the built-in registry — `default` and `sticky` are still available unless you overwrite them.

## Use the kind

Set `kind: "process"` on any node:

```tsx
const nodes: FlowNode<ProcessData>[] = [
  {
    id: "p1",
    kind: "process",
    position: { x: 0, y: 0 },
    data: { label: "Build", status: "idle" },
  },
]
```

## Anatomy of a renderer

```tsx
function ProcessRenderer({ node, selected }: NodeRenderProps<ProcessData>) {
  return (
    <div className={selected ? "is-selected" : ""}>
      ...
    </div>
  )
}
```

You receive:

- `node` — the full `FlowNode<TData>`. Read `node.data` for your payload.
- `selected` — duplicates `node.selected`, kept as a separate prop for convenience.

What you don't receive (and don't need):

- A wrapper with positioning — the library wraps your renderer in `.fn-node` and applies `transform`.
- Drag handlers — the editor handles drag through pointer capture on the viewport.
- A selection ring — `.is-selected` is added to the wrapping `.fn-node` and the default CSS draws it. Override `.fn-node--<kind>.is-selected` if you want a custom ring.

## Adding ports

Declare static ports on each node:

```tsx
{
  id: "p1",
  kind: "process",
  position: { x: 0, y: 0 },
  data: { label: "Build", status: "idle" },
  ports: [
    { id: "in", side: "left", direction: "in" },
    { id: "ok", side: "right", direction: "out", offset: 0.3, type: "ok" },
    { id: "err", side: "right", direction: "out", offset: 0.7, type: "err" },
  ],
}
```

Edges then reference the port ids:

```tsx
{ id: "e", source: "p1", sourcePort: "ok", target: "next" }
```

If you want port _visuals_ (dots on the node), render them yourself — the library uses ports for edge geometry, not styling. Example:

```tsx
function ProcessRenderer({ node }: NodeRenderProps<ProcessData>) {
  return (
    <div>
      <strong>{node.data.label}</strong>
      {node.ports?.map((p) => (
        <span
          key={p.id}
          className={`fn-port fn-port--${p.direction === "in" ? "in" : "out"}`}
          style={{
            top: p.side === "top" || p.side === "bottom"
              ? undefined
              : `${(p.offset ?? 0.5) * 100}%`,
          }}
        />
      ))}
    </div>
  )
}
```

## Interactivity inside the node

To make a button or input inside the node not trigger a drag, stop pointer propagation:

```tsx
<button onPointerDown={(e) => e.stopPropagation()} onClick={runProcess}>
  Run
</button>
```

If the user clicks on this button, the editor never sees the pointerdown, so no selection / drag begins.

## Mutating data from the renderer

Read state via `useEditor()` (or write directly to the store via `useFlowStore()` if you need lower-level access — not exported by default):

```tsx
function CounterNode({ node }: NodeRenderProps<{ count: number }>) {
  const editor = useEditor()
  return (
    <button
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() =>
        editor.addNode({
          ...node,
          id: `${node.id}-${Date.now()}`,
          position: { x: node.position.x + 40, y: node.position.y + 40 },
          data: { count: node.data.count + 1 },
        })
      }
    >
      +
    </button>
  )
}
```

For mutating an existing node's `data`, today the public API doesn't have a single-call `updateNode(id, patch)` method — open an issue or PR. As a workaround, replace the node via `removeNodes` + `addNode` (each goes through history), or reach into the underlying zustand store for direct mutation.

## See also

- [Nodes](./nodes.md)
- [Edges](./edges.md)
- [Examples → Custom node kind](../examples/custom-node-kind.md)
