import { describe, expect, it } from "vitest";
import type { Viewport } from "../core/types";
import { computeMinimapTransform, viewportWorldRect } from "./Minimap";

describe("computeMinimapTransform", () => {
  const SIZE = { width: 200, height: 150 };

  it("fills the height when bounds are taller than the minimap aspect", () => {
    // bounds 100x300 → height-bound: scale = 150/300 = 0.5
    const t = computeMinimapTransform({ x: 0, y: 0, width: 100, height: 300 }, SIZE);
    expect(t.scale).toBeCloseTo(0.5, 5);
    // Letterboxed horizontally: world width 100 * 0.5 = 50; centered in 200 → +75
    // offset.x = (200 - 50) / 2 - 0 * 0.5 = 75
    expect(t.offset.x).toBeCloseTo(75, 5);
    expect(t.offset.y).toBeCloseTo(0, 5);
  });

  it("fills the width when bounds are wider than the minimap aspect", () => {
    // bounds 800x100 → width-bound: scale = 200/800 = 0.25
    const t = computeMinimapTransform({ x: 0, y: 0, width: 800, height: 100 }, SIZE);
    expect(t.scale).toBeCloseTo(0.25, 5);
    // world height 100 * 0.25 = 25; centered in 150 → offset.y = (150 - 25)/2 = 62.5
    expect(t.offset.x).toBeCloseTo(0, 5);
    expect(t.offset.y).toBeCloseTo(62.5, 5);
  });

  it("offsets the world origin so a non-zero bounds.x maps cleanly", () => {
    // bounds 200x150 starting at (50,40) → scale = 1, offset cancels bounds.x/y
    const t = computeMinimapTransform({ x: 50, y: 40, width: 200, height: 150 }, SIZE);
    expect(t.scale).toBeCloseTo(1, 5);
    // letterbox = 0 since aspect matches; offset = 0 - 50, 0 - 40
    expect(t.offset.x).toBeCloseTo(-50, 5);
    expect(t.offset.y).toBeCloseTo(-40, 5);
    // sanity: top-left of bounds → (0,0) in minimap
    const px = 50 * t.scale + t.offset.x;
    const py = 40 * t.scale + t.offset.y;
    expect(px).toBeCloseTo(0, 5);
    expect(py).toBeCloseTo(0, 5);
  });

  it("scales an interior point predictably", () => {
    // bounds 400x300 at origin, minimap 200x150 → scale = 0.5, offset (0,0)
    const t = computeMinimapTransform({ x: 0, y: 0, width: 400, height: 300 }, SIZE);
    expect(t.scale).toBeCloseTo(0.5, 5);
    // world (200,150) is the center of bounds → minimap (100,75)
    const mx = 200 * t.scale + t.offset.x;
    const my = 150 * t.scale + t.offset.y;
    expect(mx).toBeCloseTo(100, 5);
    expect(my).toBeCloseTo(75, 5);
  });
});

describe("viewportWorldRect", () => {
  it("returns the full container at identity viewport", () => {
    const vp: Viewport = { x: 0, y: 0, zoom: 1 };
    const r = viewportWorldRect(vp, { width: 800, height: 600 });
    expect(r).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it("translates with a panned viewport", () => {
    // Panning viewport.x by +100 means the world point that was at screen
    // (0,0) moves to (100,0) — i.e. the visible world starts at -100.
    const vp: Viewport = { x: 100, y: 50, zoom: 1 };
    const r = viewportWorldRect(vp, { width: 800, height: 600 });
    expect(r.x).toBeCloseTo(-100, 5);
    expect(r.y).toBeCloseTo(-50, 5);
    expect(r.width).toBe(800);
    expect(r.height).toBe(600);
  });

  it("scales with zoom (visible world shrinks as zoom grows)", () => {
    const vp: Viewport = { x: 0, y: 0, zoom: 2 };
    const r = viewportWorldRect(vp, { width: 800, height: 600 });
    expect(r.width).toBe(400);
    expect(r.height).toBe(300);
  });

  it("composes pan + zoom: a panned/zoomed world rect inverts cleanly", () => {
    const vp: Viewport = { x: -200, y: -100, zoom: 0.5 };
    const r = viewportWorldRect(vp, { width: 400, height: 300 });
    // -viewport.x / zoom = 200 / 0.5 = 400; same for y → 200
    expect(r.x).toBeCloseTo(400, 5);
    expect(r.y).toBeCloseTo(200, 5);
    expect(r.width).toBe(800); // 400 / 0.5
    expect(r.height).toBe(600); // 300 / 0.5
  });
});

describe("minimap inverse transform (world → minimap → world is a round-trip)", () => {
  it("clicking the projected center of a viewport rect maps back to that center", () => {
    const SIZE = { width: 200, height: 150 };
    const worldBounds = { x: -200, y: -150, width: 400, height: 300 };
    const t = computeMinimapTransform(worldBounds, SIZE);

    const vp: Viewport = { x: 100, y: 50, zoom: 1 };
    const visible = viewportWorldRect(vp, { width: 600, height: 400 });
    // world center of the viewport rect:
    const cw = { x: visible.x + visible.width / 2, y: visible.y + visible.height / 2 };
    // project to minimap:
    const mm = { x: cw.x * t.scale + t.offset.x, y: cw.y * t.scale + t.offset.y };
    // invert:
    const back = { x: (mm.x - t.offset.x) / t.scale, y: (mm.y - t.offset.y) / t.scale };
    expect(back.x).toBeCloseTo(cw.x, 5);
    expect(back.y).toBeCloseTo(cw.y, 5);
  });
});
