# Example: Controlled flow

How to keep the editor's state synced to your own store / API / URL state without losing the snappy internal-state model.

## The pattern

fast-node owns its state. To "control" it from outside, treat the editor as a one-way mirror:

1. Pass `initialNodes` / `initialEdges` from your store
2. Listen to `onNodesChange` / `onEdgesChange` and write back
3. To reset the editor from outside, change its `key` prop — that remounts and re-reads `initial*`

This stays fast (no per-frame round-trips) and lets you save / restore freely.

## Code

```tsx
import { useEffect, useMemo, useState } from "react";
import { FastNode, type FlowEdge, type FlowNode } from "fast-node";

type Doc = { nodes: FlowNode[]; edges: FlowEdge[]; revision: number };

export function ControlledEditor({
  loadDoc,
  saveDoc,
}: {
  loadDoc: () => Promise<Doc>;
  saveDoc: (doc: Omit<Doc, "revision">) => Promise<void>;
}) {
  const [doc, setDoc] = useState<Doc | null>(null);

  useEffect(() => {
    loadDoc().then(setDoc);
  }, [loadDoc]);

  if (!doc) return <p>Loading…</p>;

  return (
    <div style={{ width: "100%", height: "100vh" }}>
      <FastNode
        key={doc.revision} // force remount when revision changes
        initialNodes={doc.nodes}
        initialEdges={doc.edges}
        onNodesChange={(nodes) => save(saveDoc, { nodes, edges: doc.edges })}
        onEdgesChange={(edges) => save(saveDoc, { nodes: doc.nodes, edges })}
      />
    </div>
  );
}

// debounce save calls
const debounceMap = new WeakMap<Function, number>();
function save(
  fn: (doc: { nodes: FlowNode[]; edges: FlowEdge[] }) => unknown,
  doc: { nodes: FlowNode[]; edges: FlowEdge[] },
) {
  const prev = debounceMap.get(fn);
  if (prev) clearTimeout(prev);
  debounceMap.set(
    fn,
    window.setTimeout(() => fn(doc), 400),
  );
}
```

## Loading vs. updating

There are three things you might want to do from outside:

| Outside intent                                    | How to do it                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------- |
| Provide initial graph                             | `initialNodes` / `initialEdges`                                        |
| Save user edits                                   | `onNodesChange` / `onEdgesChange` (debounced)                          |
| Replace the graph entirely (load a different doc) | Change `key` to force remount                                          |
| Apply a small programmatic edit (add a node)      | Render a child of `<FastNode />` that calls `useEditor().addNode(...)` |

## Don't try to mirror state on every change

A common mistake is to keep your own `nodes` array, sync it on `onNodesChange`, and pass `initialNodes={nodes}` through. Because `initial*` is only read when the store is created, this works on first mount but desyncs as soon as the user drags. If you want true two-way sync without remount, you need an imperative bridge — see below.

## Imperative bridge to outside state

```tsx
import { useEffect } from "react"
import { useEditor } from "fast-node"

function ExternalSync({ pendingMutations }: { pendingMutations: Mutation[] }) {
  const editor = useEditor()
  useEffect(() => {
    for (const m of pendingMutations) {
      switch (m.type) {
        case "addNode": editor.addNode(m.node); break
        case "removeNodes": editor.removeNodes(m.ids); break
        ...
      }
    }
  }, [pendingMutations, editor])
  return null
}

<FastNode initialNodes={...} initialEdges={...}>
  <ExternalSync pendingMutations={...} />
</FastNode>
```

Note: `<FastNode />` ignores its own children today — this snippet is a sketch of where the seam will be when child support lands. Until then, render `ExternalSync` _outside_ FastNode but inside the same provider — by composing the editor yourself with `StoreContext`, or by exporting a hook that calls `editor` methods on a useEffect tied to your external state.

## See also

- [State and hooks](../concepts/state-and-hooks.md)
