import type { FlowEdge, FlowNode } from "./lib";

const CELL_W = 216;
const CELL_H = 96;
const COLS = 6;

function gridCell(index: number, originX: number, originY: number): { x: number; y: number } {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return { x: originX + col * CELL_W, y: originY + row * CELL_H };
}

const PEOPLE = [
  "Mira Okonkwo",
  "James Li",
  "Sofia Anders",
  "Diego Vásquez",
  "Amara Nkrumah",
  "Henrik Berg",
  "Yuki Tanaka",
  "Priya Desai",
  "Luca Ferretti",
  "Naledi Molefe",
  "Owen Gallagher",
  "Fatima El-Sayed",
  "Chen Wei",
  "Isabelle Roy",
  "Mateo Costa",
  "Hannah Brooks",
  "Kwame Boateng",
  "Elena Popov",
  "Raj Malhotra",
  "Zoë Kline",
  "Tomas Novák",
  "Aisha Rahman",
] as const;

const COMPANIES = [
  "Helix AI Labs",
  "Northwind Systems",
  "Vertex Inference Co.",
  "Lumen Robotics",
  "Polaris Security",
  "Cedar Health Data",
  "Nimbus Cloud ML",
  "Atlas Semantics",
  "Cascade Analytics",
  "Ironwood Chipworks",
  "Silverthread DevTools",
  "Meridian BioTech",
  "Kestrel Defense Analytics",
  "Harbor Urban Tech",
  "Quill Publishing AI",
  "Fjord Climate Modeling",
  "Riviera Quant Fund",
  "Obsidian Research",
] as const;

const TECHNOLOGIES = [
  "Rust / Tokio",
  "Kubernetes",
  "PostgreSQL + pgvector",
  "Apache Spark",
  "PyTorch",
  "JAX",
  "ONNX Runtime",
  "WebGPU",
  "gRPC + Protobuf",
  "Apache Kafka",
  "Redis Streams",
  "Elasticsearch",
  "Temporal.io",
  "Docker / containerd",
  "Terraform",
  "Prometheus + Grafana",
  "Llama.cpp",
  "vLLM",
  "Ray",
  "DuckDB",
  "Wasmtime",
  "OpenTelemetry",
] as const;

const CONCEPTS = [
  "Retrieval-augmented generation",
  "Mixture-of-experts routing",
  "Low-rank adaptation (LoRA)",
  "Contrastive pretraining",
  "Causal inference under confounding",
  "Differential privacy",
  "Homomorphic encryption (basics)",
  "Knowledge graph embeddings",
  "Transformer length extrapolation",
  "Speculative decoding",
  "Direct preference optimization",
  "Test-time compute scaling",
  "Neural architecture search",
  "Federated learning",
  "Graph neural networks",
  "Bayesian optimization",
  "Program synthesis",
  "Reinforcement learning from feedback",
  "Vector quantization",
  "Continual learning",
] as const;

const PAPERS = [
  "Attention Is All You Need",
  "BERT: Pre-training of Deep Bidirectional Transformers",
  "Language Models are Few-Shot Learners (GPT-3)",
  "Chain-of-Thought Prompting Elicits Reasoning",
  "Retrieval-Augmented Generation for KB-Intensive NLP",
  "LoRA: Low-Rank Adaptation of Large Language Models",
  "Direct Preference Optimization",
  "Scaling Laws for Neural Language Models",
  "Training Compute-Optimal Large Language Models (Chinchilla)",
  "FlashAttention: Fast and Memory-Efficient Exact Attention",
  "QLoRA: Efficient Finetuning of Quantized LLMs",
  "Toolformer: Language Models Can Teach Themselves to Use Tools",
  "Constitutional AI: Harmlessness from AI Feedback",
  "Neural Machine Translation by Jointly Learning to Align and Translate",
  "ResNet: Deep Residual Learning for Image Recognition",
  "Adam: A Method for Stochastic Optimization",
  "Denosing Diffusion Probabilistic Models",
  "CLIP: Learning Transferable Visual Models From Natural Language Supervision",
  "Segment Anything",
  "Graph Attention Networks",
] as const;

function makeDefaultNode(
  id: string,
  index: number,
  originX: number,
  originY: number,
  label: string,
  entityType: string,
  subtitle: string,
): FlowNode {
  const pos = gridCell(index, originX, originY);
  return {
    id,
    kind: "default",
    position: pos,
    data: {
      label,
      description: `${entityType} · ${subtitle}`,
    },
  };
}

