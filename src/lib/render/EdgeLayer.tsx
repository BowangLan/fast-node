import { useEffect, useRef } from "react";
import { drawBezier, nodeRect, portPosition } from "../core/geometry";
import type { FlowEdge, FlowNode, Port } from "../core/types";
import { getNodePorts, useNodeRegistry } from "../nodes/registry";
import { useFlowStore } from "./context";

/**
 * Canvas-rendered edges.
 * The canvas covers the viewport in screen space; we apply viewport transform
 * inside the 2d context so edge math stays in world coordinates.
 */
export function EdgeLayer() {
  const store = useFlowStore();
  const registry = useNodeRegistry();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // resize canvas to its wrapper
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ro = new ResizeObserver(() => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = wrap.clientWidth * dpr;
      canvas.height = wrap.clientHeight * dpr;
      canvas.style.width = `${wrap.clientWidth}px`;
      canvas.style.height = `${wrap.clientHeight}px`;
      drawAll();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // redraw whenever nodes/edges/viewport/interaction change
  useEffect(() => {
    return store.subscribe((s, prev) => {
      if (
        s.nodes !== prev.nodes ||
        s.edges !== prev.edges ||
        s.viewport !== prev.viewport ||
        s.interaction !== prev.interaction
      ) {
        drawAll();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  // initial draw
  useEffect(() => {
    drawAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawAll() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { nodes, edges, viewport, interaction } = store.getState();
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);

    // node lookup
    const byId = new Map<string, FlowNode>();
    for (const n of nodes) byId.set(n.id, n);

    const styles = getStyles();

    for (const edge of edges) {
      const src = byId.get(edge.source);
      const dst = byId.get(edge.target);
      if (!src || !dst) continue;
      const ends = endpointsFor(src, dst, edge, registry);
      if (!ends) continue;

      ctx.beginPath();
      drawBezier(ctx, ends.a, ends.aSide, ends.b, ends.bSide);
      ctx.lineWidth = (edge.selected ? 2.5 : 1.5) / viewport.zoom;
      ctx.strokeStyle = edge.selected ? styles.edgeSelected : styles.edge;
      ctx.stroke();
    }

    // ghost edge while connecting
    if (interaction.type === "connecting") {
      ctx.beginPath();
      drawBezier(ctx, interaction.from, "right", interaction.current, "left");
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.strokeStyle = styles.edgeSelected;
      ctx.setLineDash([6 / viewport.zoom, 4 / viewport.zoom]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  return (
    <div ref={wrapRef} className="fn-edges">
      <canvas ref={canvasRef} className="fn-edges-canvas" />
    </div>
  );
}

function getStyles() {
  // sample CSS vars from the root once per draw — cheap
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  return {
    edge: cs.getPropertyValue("--fn-edge-color").trim() || "#7a8088",
    edgeSelected: cs.getPropertyValue("--fn-edge-selected").trim() || "#4d9cff",
  };
}

function endpointsFor(
  src: FlowNode,
  dst: FlowNode,
  edge: FlowEdge,
  registry: ReturnType<typeof useNodeRegistry>,
) {
  const srcPorts = getNodePorts(src, registry);
  const dstPorts = getNodePorts(dst, registry);
  const sPort = findPort(srcPorts, edge.sourcePort, "out");
  const tPort = findPort(dstPorts, edge.targetPort, "in");

  // fall back to right-side of source / left-side of target if no ports declared
  const sr = nodeRect(src);
  const tr = nodeRect(dst);
  const a = sPort ? portPosition(src, sPort) : { x: sr.x + sr.width, y: sr.y + sr.height / 2 };
  const b = tPort ? portPosition(dst, tPort) : { x: tr.x, y: tr.y + tr.height / 2 };
  const aSide: Port["side"] = sPort ? sPort.side : "right";
  const bSide: Port["side"] = tPort ? tPort.side : "left";
  return { a, b, aSide, bSide } as const;
}

function findPort(ports: Port[], id: string | undefined, dir: "in" | "out"): Port | undefined {
  if (!ports.length) return undefined;
  if (id) return ports.find((p) => p.id === id);
  return ports.find((p) => p.direction === dir);
}
