# fast-node

An opinionated React node-editor library.

- TypeScript-native
- Built-in styling, themable via CSS variables
- Internal state — components subscribe via hooks
- DOM nodes + canvas edges, viewport pan/zoom, multi-select, undo/redo

## Docs

- [Getting started](./getting-started.md)

### Concepts

- [Nodes](./concepts/nodes.md)
- [Edges](./concepts/edges.md)
- [State and hooks](./concepts/state-and-hooks.md)
- [Interactions](./concepts/interactions.md)
- [Theming](./concepts/theming.md)
- [Custom node kinds](./concepts/custom-node-kinds.md)

### Examples

- [Custom node kind](./examples/custom-node-kind.md)
- [Controlled flow (sync to backend)](./examples/controlled-flow.md)
- [Palette and toolbar](./examples/palette-and-toolbar.md)
- [Sticky-note whiteboard](./examples/whiteboard.md)

## Status

This is v0. The following are intentionally not yet built:

- Drag-to-connect ports (edges are rendered, not yet drawn interactively)
- `GroupNode`, `IONode` (typed I/O), `RouterNode`
- Minimap, snap-to-grid, viewport culling
- Multi-touch pinch (works through `ctrl`+wheel; native pinch on trackpads also works)

If you depend on any of these, open an issue.
