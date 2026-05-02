# Example: Custom node kind

A "task" node with a status badge, a "Run" button, and typed `data`.

## Goal

```
┌────────────────┐
│ Build          │
│ status: idle   │
│ ┌────┐         │
│ │Run │         │
│ └────┘         │
└────────────────┘
```

Clicking **Run** advances `status` through `idle → running → done`.

## Code

```tsx
import {
  FastNode,
  defineNode,
  useEditor,
  type FlowEdge,
  type FlowNode,
  type NodeRenderProps,
} from "fast-node";

type TaskData = {
  label: string;
  status: "idle" | "running" | "done";
};

const nextStatus: Record<TaskData["status"], TaskData["status"]> = {
  idle: "running",
  running: "done",
  done: "idle",
};

function TaskRenderer({ node }: NodeRenderProps<TaskData>) {
  const editor = useEditor();
  return (
    <div className="task-node" data-status={node.data.status}>
      <strong>{node.data.label}</strong>
      <small>status: {node.data.status}</small>
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          // replace-in-place pattern for now
          editor.removeNodes([node.id]);
          editor.addNode({
            ...node,
            data: { ...node.data, status: nextStatus[node.data.status] },
          });
        }}
      >
        Run
      </button>
    </div>
  );
}

const TaskNode = defineNode<TaskData>({ kind: "task", render: TaskRenderer });

const initialNodes: FlowNode<TaskData>[] = [
  {
    id: "t1",
    kind: "task",
    position: { x: 80, y: 80 },
    data: { label: "Build", status: "idle" },
  },
  {
    id: "t2",
    kind: "task",
    position: { x: 360, y: 80 },
    data: { label: "Test", status: "idle" },
  },
];

const initialEdges: FlowEdge[] = [{ id: "e1", source: "t1", target: "t2" }];

export function App() {
  return (
    <div style={{ width: "100%", height: "100vh" }}>
      <FastNode
        initialNodes={initialNodes}
        initialEdges={initialEdges}
        nodeKinds={{ task: TaskNode }}
      />
    </div>
  );
}
```

## Styling

Add a `.task-node` rule. CSS variables let it match the surrounding theme:

```css
.task-node {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 180px;
}

.task-node[data-status="running"] {
  outline: 2px solid #f5b400;
}
.task-node[data-status="done"] {
  outline: 2px solid #4cd862;
}

.task-node button {
  align-self: flex-start;
  background: var(--fn-port-bg);
  color: var(--fn-fg);
  border: none;
  border-radius: 6px;
  padding: 4px 10px;
  font: inherit;
  cursor: pointer;
}
```

## Why the `removeNodes` + `addNode` dance?

v0 doesn't ship a single-call `updateNode(id, patch)` method. The remove+add pattern works and goes through undo/redo cleanly (one undo restores the previous state).

For high-frequency updates (animation, live status streams), reach into the store directly through `useFlowStore()` and call `setState`. That bypasses history — appropriate for ephemeral state.

## See also

- [Custom node kinds](../concepts/custom-node-kinds.md)
- [Nodes](../concepts/nodes.md)