let edgeCounter = 0;
function edge(source: string, target: string, label: string): FlowEdge {
  edgeCounter += 1;
  return {
    id: `e-${edgeCounter}`,
    source,
    target,
    kind: "bezier",
    label,
  };
}

export function buildKnowledgeGraph(): {
  nodes: FlowNode[];
  edges: FlowEdge[];
} {
  edgeCounter = 0;
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];

  const origins = {
    people: { x: 48, y: 56 },
    companies: { x: 48 + COLS * 260, y: 56 },
    technologies: { x: 48, y: 56 + 6 * CELL_H + 140 },
    concepts: { x: 48 + COLS * 260, y: 56 + 6 * CELL_H + 140 },
    papers: { x: 48 + COLS * 520, y: 56 },
  };

  for (let i = 0; i < PEOPLE.length; i++) {
    nodes.push(
      makeDefaultNode(
        `person-${i}`,
        i,
        origins.people.x,
        origins.people.y,
        PEOPLE[i]!,
        "Person",
        "Researcher / engineer",
      ),
    );
  }

  for (let i = 0; i < COMPANIES.length; i++) {
    nodes.push(
      makeDefaultNode(
        `company-${i}`,
        i,
        origins.companies.x,
        origins.companies.y,
        COMPANIES[i]!,
        "Company",
        "Org · product & infra",
      ),
    );
  }

  for (let i = 0; i < TECHNOLOGIES.length; i++) {
    nodes.push(
      makeDefaultNode(
        `tech-${i}`,
        i,
        origins.technologies.x,
        origins.technologies.y,
        TECHNOLOGIES[i]!,
        "Technology",
        "Stack / platform",
      ),
    );
  }

  for (let i = 0; i < CONCEPTS.length; i++) {
    nodes.push(
      makeDefaultNode(
        `concept-${i}`,
        i,
        origins.concepts.x,
        origins.concepts.y,
        CONCEPTS[i]!,
        "Concept",
        "Topic · method",
      ),
    );
  }

  for (let i = 0; i < PAPERS.length; i++) {
    nodes.push(
      makeDefaultNode(
        `paper-${i}`,
        i,
        origins.papers.x,
        origins.papers.y,
        PAPERS[i]!,
        "Paper",
        "Publication",
      ),
    );
  }

  nodes.push({
    id: "sticky-legend",
    kind: "sticky",
    position: { x: 48, y: origins.technologies.y + 6 * CELL_H + 80 },
    data: {
      text: "Demo: 103-node knowledge graph (people, companies, technologies, concepts, papers). Pan/zoom across five clusters. Edge labels: works at, cites, builds, integrates, researches, etc.",
    },
  });

  const nPeople = PEOPLE.length;
  const nCompanies = COMPANIES.length;
  const nTech = TECHNOLOGIES.length;
  const nConcepts = CONCEPTS.length;
  const nPapers = PAPERS.length;

  for (let i = 0; i < nPeople; i++) {
    edges.push(edge(`person-${i}`, `company-${i % nCompanies}`, "works at"));
  }

  for (let i = 0; i < nPeople; i++) {
    edges.push(edge(`person-${i}`, `concept-${(i * 5) % nConcepts}`, "researches"));
    if (i % 2 === 0) {
      edges.push(edge(`person-${i}`, `paper-${(i * 3) % nPapers}`, "co-authored"));
    }
  }

  for (let i = 0; i < nCompanies; i++) {
    edges.push(edge(`company-${i}`, `tech-${(i * 2 + 1) % nTech}`, "builds / operates"));
    edges.push(edge(`company-${i}`, `tech-${(i * 5) % nTech}`, "depends on"));
  }

  for (let i = 0; i < nPapers; i++) {
    edges.push(edge(`paper-${i}`, `concept-${(i * 7 + 3) % nConcepts}`, "introduces / formalizes"));
    edges.push(edge(`paper-${i}`, `tech-${(i * 4) % nTech}`, "uses / evaluates"));
    edges.push(edge(`paper-${i}`, `paper-${(i + 1) % nPapers}`, "cites"));
  }

  for (let i = 0; i < nConcepts; i++) {
    edges.push(edge(`concept-${i}`, `concept-${(i + 3) % nConcepts}`, "related to"));
  }

  for (let i = 0; i < nTech; i++) {
    edges.push(edge(`tech-${i}`, `tech-${(i + 4) % nTech}`, "integrates with"));
  }

  for (let i = 0; i < nPapers; i += 2) {
    edges.push(edge(`company-${i % nCompanies}`, `paper-${i}`, "sponsored work on"));
  }

  return { nodes, edges };
}
