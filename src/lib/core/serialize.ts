import type { FlowEdge, FlowNode, Viewport } from "./types";

/**
 * Versioned JSON envelope for persisting graph state to disk, localStorage,
 * or the network. Mirrors the `clipboard.ts` envelope style (`kind` + `v` +
 * payload-shaped fields) so the two formats are visually consistent and a
 * stray paste of one cannot decode as the other.
 *
 * Only persistent state lives in the envelope. Ephemeral fields owned by
 * the store at runtime — `interaction`, `history`, `containerSize`,
 * `activeGuides`, measured `sizes` — are deliberately stripped on
 * `serialize()` and reset by `hydrate()` on load.
 *
 * **`selected` is NOT persisted.** Selection is UI state — restoring it
 * across page reloads or shared documents leads to confusing first-paint
 * "why is this selected?" experiences. Authors who do want to round-trip
 * selection can store the ids in `meta` and re-apply via `selectNodes`
 * after hydrate.
 */
export const SERIALIZE_KIND = "fast-node/flow" as const;
export const SERIALIZE_VERSION = 1 as const;

export type SerializedFlow = {
  kind: typeof SERIALIZE_KIND;
  version: number;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: Viewport;
  /** Optional theme hint (`"light" | "dark"` or any custom token). Not
   *  enforced — consumers may use this to remember the editor theme alongside
   *  the doc, or ignore it entirely. */
  theme?: string;
  /** Free-form metadata bucket for consumers (titles, author, timestamps,
   *  selection-restore hints). Untyped on purpose — we don't validate it on
   *  deserialize beyond requiring an object when present. */
  meta?: Record<string, unknown>;
};

/** Minimal shape a `FlowState` must satisfy for `serialize` to read it. The
 *  full store satisfies this trivially; tests can pass a literal. */
export type SerializableState = {
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: Viewport;
};

/** Slice returned by `deserialize` — a hydrate-ready bundle. The store's
 *  `hydrate()` action accepts this shape directly. */
export type HydrateInput = {
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: Viewport;
};

/** Migrator function: receives the raw JSON shape at version N, must return
 *  the raw JSON shape at version N+1. Migrators are pure — no side effects,
 *  no async. The runtime validates the final result against the current
 *  version's shape, so migrators only need to produce something the *next*
 *  migrator (or the current validator) can read. */
export type Migrator = (json: unknown) => unknown;

export type DeserializeOptions = {
  /** Forward migrators keyed by *source* version. To migrate v0 → v1 → v2,
   *  pass `{ 0: migrate0to1, 1: migrate1to2 }`. Chains automatically up to
   *  the current version. */
  migrators?: Record<number, Migrator>;
};

/**
 * Error type thrown by `deserialize` on shape or version mismatches. A
 * dedicated subclass (vs. plain `Error`) so consumers can `instanceof`-
 * filter recovery paths from genuine bugs.
 */
export class FastNodeSerializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FastNodeSerializationError";
  }
}

/**
 * Strip ephemeral state from `nodes` and `edges` before write. Currently
 * just clears `selected`, but lives in one place so future ephemeral fields
 * (e.g. measured `_screenBounds`) can be added without hunting through the
 * codebase.
 */
function stripEphemeralNode<T>(node: FlowNode<T>): FlowNode<T> {
  const { selected: _selected, ...rest } = node;
  return rest;
}

function stripEphemeralEdge(edge: FlowEdge): FlowEdge {
  const { selected: _selected, ...rest } = edge;
  return rest;
}

/**
 * Produce a versioned, JSON-safe snapshot of a flow's persistent state.
 * Pure — does not mutate `state`. Output is `JSON.stringify`-able.
 */
export function serialize(
  state: SerializableState,
  opts: { theme?: string; meta?: Record<string, unknown> } = {},
): SerializedFlow {
  const out: SerializedFlow = {
    kind: SERIALIZE_KIND,
    version: SERIALIZE_VERSION,
    nodes: state.nodes.map(stripEphemeralNode),
    edges: state.edges.map(stripEphemeralEdge),
    viewport: { x: state.viewport.x, y: state.viewport.y, zoom: state.viewport.zoom },
  };
  if (opts.theme !== undefined) out.theme = opts.theme;
  if (opts.meta !== undefined) out.meta = opts.meta;
  return out;
}

/**
 * Validate, migrate, and unwrap a serialized envelope. Accepts the parsed
 * JSON object (not the raw string — caller controls parsing so they can
 * pick their error semantics). Throws `FastNodeSerializationError` on any
 * shape mismatch.
 */
export function deserialize(json: unknown, opts: DeserializeOptions = {}): HydrateInput {
  if (json === null || typeof json !== "object") {
    throw new FastNodeSerializationError(
      "Expected a serialized flow object — received " + (json === null ? "null" : typeof json),
    );
  }
  const obj = json as Record<string, unknown>;

  // The `kind` field, if present, must match. Older envelopes without
  // `kind` (e.g. hand-written v0 fixtures) are tolerated — only an
  // *incorrect* `kind` is fatal.
  if ("kind" in obj && obj.kind !== SERIALIZE_KIND) {
    throw new FastNodeSerializationError(
      `Wrong envelope kind: expected "${SERIALIZE_KIND}", received "${String(obj.kind)}"`,
    );
  }

  if (typeof obj.version !== "number") {
    throw new FastNodeSerializationError("Missing or non-numeric `version` field");
  }

  // Run migrators forward from `version` up to SERIALIZE_VERSION.
  let current: unknown = obj;
  let v = obj.version;
  const migrators = opts.migrators ?? {};
  while (v < SERIALIZE_VERSION) {
    const step = migrators[v];
    if (!step) {
      throw new FastNodeSerializationError(
        `No migrator for version ${v} → ${v + 1}; current schema is v${SERIALIZE_VERSION}`,
      );
    }
    current = step(current);
    if (current === null || typeof current !== "object") {
      throw new FastNodeSerializationError(
        `Migrator for v${v} returned a non-object — got ${typeof current}`,
      );
    }
    v += 1;
    // The migrator is responsible for bumping `version`; if it didn't, do
    // it here so the next iteration picks up the right key. We don't trust
    // the migrator's `version` field over our counter.
    (current as Record<string, unknown>).version = v;
  }

  if (v > SERIALIZE_VERSION) {
    throw new FastNodeSerializationError(
      `Envelope version ${v} is newer than this build's v${SERIALIZE_VERSION}; upgrade fast-node or downgrade your data`,
    );
  }

  const final = current as Record<string, unknown>;

  if (!Array.isArray(final.nodes)) {
    throw new FastNodeSerializationError("Missing or non-array `nodes`");
  }
  if (!Array.isArray(final.edges)) {
    throw new FastNodeSerializationError("Missing or non-array `edges`");
  }

  const viewport = isViewport(final.viewport) ? final.viewport : { x: 0, y: 0, zoom: 1 };

  return {
    nodes: final.nodes as FlowNode[],
    edges: final.edges as FlowEdge[],
    viewport,
  };
}

function isViewport(v: unknown): v is Viewport {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as Viewport).x === "number" &&
    typeof (v as Viewport).y === "number" &&
    typeof (v as Viewport).zoom === "number"
  );
}

/**
 * Deep-clone a state slice by round-tripping through `serialize` /
 * `deserialize`. Slower than `structuredClone` for large graphs, but
 * exercises the same code path consumers use for save/load — handy for
 * testing migration paths without touching disk.
 */
export function cloneState(state: SerializableState): HydrateInput {
  return deserialize(JSON.parse(JSON.stringify(serialize(state))));
}
