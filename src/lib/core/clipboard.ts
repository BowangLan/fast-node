import type { FlowEdge, FlowNode } from "./types";

/**
 * JSON envelope for cross-tab clipboard payloads. The `kind` discriminator and
 * version make it safe to read from `navigator.clipboard.readText()` without
 * accidentally pasting foreign text as nodes.
 */
export type ClipboardEnvelopeV1 = {
  kind: "fast-node/clipboard";
  v: 1;
  payload: ClipboardPayload;
};

export type ClipboardPayload = {
  nodes: FlowNode[];
  edges: FlowEdge[];
};

export const CLIPBOARD_KIND = "fast-node/clipboard";
export const CLIPBOARD_VERSION = 1 as const;

/** In-memory fallback used when `navigator.clipboard` is unavailable
 *  (non-secure context, jsdom test envs, denied permissions). */
let memoryClipboard: ClipboardPayload | null = null;

export function setMemoryClipboard(payload: ClipboardPayload | null): void {
  memoryClipboard = payload;
}

export function getMemoryClipboard(): ClipboardPayload | null {
  return memoryClipboard;
}

export function encodeClipboard(payload: ClipboardPayload): string {
  const env: ClipboardEnvelopeV1 = {
    kind: CLIPBOARD_KIND,
    v: CLIPBOARD_VERSION,
    payload,
  };
  return JSON.stringify(env);
}

export function decodeClipboard(text: string): ClipboardPayload | null {
  try {
    const parsed = JSON.parse(text) as Partial<ClipboardEnvelopeV1>;
    if (!parsed || parsed.kind !== CLIPBOARD_KIND) return null;
    if (parsed.v !== CLIPBOARD_VERSION) return null;
    const payload = parsed.payload;
    if (!payload || !Array.isArray(payload.nodes) || !Array.isArray(payload.edges)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Rewrite ids on a freshly-pasted payload so it never collides with the
 * existing graph. Internal edges (whose endpoints are both in the payload)
 * are kept and rewired to the new ids; edges referencing absent endpoints
 * are dropped. Optionally offset positions (e.g. on duplicate).
 */
export function rewritePayloadIds(
  payload: ClipboardPayload,
  options: { offset?: { x: number; y: number }; newId?: () => string } = {},
): ClipboardPayload {
  const { offset = { x: 0, y: 0 }, newId = defaultNewId } = options;
  const nodeIdMap = new Map<string, string>();
  const nodes: FlowNode[] = payload.nodes.map((n) => {
    const fresh = newId();
    nodeIdMap.set(n.id, fresh);
    return {
      ...n,
      id: fresh,
      position: { x: n.position.x + offset.x, y: n.position.y + offset.y },
      // strip parent links that point outside the pasted set; preserve
      // internal parent links by remapping after the loop.
      parentId: undefined,
      selected: false,
    };
  });
  // second pass: remap internal parent references
  for (let i = 0; i < payload.nodes.length; i++) {
    const original = payload.nodes[i];
    const remappedParent = original.parentId ? nodeIdMap.get(original.parentId) : undefined;
    if (remappedParent) {
      nodes[i] = { ...nodes[i], parentId: remappedParent };
    }
  }

  const edges: FlowEdge[] = [];
  for (const e of payload.edges) {
    const newSource = nodeIdMap.get(e.source);
    const newTarget = nodeIdMap.get(e.target);
    if (!newSource || !newTarget) continue; // drop edges that escape the set
    edges.push({
      ...e,
      id: newId(),
      source: newSource,
      target: newTarget,
      selected: false,
    });
  }

  return { nodes, edges };
}

function defaultNewId(): string {
  return `n_${Math.random().toString(36).slice(2, 10)}`;
}
