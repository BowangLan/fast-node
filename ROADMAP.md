# fast-node — Feature Roadmap

Roadmap for the `fast-node` React node-editor library. Items are grouped by horizon and ordered by priority within each horizon.

**Legend**

- `[x]` — implemented in the codebase today
- `[~]` — partially implemented (data model present, behavior or UI incomplete)
- `[ ]` — not yet implemented
- Priority: **P0** ship-blocker for v1 · **P1** strong demand · **P2** nice-to-have · **P3** exploratory

---

## v0 baseline (already shipped)

- [x] **DOM nodes + canvas edges** — `NodeLayer.tsx`, `EdgeLayer.tsx`
- [x] **Viewport pan/zoom** — `Viewport.tsx`, ctrl+wheel + native trackpad pinch
- [x] **Multi-select** — `selectNodes`, `selectAll`, marquee via `SelectionBox.tsx`
- [x] **Undo/redo with coalescing** — `core/history.ts`, 100-entry stack, 400 ms coalesce window
- [x] **Custom node kinds** — `defineNode`, `NodeRegistry`, `defaultRegistry`
- [x] **Built-in `DefaultNode` and `StickyNode`**
- [x] **Light/dark theme** — `theme` prop on `<FastNode>`, CSS variable surface
- [x] **Node ports (data model)** — `Port` type with side, offset, direction, typed payload
- [x] **Public hooks** — `useEditor`, `useNodes`, `useEdges`, `useSelection`

---

## Near-term (v0.1 → v1.0)

Core interactions and missing primitives users hit on day one.

- [x] **Drag-to-connect ports** — **P0**
  - **Why:** edges render but cannot be drawn by users; `interaction: "connecting"` mode already exists in `core/store.ts` but no UI wires it up.
  - **Scope:** port hit-targets in `NodeLayer`, ghost edge in `EdgeLayer` driven by `interaction.current`, drop validation against `Port.direction` and `Port.type`, commit via `connect()`.
  - **Acceptance:** can drag from an `out` port to an `in` port, mismatched types reject, dropping on empty canvas cancels.

- [x] **Edge selection + deletion** — **P0**
  - **Why:** edges expose `selected` in types and `removeEdges` exists in the store, but `EdgeLayer` has no click handling and no keyboard binding deletes them.
  - **Scope:** hit-test edges on the canvas layer, toggle `selected`, wire `Backspace`/`Delete` to `removeEdges`, marquee selection includes edges.

- [x] **Keyboard shortcuts surface** — **P0**
  - **Why:** undo/redo, delete, select-all are implemented in the store but no default bindings ship. Users expect `⌘Z` / `⌘⇧Z` / `⌘A` / `Backspace` / `Esc` out of the box.
  - **Scope:** opt-in `useHotkeys()` hook + default bindings on `<FastNode>` root, focus-aware so it does not fight inputs inside custom nodes.

- [x] **Context menu on nodes (right-click)** — **P1**
  - **Why:** discoverable actions without memorizing shortcuts; standard in diagram and canvas apps.
  - **Scope:** `onContextMenu` / render-prop or slot for node chrome; default items wired to store (e.g. delete, duplicate when copy/paste lands); respect `preventDefault` / custom menus from node authors.

- [x] **Context menu on edges (right-click)** — **P1**
  - **Why:** edge operations (delete, future: type, label) need a surface once edge selection exists.
  - **Scope:** hit-tested edge targets open menu; actions use `removeEdges` and future edge APIs; consistent with node menu positioning and z-index.

- [x] **Context menu on viewport (right-click)** — **P1**
  - **Why:** empty-canvas actions (paste, fit view, add node at pointer) belong on the background, not only on nodes.
  - **Scope:** menu on viewport/background layer below nodes; coordinates in graph space for "add here"; does not steal focus from text fields in nodes.

- [x] **Copy / paste / duplicate** — **P1**
  - **Why:** standard editor expectation; structure already supports it (snapshots, `addNode`, id-rewriting trivial).
  - **Scope:** clipboard via store + `navigator.clipboard` for cross-tab; `⌘D` duplicates with offset.

