/** What the app knows about the server: whether it answers, and which saves are still out. */

/** After this long a load or a save counts as slow. */
export const SLOW_MS = 8000;

export type NetState = {
  /** The last request could not reach the server. */
  offline: boolean;
  /** Saves still out. */
  pending: number;
  /** When the current run of saves began; null when none is out. */
  since: number | null;
};

const START: NetState = { offline: false, pending: 0, since: null };

let state = START;
const listeners = new Set<() => void>();

function change(next: Partial<NetState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

/** The same object until something changes. */
export function netState(): NetState {
  return state;
}

export function subscribeNet(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function reached(): void {
  if (state.offline) change({ offline: false });
}

export function unreachable(): void {
  if (!state.offline) change({ offline: true });
}

/** Counts a save as out until the returned function is called. */
export function beginSave(): () => void {
  change({ pending: state.pending + 1, since: state.pending === 0 ? Date.now() : state.since });
  let open = true;
  return () => {
    if (!open) return;
    open = false;
    const pending = state.pending - 1;
    change({ pending, since: pending === 0 ? null : state.since });
  };
}

/** For tests. */
export function resetNet(): void {
  state = START;
}

/** The words of the saving pill, or null when no save is out. */
export function savingText({ pending, since }: NetState, now: number): string | null {
  if (pending === 0 || since === null) return null;
  return now - since > SLOW_MS ? "Not saved yet. Still trying…" : "Saving…";
}

/** Calls `onLate` after SLOW_MS unless the returned function cancels it first. */
export function afterSlow(onLate: () => void): () => void {
  const timer = setTimeout(onLate, SLOW_MS);
  return () => clearTimeout(timer);
}
