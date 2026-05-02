import type { FlowEdge, FlowNode } from "./types";

export type Snapshot = {
  nodes: FlowNode[];
  edges: FlowEdge[];
};

export type HistoryEntry = {
  before: Snapshot;
  after: Snapshot;
  /** label used to coalesce consecutive entries (e.g. "drag:nodeId") */
  coalesceKey?: string;
  ts: number;
};

const MAX_HISTORY = 100;
const COALESCE_WINDOW_MS = 400;

export class History {
  private past: HistoryEntry[] = [];
  private future: HistoryEntry[] = [];

  push(entry: HistoryEntry): void {
    const last = this.past[this.past.length - 1];
    if (
      last &&
      entry.coalesceKey &&
      last.coalesceKey === entry.coalesceKey &&
      entry.ts - last.ts < COALESCE_WINDOW_MS
    ) {
      // coalesce: keep original `before`, update `after`
      last.after = entry.after;
      last.ts = entry.ts;
    } else {
      this.past.push(entry);
      if (this.past.length > MAX_HISTORY) this.past.shift();
    }
    this.future = [];
  }

  undo(): Snapshot | undefined {
    const entry = this.past.pop();
    if (!entry) return;
    this.future.push(entry);
    return entry.before;
  }

  redo(): Snapshot | undefined {
    const entry = this.future.pop();
    if (!entry) return;
    this.past.push(entry);
    return entry.after;
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}