- [x] **Snap-to-grid + alignment guides** — **P1**
  - **Why:** explicitly listed as not-yet-built in `docs/README.md`. Cheap quality-of-life win.
  - **Scope:** grid size on `<FastNode gridSize={…}>`, snap during drag, optional smart guides (Figma-style) when neighbors share edges/centers.

- [x] **Viewport controls (fit/zoom/center)** — **P1**
  - **Why:** `EditorApi` has only the basics; users want programmatic "fit content," "zoom to selection," "reset view," and a small on-canvas control panel.
  - **Scope:** add `editor.fitView()`, `zoomTo(rect)`, `center(id)`; ship a default `<Controls />` component (toggleable).

- [x] **Node toolbar** — **P1**
  - **Why:** selection affordances without opening context menus or hunting shortcuts; matches Figma/Miro-style “do something with this node” patterns.
  - **Scope:** anchored UI (above or beside selected node(s), multi-select aware); default actions (delete, duplicate when clipboard lands); `renderToolbar` / slot on node kinds; pointer + z-index so it stays usable while panning/zooming.

- [x] **Built-in global panel for common actions** — **P1**
  - **Why:** first-run users need visible undo/redo, zoom level, fit-to-content, and optional toggles without every app rebuilding the same chrome.
  - **Scope:** default `<Panel />` or region (corner strip / top bar), opt-in on `<FastNode>`; wires to store (`undo`/`redo`, selection summary, zoom in/out, `fitView` when API lands); slots for extra tools; complements optional `<Controls />` on the canvas.

- [x] **Minimap** — **P1**
  - **Why:** explicitly flagged in the v0 status block in `docs/README.md`.
  - **Scope:** SVG/canvas miniature mirroring nodes + viewport rect, click-to-pan, drag-to-pan.

- [x] **JSON serialize / load helpers** — **P1**
  - **Why:** the controlled-flow example exists but every consumer re-implements `toJSON` / `fromJSON`. A versioned schema avoids future migration pain.
  - **Scope:** `serialize(state)` / `deserialize(json)` with a `version` field and a no-op migrator hook.

---

## Mid-term (v1.x)

Built-in node kinds, perf, and accessibility — the gap between "demo" and "real product."

- [~] **Custom theme via CSS variables** — **P2**
  - **Why:** v0 ships light/dark via `theme` on `<FastNode>` with a CSS variable surface; consumers still need a stable, documented token map and a clear story for branding without forking node chrome.
  - **Scope:** publish semantic `--*` tokens (canvas, node chrome, ports, edges, selection) with defaults for both modes; document overrides on a wrapper class or `:root`; optional escape hatch (`theme="inherit"`) where host/app tokens drive appearance.

- [ ] **Built-in `GroupNode`** — **P1**
  - **Why:** `parentId` already exists on `FlowNode` and `"group"` is in the `NodeKind` union, but no renderer ships. Users want sub-flow framing and bulk-move semantics.
  - **Scope:** auto-resize to children, drag-children-with-parent, z-order rules, collapse/expand.

- [ ] **Built-in `IONode` (typed I/O) and `RouterNode`** — **P1**
  - **Why:** declared in `NodeKind` union but not implemented; common in flow-based programming, automation builders, and ML graph UIs.
  - **Scope:** `IONode` for graph boundaries (input/output passthrough); `RouterNode` for fan-out/conditional split with one input + N outputs.

- [~] **Edge routing options** — **P1**
  - **Why:** `EdgeKind` already lists `bezier | step | straight` but `connect()` hardcodes `kind: "bezier"` and step/straight rendering quality + obstacle-aware routing are underdeveloped.
  - **Scope:** orthogonal (Manhattan) routing with obstacle avoidance, configurable corner radius, midpoint handles for manual nudging, honor `kind` set by callers.

- [~] **Edge labels + interaction** — **P2**
  - **Why:** `FlowEdge.label` field exists but is never rendered.
  - **Scope:** rendered label with positioning along path, click-to-edit, custom edge components via a registry mirroring `NodeRegistry`.

