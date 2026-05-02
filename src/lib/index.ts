// public API
export { FastNode } from "./render/Editor";
export type { FastNodeProps } from "./render/Editor";
export { Controls } from "./render/Controls";
export type { ControlsPosition, ControlsProps } from "./render/Controls";
export { Panel } from "./render/Panel";
export type { PanelPosition, PanelProps } from "./render/Panel";
export { Minimap, computeMinimapTransform, viewportWorldRect } from "./render/Minimap";
export type { MinimapPosition, MinimapProps } from "./render/Minimap";
export { NodeToolbar, anchorForBounds, pickKindOverride } from "./render/NodeToolbar";
export type {
  NodeToolbarContext,
  NodeToolbarPlacement,
  NodeToolbarProps,
} from "./render/NodeToolbar";
export {
  ContextMenu,
  clampToViewport,
  defaultEdgeMenu,
  defaultNodeMenu,
  defaultViewportMenu,
  isEventFromEditable,
} from "./render/ContextMenu";
export type {
  ContextMenuConfig,
  ContextMenuItem,
  ContextMenuProps,
  ContextMenuSelection,
  EdgeContextMenuCtx,
  NodeContextMenuCtx,
  ViewportContextMenuCtx,
} from "./render/ContextMenu";

export { defineNode, defaultRegistry } from "./nodes/registry";
export type { NodeRegistry } from "./nodes/registry";

export { DefaultNode } from "./nodes/DefaultNode";
export { StickyNode } from "./nodes/StickyNode";
export type { DefaultNodeData } from "./nodes/DefaultNode";
export type { StickyNodeData } from "./nodes/StickyNode";

export { useEditor } from "./hooks/useEditor";
export { useNodes } from "./hooks/useNodes";
export { useEdges } from "./hooks/useEdges";
export { useSelection } from "./hooks/useSelection";
export {
  useHotkeys,
  defaultHotkeyMap,
  eventToShortcut,
  normalizeShortcut,
} from "./hooks/useHotkeys";
export type { EditorApi } from "./hooks/useEditor";
export type { Selection } from "./hooks/useSelection";
export type { HotkeyHandler, HotkeyMap, HotkeysOption } from "./hooks/useHotkeys";
export type { CenterTarget, FitViewOpts, ZoomOpts } from "./core/store";
export type { ClipboardEnvelopeV1, ClipboardPayload } from "./core/clipboard";
export {
  cloneState,
  deserialize,
  FastNodeSerializationError,
  serialize,
  SERIALIZE_KIND,
  SERIALIZE_VERSION,
} from "./core/serialize";
export type {
  DeserializeOptions,
  HydrateInput,
  Migrator,
  SerializableState,
  SerializedFlow,
} from "./core/serialize";
export { detectAlignment, normalizeGridSize, snapDelta, snapToGrid } from "./core/geometry";
export type { AlignmentGuide, AlignmentKind, AlignmentResult, GridSize } from "./core/geometry";

export type {
  Connection,
  EdgeChange,
  EdgeKind,
  FlowEdge,
  FlowNode,
  NodeChange,
  NodeDefinition,
  NodeKind,
  NodeRenderProps,
  Port,
  PortSide,
  Rect,
  Size,
  Viewport,
  XY,
} from "./core/types";

import "./styles/base.css";
