import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as RMouseEvent,
  type PointerEvent as RPointerEvent,
  type ReactNode,
} from "react";
import {
  bezierIntersectsRect,
  detectAlignment,
  distanceToBezier,
  nodeRect,
  nodesBounds,
  normalizeGridSize,
  portPosition,
  screenToWorld,
  snapDelta,
  zoomAt,
} from "../core/geometry";
import type { FlowNode, Port, Rect, XY } from "../core/types";
import { useEditor } from "../hooks/useEditor";
import { getNodePorts, useNodeRegistry } from "../nodes/registry";
import {
  ContextMenu,
  defaultEdgeMenu,
  defaultNodeMenu,
  defaultViewportMenu,
  isEventFromEditable,
  type ContextMenuConfig,
  type ContextMenuItem,
} from "./ContextMenu";
import { useEditorOptions, useFlow, useFlowStore } from "./context";

const DRAG_THRESHOLD = 3; // px in screen space
const EDGE_HIT_PADDING = 6; // px in screen space
const ALIGNMENT_TOLERANCE_PX = 6; // screen-space tolerance for smart guides

export function Viewport({
  children,
  contextMenu,
}: {
  children: ReactNode;
  contextMenu?: ContextMenuConfig | false;
}) {
  const store = useFlowStore();
  const registry = useNodeRegistry();
  const editor = useEditor();
  const editorOptions = useEditorOptions();
  const rootRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{
    point: XY;
    items: ContextMenuItem[];
  } | null>(null);
  const spaceHeldRef = useRef(false);
  const pendingRef = useRef<{
    pointerId: number;
    start: XY;
    moved: boolean;
    target: "bg" | "node" | "port";
    nodeId?: string;
    portId?: string;
    portDir?: "in" | "out";
    portType?: string;
    portWorld?: XY;
    additive: boolean;
  } | null>(null);

  // measure container — fitView/zoomTo/center need screen-space dims
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      const cur = store.getState().containerSize;
      if (cur.width !== r.width || cur.height !== r.height) {
        store.getState().setContainerSize({ width: r.width, height: r.height });
      }
    };
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [store]);

  // wheel: pan vs zoom (figma-style)
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const { viewport, setViewport } = store.getState();
      // pinch on trackpad → ctrlKey
      if (ev.ctrlKey || ev.metaKey) {
        const rect = el.getBoundingClientRect();
        const pivot = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
        const factor = Math.exp(-ev.deltaY * 0.01);
        setViewport(zoomAt(viewport, pivot, viewport.zoom * factor));
      } else {
        // two-finger pan
        setViewport({
          x: viewport.x - ev.deltaX,
          y: viewport.y - ev.deltaY,
          zoom: viewport.zoom,
        });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [store]);

  // keyboard: space-to-pan modifier only. Editor shortcuts (undo/redo/
  // delete/select-all/escape/copy/paste/duplicate) live on the opt-in
  // `useHotkeys()` hook wired through <FastNode hotkeys="default"/>.
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const inEditable =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (inEditable) return;
      if (ev.code === "Space" && !spaceHeldRef.current) {
        spaceHeldRef.current = true;
        document.body.style.cursor = "grab";
      }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.code === "Space") {
        spaceHeldRef.current = false;
        document.body.style.cursor = "";
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // pointer interaction
  const onPointerDown = (ev: RPointerEvent<HTMLDivElement>) => {
    if (ev.button !== 0 && ev.button !== 1) return;
    const target = ev.target as HTMLElement;
    const portEl = target.closest<HTMLElement>("[data-fn-port-id]");
    const nodeEl = target.closest<HTMLElement>("[data-fn-node]");
    const isMiddle = ev.button === 1;
    const wantPan = spaceHeldRef.current || isMiddle;

    rootRef.current?.setPointerCapture(ev.pointerId);
    const rect = rootRef.current!.getBoundingClientRect();
    const screen = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };

    // 1) port handle — start a connection drag (only on "out" ports)
    if (portEl && !wantPan) {
      const portNodeId = portEl.dataset.fnPortNode;
      const portId = portEl.dataset.fnPortId;
      const portDir = portEl.dataset.fnPortDir as "in" | "out" | undefined;
      const portType = portEl.dataset.fnPortType || undefined;
      if (portNodeId && portId && portDir === "out") {
        const s = store.getState();
        const node = s.nodes.find((n) => n.id === portNodeId);
        const ports = node ? getNodePorts(node, registry) : [];
        const port = ports.find((p) => p.id === portId);
        if (node && port) {
          const world = portPosition(node, port);
          pendingRef.current = {
            pointerId: ev.pointerId,
            start: screen,
            moved: false,
            target: "port",
            nodeId: portNodeId,
            portId,
            portDir,
            portType,
            portWorld: world,
            additive: ev.shiftKey,
          };
          return;
        }
      }
      // "in" ports or unresolved — fall through to node-drag path
    }

    if (nodeEl && !wantPan) {
      pendingRef.current = {
        pointerId: ev.pointerId,
        start: screen,
        moved: false,
        target: "node",
        nodeId: nodeEl.dataset.fnNode,
        additive: ev.shiftKey,
      };
    } else {
      pendingRef.current = {
        pointerId: ev.pointerId,
        start: screen,
        moved: false,
        target: "bg",
        additive: ev.shiftKey,
      };
      if (wantPan) document.body.style.cursor = "grabbing";
    }
  };

  const onPointerMove = (ev: RPointerEvent<HTMLDivElement>) => {
    const pend = pendingRef.current;
    if (!pend || pend.pointerId !== ev.pointerId) return;
    const rect = rootRef.current!.getBoundingClientRect();
    const screen = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    const dx = screen.x - pend.start.x;
    const dy = screen.y - pend.start.y;

    if (!pend.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      pend.moved = true;
      const s = store.getState();
      // start the appropriate interaction
      if (pend.target === "port" && pend.nodeId && pend.portId && pend.portWorld) {
        s.setInteraction({
          type: "connecting",
          source: pend.nodeId,
          sourcePort: pend.portId,
          sourceType: pend.portType,
          from: pend.portWorld,
          current: screenToWorld(screen, s.viewport),
        });
      } else if (pend.target === "bg") {
        if (spaceHeldRef.current || ev.buttons === 4) {
          s.setInteraction({ type: "panning", start: pend.start, viewportStart: s.viewport });
        } else {
          s.setInteraction({ type: "selecting", start: pend.start, current: pend.start });
        }
      } else if (pend.target === "node" && pend.nodeId) {
        // ensure the node is selected (and bring along siblings if already in selection)
        const isAlreadySelected = s.nodes.find((n) => n.id === pend.nodeId)?.selected;
        if (!isAlreadySelected) {
          s.selectNodes([pend.nodeId], pend.additive);
        }
        const ids = store
          .getState()
          .nodes.filter((n) => n.selected)
          .map((n) => n.id);
        const origins: Record<string, XY> = {};
        for (const id of ids) {
          const n = store.getState().nodes.find((n) => n.id === id);
          if (n) origins[id] = { ...n.position };
        }
        s.setInteraction({
          type: "dragging",
          ids,
          start: pend.start,
          origins,
        });
      }
    }

    const s = store.getState();
    const m = s.interaction;
    if (m.type === "panning") {
      s.setViewport({
        x: m.viewportStart.x + (screen.x - m.start.x),
        y: m.viewportStart.y + (screen.y - m.start.y),
        zoom: m.viewportStart.zoom,
      });
    } else if (m.type === "selecting") {
      s.setInteraction({ ...m, current: screen });
    } else if (m.type === "connecting") {
      s.setInteraction({ ...m, current: screenToWorld(screen, s.viewport) });
    } else if (m.type === "dragging") {
      let dxw = (screen.x - m.start.x) / s.viewport.zoom;
      let dyw = (screen.y - m.start.y) / s.viewport.zoom;

      // 1) Smart guides take precedence over grid snap (more semantic).
      // Detect alignment between the dragged group's bbox (post-cursor-delta)
      // and stationary nodes, then nudge the delta to lock onto the guide.
      const grid = normalizeGridSize(editorOptions.gridSize);
      const draggingIds = new Set(m.ids);
      let guides: ReturnType<typeof detectAlignment>["guides"] = [];

      if (editorOptions.alignmentGuides && m.ids.length > 0) {
        // Compute the bounding box of the dragged group at the candidate
        // position. Multi-select alignment uses this bbox directly.
        const candidate: { position: XY; width?: number; height?: number }[] = [];
        for (const id of m.ids) {
          const origin = m.origins[id];
          const node = s.nodes.find((n) => n.id === id);
          if (!origin || !node) continue;
          candidate.push({
            position: { x: origin.x + dxw, y: origin.y + dyw },
            width: node.width,
            height: node.height,
          });
        }
        const bounds = nodesBounds(candidate);
        if (bounds) {
          const others: Rect[] = [];
          for (const n of s.nodes) {
            if (draggingIds.has(n.id)) continue;
            others.push(nodeRect(n));
          }
          const tol = ALIGNMENT_TOLERANCE_PX / s.viewport.zoom;
          const align = detectAlignment(bounds, others, tol);
          dxw += align.delta.x;
          dyw += align.delta.y;
          guides = align.guides;
        }
      }

      // 2) Grid snap fills any axis the alignment pass didn't lock. We snap
      // the delta itself (not absolute positions) so the group keeps its
      // relative shape during drag — single nodes still land on grid lines
      // because their origins were on lines (assuming the consumer placed
      // them there).
      if (grid) {
        if (guides.every((g) => g.axis !== "x")) dxw = snapDelta(dxw, grid.x);
        if (guides.every((g) => g.axis !== "y")) dyw = snapDelta(dyw, grid.y);
      }

      for (const id of m.ids) {
        const origin = m.origins[id];
        if (origin) {
          s.updateNodePosition(
            id,
            { x: origin.x + dxw, y: origin.y + dyw },
            `drag:${m.ids.join(",")}`,
          );
        }
      }
      // Push guides to the store so the overlay layer re-renders.
      // setActiveGuides on every move is fine — immer/zustand bail out
      // when the new array is structurally identical via useShallow.
      s.setActiveGuides(guides);
    }
  };

  const onPointerUp = (ev: RPointerEvent<HTMLDivElement>) => {
    const pend = pendingRef.current;
    if (!pend || pend.pointerId !== ev.pointerId) return;
    pendingRef.current = null;
    rootRef.current?.releasePointerCapture(ev.pointerId);
    document.body.style.cursor = spaceHeldRef.current ? "grab" : "";

    const s = store.getState();

    if (!pend.moved) {
      // click without drag
      if (pend.target === "bg") {
        // check for an edge hit before clearing selection
        const world = screenToWorld(pend.start, s.viewport);
        const tolerance = EDGE_HIT_PADDING / s.viewport.zoom;
        const hit = pickEdgeAt(s.nodes, s.edges, world, tolerance);
        if (hit) {
          s.selectEdges([hit], pend.additive);
        } else {
          s.clearSelection();
        }
      } else if (pend.target === "port" && pend.nodeId) {
        // click on a port without drag — treat as selecting the parent node
        s.selectNodes([pend.nodeId], pend.additive);
      } else if (pend.target === "node" && pend.nodeId) {
        if (pend.additive) {
          // toggle in additive mode
          const node = s.nodes.find((n) => n.id === pend.nodeId);
          if (node?.selected) {
            s.selectNodes(
              s.nodes.filter((n) => n.selected && n.id !== pend.nodeId).map((n) => n.id),
              false,
            );
          } else {
            s.selectNodes([pend.nodeId], true);
          }
        } else {
          s.selectNodes([pend.nodeId], false);
        }
      }
    } else if (s.interaction.type === "connecting") {
      // resolve drop — pointer capture means ev.target is the root, so we
      // re-resolve by hit-testing the actual element under the cursor
      const elUnder = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const portEl = elUnder?.closest<HTMLElement>("[data-fn-port-id]") ?? null;
      if (portEl) {
        const targetNodeId = portEl.dataset.fnPortNode;
        const targetPortId = portEl.dataset.fnPortId;
        const targetDir = portEl.dataset.fnPortDir;
        const targetType = portEl.dataset.fnPortType || undefined;
        if (
          targetNodeId &&
          targetPortId &&
          targetDir === "in" &&
          targetNodeId !== s.interaction.source &&
          (s.interaction.sourceType ?? "") === (targetType ?? "")
        ) {
          s.connect({
            source: s.interaction.source,
            sourcePort: s.interaction.sourcePort,
            target: targetNodeId,
            targetPort: targetPortId,
          });
        }
      }
      // any other drop cancels
    } else if (s.interaction.type === "selecting") {
      // resolve box select (start/current already root-relative)
      const m = s.interaction;
      const a = screenToWorld(m.start, s.viewport);
      const b = screenToWorld(m.current, s.viewport);
      const x0 = Math.min(a.x, b.x);
      const y0 = Math.min(a.y, b.y);
      const x1 = Math.max(a.x, b.x);
      const y1 = Math.max(a.y, b.y);
      const ids = s.nodes
        .filter((n) => {
          const w = n.width ?? 180;
          const h = n.height ?? 60;
          return (
            n.position.x < x1 && n.position.x + w > x0 && n.position.y < y1 && n.position.y + h > y0
          );
        })
        .map((n) => n.id);
      s.selectNodes(ids, pend.additive);

      // edges: any edge whose bezier passes through the marquee
      const marquee = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
      const byId = new Map<string, FlowNode>();
      for (const n of s.nodes) byId.set(n.id, n);
      const edgeIds: string[] = [];
      for (const edge of s.edges) {
        const src = byId.get(edge.source);
        const dst = byId.get(edge.target);
        if (!src || !dst) continue;
        const ends = endpointsFor(src, dst, edge, registry);
        if (!ends) continue;
        if (bezierIntersectsRect(marquee, ends.a, ends.aSide, ends.b, ends.bSide)) {
          edgeIds.push(edge.id);
        }
      }
      if (edgeIds.length) s.selectEdges(edgeIds, true);
    }

    // Avoid creating a fresh interaction reference on click-without-drag —
    // it was already idle, and writing it again wakes every subscriber
    // (notably any node still subscribed to s.interaction).
    if (s.interaction.type !== "idle") s.setInteraction({ type: "idle" });
    if (s.activeGuides.length) s.setActiveGuides([]);
  };

  const onContextMenu = useCallback(
    (ev: RMouseEvent<HTMLDivElement>) => {
      // Disabled entirely → fall through to the browser menu.
      if (contextMenu === false) return;
      // Inside an editable element (input/textarea/contenteditable) → fall
      // through so text editing keeps native copy/paste/spellcheck. Mirrors
      // the focus detection in `useHotkeys`.
      if (isEventFromEditable(ev)) return;

      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const screen = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
      const screenPoint = { x: ev.clientX, y: ev.clientY };
      const targetEl = ev.target as HTMLElement;
      const nodeEl = targetEl.closest<HTMLElement>("[data-fn-node]");

      const s = store.getState();
      const worldPoint = screenToWorld(screen, s.viewport);
      const selection = {
        nodeIds: s.nodes.filter((n) => n.selected).map((n) => n.id),
        edgeIds: s.edges.filter((e) => e.selected).map((e) => e.id),
      };

      // 1) right-click on a node
      if (nodeEl) {
        const nodeId = nodeEl.dataset.fnNode;
        if (!nodeId) return;
        const node = s.nodes.find((n) => n.id === nodeId);
        if (!node) return;
        ev.preventDefault();
        // Selection-on-right-click (Figma/Miro behavior): if the clicked
        // node isn't already selected, select it (replace) before opening.
        if (!node.selected) {
          s.selectNodes([nodeId], false);
        }
        const sel2 = {
          nodeIds: store
            .getState()
            .nodes.filter((n) => n.selected)
            .map((n) => n.id),
          edgeIds: store
            .getState()
            .edges.filter((e) => e.selected)
            .map((e) => e.id),
        };
        const defaults = defaultNodeMenu(editor, sel2.nodeIds);
        const items =
          contextMenu?.node?.({
            node,
            selection: sel2,
            editor,
            worldPoint,
            screenPoint,
          }) ?? defaults;
        if (items.length === 0) return;
        setMenu({ point: screenPoint, items });
        return;
      }

      // 2) right-click on an edge — hit-test reusing the wave-1 logic
      const tolerance = EDGE_HIT_PADDING / s.viewport.zoom;
      const edgeId = pickEdgeAt(s.nodes, s.edges, worldPoint, tolerance);
      if (edgeId) {
        const edge = s.edges.find((e) => e.id === edgeId);
        if (!edge) return;
        ev.preventDefault();
        if (!edge.selected) {
          s.selectEdges([edgeId], false);
        }
        const sel2 = {
          nodeIds: store
            .getState()
            .nodes.filter((n) => n.selected)
            .map((n) => n.id),
          edgeIds: store
            .getState()
            .edges.filter((e) => e.selected)
            .map((e) => e.id),
        };
        const defaults = defaultEdgeMenu(editor, sel2.edgeIds);
        const items =
          contextMenu?.edge?.({
            edge,
            selection: sel2,
            editor,
            worldPoint,
            screenPoint,
          }) ?? defaults;
        if (items.length === 0) return;
        setMenu({ point: screenPoint, items });
        return;
      }

      // 3) right-click on the empty viewport
      ev.preventDefault();
      const defaults = defaultViewportMenu(editor, registry, worldPoint);
      const items =
        contextMenu?.viewport?.({
          selection,
          editor,
          worldPoint,
          screenPoint,
        }) ?? defaults;
      if (items.length === 0) return;
      setMenu({ point: screenPoint, items });
    },
    [contextMenu, editor, registry, store],
  );

  const closeMenu = useCallback(() => setMenu(null), []);

  return (
    <div
      ref={rootRef}
      className="fn-viewport"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={onContextMenu}
    >
      <BackgroundGrid />
      {children}
      {menu ? <ContextMenu point={menu.point} items={menu.items} onClose={closeMenu} /> : null}
    </div>
  );
}