- [ ] **Viewport culling + node virtualization** — **P0 for large graphs**
  - **Why:** flagged in v0 status; current `NodeLayer` mounts every node. Breaks past a few hundred nodes.
  - **Scope:** cull nodes outside viewport bounds + a hysteresis margin; same for edges; benchmark with 5k-node fixture.

- [ ] **Touch + multi-touch pinch** — **P1**
  - **Why:** flagged as missing in `docs/README.md`; trackpad pinch works, raw touch does not. Required for tablet / iPad use.
  - **Scope:** pointer-events unification, two-finger pinch-zoom + pan, long-press selection.

- [ ] **Accessibility (ARIA, keyboard nav)** — **P1**
  - **Why:** zero a11y today; canvas-style apps are commonly inaccessible. Tab-traversal of nodes + arrow-key move + screen-reader labels broaden the addressable user base.
  - **Scope:** focus ring management, `aria-label` per node from a render prop, keyboard move with arrow keys, announce selection changes via live region.

- [ ] **Auto-layout integration** — **P2**
  - **Why:** users with generated graphs (CI pipelines, dependency trees) need layout; building it in-house is wasted effort vs. wrapping ELK or dagre.
  - **Scope:** `autoLayout(state, { engine: "elk" | "dagre", direction })` returning a new node array; lazy-load engine.

- [ ] **Animation polish** — **P2**
  - **Why:** transitions on viewport changes, node insert/remove, and selection are the difference between "feels alive" and "feels static."
  - **Scope:** `prefers-reduced-motion`-aware spring transitions for `setViewport`, fade-in for new nodes, edge draw animation on connect.

---

## Long-term (post-v1)

Differentiators and ecosystem.

- [ ] **Collaboration / multiplayer** — **P2**
  - **Why:** Figma-style cursors and shared selection are the de-facto bar for new canvas tools.
  - **Scope:** CRDT-friendly state shape (Yjs-compatible), presence channel, ephemeral cursor + selection layer; pluggable transport so we don't ship a server.

- [ ] **Plugin system** — **P2**
  - **Why:** today every extension lives inside the core; a stable plugin contract lets the community ship behaviors (autosave, telemetry, export-as-image) without forks.
  - **Scope:** `definePlugin({ onMount, onCommit, contributeTools })`, command registry, public store events.

- [ ] **Devtools / state inspector** — **P3**
  - **Why:** debugging custom node kinds and history coalescing is currently print-statement-driven.
  - **Scope:** dev-only overlay with node/edge tree, history stack, current `interaction` mode, viewport.

- [ ] **Export to image / PDF / SVG** — **P2**
  - **Why:** common ask for diagram tools.
  - **Scope:** offscreen render at chosen DPI, embed fonts, area selection (whole graph / viewport / selection).

- [ ] **Mobile-first variant** — **P3**
  - **Why:** node editors on phones are rare and bad. Worth exploring once touch + culling lands.
  - **Scope:** larger hit-targets, gesture-driven palette, simplified default node kind.

- [ ] **npm publish + semver** — **P0 (gate to v1)**
  - **Why:** `package.json` is `private: true`; no install path for external consumers. Required to call this a library.
  - **Scope:** dual ESM/CJS build via `tsdown` (already in the Vite+ stack), `exports` map, peer-dep React 18+, changelog automation.

---

## Quality bar (cuts across all horizons)

Not "features" but gates on every release.

- [~] **Tests** — Vitest harness landed (8 files, 125 passing) covering `core/store`, `core/geometry`, `core/clipboard`, `core/serialize`, `hooks/useHotkeys`, `render/ContextMenu`, `render/NodeToolbar`, `render/Minimap`. Still missing: `core/history` direct coverage and Playwright e2e for connect/drag/undo flows. Block v1 on the e2e gap.
- [ ] **Benchmarks** — scripted FPS + interaction-latency benchmarks at 100 / 1k / 5k nodes; regress check in CI.
- [~] **Docs** — `docs/` scaffold exists with concepts and examples; every shipped feature must add an entry under `docs/concepts` or `docs/examples` and a runnable example route in `src/routes/examples`.
- [ ] **Bundle size budget** — core under 30 KB gz excluding peer deps; track per PR.
