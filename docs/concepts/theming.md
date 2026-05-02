# Theming

fast-node ships two themes (`dark`, `light`) and exposes everything they style as CSS variables on the editor root. To change the look, override variables — no Sass / Tailwind / CSS-in-JS required.

## Choosing a built-in theme

```tsx
<FastNode theme="dark" />   // default
<FastNode theme="light" />
```

The `theme` prop applies a class (`fn-theme-dark` or `fn-theme-light`) on the editor root, which sets a starter set of variables. Override any of them on the same element or higher in the cascade.

## Variables

All variables are prefixed `--fn-`.

### Background

| Variable           | What it does             |
| ------------------ | ------------------------ |
| `--fn-bg`          | Editor background color  |
| `--fn-bg-grid-dot` | Color of the dotted grid |

### Text

| Variable        | What it does                               |
| --------------- | ------------------------------------------ |
| `--fn-fg`       | Primary node text                          |
| `--fn-fg-muted` | Secondary text (descriptions, port labels) |

### Nodes

| Variable                    | What it does            |
| --------------------------- | ----------------------- |
| `--fn-node-bg`              | Default node background |
| `--fn-node-border`          | Default node border     |
| `--fn-node-border-selected` | Border when selected    |
| `--fn-node-shadow`          | Box-shadow value        |
| `--fn-node-radius`          | Corner radius           |

### Ports

| Variable           | What it does                                 |
| ------------------ | -------------------------------------------- |
| `--fn-port-bg`     | Port disc fill                               |
| `--fn-port-border` | Port disc ring (typically matches editor bg) |
| `--fn-port-size`   | Port diameter in px                          |

### Edges

| Variable             | What it does         |
| -------------------- | -------------------- |
| `--fn-edge-color`    | Default stroke       |
| `--fn-edge-selected` | Stroke when selected |

### Selection

| Variable                | What it does      |
| ----------------------- | ----------------- |
| `--fn-selection-bg`     | Box-select fill   |
| `--fn-selection-border` | Box-select border |

### Sticky notes

| Variable         | What it does      |
| ---------------- | ----------------- |
| `--fn-sticky-bg` | Sticky background |
| `--fn-sticky-fg` | Sticky text color |

## Building a custom theme

Add a class on a parent of the editor:

```css
.theme-iris {
  --fn-bg: #0e0a1f;
  --fn-bg-grid-dot: #2a1a52;
  --fn-fg: #f3eaff;
  --fn-fg-muted: #a99ec5;

  --fn-node-bg: #1a1230;
  --fn-node-border: #3a2966;
  --fn-node-border-selected: #b86bff;

  --fn-edge-color: #6b5fa6;
  --fn-edge-selected: #b86bff;

  --fn-port-bg: #b86bff;
  --fn-port-border: #0e0a1f;

  --fn-selection-bg: rgba(184, 107, 255, 0.14);
  --fn-selection-border: #b86bff;
}
```

```tsx
<div className="theme-iris" style={{ width: "100%", height: "100vh" }}>
  <FastNode theme="dark" {...props} />
</div>
```

The wrapper class wins because variables resolve from the closest definition.

## Edge colors are sampled, not bound

Because edges are drawn to a canvas, the library reads `--fn-edge-color` and `--fn-edge-selected` from `document.documentElement` on each frame. If you put your override on a wrapper instead of `:root`, edges won't pick it up. Either:

- Put your overrides on `:root` / `<html>`
- Or accept that your custom edge color is set globally and override the node-side variables wherever you want

This is a known limitation — being fixed in v1 by reading variables from the editor root instead.

## Per-node tinting

`StickyNode` already accepts `data.color` to override its background. To do the same for a custom node kind, read from `node.data` inside your renderer and apply inline styles:

```tsx
function TaggedNode({ node }: NodeRenderProps<{ tag: string; tint?: string }>) {
  return <div style={node.data.tint ? { background: node.data.tint } : undefined}>...</div>;
}
```

Avoid setting CSS variables inline — it works but it's harder to reason about than direct styles.

## See also

- [Custom node kinds](./custom-node-kinds.md)