/** wraps content that should be in world coordinates (transformed by viewport) */
export function WorldLayer({ children }: { children: ReactNode }) {
  const vp = useFlow((s) => s.viewport);
  return (
    <div
      className="fn-world"
      style={{
        transform: `translate3d(${vp.x}px, ${vp.y}px, 0) scale(${vp.zoom})`,
        transformOrigin: "0 0",
      }}
    >
      {children}
    </div>
  );
}

function BackgroundGrid() {
  const vp = useFlow((s) => s.viewport);
  const opts = useEditorOptions();
  const grid = normalizeGridSize(opts.gridSize);

  // No explicit grid → fall back to the legacy 20-px dot pattern (theme via
  // --fn-bg-grid-dot). Keeping the default keeps existing screenshots and
  // examples unchanged.
  if (!grid) {
    return (
      <div
        className="fn-grid"
        style={
          {
            "--fn-grid-offset-x": `${vp.x}px`,
            "--fn-grid-offset-y": `${vp.y}px`,
            "--fn-grid-zoom": vp.zoom,
          } as React.CSSProperties
        }
      />
    );
  }

  // Explicit grid → SVG <pattern> sized in screen space, with the world
  // origin offset applied so grid lines stay glued to world coordinates as
  // the viewport pans / zooms. We render small dots at each intersection;
  // CSS owns the color via `--fn-bg-grid-dot`.
  const stepX = grid.x * vp.zoom;
  const stepY = grid.y * vp.zoom;
  // Pattern offset: the world point (0,0) sits at screen (vp.x, vp.y).
  const offsetX = ((vp.x % stepX) + stepX) % stepX;
  const offsetY = ((vp.y % stepY) + stepY) % stepY;
  // Dot radius scales gently with zoom — clamp so it's never invisible or
  // hilariously large. SVG strokes are not used here (cheaper to fill a
  // tiny circle once in the pattern tile).
  const dotR = Math.min(1.5, Math.max(0.5, 1 * Math.min(1, vp.zoom)));

  return (
    <svg
      className="fn-grid fn-grid--svg"
      width="100%"
      height="100%"
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      aria-hidden
    >
      <defs>
        <pattern
          id="fn-grid-pattern"
          x={offsetX}
          y={offsetY}
          width={stepX}
          height={stepY}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={0} cy={0} r={dotR} className="fn-grid__dot" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#fn-grid-pattern)" />
    </svg>
  );
}

