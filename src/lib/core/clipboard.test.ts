import { describe, expect, it } from "vitest";
import {
  decodeClipboard,
  encodeClipboard,
  rewritePayloadIds,
  type ClipboardPayload,
} from "./clipboard";
import type { FlowEdge, FlowNode } from "./types";

const samplePayload: ClipboardPayload = {
  nodes: [
    { id: "a", kind: "default", position: { x: 10, y: 10 }, data: { label: "A" } },
    {
      id: "b",
      kind: "default",
      position: { x: 60, y: 10 },
      data: { label: "B" },
      parentId: "a",
    },
    { id: "c", kind: "default", position: { x: 110, y: 10 }, data: { label: "C" } },
  ],
  edges: [
    { id: "ab", source: "a", target: "b" },
    { id: "bc", source: "b", target: "c" },
    // edge that points outside the payload — must be dropped on rewrite
    { id: "bx", source: "b", target: "OUTSIDE" } as FlowEdge,
  ],
};

describe("encode/decode envelope", () => {
  it("round-trips a payload through the envelope", () => {
    const text = encodeClipboard(samplePayload);
    const decoded = decodeClipboard(text);
    expect(decoded).toEqual(samplePayload);
  });

  it("returns null for foreign text", () => {
    expect(decodeClipboard("hello world")).toBeNull();
    expect(decodeClipboard(JSON.stringify({ kind: "other", v: 1, payload: {} }))).toBeNull();
    expect(
      decodeClipboard(JSON.stringify({ kind: "fast-node/clipboard", v: 99, payload: {} })),
    ).toBeNull();
  });

  it("rejects malformed JSON without throwing", () => {
    expect(decodeClipboard("{not json")).toBeNull();
  });
});

describe("rewritePayloadIds", () => {
  it("assigns fresh ids and remaps internal edges", () => {
    let counter = 0;
    const fresh = () => `id${counter++}`;
    const out = rewritePayloadIds(samplePayload, { newId: fresh });

    // 3 nodes + 2 surviving edges = 5 fresh ids
    expect(counter).toBe(5);

    expect(out.nodes.map((n) => n.id)).toEqual(["id0", "id1", "id2"]);
    expect(out.edges.map((e) => e.id)).toEqual(["id3", "id4"]);
    expect(out.edges).toHaveLength(2); // OUTSIDE-pointing edge dropped

    // internal edges are rewired to the new ids
    expect(out.edges[0]).toMatchObject({ source: "id0", target: "id1" });
    expect(out.edges[1]).toMatchObject({ source: "id1", target: "id2" });

    // parentId remapped
    expect(out.nodes[1].parentId).toBe("id0");

    // selection cleared on paste
    expect(out.nodes.every((n) => !n.selected)).toBe(true);
    expect(out.edges.every((e) => !e.selected)).toBe(true);
  });

  it("preserves relative positions and applies offset", () => {
    const out = rewritePayloadIds(samplePayload, { offset: { x: 100, y: 50 } });
    expect(out.nodes[0].position).toEqual({ x: 110, y: 60 });
    expect(out.nodes[1].position).toEqual({ x: 160, y: 60 });
    expect(out.nodes[2].position).toEqual({ x: 210, y: 60 });
  });

  it("strips parent links that escape the payload", () => {
    const orphan: FlowNode = {
      id: "child",
      kind: "default",
      position: { x: 0, y: 0 },
      data: {},
      parentId: "external-parent",
    };
    const out = rewritePayloadIds({ nodes: [orphan], edges: [] });
    expect(out.nodes[0].parentId).toBeUndefined();
  });

  it("does not mutate the input payload", () => {
    const before = JSON.stringify(samplePayload);
    rewritePayloadIds(samplePayload, { offset: { x: 5, y: 5 } });
    expect(JSON.stringify(samplePayload)).toBe(before);
  });
});
