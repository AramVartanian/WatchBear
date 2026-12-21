import { useSyncExternalStore } from "react";

/**
 * Per-browser demo overlay.
 *
 * The WatchBear demo database is shared and read-only. Everything a visitor
 * changes (alert status, comments, rule parameters) is kept here, in
 * localStorage, and layered over the server data. Nobody else sees it, and
 * "Reset demo" clears it.
 */

const STORAGE_KEY = "watchbear.demo.v1";
const STATE_VERSION = 1;
export const LOCAL_AUTHOR = "You";

export const STATUS_IDS = {
  new: 1,
  escalated: 2,
  falsePositive: 3,
  resolved: 4,
} as const;

const STATUS_NAME_BY_ID: Record<number, string> = {
  [STATUS_IDS.new]: "new",
  [STATUS_IDS.escalated]: "escalated",
  [STATUS_IDS.falsePositive]: "false positive",
  [STATUS_IDS.resolved]: "resolved",
};

/** Maps a status label from the server or the UI to its id, or null if unknown. */
export function statusNameToId(name: string | number | null | undefined): number | null {
  if (name === null || name === undefined) return null;
  if (typeof name === "number") return name;
  const normalized = name.toLowerCase().trim().replace(/_/g, " ");
  if (normalized === "new") return STATUS_IDS.new;
  if (normalized === "escalated") return STATUS_IDS.escalated;
  if (normalized === "false positive") return STATUS_IDS.falsePositive;
  if (normalized === "resolved" || normalized === "reviewed") return STATUS_IDS.resolved;
  return null;
}

export function statusIdToName(id: number): string {
  return STATUS_NAME_BY_ID[id] ?? "new";
}

export interface DemoStatusChange {
  /** The status the visitor chose. */
  statusId: number;
  /** The status the server has for this alert, used to work out count deltas. */
  baseStatusId: number;
}

export interface LocalComment {
  /** "local-..." for comments written in this browser, otherwise the server comment id. */
  id: string;
  alertId: number;
  author: string;
  content: string;
  timestamp: string;
}

export type RuleParameterValue = string | number | string[];

export interface DemoState {
  version: typeof STATE_VERSION;
  /** Keyed by alert id. */
  statuses: Record<string, DemoStatusChange>;
  /** Comments written in this browser, keyed by alert id. */
  comments: Record<string, LocalComment[]>;
  /** Edited text of server comments, keyed by server comment id. */
  commentEdits: Record<string, string>;
  /** Server comment ids the visitor deleted. */
  deletedCommentIds: number[];
  /** Rule parameter values by rule id, in parameter order. */
  ruleOverrides: Record<string, RuleParameterValue[]>;
}

const EMPTY_STATE: DemoState = {
  version: STATE_VERSION,
  statuses: {},
  comments: {},
  commentEdits: {},
  deletedCommentIds: [],
  ruleOverrides: {},
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseState(raw: string | null): DemoState {
  if (!raw) return EMPTY_STATE;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== STATE_VERSION) return EMPTY_STATE;
    return {
      version: STATE_VERSION,
      statuses: isRecord(parsed.statuses) ? (parsed.statuses as DemoState["statuses"]) : {},
      comments: isRecord(parsed.comments) ? (parsed.comments as DemoState["comments"]) : {},
      commentEdits: isRecord(parsed.commentEdits)
        ? (parsed.commentEdits as DemoState["commentEdits"])
        : {},
      deletedCommentIds: Array.isArray(parsed.deletedCommentIds)
        ? (parsed.deletedCommentIds as number[])
        : [],
      ruleOverrides: isRecord(parsed.ruleOverrides)
        ? (parsed.ruleOverrides as DemoState["ruleOverrides"])
        : {},
    };
  } catch {
    return EMPTY_STATE;
  }
}

// ---------------------------------------------------------------------------
// Store plumbing. The snapshot is cached so useSyncExternalStore gets a stable
// reference until something actually changes.
// ---------------------------------------------------------------------------

