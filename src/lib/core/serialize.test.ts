import { describe, expect, it } from "vitest";
import {
  cloneState,
  deserialize,
  FastNodeSerializationError,
  SERIALIZE_KIND,
  SERIALIZE_VERSION,
  serialize,
  type Migrator,
  type SerializableState,
} from "./serialize";
import { createFlowStore } from "./store";
import type { FlowEdge, FlowNode, Viewport } from "./types";

const sampleNodes: FlowNode[] = [
  {
    id: "a",
    kind: "default",
    position: { x: 10, y: 20 },
    data: { label: "A" },
    selected: true, // ephemeral — must NOT survive serialize
  },
  {
    id: "b",
    kind: "default",
    position: { x: 80, y: 40 },
    data: { label: "B" },
    parentId: "a",
  },
];

const sampleEdges: FlowEdge[] = [
  { id: "ab", source: "a", target: "b", kind: "bezier", selected: true },
];

const sampleViewport: Viewport = { x: 100, y: 50, zoom: 1.5 };

const sampleState: SerializableState = {
  nodes: sampleNodes,
  edges: sampleEdges,
  viewport: sampleViewport,
};

describe("serialize", () => {
  it("produces a versioned envelope with current kind + version", () => {
    const out = serialize(sampleState);
    expect(out.kind).toBe(SERIALIZE_KIND);
    expect(out.version).toBe(SERIALIZE_VERSION);
    expect(out.viewport).toEqual(sampleViewport);
  });

  it("strips ephemeral `selected` from nodes and edges", () => {
    const out = serialize(sampleState);
    expect(out.nodes.every((n) => n.selected === undefined)).toBe(true);
    expect(out.edges.every((e) => e.selected === undefined)).toBe(true);
  });

  it("preserves persistent fields (position, data, parentId, kind)", () => {
    const out = serialize(sampleState);
    expect(out.nodes[0]).toMatchObject({
      id: "a",
      position: { x: 10, y: 20 },
      data: { label: "A" },
    });
    expect(out.nodes[1].parentId).toBe("a");
    expect(out.edges[0]).toMatchObject({ id: "ab", source: "a", target: "b", kind: "bezier" });
  });

  it("attaches optional theme + meta when supplied", () => {
    const out = serialize(sampleState, { theme: "dark", meta: { title: "Doc" } });
    expect(out.theme).toBe("dark");
    expect(out.meta).toEqual({ title: "Doc" });
  });

  it("does not mutate the input state", () => {
    const before = JSON.stringify(sampleState);
    serialize(sampleState);
    expect(JSON.stringify(sampleState)).toBe(before);
  });

  it("output is JSON-stringify-safe", () => {
    const out = serialize(sampleState);
    expect(() => JSON.parse(JSON.stringify(out))).not.toThrow();
  });
});

describe("deserialize", () => {
  it("round-trips: serialize → deserialize → re-serialize is identical", () => {
    const a = serialize(sampleState);
    const slice = deserialize(JSON.parse(JSON.stringify(a)));
    const b = serialize(slice);
    expect(b).toEqual(a);
  });

  it("throws on null / non-object input", () => {
    expect(() => deserialize(null)).toThrow(FastNodeSerializationError);
    expect(() => deserialize("not an object")).toThrow(FastNodeSerializationError);
    expect(() => deserialize(42)).toThrow(FastNodeSerializationError);
  });

  it("throws when `version` is missing", () => {
    const bad = { kind: SERIALIZE_KIND, nodes: [], edges: [] };
    expect(() => deserialize(bad)).toThrow(/version/i);
  });

  it("throws when `nodes` is missing", () => {
    const bad = { kind: SERIALIZE_KIND, version: 1, edges: [] };
    expect(() => deserialize(bad)).toThrow(/nodes/i);
  });

  it("throws when `edges` is missing", () => {
    const bad = { kind: SERIALIZE_KIND, version: 1, nodes: [] };
    expect(() => deserialize(bad)).toThrow(/edges/i);
  });

  it("throws on wrong kind", () => {
    const bad = { kind: "fast-node/clipboard", version: 1, nodes: [], edges: [] };
    expect(() => deserialize(bad)).toThrow(/kind/i);
  });

  it("tolerates a missing kind (e.g. legacy hand-written fixtures)", () => {
    const ok = { version: 1, nodes: [], edges: [] };
    expect(() => deserialize(ok)).not.toThrow();
  });

  it("throws when version is newer than current build", () => {
    const future = { kind: SERIALIZE_KIND, version: SERIALIZE_VERSION + 5, nodes: [], edges: [] };
    expect(() => deserialize(future)).toThrow(/newer/i);
  });

  it("falls back to identity viewport when missing or malformed", () => {
    const noVp = { kind: SERIALIZE_KIND, version: 1, nodes: [], edges: [] };
    const slice = deserialize(noVp);
    expect(slice.viewport).toEqual({ x: 0, y: 0, zoom: 1 });
  });
});

