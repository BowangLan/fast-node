import { describe, expect, it } from "vitest";
import { nodesBounds, padRect, viewportForRect } from "./geometry";

describe("nodesBounds", () => {
  it("returns null for an empty list", () => {
    expect(nodesBounds([])).toBeNull();
  });

  it("uses default node size when width/height are missing", () => {
    const r = nodesBounds([{ position: { x: 0, y: 0 } }]);
    // defaults: 180 × 60
    expect(r).toEqual({ x: 0, y: 0, width: 180, height: 60 });
  });

  it("encloses multiple nodes", () => {
    const r = nodesBounds([
      { position: { x: 10, y: 20 }, width: 100, height: 50 },
      { position: { x: 200, y: 80 }, width: 60, height: 40 },
    ]);
    expect(r).toEqual({ x: 10, y: 20, width: 250, height: 100 });
  });

  it("handles negative coordinates", () => {
    const r = nodesBounds([
      { position: { x: -50, y: -30 }, width: 20, height: 10 },
      { position: { x: 10, y: 20 }, width: 30, height: 40 },
    ]);
    expect(r).toEqual({ x: -50, y: -30, width: 90, height: 90 });
  });
});

describe("padRect", () => {
  it("inflates by pad on each side", () => {
    expect(padRect({ x: 10, y: 20, width: 30, height: 40 }, 5)).toEqual({
      x: 5,
      y: 15,
      width: 40,
      height: 50,
    });
  });

  it("supports negative pad (deflate)", () => {
    expect(padRect({ x: 0, y: 0, width: 100, height: 100 }, -10)).toEqual({
      x: 10,
      y: 10,
      width: 80,
      height: 80,
    });
  });
});

describe("viewportForRect", () => {
  it("centers a square rect in a square container at zoom 1", () => {
    const vp = viewportForRect(
      { x: 0, y: 0, width: 100, height: 100 },
      { width: 100, height: 100 },
    );
    expect(vp.zoom).toBe(1);
    // center of rect (50,50) maps to center of container (50,50): translate 0
    expect(vp.x).toBe(0);
    expect(vp.y).toBe(0);
  });

  it("clamps zoom to the smaller axis (height-bound)", () => {
    const vp = viewportForRect(
      { x: 0, y: 0, width: 100, height: 200 },
      { width: 400, height: 200 },
    );
    expect(vp.zoom).toBe(1);
    // rect center (50,100) → container center (200,100): tx=200 - 50*1 = 150, ty=100 - 100*1 = 0
    expect(vp.x).toBe(150);
    expect(vp.y).toBe(0);
  });

  it("clamps zoom to maxZoom when rect is much smaller than container", () => {
    const vp = viewportForRect(
      { x: 0, y: 0, width: 10, height: 10 },
      { width: 1000, height: 1000 },
    );
    // unclamped zoom would be 100 → clamped to default max of 4
    expect(vp.zoom).toBe(4);
    // rect center (5,5) → container center (500,500): tx=500-5*4=480
    expect(vp.x).toBe(480);
    expect(vp.y).toBe(480);
  });

  it("clamps zoom to minZoom when rect is much larger than container", () => {
    const vp = viewportForRect(
      { x: 0, y: 0, width: 10000, height: 10000 },
      { width: 100, height: 100 },
    );
    // unclamped zoom would be 0.01 → clamped to default min of 0.1
    expect(vp.zoom).toBe(0.1);
  });

  it("returns identity when container has zero area", () => {
    const vp = viewportForRect({ x: 100, y: 100, width: 50, height: 50 }, { width: 0, height: 0 });
    expect(vp).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it("falls back to zoom=1 when world rect is degenerate", () => {
    const vp = viewportForRect(
      { x: 100, y: 100, width: 0, height: 0 },
      { width: 200, height: 200 },
    );
    expect(vp.zoom).toBe(1);
    // center of degenerate rect is (100,100); maps to container center (100,100)
    expect(vp.x).toBe(0);
    expect(vp.y).toBe(0);
  });
});
