import { describe, expect, it } from "vitest";

import type { Card } from "../api";
import {
  type CardFilter,
  NO_FILTER,
  cardMatches,
  dropSlot,
  filterByList,
  filterCountText,
  isDropBefore,
  isFiltering,
  laneCountText,
} from "./filter";

// Fixed "now": Friday 20 Nov 2026, mid-afternoon, local time.
const NOW = new Date(2026, 10, 20, 15, 0, 0);

const card = (id: number, title: string, over: Partial<Card> = {}): Card => ({
  id,
  key: `TB-${id}`,
  list_id: 11,
  title,
  label_ids: [],
  member_ids: [],
  due_on: null,
  has_description: false,
  ...over,
});

const only = (over: Partial<CardFilter>): CardFilter => ({ ...NO_FILTER, ...over });

describe("NO_FILTER and isFiltering", () => {
  it("is empty on every field", () => {
    expect(NO_FILTER).toEqual({ q: "", member: null, label: null, due: "" });
  });

  it("is false for no filter", () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
  });

  it("is true when any one field is set", () => {
    expect(isFiltering(only({ q: "box" }))).toBe(true);
    expect(isFiltering(only({ member: 1 }))).toBe(true);
    expect(isFiltering(only({ label: 2 }))).toBe(true);
    expect(isFiltering(only({ due: "over" }))).toBe(true);
    expect(isFiltering(only({ due: "none" }))).toBe(true);
  });

  it("treats a member or label id of 0 as set, not as empty", () => {
    expect(isFiltering(only({ member: 0 }))).toBe(true);
    expect(isFiltering(only({ label: 0 }))).toBe(true);
  });
});

describe("cardMatches text", () => {
  it("matches everything with the empty filter", () => {
    expect(cardMatches(card(1, "Pack boxes"), NO_FILTER, NOW)).toBe(true);
  });

  it("matches a part of the title, ignoring case", () => {
    expect(cardMatches(card(1, "Pack Boxes"), only({ q: "box" }), NOW)).toBe(true);
    expect(cardMatches(card(1, "pack boxes"), only({ q: "PACK" }), NOW)).toBe(true);
  });

  it("trims the query", () => {
    expect(cardMatches(card(1, "Pack boxes"), only({ q: "  boxes  " }), NOW)).toBe(true);
  });

  it("matches everything when the query is only spaces", () => {
    expect(cardMatches(card(1, "Pack boxes"), only({ q: "   " }), NOW)).toBe(true);
  });

  it("does not match a title without the text", () => {
    expect(cardMatches(card(1, "Pack boxes"), only({ q: "tape" }), NOW)).toBe(false);
  });

  it("does not match on the card key alone", () => {
    expect(cardMatches(card(5, "Pack boxes"), only({ q: "TB-5" }), NOW)).toBe(false);
    expect(cardMatches(card(5, "Pack boxes"), only({ q: "tb-5" }), NOW)).toBe(false);
  });

  it("matches a key-like text that is in the title", () => {
    expect(cardMatches(card(5, "Follow up on TB-5"), only({ q: "tb-5" }), NOW)).toBe(true);
  });
});

describe("cardMatches member and label", () => {
  it("matches a card assigned to the member", () => {
    const c = card(1, "A", { member_ids: [1, 3] });
    expect(cardMatches(c, only({ member: 3 }), NOW)).toBe(true);
    expect(cardMatches(c, only({ member: 2 }), NOW)).toBe(false);
  });

  it("does not match an unassigned card when a member is chosen", () => {
    expect(cardMatches(card(1, "A"), only({ member: 1 }), NOW)).toBe(false);
  });

  it("matches a card with the label", () => {
    const c = card(1, "A", { label_ids: [2, 4] });
    expect(cardMatches(c, only({ label: 4 }), NOW)).toBe(true);
    expect(cardMatches(c, only({ label: 1 }), NOW)).toBe(false);
  });
});

