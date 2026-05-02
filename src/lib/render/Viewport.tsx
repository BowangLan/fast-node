import { useEffect, useRef, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import {
  bezierIntersectsRect,
  distanceToBezier,
  nodeRect,
  portPosition,
  screenToWorld,
  sideAxis,
  zoomAt,
} from "../core/geometry";
import type { FlowNode, Port, XY } from "../core/types";
import { getNodePorts, useNodeRegistry } from "../nodes/registry";
import { useFlow, useFlowStore } from "./context";

const DRAG_THRESHOLD = 3; // px in screen space
const EDGE_HIT_PADDING = 6; // px in screen space

export function Viewport({ children }: { children: ReactNode }) {
  const store = useFlowStore();
  const registry = useNodeRegistry();
  const rootRef = useRef<HTMLDivElement>(null);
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

  // keyboard: space pan, undo/redo, delete, select all
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const inEditable =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (inEditable) return;

      if (ev.code === "Space" && !spaceHeldRef.current) {
        spaceHeldRef.current = true;
        document.body.style.cursor = "grab";
        return;
      }
      const meta = ev.metaKey || ev.ctrlKey;
      if (meta && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        if (ev.shiftKey) store.getState().redo();
        else store.getState().undo();
      } else if (meta && ev.key.toLowerCase() === "a") {
        ev.preventDefault();
        store.getState().selectAll();
      } else if (ev.key === "Delete" || ev.key === "Backspace") {
        const s = store.getState();
        const selectedNodes = s.nodes.filter((n) => n.selected).map((n) => n.id);
        const selectedEdges = s.edges.filter((e) => e.selected).map((e) => e.id);
        if (selectedNodes.length) s.removeNodes(selectedNodes);
        if (selectedEdges.length) s.removeEdges(selectedEdges);
      } else if (ev.key === "Escape") {
        const s = store.getState();
        // also cancel an in-progress connection
        if (s.interaction.type === "connecting") s.setInteraction({ type: "idle" });
        s.clearSelection();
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
  }, [store]);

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
      const dxw = (screen.x - m.start.x) / s.viewport.zoom;
      const dyw = (screen.y - m.start.y) / s.viewport.zoom;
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

    s.setInteraction({ type: "idle" });
  };

  return (
    <div
      ref={rootRef}
      className="fn-viewport"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <BackgroundGrid />
      {children}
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
  // CSS-driven dot grid; offset & scale via CSS vars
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
  const aSide = sPort ? sideAxis(sPort.side) : "h";
  const bSide = tPort ? sideAxis(tPort.side) : "h";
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
