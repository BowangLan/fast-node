import {
  FastNode,
  defineNode,
  useEditor,
  type FlowEdge,
  type FlowNode,
  type NodeRenderProps,
} from "../../lib";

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
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          // replace-in-place pattern: v0 has no updateNode(id, patch)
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
  {
    id: "t3",
    kind: "task",
    position: { x: 220, y: 240 },
    data: { label: "Deploy", status: "idle" },
  },
];

const initialEdges: FlowEdge[] = [{ id: "e1", source: "t1", target: "t2" }];

const styles = `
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
`;

export default function CustomNodeKind() {
  return (
    <div style={{ width: "100%", height: "100%" }}>
      <style>{styles}</style>
      <FastNode
        initialNodes={initialNodes}
        initialEdges={initialEdges}
        nodeKinds={{ task: TaskNode }}
      />
    </div>
  );
}