describe("cardMatches due", () => {
  it("over: only days before today", () => {
    const f = only({ due: "over" });
    expect(cardMatches(card(1, "A", { due_on: "2026-11-19" }), f, NOW)).toBe(true);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-20" }), f, NOW)).toBe(false);
    expect(cardMatches(card(1, "A", { due_on: "2026-12-31" }), f, NOW)).toBe(false);
    expect(cardMatches(card(1, "A"), f, NOW)).toBe(false);
  });

  it("soon: today up to two days ahead, and not overdue", () => {
    const f = only({ due: "soon" });
    expect(cardMatches(card(1, "A", { due_on: "2026-11-19" }), f, NOW)).toBe(false);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-20" }), f, NOW)).toBe(true);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-21" }), f, NOW)).toBe(true);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-22" }), f, NOW)).toBe(true);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-23" }), f, NOW)).toBe(false);
    expect(cardMatches(card(1, "A"), f, NOW)).toBe(false);
  });

  it("none: only a card without a due date", () => {
    const f = only({ due: "none" });
    expect(cardMatches(card(1, "A"), f, NOW)).toBe(true);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-19" }), f, NOW)).toBe(false);
    expect(cardMatches(card(1, "A", { due_on: "2999-01-01" }), f, NOW)).toBe(false);
  });

  it("reads today from the given now, not the clock", () => {
    const later = new Date(2026, 10, 25, 9, 0, 0);
    expect(cardMatches(card(1, "A", { due_on: "2026-11-22" }), only({ due: "over" }), later)).toBe(
      true,
    );
  });
});

describe("cardMatches combined", () => {
  const f = only({ q: "box", member: 1, label: 2, due: "over" });
  const good = card(1, "Pack boxes", { member_ids: [1], label_ids: [2], due_on: "2026-11-01" });

  it("needs every part to hold", () => {
    expect(cardMatches(good, f, NOW)).toBe(true);
    expect(cardMatches({ ...good, title: "Pack tape" }, f, NOW)).toBe(false);
    expect(cardMatches({ ...good, member_ids: [2] }, f, NOW)).toBe(false);
    expect(cardMatches({ ...good, label_ids: [1] }, f, NOW)).toBe(false);
    expect(cardMatches({ ...good, due_on: "2026-11-30" }, f, NOW)).toBe(false);
  });
});

describe("filterByList", () => {
  const byList = {
    11: [
      card(1, "Pack boxes", { label_ids: [1] }),
      card(3, "Book movers"),
      card(4, "Order boxes", { label_ids: [1] }),
    ],
    12: [card(2, "Label crates", { list_id: 12 })],
    13: [],
  };

  it("returns every list with every card for no filter", () => {
    expect(filterByList(byList, NO_FILTER, NOW)).toEqual(byList);
  });

  it("keeps the order and every list id, even a list left empty", () => {
    const out = filterByList(byList, only({ label: 1 }), NOW);
    expect(Object.keys(out)).toEqual(["11", "12", "13"]);
    expect(out[11].map((c) => c.id)).toEqual([1, 4]);
    expect(out[12]).toEqual([]);
    expect(out[13]).toEqual([]);
  });

  it("does not change its input", () => {
    filterByList(byList, only({ q: "zzz" }), NOW);
    expect(byList[11]).toHaveLength(3);
  });
});

describe("count texts", () => {
  it("words the filter count with 'cards' every time", () => {
    expect(filterCountText(2, 5)).toBe("Showing 2 of 5 cards");
    expect(filterCountText(1, 1)).toBe("Showing 1 of 1 cards");
    expect(filterCountText(0, 4)).toBe("Showing 0 of 4 cards");
  });

  it("shows shown/total on a lane while filtering", () => {
    expect(laneCountText(1, 3, true)).toBe("1/3");
    expect(laneCountText(0, 3, true)).toBe("0/3");
  });

  it("shows only the total otherwise", () => {
    expect(laneCountText(3, 3, false)).toBe("3");
    expect(laneCountText(1, 3, false)).toBe("3");
  });
});

describe("dropSlot and isDropBefore with a filter", () => {
  // Full list 1..5; the filter shows 2 and 4 only.
  const full = [1, 2, 3, 4, 5].map((id) => card(id, `c${id}`));

  it("lands directly before the shown card the pointer is above", () => {
    expect(dropSlot(full, 2)).toBe(1);
    expect(dropSlot(full, 4)).toBe(3);
  });
  it("goes to the very end of the full list when below the last shown card", () => {
    expect(dropSlot(full, null)).toBe(5);
  });
  it("goes to the end for an id that is not in the list", () => {
    expect(dropSlot(full, 99)).toBe(5);
  });
  it("is 0 for an empty list", () => {
    expect(dropSlot([], null)).toBe(0);
  });
  it("marks only the card the slot is before", () => {
    expect(isDropBefore(full, 3, 4)).toBe(true);
    expect(isDropBefore(full, 3, 2)).toBe(false);
  });
  it("marks nothing for the end slot or no drag", () => {
    expect(isDropBefore(full, 5, 4)).toBe(false);
    expect(isDropBefore(full, null, 1)).toBe(false);
  });
});
