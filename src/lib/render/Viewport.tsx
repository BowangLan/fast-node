import { useEffect, useRef, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { screenToWorld, zoomAt } from "../core/geometry";
import type { XY } from "../core/types";
import { useFlow, useFlowStore } from "./context";

const DRAG_THRESHOLD = 3; // px in screen space

export function Viewport({ children }: { children: ReactNode }) {
  const store = useFlowStore();
  const rootRef = useRef<HTMLDivElement>(null);
  const spaceHeldRef = useRef(false);
  const pendingRef = useRef<{
    pointerId: number;
    start: XY;
    moved: boolean;
    target: "bg" | "node";
    nodeId?: string;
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
        store.getState().clearSelection();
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
    const nodeEl = target.closest<HTMLElement>("[data-fn-node]");
    const isMiddle = ev.button === 1;
    const wantPan = spaceHeldRef.current || isMiddle;

    rootRef.current?.setPointerCapture(ev.pointerId);
    const screen = { x: ev.clientX, y: ev.clientY };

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
    const screen = { x: ev.clientX, y: ev.clientY };
    const dx = screen.x - pend.start.x;
    const dy = screen.y - pend.start.y;

    if (!pend.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      pend.moved = true;
      const s = store.getState();
      // start the appropriate interaction
      if (pend.target === "bg") {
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
        s.clearSelection();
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
    } else if (s.interaction.type === "selecting") {
      // resolve box select
      const m = s.interaction;
      const root = rootRef.current!;
      const rect = root.getBoundingClientRect();
      const a = screenToWorld({ x: m.start.x - rect.left, y: m.start.y - rect.top }, s.viewport);
      const b = screenToWorld(
        { x: m.current.x - rect.left, y: m.current.y - rect.top },
        s.viewport,
      );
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
