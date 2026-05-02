import { useState } from "react";
import "./App.css";
import { FastNode, type FlowEdge, type FlowNode } from "./lib";
import { buildKnowledgeGraph } from "./knowledgeGraphDataset";

const { nodes: initialNodes, edges: initialEdges } = buildKnowledgeGraph();

export default function App() {
  const [nodes, setNodes] = useState<FlowNode[]>(() => [...initialNodes]);
  const [edges, setEdges] = useState<FlowEdge[]>(() => [...initialEdges]);

  return (
    <div className="demo-app">
      <Toolbar count={nodes.length} edgeCount={edges.length} />
      <div className="demo-editor">
        <FastNode
          initialNodes={initialNodes}
          initialEdges={initialEdges}
          onNodesChange={setNodes}
          onEdgesChange={setEdges}
          theme="dark"
        />
      </div>
    </div>
  );
}

function Toolbar({ count, edgeCount }: { count: number; edgeCount: number }) {
  return (
    <div className="demo-toolbar">
      <strong>fast-node</strong>
      <span className="demo-hint">
        Knowledge graph — people, companies, technologies, concepts, papers (clustered layout) ·{" "}
        {count} nodes · {edgeCount} labeled edges
      </span>
      <div className="demo-spacer" />
      <span className="demo-hint">
        drag = move · shift+click = additive · drag bg = box-select · space+drag = pan · ⌘Z / ⌘⇧Z ·
        ⌫ = delete
      </span>
    </div>
  );
}
