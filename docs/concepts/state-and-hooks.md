# State and hooks

fast-node owns its own state. You don't pass `nodes` / `edges` props on every render — you give initial values and listen for changes.

## Mental model

```
┌───────────────────┐
│  <FastNode />     │  owns the store
│   ┌───────────┐   │
│   │ zustand   │   │  ← internal, scoped per editor
│   │  store    │   │
│   └───────────┘   │
└─────┬───────┬─────┘
      │       │
   change   hooks
   events    └── useNodes / useEdges / useSelection / useEditor
   └── onNodesChange / onEdgesChange
```

This is the opposite of `@xyflow/react`'s controlled mode. We chose this because controlled mode is the source of most of the boilerplate in node editors — each interaction must round-trip through user code or you get jank. Internal state with change events keeps drag/select/undo at framerate without any user wiring.

## Reading state

The hooks below all subscribe via zustand. They must be called inside a child of `<FastNode />`.

```tsx
import { useNodes, useEdges, useSelection, useEditor } from "fast-node"

function Sidebar() {
  const nodes = useNodes()        // FlowNode[]
  const edges = useEdges()        // FlowEdge[]
  const sel = useSelection()      // { nodeIds, edgeIds }
  const editor = useEditor()      // imperative API
  ...
}
```

`useSelection` derives `nodeIds` / `edgeIds` from the source-of-truth `selected` flag on each node/edge. It re-renders on every state change — fine for a sidebar, but don't put it inside the per-node renderer (use `node.selected` from props instead).

## Writing state

`useEditor()` returns an imperative API:

```ts
type EditorApi = {
  addNode(node: FlowNode): void;
  removeNodes(ids: string[]): void;
  addEdge(edge: FlowEdge): void;
  removeEdges(ids: string[]): void;
  connect(c: Connection): void; // adds an edge if both sides exist
  selectNodes(ids: string[], additive?: boolean): void;
  selectAll(): void;
  clearSelection(): void;
  undo(): void;
  redo(): void;
  canUndo(): boolean;
  canRedo(): boolean;
  setViewport(v: { x: number; y: number; zoom: number }): void;
  panTo(target: { x: number; y: number }): void;
};
```

Every mutating method is undoable except selection changes (selection is excluded from history to match Figma's behavior).

## Listening for changes

To sync state to a backend or push it to URL state, subscribe at the editor boundary:

```tsx
<FastNode
  initialNodes={nodes}
  initialEdges={edges}
  onNodesChange={(next) => save({ nodes: next })}
  onEdgesChange={(next) => save({ edges: next })}
/>
```

Changes are emitted on every store update where the array identity changes. They are **not debounced** — for save calls, debounce in user code.

## Why not pass `nodes` and `edges` as props?

Because internal state lets us:

- Avoid prop-drilling 5 layers deep on every drag frame
- Coalesce drag updates into a single history entry (see [Interactions](./interactions.md#undoredo))
- Keep selection out of your reducer / store

If you really want props-driven state, treat the editor as a one-way mirror: pass `key` to remount when your data changes, and let `onNodesChange` flow back to your store. See [Examples → Controlled flow](../examples/controlled-flow.md).

## Multiple editors on a page

Each `<FastNode />` creates its own scoped store and its own undo history. Two editors mounted side-by-side don't interfere.

## See also

- [Interactions](./interactions.md) — what triggers state changes
- [Examples → Controlled flow](../examples/controlled-flow.md)
