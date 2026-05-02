export type XY = { x: number; y: number };
export type Size = { width: number; height: number };
export type Rect = XY & Size;

export type PortSide = "top" | "right" | "bottom" | "left";

export type Port = {
  id: string;
  side: PortSide;
  /** position along side, 0..1 */
  offset?: number;
  /** typed payload key — edges with mismatched types are rejected */
  type?: string;
  /** "in" accepts incoming, "out" produces outgoing */
  direction: "in" | "out";
  label?: string;
};

export type NodeKind = "default" | "sticky" | "io" | "group" | "router" | (string & {});

export type FlowNode<TData = unknown> = {
  id: string;
  kind: NodeKind;
  position: XY;
  data: TData;
  width?: number;
  height?: number;
  selected?: boolean;
  /** static ports — dynamic ports computed by the kind's renderer */
  ports?: Port[];
  parentId?: string;
  draggable?: boolean;
  selectable?: boolean;
};

export type EdgeKind = "bezier" | "step" | "straight";

export type FlowEdge = {
  id: string;
  source: string;
  sourcePort?: string;
  target: string;
  targetPort?: string;
  kind?: EdgeKind;
  selected?: boolean;
  label?: string;
  data?: unknown;
};

export type Viewport = { x: number; y: number; zoom: number };

export type NodeChange =
  | { type: "add"; node: FlowNode }
  | { type: "remove"; id: string }
  | { type: "position"; id: string; position: XY }
  | { type: "select"; id: string; selected: boolean }
  | { type: "data"; id: string; data: unknown }
  | { type: "dimensions"; id: string; size: Size };

export type EdgeChange =
  | { type: "add"; edge: FlowEdge }
  | { type: "remove"; id: string }
  | { type: "select"; id: string; selected: boolean };

export type Connection = {
  source: string;
  sourcePort?: string;
  target: string;
  targetPort?: string;
};

/** Definition for a custom node kind */
export type NodeDefinition<TData = unknown> = {
  kind: string;
  render: React.ComponentType<NodeRenderProps<TData>>;
  defaults?: () => Partial<FlowNode<TData>>;
  ports?: (data: TData) => Port[];
  /**
   * Optional per-kind override for the floating `<NodeToolbar/>`. Receives
   * the currently selected nodes (filtered to this kind by the toolbar) and
   * the editor api, and returns whatever JSX should render inside the
   * toolbar shell. Used only when every selected node is of this kind —
   * mixed-kind selections always fall back to the default actions.
   */
  renderToolbar?: (ctx: {
    nodes: FlowNode<TData>[];
    editor: import("../hooks/useEditor").EditorApi;
  }) => React.ReactNode;
};

export type NodeRenderProps<TData = unknown> = {
  node: FlowNode<TData>;
  selected: boolean;
};
