import { Link } from "react-router-dom";

const EXAMPLES = [
  {
    slug: "connect-and-delete",
    title: "Connect + delete edges",
    blurb:
      "Drag from out → in ports to wire nodes. Type-checked. Click an edge to select; ⌫ to delete.",
  },
  {
    slug: "context-menus",
    title: "Right-click context menus",
    blurb:
      "Default node / edge / viewport menus, with overrides that prepend custom items. Esc to close.",
  },
  {
    slug: "custom-node-kind",
    title: "Custom node kind",
    blurb: "A 'task' node with a status badge that advances when you click Run.",
  },
  {
    slug: "controlled-flow",
    title: "Controlled flow",
    blurb: "Sync the editor state to outside storage and reload from a saved doc.",
  },
  {
    slug: "minimap",
    title: "Minimap",
    blurb:
      "SVG minimap with a viewport indicator — click to recenter, drag the rect to pan. ~50 nodes in a grid plus a couple of outliers.",
  },
  {
    slug: "node-toolbar",
    title: "Node toolbar",
    blurb:
      "Floating Duplicate / Delete strip anchored above the selection — with a per-kind override (color swatches) for a sticky-style 'swatch' node.",
  },
  {
    slug: "palette-and-toolbar",
    title: "Palette + toolbar",
    blurb: "A shell with a left palette to add nodes and a top toolbar.",
  },
  {
    slug: "save-and-load",
    title: "Save + load (localStorage)",
    blurb:
      "Versioned JSON envelope (`serialize` / `deserialize`) round-tripped through localStorage. Throws `FastNodeSerializationError` on bad input; supports forward migrators.",
  },
  {
    slug: "shortcuts-and-clipboard",
    title: "Shortcuts + clipboard",
    blurb: "Default ⌘Z/⌘⇧Z/⌘A/⌘C/⌘V/⌘D/⌫/Esc bindings, with copy/paste/duplicate via useEditor.",
  },
  {
    slug: "snap-and-guides",
    title: "Snap-to-grid + smart guides",
    blurb:
      "Toggle a snap grid (10/20/40) and Figma-style alignment guides — drag nodes to see neighbors' edges and centers light up.",
  },
  {
    slug: "viewport-controls",
    title: "Viewport controls + panel",
    blurb:
      "Programmatic fit/zoom/center via useEditor, with the built-in <Controls /> and <Panel /> chrome.",
  },
  {
    slug: "whiteboard",
    title: "Sticky-note whiteboard",
    blurb: "Light theme, just sticky notes — pan, drag, and type.",
  },
];

export default function ExamplesIndex() {
  return (
    <div className="examples-index">
      <header className="examples-header">
        <h1>Examples</h1>
        <p>Each route is a self-contained component — copy and adapt.</p>
      </header>
      <ul className="examples-list">
        {EXAMPLES.map((ex) => (
          <li key={ex.slug}>
            <Link to={`/examples/${ex.slug}`} className="examples-card">
              <h2>{ex.title}</h2>
              <p>{ex.blurb}</p>
              <span className="examples-card__cta">Open →</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
