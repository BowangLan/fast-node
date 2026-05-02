import { describe, expect, it } from "vitest";
import { eventToShortcut, normalizeShortcut } from "./useHotkeys";

// These tests run under the default vitest node env — no jsdom available —
// so we synthesize a minimal `KeyboardEvent`-shaped object (the helpers we
// test only read `.key`, `.metaKey`, `.ctrlKey`, `.altKey`, `.shiftKey`).
// `IS_MAC` in useHotkeys is captured at module load; under node this falls
// back to platform-string detection. We mirror that detection here so the
// expectations match on both CI runners and developer Macs.
const IS_MAC = (() => {
  const nav = (typeof navigator !== "undefined" ? navigator : null) as Navigator | null;
  const ua = nav?.userAgent ?? "";
  const platform = nav?.platform ?? "";
  if (/Mac|iPhone|iPad|iPod/i.test(ua) || /Mac|iPhone|iPad|iPod/i.test(platform)) return true;
  // Node `process.platform`: "darwin" on macOS.
  return typeof process !== "undefined" && process.platform === "darwin";
})();

type KeyboardEventLike = {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
};

function ev(init: KeyboardEventLike): KeyboardEvent {
  return {
    key: init.key,
    metaKey: !!init.metaKey,
    ctrlKey: !!init.ctrlKey,
    altKey: !!init.altKey,
    shiftKey: !!init.shiftKey,
  } as unknown as KeyboardEvent;
}

describe("eventToShortcut", () => {
  it("collapses ctrl/meta to `mod` based on platform", () => {
    if (IS_MAC) {
      expect(eventToShortcut(ev({ key: "z", metaKey: true }))).toBe("mod+z");
      expect(eventToShortcut(ev({ key: "z", ctrlKey: true }))).toBe("z");
    } else {
      expect(eventToShortcut(ev({ key: "z", ctrlKey: true }))).toBe("mod+z");
      expect(eventToShortcut(ev({ key: "z", metaKey: true }))).toBe("z");
    }
  });

  it("includes shift and alt", () => {
    const modKey = IS_MAC ? { metaKey: true } : { ctrlKey: true };
    expect(eventToShortcut(ev({ key: "z", shiftKey: true, ...modKey }))).toBe("mod+shift+z");
    expect(eventToShortcut(ev({ key: "a", altKey: true }))).toBe("alt+a");
  });

  it("normalizes special keys", () => {
    expect(eventToShortcut(ev({ key: "Backspace" }))).toBe("backspace");
    expect(eventToShortcut(ev({ key: "Delete" }))).toBe("delete");
    expect(eventToShortcut(ev({ key: "Escape" }))).toBe("escape");
    expect(eventToShortcut(ev({ key: " " }))).toBe("space");
  });

  it("ignores pure modifier presses", () => {
    expect(eventToShortcut(ev({ key: "Shift" }))).toBe("");
    expect(eventToShortcut(ev({ key: "Control" }))).toBe("");
    expect(eventToShortcut(ev({ key: "Meta" }))).toBe("");
  });
});

describe("normalizeShortcut", () => {
  it("treats cmd/command/meta as platform-aware mod on macOS", () => {
    expect(normalizeShortcut("cmd+z")).toBe(IS_MAC ? "mod+z" : "meta+z");
    expect(normalizeShortcut("Cmd+Shift+Z")).toBe(IS_MAC ? "mod+shift+z" : "meta+shift+z");
  });

  it("collapses ctrl to mod on non-mac", () => {
    expect(normalizeShortcut("ctrl+z")).toBe(IS_MAC ? "ctrl+z" : "mod+z");
  });

  it("accepts the literal `mod` token", () => {
    expect(normalizeShortcut("mod+a")).toBe("mod+a");
    expect(normalizeShortcut("Mod+Shift+A")).toBe("mod+shift+a");
  });

  it("accepts synonyms for delete/escape and option", () => {
    expect(normalizeShortcut("del")).toBe("delete");
    expect(normalizeShortcut("Esc")).toBe("escape");
    expect(normalizeShortcut("option+a")).toBe("alt+a");
  });

  it("orders modifiers consistently regardless of input order", () => {
    expect(normalizeShortcut("shift+mod+z")).toBe("mod+shift+z");
    expect(normalizeShortcut("alt+shift+a")).toBe("alt+shift+a");
  });
});