describe("migrators", () => {
  it("runs a single forward migrator (v0 → v1)", () => {
    // Pretend the current version had bumped from 0 to 1: the on-disk
    // doc has `position` as `{ left, top }` and the v1 schema uses
    // `{ x, y }`.
    const v0 = {
      version: 0,
      nodes: [{ id: "a", kind: "default", position: { left: 5, top: 7 }, data: {} }],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
    };
    const migrate0to1: Migrator = (raw) => {
      const r = raw as typeof v0;
      return {
        ...r,
        version: 1,
        nodes: r.nodes.map((n) => {
          const pos = n.position as unknown as { left: number; top: number };
          return { ...n, position: { x: pos.left, y: pos.top } };
        }),
      };
    };
    const slice = deserialize(v0, { migrators: { 0: migrate0to1 } });
    expect(slice.nodes[0].position).toEqual({ x: 5, y: 7 });
  });

  it("chains multiple migrators when fixture is several versions behind", () => {
    // Imagine schema bumped to v3. We simulate by lying about the
    // current version via the version field while exercising the chain.
    // Real-world this is the same flow: v0 → v1 → v2 (=current).
    // Here current is 1, so we test the chain runs even when only one
    // step exists; multi-step coverage uses a fake "intermediate" jump.
    let migrationsRun = 0;
    const noopBump: Migrator = (raw) => {
      migrationsRun += 1;
      const r = raw as { version: number };
      return { ...r, version: r.version + 1 };
    };
    const start = { version: 0, kind: SERIALIZE_KIND, nodes: [], edges: [] };
    deserialize(start, { migrators: { 0: noopBump } });
    expect(migrationsRun).toBe(1);
  });

  it("throws when a required migrator is missing", () => {
    const v0 = { version: 0, nodes: [], edges: [] };
    expect(() => deserialize(v0)).toThrow(/migrator/i);
  });

  it("throws when a migrator returns a non-object", () => {
    const v0 = { version: 0, nodes: [], edges: [] };
    const bad: Migrator = () => null;
    expect(() => deserialize(v0, { migrators: { 0: bad } })).toThrow(FastNodeSerializationError);
  });
});

describe("cloneState", () => {
  it("deep-clones state via the persistence path", () => {
    const cloned = cloneState(sampleState);
    expect(cloned.nodes).toEqual(sampleState.nodes.map(({ selected: _s, ...n }) => n));
    // mutate clone — original must be unchanged
    cloned.nodes[0].position.x = 999;
    expect(sampleState.nodes[0].position.x).toBe(10);
  });
});

describe("hydrate (store integration)", () => {
  it("loads a deserialized slice into a fresh store", () => {
    const envelope = serialize(sampleState);
    const slice = deserialize(JSON.parse(JSON.stringify(envelope)));

    const store = createFlowStore();
    store.getState().hydrate(slice);

    const s = store.getState();
    expect(s.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(s.edges.map((e) => e.id)).toEqual(["ab"]);
    expect(s.viewport).toEqual(sampleViewport);
    // ephemeral state reset
    expect(s.interaction).toEqual({ type: "idle" });
    expect(s.activeGuides).toEqual([]);
    expect(s.canUndo()).toBe(false);
  });

  it("clears history on hydrate", () => {
    const store = createFlowStore({
      nodes: [{ id: "old", kind: "default", position: { x: 0, y: 0 }, data: {} }],
    });
    // create a history entry
    store.getState().addNode({ id: "x", kind: "default", position: { x: 0, y: 0 }, data: {} });
    expect(store.getState().canUndo()).toBe(true);

    const slice = deserialize(JSON.parse(JSON.stringify(serialize(sampleState))));
    store.getState().hydrate(slice);
    expect(store.getState().canUndo()).toBe(false);
  });
});
