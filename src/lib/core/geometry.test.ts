import { describe, expect, it } from "vitest";
import {
  detectAlignment,
  nodesBounds,
  normalizeGridSize,
  padRect,
  snapDelta,
  snapToGrid,
  viewportForRect,
} from "./geometry";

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

describe("normalizeGridSize", () => {
  it("returns null for falsy / disabled values", () => {
    expect(normalizeGridSize(false)).toBeNull();
    expect(normalizeGridSize(undefined)).toBeNull();
    expect(normalizeGridSize(0)).toBeNull();
    expect(normalizeGridSize(-5)).toBeNull();
    expect(normalizeGridSize(NaN)).toBeNull();
  });

  it("expands a scalar into a per-axis pair", () => {
    expect(normalizeGridSize(20)).toEqual({ x: 20, y: 20 });
  });

  it("preserves a per-axis pair", () => {
    expect(normalizeGridSize({ x: 10, y: 25 })).toEqual({ x: 10, y: 25 });
  });

  it("fills a missing axis from the other when only one is set", () => {
    expect(normalizeGridSize({ x: 30, y: 0 })).toEqual({ x: 30, y: 30 });
    expect(normalizeGridSize({ x: 0, y: 12 })).toEqual({ x: 12, y: 12 });
  });

  it("returns null when both axes are zero", () => {
    expect(normalizeGridSize({ x: 0, y: 0 })).toBeNull();
  });
});

describe("snapToGrid", () => {
  it("snaps to the nearest scalar step", () => {
    expect(snapToGrid({ x: 11, y: 28 }, 10)).toEqual({ x: 10, y: 30 });
  });

  it("snaps each axis independently with a per-axis step", () => {
    expect(snapToGrid({ x: 13, y: 27 }, { x: 5, y: 10 })).toEqual({ x: 15, y: 30 });
  });

  it("leaves negative coords on the right side of zero", () => {
    const r = snapToGrid({ x: -7, y: -2 }, 5);
    expect(r.x).toBe(-5);
    // -2 rounds toward zero; treat ±0 as equivalent.
    expect(Math.abs(r.y)).toBe(0);
  });

  it("passes through unchanged when step is non-positive", () => {
    expect(snapToGrid({ x: 7, y: 13 }, 0)).toEqual({ x: 7, y: 13 });
    expect(snapToGrid({ x: 7, y: 13 }, { x: 0, y: 5 })).toEqual({ x: 7, y: 15 });
  });
});

describe("snapDelta", () => {
  it("rounds to the nearest multiple of step", () => {
    expect(snapDelta(11, 10)).toBe(10);
    expect(snapDelta(-14, 10)).toBe(-10);
  });

  it("returns input unchanged when step is non-positive", () => {
    expect(snapDelta(7, 0)).toBe(7);
    expect(snapDelta(7, -5)).toBe(7);
  });
});

describe("detectAlignment", () => {
  const moving = { x: 100, y: 100, width: 80, height: 40 };

  it("returns no delta and no guides when nothing is in tolerance", () => {
    const out = detectAlignment(moving, [{ x: 500, y: 500, width: 50, height: 50 }], 6);
    expect(out.delta).toEqual({ x: 0, y: 0 });
    expect(out.guides).toEqual([]);
  });

  it("returns no guides when the others list is empty", () => {
    const out = detectAlignment(moving, [], 6);
    expect(out.guides).toEqual([]);
    expect(out.delta).toEqual({ x: 0, y: 0 });
  });

  it("returns no guides when tolerance is non-positive", () => {
    const out = detectAlignment(moving, [{ x: 100, y: 200, width: 80, height: 40 }], 0);
    expect(out.guides).toEqual([]);
  });

  it("snaps the left edge onto a neighbor's left edge", () => {
    // moving.left = 100, other.left = 103 → delta.x = 3 to align lefts
    const other = { x: 103, y: 300, width: 80, height: 40 };
    const out = detectAlignment(moving, [other], 6);
    expect(out.delta.x).toBe(3);
    expect(out.delta.y).toBe(0);
    expect(out.guides).toHaveLength(1);
    const g = out.guides[0]!;
    expect(g.axis).toBe("x");
    if (g.axis === "x") expect(g.x).toBe(103);
  });

  it("snaps the y-mid onto a neighbor's y-mid", () => {
    // moving y-mid = 120, other y-mid = 122 → delta.y = 2
    const other = { x: 500, y: 102, width: 80, height: 40 };
    const out = detectAlignment(moving, [other], 6);
    expect(out.delta.y).toBe(2);
    expect(out.delta.x).toBe(0);
    expect(out.guides.find((g) => g.axis === "y")).toBeTruthy();
  });

  it("can lock both axes at once (corner snap)", () => {
    // align lefts (delta.x = 3) and tops (delta.y = -2)
    const other = { x: 103, y: 98, width: 80, height: 40 };
    const out = detectAlignment(moving, [other], 6);
    expect(out.delta).toEqual({ x: 3, y: -2 });
    const xs = out.guides.filter((g) => g.axis === "x");
    const ys = out.guides.filter((g) => g.axis === "y");
    expect(xs).toHaveLength(1);
    expect(ys).toHaveLength(1);
  });

  it("picks the closest of multiple in-tolerance candidates", () => {
    const close = { x: 102, y: 300, width: 80, height: 40 };
    const farther = { x: 105, y: 320, width: 80, height: 40 };
    const out = detectAlignment(moving, [close, farther], 6);
    expect(out.delta.x).toBe(2);
  });

  it("extends the guide span across every neighbor that ties on the chosen line", () => {
    // both `tieA` and `tieB` share the same x = 103; the guide span should
    // stretch from min(tops) to max(bottoms) across both neighbors and the
    // moving rect (post-snap).
    const tieA = { x: 103, y: -50, width: 80, height: 40 };
    const tieB = { x: 103, y: 800, width: 80, height: 40 };
    const out = detectAlignment(moving, [tieA, tieB], 6);
    const g = out.guides.find((g) => g.axis === "x");
    expect(g).toBeTruthy();
    if (g && g.axis === "x") {
      expect(g.min).toBeLessThanOrEqual(-50);
      expect(g.max).toBeGreaterThanOrEqual(840);
    }
  });

  it("ignores edges outside the screen tolerance after viewport conversion", () => {
    // tolerance is in world units — at zoom 0.5, a 6 px screen tolerance is
    // 12 world units. Verify the helper respects the world-space tolerance
    // it is given (callers do the zoom conversion).
    const just = { x: 110, y: 300, width: 80, height: 40 };
    const out6 = detectAlignment(moving, [just], 6);
    expect(out6.delta.x).toBe(0); // 10 > 6
    const out12 = detectAlignment(moving, [just], 12);
    expect(out12.delta.x).toBe(10); // within 12, snaps
  });
});
