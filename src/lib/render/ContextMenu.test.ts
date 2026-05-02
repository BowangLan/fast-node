import { describe, expect, it, vi } from "vitest";
import {
  clampToViewport,
  defaultEdgeMenu,
  defaultNodeMenu,
  defaultViewportMenu,
  isEventFromEditable,
} from "./ContextMenu";

describe("clampToViewport", () => {
  const VIEWPORT = { width: 1000, height: 800 };
  const SIZE = { width: 200, height: 120 };
  const MARGIN = 6;

  it("returns the anchor unchanged when the menu fits", () => {
    expect(clampToViewport({ x: 100, y: 200 }, SIZE, VIEWPORT)).toEqual({ x: 100, y: 200 });
  });

  it("shifts left when the anchor would overflow the right edge", () => {
    const result = clampToViewport({ x: 950, y: 100 }, SIZE, VIEWPORT);
    // 950 + 200 + 6 = 1156 > 1000 → shift to width - size - margin = 794
    expect(result.x).toBe(VIEWPORT.width - SIZE.width - MARGIN);
    expect(result.y).toBe(100);
  });

  it("shifts up when the anchor would overflow the bottom edge", () => {
    const result = clampToViewport({ x: 100, y: 750 }, SIZE, VIEWPORT);
    expect(result.y).toBe(VIEWPORT.height - SIZE.height - MARGIN);
    expect(result.x).toBe(100);
  });

  it("clamps to the top-left margin when anchor is past the corner", () => {
    const result = clampToViewport({ x: -50, y: -50 }, SIZE, VIEWPORT);
    expect(result).toEqual({ x: MARGIN, y: MARGIN });
  });

  it("falls back to margin when the menu is larger than the viewport", () => {
    const huge = { width: 2000, height: 2000 };
    const result = clampToViewport({ x: 500, y: 500 }, huge, VIEWPORT);
    // can't fit; keep at margin so at least the top-left is visible
    expect(result).toEqual({ x: MARGIN, y: MARGIN });
  });

  it("handles both axes overflowing simultaneously", () => {
    const result = clampToViewport({ x: 950, y: 750 }, SIZE, VIEWPORT);
    expect(result.x).toBe(VIEWPORT.width - SIZE.width - MARGIN);
    expect(result.y).toBe(VIEWPORT.height - SIZE.height - MARGIN);
  });
});

describe("isEventFromEditable", () => {
  type MockEl = {
    tagName: string;
    isContentEditable?: boolean;
    role?: string | null;
    parentElement?: MockEl | null;
  };

  function build(el: MockEl): unknown {
    return {
      tagName: el.tagName,
      isContentEditable: el.isContentEditable ?? false,
      parentElement: el.parentElement ? build(el.parentElement) : null,
      getAttribute: (name: string) => (name === "role" ? (el.role ?? null) : null),
    };
  }
  function mock(el: MockEl): { target: EventTarget | null } {
    return { target: build(el) as EventTarget };
  }

  it("returns true for INPUT/TEXTAREA/SELECT", () => {
    expect(isEventFromEditable(mock({ tagName: "INPUT" }))).toBe(true);
    expect(isEventFromEditable(mock({ tagName: "TEXTAREA" }))).toBe(true);
    expect(isEventFromEditable(mock({ tagName: "SELECT" }))).toBe(true);
  });

  it("returns true for contenteditable surfaces", () => {
    expect(isEventFromEditable(mock({ tagName: "DIV", isContentEditable: true }))).toBe(true);
  });

  it("returns true for ARIA textbox/searchbox/combobox roles", () => {
    expect(isEventFromEditable(mock({ tagName: "DIV", role: "textbox" }))).toBe(true);
    expect(isEventFromEditable(mock({ tagName: "SPAN", role: "searchbox" }))).toBe(true);
    expect(isEventFromEditable(mock({ tagName: "DIV", role: "combobox" }))).toBe(true);
  });

  it("walks up the tree so a click inside a contenteditable still counts", () => {
    const parent: MockEl = { tagName: "DIV", isContentEditable: true };
    const child: MockEl = { tagName: "SPAN", parentElement: parent };
    expect(isEventFromEditable(mock(child))).toBe(true);
  });

  it("returns false for plain divs / spans without editable affordances", () => {
    expect(isEventFromEditable(mock({ tagName: "DIV" }))).toBe(false);
    expect(isEventFromEditable(mock({ tagName: "BUTTON" }))).toBe(false);
  });

  it("returns false when the event has no target", () => {
    expect(isEventFromEditable({ target: null })).toBe(false);
  });
});

