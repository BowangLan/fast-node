# Example: Sticky-note whiteboard

A minimal whiteboard — pan/zoom + sticky notes, no edges, light theme.

## Goal

A familiar idea-board: lay sticky notes around an infinite canvas, drag them, type into them, undo. No edges, no ports. Use the built-in `sticky` kind.

## Code

```tsx
import { FastNode, type FlowNode, type StickyNodeData } from "fast-node";

const initialNodes: FlowNode<StickyNodeData>[] = [
  {
    id: "s1",
    kind: "sticky",
    position: { x: 80, y: 80 },
    data: { text: "Project goals", color: "#ffe599" },
  },
  {
    id: "s2",
    kind: "sticky",
    position: { x: 320, y: 80 },
    data: { text: "Open questions", color: "#fbc4d4" },
  },
  {
    id: "s3",
    kind: "sticky",
    position: { x: 80, y: 280 },
    data: { text: "Decisions made", color: "#b6e3a3" },
  },
];

export function Whiteboard() {
  return (
    <div style={{ width: "100%", height: "100vh", background: "#f6f4ef" }}>
      <FastNode initialNodes={initialNodes} initialEdges={[]} theme="light" />
    </div>
  );
}
```

## Light theme + paper-feel background

Wrap the editor in a div with a paper-ish background. Override CSS variables for a softer look:

```css
.whiteboard {
  --fn-bg: transparent; /* let the wrapper bg show */
  --fn-bg-grid-dot: rgba(0, 0, 0, 0.08);
  --fn-fg: #333;
  --fn-selection-bg: rgba(0, 0, 0, 0.04);
  --fn-selection-border: rgba(0, 0, 0, 0.4);
  background: #f6f4ef;
  width: 100%;
  height: 100vh;
}
```

```tsx
<div className="whiteboard">
  <FastNode theme="light" initialNodes={initialNodes} initialEdges={[]} />
</div>
```

Sticky color is per-note via `data.color`. To set a default sticky color, override `--fn-sticky-bg` on the wrapper.

## Adding new notes

If you want a "new sticky" button, render it next to the editor and use `useEditor()` from a child of `<FastNode />`. (See [Palette and toolbar](./palette-and-toolbar.md) for the seam today.) Until then, push new stickies through `onNodesChange` from outside:

```tsx
const [nodes, setNodes] = useState(initialNodes);

const addNote = () =>
  setNodes((cur) => [
    ...cur,
    {
      id: `s${cur.length + 1}`,
      kind: "sticky",
      position: { x: 200 + cur.length * 24, y: 200 + cur.length * 24 },
      data: { text: "" },
    } satisfies FlowNode<StickyNodeData>,
  ]);

return (
  <>
    <button className="floating-fab" onClick={addNote}>
      + Note
    </button>
    <FastNode key={nodes.length} initialNodes={nodes} initialEdges={[]} onNodesChange={setNodes} />
  </>
);
```

Note the `key={nodes.length}` — when the parent appends a note, this remounts the editor with the larger `initialNodes`. Drag updates from inside still flow back through `onNodesChange`. This is a v0 ergonomic gap; once `<FastNode />` accepts children, you'd skip remount.

## Things you can't do yet

- Resize a sticky by dragging its corner (planned)
- Connect stickies with edges (`<FastNode />` will draw any edges you supply, but the sticky kind has no ports — and drag-to-connect isn't built)
- Group stickies into a colored region (`GroupNode` is planned)

## See also

- [Theming](../concepts/theming.md)
- [Nodes → sticky](../concepts/nodes.md#sticky)