let cachedRaw: string | null | undefined;
let cachedState: DemoState = EMPTY_STATE;
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getDemoState(): DemoState {
  if (typeof window === "undefined") return EMPTY_STATE;
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedState = parseState(raw);
  }
  return cachedState;
}

function emit() {
  listeners.forEach((listener) => listener());
}

function commit(next: DemoState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: keep the change for this page view only.
  }
  cachedRaw = readRaw();
  cachedState = cachedRaw === null ? next : parseState(cachedRaw);
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getServerSnapshot(): DemoState {
  return EMPTY_STATE;
}

/** Subscribes a component to the visitor's local changes. */
export function useDemoState(): DemoState {
  return useSyncExternalStore(subscribe, getDemoState, getServerSnapshot);
}

// ---------------------------------------------------------------------------
// Mutations. Each one builds a new state object; nothing is mutated in place.
// ---------------------------------------------------------------------------

/**
 * Records a status choice. The first change for an alert remembers the server
 * status; choosing that status again removes the override.
 */
export function setAlertStatus(alertId: number, statusId: number, serverStatusId: number) {
  const state = getDemoState();
  const key = String(alertId);
  const baseStatusId = state.statuses[key]?.baseStatusId ?? serverStatusId;
  const { [key]: _removed, ...rest } = state.statuses;
  void _removed;
  const statuses =
    statusId === baseStatusId ? rest : { ...rest, [key]: { statusId, baseStatusId } };
  commit({ ...state, statuses });
}

export function addLocalComment(alertId: number, content: string): LocalComment {
  const state = getDemoState();
  const key = String(alertId);
  const comment: LocalComment = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    alertId,
    author: LOCAL_AUTHOR,
    content: content.trim(),
    timestamp: new Date().toISOString(),
  };
  commit({
    ...state,
    comments: { ...state.comments, [key]: [...(state.comments[key] ?? []), comment] },
  });
  return comment;
}

/** Edits a local comment, or records an edit over a server comment. */
export function editComment(alertId: number, commentId: string | number, content: string) {
  const state = getDemoState();
  const text = content.trim();
  if (typeof commentId === "string" && commentId.startsWith("local-")) {
    const key = String(alertId);
    const list = (state.comments[key] ?? []).map((c) =>
      c.id === commentId ? { ...c, content: text } : c,
    );
    commit({ ...state, comments: { ...state.comments, [key]: list } });
    return;
  }
  commit({ ...state, commentEdits: { ...state.commentEdits, [String(commentId)]: text } });
}

export function deleteComment(alertId: number, commentId: string | number) {
  const state = getDemoState();
  if (typeof commentId === "string" && commentId.startsWith("local-")) {
    const key = String(alertId);
    const list = (state.comments[key] ?? []).filter((c) => c.id !== commentId);
    commit({ ...state, comments: { ...state.comments, [key]: list } });
    return;
  }
  const id = Number(commentId);
  if (state.deletedCommentIds.includes(id)) return;
  commit({ ...state, deletedCommentIds: [...state.deletedCommentIds, id] });
}

export function setRuleOverrides(overrides: Record<string, RuleParameterValue[]>) {
  commit({ ...getDemoState(), ruleOverrides: overrides });
}

export function clearRuleOverrides() {
  commit({ ...getDemoState(), ruleOverrides: {} });
}

/** Throws away every local change and returns the demo to the server baseline. */
export function resetDemo() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
  cachedRaw = readRaw();
  cachedState = EMPTY_STATE;
  emit();
}

/** True when the visitor has changed anything. */
export function hasLocalChanges(state: DemoState): boolean {
  return (
    Object.keys(state.statuses).length > 0 ||
    Object.values(state.comments).some((list) => list.length > 0) ||
    Object.keys(state.commentEdits).length > 0 ||
    state.deletedCommentIds.length > 0 ||
    Object.keys(state.ruleOverrides).length > 0
  );
}
