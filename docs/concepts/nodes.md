# Nodes

A node is a positioned visual element with arbitrary `data` and a `kind` that determines how it renders.

## Shape

```ts
type FlowNode<TData = unknown> = {
  id: string
  kind: NodeKind            // "default" | "sticky" | string
  position: { x: number; y: number }
  data: TData
  width?: number            // measured automatically, or override here
  height?: number
  selected?: boolean        // managed by the library
  ports?: Port[]
  parentId?: string         // reserved for grouping
  draggable?: boolean       // default true
  selectable?: boolean      // default true
}
```

`position` is in **world coordinates** (not screen pixels). The viewport transforms world to screen with pan + zoom.

`data` is the user-defined payload — labels, computed values, anything your renderer needs.

## Built-in kinds

### `default`

A simple boxed node with a title, optional description, and one input port + one output port.

```tsx
{
  id: "n1",
  kind: "default",
  position: { x: 0, y: 0 },
  data: { label: "Hello", description: "world" },
}
```

`data` shape:

```ts
type DefaultNodeData = {
  label?: string
  description?: string
}
```

### `sticky`

A note with editable text. Text edits go through the store but are not pushed to undo history (matches Figma — text edits in shapes are atomic at blur, not per-keystroke).

```tsx
{
  id: "note1",
  kind: "sticky",
  position: { x: 100, y: 400 },
  data: { text: "Don't forget to validate inputs" },
}
```

`data` shape:

```ts
type StickyNodeData = {
  text?: string
  color?: string  // CSS color, overrides --fn-sticky-bg
}
```

## Anatomy of a custom node

Every node renderer receives a strongly-typed component:

```ts
type NodeRenderProps<TData> = {
  node: FlowNode<TData>
  selected: boolean
}
```

Render whatever React you want inside. The library handles selection rings, drag, and positioning for you.

```tsx
function MyNode({ node }: NodeRenderProps<{ count: number }>) {
  return <div>Count: {node.data.count}</div>
}
```

Register it via [`defineNode`](./custom-node-kinds.md).

## What you don't manage

You don't manage:

- Position updates from drag — the library writes them back to the store
- Selection state — handled by viewport interactions and reflected in `node.selected`
- Width / height measurement — a `ResizeObserver` writes the measured size back as `node.width`/`node.height`

You do own `data` — every other field is structural.

## Pointer events inside a node

By default, pointer events on a node bubble up to the editor for selection / drag. If you want a region of your node to be interactive (a button, an inline input) without starting a drag, stop propagation on `pointerdown`:

```tsx
<button onPointerDown={(e) => e.stopPropagation()} onClick={...}>
  Run
</button>
```

The built-in `StickyNode` does exactly this for its `<textarea>`.

## See also

- [Edges](./edges.md)
- [Custom node kinds](./custom-node-kinds.md)
- [Examples → custom node kind](../examples/custom-node-kind.md)
