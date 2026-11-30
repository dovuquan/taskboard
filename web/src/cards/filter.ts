import type { Card } from "../api";
import { dueState } from "./due";
import type { ByList } from "./logic";

export type CardFilter = {
  /** Text to find in the card title. */
  q: string;
  /** A member id, or null for anyone. 0 counts as a choice. */
  member: number | null;
  /** A label id, or null for any. 0 counts as a choice. */
  label: number | null;
  due: "" | "over" | "soon" | "none";
};

export const NO_FILTER: CardFilter = { q: "", member: null, label: null, due: "" };

export function isFiltering(f: CardFilter): boolean {
  return f.q.trim() !== "" || f.member !== null || f.label !== null || f.due !== "";
}

/** True when the card passes every part of the filter. The text matches the title only. */
export function cardMatches(card: Card, f: CardFilter, now: Date = new Date()): boolean {
  const q = f.q.trim().toLowerCase();
  if (q && !card.title.toLowerCase().includes(q)) return false;
  if (f.member !== null && !card.member_ids.includes(f.member)) return false;
  if (f.label !== null && !card.label_ids.includes(f.label)) return false;
  if (f.due === "none") return !card.due_on;
  if (f.due === "over") return dueState(card.due_on, now) === "over";
  if (f.due === "soon") return dueState(card.due_on, now) === "soon";
  return true;
}

/** The cards that pass, per list. Every list id stays, a list left empty included. */
export function filterByList(byList: ByList, f: CardFilter, now: Date = new Date()): ByList {
  const out: ByList = {};
  for (const [id, cards] of Object.entries(byList)) {
    out[Number(id)] = cards.filter((c) => cardMatches(c, f, now));
  }
  return out;
}

export function filterCountText(shown: number, total: number): string {
  return `Showing ${shown} of ${total} cards`;
}

/** The number on a lane head: shown/total while filtering, the total otherwise. */
export function laneCountText(visible: number, total: number, filtering: boolean): string {
  return filtering ? `${visible}/${total}` : String(total);
}

/**
 * The slot in the full list a card dropped above `overId` takes. `overId` is the shown card the
 * pointer is above; null (below every shown card) or an unknown id means the very end, past any
 * hidden cards.
 */
export function dropSlot(full: Card[], overId: number | null): number {
  if (overId === null) return full.length;
  const index = full.findIndex((c) => c.id === overId);
  return index < 0 ? full.length : index;
}

/** True when the card is the one the drop slot sits directly before. */
export function isDropBefore(full: Card[], slot: number | null, cardId: number): boolean {
  return slot !== null && full[slot]?.id === cardId;
}
