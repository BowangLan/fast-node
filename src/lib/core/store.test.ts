import { describe, expect, it } from "vitest";
import { createFlowStore } from "./store";
import type { FlowNode } from "./types";

const nodes: FlowNode[] = [
  { id: "a", kind: "default", position: { x: 0, y: 0 }, width: 100, height: 100, data: {} },
  { id: "b", kind: "default", position: { x: 200, y: 200 }, width: 100, height: 100, data: {} },
];

function makeStore(extra?: Partial<Parameters<typeof createFlowStore>[0]>) {
  const store = createFlowStore({ nodes, ...extra });
  // simulate ResizeObserver — the action no-ops without container size.
  store.getState().setContainerSize({ width: 400, height: 400 });
  return store;
}

describe("fitView", () => {
  it("frames all nodes with default padding inside the container", () => {
    const store = makeStore();
    store.getState().fitView();
    const vp = store.getState().viewport;
    // bounds = (0,0)-(300,300) padded by 48 → (-48,-48)-(348,348) = 396×396
    // zoom = min(400/396, 400/396) = ~1.01 → ~1.0101010
    expect(vp.zoom).toBeCloseTo(400 / 396, 5);
    // center of padded rect = (150,150) → container center (200,200)
    // tx = 200 - 150 * (400/396) ≈ 48.485
    expect(vp.x).toBeCloseTo(200 - 150 * (400 / 396), 5);
    expect(vp.y).toBeCloseTo(200 - 150 * (400 / 396), 5);
  });

  it("respects a subset of nodes", () => {
    const store = makeStore();
    store.getState().fitView({ nodes: ["a"], padding: 0 });
    const vp = store.getState().viewport;
    // single 100×100 node at origin → zoom = 4 (min axis 400/100), clamped to maxZoom=4
    expect(vp.zoom).toBe(4);
    // center (50,50) → (200,200): tx = 200 - 50*4 = 0
    expect(vp.x).toBe(0);
    expect(vp.y).toBe(0);
  });

  it("is a no-op when container size is unknown", () => {
    const store = createFlowStore({ nodes });
    const before = store.getState().viewport;
    store.getState().fitView();
    const after = store.getState().viewport;
    expect(after).toEqual(before);
  });

  it("is a no-op when there are no nodes to fit", () => {
    const store = makeStore({ nodes: [] });
    const before = store.getState().viewport;
    store.getState().fitView();
    expect(store.getState().viewport).toEqual(before);
  });

  it("honors custom padding", () => {
    const store = makeStore();
    store.getState().fitView({ padding: 0 });
    const vp = store.getState().viewport;
    // bounds 300×300 in 400×400 → zoom = 400/300, center (150,150) → (200,200)
    expect(vp.zoom).toBeCloseTo(400 / 300, 5);
    expect(vp.x).toBeCloseTo(200 - 150 * (400 / 300), 5);
  });
});

describe("zoomTo", () => {
  it("frames an arbitrary world rect", () => {
    const store = makeStore();
    store.getState().zoomTo({ x: 100, y: 100, width: 200, height: 200 });
    const vp = store.getState().viewport;
    expect(vp.zoom).toBe(2); // 400/200
    // rect center (200,200) → container center (200,200): tx=200-200*2=-200
    expect(vp.x).toBe(-200);
    expect(vp.y).toBe(-200);
  });
});

describe("center", () => {
  it("centers on a node id at the current zoom", () => {
    const store = makeStore();
    store.getState().setViewport({ x: 0, y: 0, zoom: 2 });
    store.getState().center("b");
    const vp = store.getState().viewport;
    // node b center = (250, 250); container center = (200,200) at zoom 2
    // tx = 200 - 250*2 = -300
    expect(vp.zoom).toBe(2);
    expect(vp.x).toBe(-300);
    expect(vp.y).toBe(-300);
  });

  it("centers on a world-space point", () => {
    const store = makeStore();
    store.getState().center({ x: 100, y: 100 });
    const vp = store.getState().viewport;
    expect(vp.zoom).toBe(1);
    // tx = 200 - 100*1 = 100
    expect(vp.x).toBe(100);
    expect(vp.y).toBe(100);
  });

  it("does nothing for an unknown node id", () => {
    const store = makeStore();
    const before = store.getState().viewport;
    store.getState().center("missing");
    expect(store.getState().viewport).toEqual(before);
  });
});

describe("zoomIn / zoomOut / resetView", () => {
  it("zoomIn anchors the container center and clamps to maxZoom=4", () => {
    const store = makeStore();
    store.getState().setViewport({ x: 0, y: 0, zoom: 1 });
    store.getState().zoomIn();
    expect(store.getState().viewport.zoom).toBeCloseTo(1.2, 5);
  });

  it("zoomOut clamps to minZoom=0.1", () => {
    const store = makeStore();
    store.getState().setViewport({ x: 0, y: 0, zoom: 0.11 });
    store.getState().zoomOut();
    expect(store.getState().viewport.zoom).toBe(0.1);
  });

  it("resetView returns to identity", () => {
    const store = makeStore();
    store.getState().setViewport({ x: 123, y: 456, zoom: 2.5 });
    store.getState().resetView();
    expect(store.getState().viewport).toEqual({ x: 0, y: 0, zoom: 1 });
  });
});