function pickEdgeAt(
  nodes: FlowNode[],
  edges: { id: string; source: string; target: string; sourcePort?: string; targetPort?: string }[],
  point: XY,
  tolerance: number,
): string | null {
  const byId = new Map<string, FlowNode>();
  for (const n of nodes) byId.set(n.id, n);
  let bestId: string | null = null;
  let bestDist = tolerance;
  for (const edge of edges) {
    const src = byId.get(edge.source);
    const dst = byId.get(edge.target);
    if (!src || !dst) continue;
    const ends = endpointsFor(src, dst, edge);
    if (!ends) continue;
    const d = distanceToBezier(point, ends.a, ends.aSide, ends.b, ends.bSide);
    if (d <= bestDist) {
      bestDist = d;
      bestId = edge.id;
    }
  }
  return bestId;
}

function endpointsFor(
  src: FlowNode,
  dst: FlowNode,
  edge: { sourcePort?: string; targetPort?: string },
  registry?: { [k: string]: { ports?: (data: unknown) => Port[] } },
) {
  const srcPorts = registry ? getNodePortsLite(src, registry) : (src.ports ?? []);
  const dstPorts = registry ? getNodePortsLite(dst, registry) : (dst.ports ?? []);
  const sPort = findPort(srcPorts, edge.sourcePort, "out");
  const tPort = findPort(dstPorts, edge.targetPort, "in");
  const sr = nodeRect(src);
  const tr = nodeRect(dst);
  const a = sPort ? portPosition(src, sPort) : { x: sr.x + sr.width, y: sr.y + sr.height / 2 };
  const b = tPort ? portPosition(dst, tPort) : { x: tr.x, y: tr.y + tr.height / 2 };
  const aSide: Port["side"] = sPort ? sPort.side : "right";
  const bSide: Port["side"] = tPort ? tPort.side : "left";
  return { a, b, aSide, bSide } as const;
}

function getNodePortsLite(
  node: FlowNode,
  registry: { [k: string]: { ports?: (data: unknown) => Port[] } },
): Port[] {
  const def = registry[node.kind] ?? registry.default;
  const fromDef = def?.ports?.(node.data) ?? [];
  const fromNode = node.ports ?? [];
  if (!fromDef.length) return fromNode;
  if (!fromNode.length) return fromDef;
  const seen = new Set(fromNode.map((p) => p.id));
  return [...fromNode, ...fromDef.filter((p) => !seen.has(p.id))];
}

function findPort(ports: Port[], id: string | undefined, dir: "in" | "out"): Port | undefined {
  if (!ports.length) return undefined;
  if (id) return ports.find((p) => p.id === id);
  return ports.find((p) => p.direction === dir);
}
