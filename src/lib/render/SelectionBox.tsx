import { useFlow } from "./context";

export function SelectionBox() {
  const interaction = useFlow((s) => s.interaction);
  if (interaction.type !== "selecting") return null;
  const { start, current } = interaction;
  const x = Math.min(start.x, current.x);
  const y = Math.min(start.y, current.y);
  const w = Math.abs(current.x - start.x);
  const h = Math.abs(current.y - start.y);
  return (
    <div
      className="fn-selection-box"
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        pointerEvents: "none",
      }}
    />
  );
}
