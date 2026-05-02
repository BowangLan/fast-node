import { useShallow } from "zustand/react/shallow";
import { useFlow } from "./context";

/**
 * Renders the active alignment guide lines while a drag is in progress.
 *
 * Mounted inside `<WorldLayer/>` so the guides stay glued to world
 * coordinates as the viewport pans / zooms. The SVG itself has zero size
 * with `overflow: visible`, so child lines extend freely.
 */
export function AlignmentGuidesLayer() {
  const guides = useFlow(useShallow((s) => s.activeGuides));
  const zoom = useFlow((s) => s.viewport.zoom);
  if (!guides.length) return null;

  // Keep guides one screen pixel thick regardless of zoom.
  const stroke = 1 / zoom;

  return (
    <svg
      className="fn-align-guides"
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        overflow: "visible",
        pointerEvents: "none",
      }}
      aria-hidden
    >
      {guides.map((g, i) => {
        if (g.axis === "x") {
          return (
            <line
              key={`x-${i}-${g.x}`}
              className="fn-align-guides__line"
              x1={g.x}
              x2={g.x}
              y1={g.min}
              y2={g.max}
              strokeWidth={stroke}
            />
          );
        }
        return (
          <line
            key={`y-${i}-${g.y}`}
            className="fn-align-guides__line"
            x1={g.min}
            x2={g.max}
            y1={g.y}
            y2={g.y}
            strokeWidth={stroke}
          />
        );
      })}
    </svg>
  );
}