function makeStubEditor() {
  return {
    addNode: vi.fn(),
    removeNodes: vi.fn(),
    removeEdges: vi.fn(),
    duplicate: vi.fn(() => Promise.resolve([])),
    copy: vi.fn(() => Promise.resolve(null)),
    paste: vi.fn(() => Promise.resolve([])),
    fitView: vi.fn(),
  };
}

describe("defaultNodeMenu", () => {
  it("emits Duplicate, Copy, separator, Delete in order", () => {
    const editor = makeStubEditor();
    const items = defaultNodeMenu(editor, ["a"]);
    expect(items.map((i) => (i.separator ? "---" : i.label))).toEqual([
      "Duplicate",
      "Copy",
      "---",
      "Delete",
    ]);
  });

  it("pluralizes labels when more than one node is selected", () => {
    const editor = makeStubEditor();
    const items = defaultNodeMenu(editor, ["a", "b", "c"]);
    expect(items[0].label).toBe("Duplicate 3 nodes");
    expect(items[items.length - 1].label).toBe("Delete 3 nodes");
  });

  it("disables Delete when nothing is selected and a no-op handler", () => {
    const editor = makeStubEditor();
    const items = defaultNodeMenu(editor, []);
    const del = items.find((i) => i.label?.startsWith("Delete"));
    expect(del?.disabled).toBe(true);
    del?.onSelect?.();
    expect(editor.removeNodes).not.toHaveBeenCalled();
  });

  it("invokes editor.duplicate / copy / removeNodes via item handlers", () => {
    const editor = makeStubEditor();
    const items = defaultNodeMenu(editor, ["a", "b"]);
    items[0].onSelect?.(); // Duplicate
    items[1].onSelect?.(); // Copy
    items[3].onSelect?.(); // Delete
    expect(editor.duplicate).toHaveBeenCalledTimes(1);
    expect(editor.copy).toHaveBeenCalledTimes(1);
    expect(editor.removeNodes).toHaveBeenCalledWith(["a", "b"]);
  });
});

describe("defaultEdgeMenu", () => {
  it("renders a Delete entry that calls removeEdges", () => {
    const editor = makeStubEditor();
    const items = defaultEdgeMenu(editor, ["e1"]);
    expect(items).toHaveLength(1);
    expect(items[0].label).toBe("Delete edge");
    items[0].onSelect?.();
    expect(editor.removeEdges).toHaveBeenCalledWith(["e1"]);
  });

  it("disables Delete when no edges are selected", () => {
    const editor = makeStubEditor();
    const items = defaultEdgeMenu(editor, []);
    expect(items[0].disabled).toBe(true);
    items[0].onSelect?.();
    expect(editor.removeEdges).not.toHaveBeenCalled();
  });
});

describe("defaultViewportMenu", () => {
  const registry = {
    default: { kind: "default" },
    sticky: { kind: "sticky" },
  };

  it("emits Add / Paste / separator / Fit view in order", () => {
    const editor = makeStubEditor();
    const items = defaultViewportMenu(editor, registry, { x: 10, y: 20 });
    expect(items.map((i) => (i.separator ? "---" : i.label))).toEqual([
      "Add default node here",
      "Paste",
      "---",
      "Fit view",
    ]);
  });

  it("falls back to the first registered kind when no `default` exists", () => {
    const editor = makeStubEditor();
    const items = defaultViewportMenu(editor, { sticky: { kind: "sticky" } }, { x: 0, y: 0 });
    expect(items[0].label).toBe("Add sticky node here");
  });

  it("calls editor.addNode with the world point as position", () => {
    const editor = makeStubEditor();
    const items = defaultViewportMenu(editor, registry, { x: 42, y: 99 });
    items[0].onSelect?.();
    expect(editor.addNode).toHaveBeenCalledTimes(1);
    const arg = editor.addNode.mock.calls[0][0];
    expect(arg.position).toEqual({ x: 42, y: 99 });
    expect(arg.kind).toBe("default");
  });

  it("Fit view triggers editor.fitView with animate", () => {
    const editor = makeStubEditor();
    const items = defaultViewportMenu(editor, registry, { x: 0, y: 0 });
    const fit = items[items.length - 1];
    fit.onSelect?.();
    expect(editor.fitView).toHaveBeenCalledWith({ animate: true });
  });
});
