import { Link, NavLink, Route, Routes } from "react-router-dom";
import "./App.css";
import Index from "./routes/Index";
import ExamplesIndex from "./routes/ExamplesIndex";
import ConnectAndDelete from "./routes/examples/ConnectAndDelete";
import ContextMenus from "./routes/examples/ContextMenus";
import CustomNodeKind from "./routes/examples/CustomNodeKind";
import ControlledFlow from "./routes/examples/ControlledFlow";
import MinimapExample from "./routes/examples/Minimap";
import NodeToolbarExample from "./routes/examples/NodeToolbar";
import PaletteAndToolbar from "./routes/examples/PaletteAndToolbar";
import SaveAndLoad from "./routes/examples/SaveAndLoad";
import ShortcutsAndClipboard from "./routes/examples/ShortcutsAndClipboard";
import SnapAndGuides from "./routes/examples/SnapAndGuides";
import ViewportControls from "./routes/examples/ViewportControls";
import Whiteboard from "./routes/examples/Whiteboard";

export default function App() {
  return (
    <div className="app-shell">
      <Nav />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/examples" element={<ExamplesIndex />} />
          <Route path="/examples/connect-and-delete" element={<ConnectAndDelete />} />
          <Route path="/examples/context-menus" element={<ContextMenus />} />
          <Route path="/examples/custom-node-kind" element={<CustomNodeKind />} />
          <Route path="/examples/controlled-flow" element={<ControlledFlow />} />
          <Route path="/examples/minimap" element={<MinimapExample />} />
          <Route path="/examples/node-toolbar" element={<NodeToolbarExample />} />
          <Route path="/examples/palette-and-toolbar" element={<PaletteAndToolbar />} />
          <Route path="/examples/save-and-load" element={<SaveAndLoad />} />
          <Route path="/examples/shortcuts-and-clipboard" element={<ShortcutsAndClipboard />} />
          <Route path="/examples/snap-and-guides" element={<SnapAndGuides />} />
          <Route path="/examples/viewport-controls" element={<ViewportControls />} />
          <Route path="/examples/whiteboard" element={<Whiteboard />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}

function Nav() {
  return (
    <nav className="app-nav">
      <Link to="/" className="app-nav__brand">
        fast-node
      </Link>
      <NavLink
        to="/"
        end
        className={({ isActive }) => (isActive ? "app-nav__link is-active" : "app-nav__link")}
      >
        Demo
      </NavLink>
      <NavLink
        to="/examples"
        className={({ isActive }) => (isActive ? "app-nav__link is-active" : "app-nav__link")}
      >
        Examples
      </NavLink>
      <a
        href="https://github.com/anthropics/claude-code"
        target="_blank"
        rel="noreferrer"
        className="app-nav__link app-nav__link--ghost"
      >
        Docs
      </a>
    </nav>
  );
}

function NotFound() {
  return (
    <div style={{ padding: 24 }}>
      <h1>404</h1>
      <p>
        <Link to="/">Back to demo</Link>
      </p>
    </div>
  );
}
