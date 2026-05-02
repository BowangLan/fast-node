import { describe, expect, it } from "vitest";
import type { FlowNode, Viewport } from "../core/types";
import { anchorForBounds, pickKindOverride } from "./NodeToolbar";

const VP_IDENTITY: Viewport = { x: 0, y: 0, zoom: 1 };
const SIZE = { width: 60, height: 28 };

describe("anchorForBounds (identity viewport)", () => {
  const bounds = { x: 100, y: 100, width: 200, height: 80 };

  it("centers above for placement=top, accounting for toolbar size + offset", () => {
    const p = anchorForBounds(bounds, VP_IDENTITY, SIZE, "top", 8);
    // center x = 100 + 100 = 200; toolbar.x = 200 - 30 = 170
    // y = 100 - 28 - 8 = 64
    expect(p).toEqual({ x: 170, y: 64 });
  });

  it("centers below for placement=bottom", () => {
    const p = anchorForBounds(bounds, VP_IDENTITY, SIZE, "bottom", 8);
    // center x = 200, y = 100 + 80 + 8 = 188
    expect(p).toEqual({ x: 170, y: 188 });
  });

  it("anchors to the left side, vertically centered, for placement=left", () => {
    const p = anchorForBounds(bounds, VP_IDENTITY, SIZE, "left", 8);
    // x = 100 - 60 - 8 = 32
    // y = (100 + 40) - 14 = 126
    expect(p).toEqual({ x: 32, y: 126 });
  });

  it("anchors to the right side, vertically centered, for placement=right", () => {
    const p = anchorForBounds(bounds, VP_IDENTITY, SIZE, "right", 8);
    // x = 100 + 200 + 8 = 308
    expect(p).toEqual({ x: 308, y: 126 });
  });
});

describe("anchorForBounds (zoomed + panned viewport)", () => {
  it("scales the selection rect into screen space before placing", () => {
    const bounds = { x: 50, y: 50, width: 100, height: 100 };
    const vp: Viewport = { x: 20, y: 30, zoom: 2 };
    // screen rect: x = 50*2+20 = 120, y = 50*2+30 = 130, w=200, h=200
    // center = (220, 230); top = 130 - 28 - 8 = 94; left = 220 - 30 = 190
    const p = anchorForBounds(bounds, vp, SIZE, "top", 8);
    expect(p).toEqual({ x: 190, y: 94 });
  });

  it("respects offset=0 (toolbar abuts the selection)", () => {
    const bounds = { x: 0, y: 0, width: 100, height: 50 };
    const p = anchorForBounds(bounds, VP_IDENTITY, SIZE, "top", 0);
    // x = 50 - 30 = 20; y = 0 - 28 = -28
    expect(p).toEqual({ x: 20, y: -28 });
  });

  it("translates with the viewport pan offset", () => {
    const bounds = { x: 0, y: 0, width: 100, height: 50 };
    const at0 = anchorForBounds(bounds, { x: 0, y: 0, zoom: 1 }, SIZE, "top", 8);
    const atPan = anchorForBounds(bounds, { x: 50, y: 25, zoom: 1 }, SIZE, "top", 8);
    expect(atPan.x - at0.x).toBe(50);
    expect(atPan.y - at0.y).toBe(25);
  });
});

describe("pickKindOverride", () => {
  type Reg = Parameters<typeof pickKindOverride>[1];

  function makeNode(id: string, kind: string): FlowNode {
    return { id, kind, position: { x: 0, y: 0 }, data: {} };
  }

  it("returns null for an empty selection", () => {
    expect(pickKindOverride([], {})).toBeNull();
  });

  it("returns the registered renderToolbar when all nodes share a kind that defines one", () => {
    const renderToolbar = () => null;
    const reg: Reg = { sticky: { renderToolbar } };
    const got = pickKindOverride([makeNode("a", "sticky"), makeNode("b", "sticky")], reg);
    expect(got).toBe(renderToolbar);
  });

  it("returns null when the selection is mixed kinds (default fallback)", () => {
    const renderToolbar = () => null;
    const reg: Reg = { sticky: { renderToolbar }, default: { renderToolbar } };
    const got = pickKindOverride([makeNode("a", "sticky"), makeNode("b", "default")], reg);
    expect(got).toBeNull();
  });

  it("returns null when the kind is registered but defines no renderToolbar", () => {
    const reg: Reg = { default: {} };
    const got = pickKindOverride([makeNode("a", "default")], reg);
    expect(got).toBeNull();
  });

  it("returns null when the kind is not registered at all", () => {
    const reg: Reg = {};
    const got = pickKindOverride([makeNode("a", "ghost")], reg);
    expect(got).toBeNull();
  });
});
