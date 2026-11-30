import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Label } from "../api";
import { NO_FILTER } from "../cards/filter";
import { FilterBar } from "./FilterBar";

type Props = Parameters<typeof FilterBar>[0];

const people = [
  { id: 1, name: "Ann Lee", email: "ann@example.com" },
  { id: 3, name: null, email: "cy@example.com" },
];

const labels: Label[] = [
  { id: 1, name: "Launch", color: "launch" },
  { id: 2, name: "Bug", color: "bug" },
];

function render(over: Partial<Props> = {}) {
  const props: Props = {
    filter: NO_FILTER,
    onChange: () => {},
    people,
    labels,
    shown: 5,
    total: 5,
    ...over,
  };
  const html = renderToString(<FilterBar {...props} />);
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return { html, text };
}

const select = (html: string, label: string) => {
  const m = html.match(new RegExp(`<select[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</select>`));
  expect(m).not.toBeNull();
  return [...m![1].matchAll(/<option[^>]*>([\s\S]*?)<\/option>/g)].map((o) => o[1]);
};

describe("FilterBar", () => {
  it("is a search landmark with the filterbar class", () => {
    const { html } = render();
    expect(html).toMatch(/<div[^>]*class="filterbar"[^>]*role="search"|<div[^>]*role="search"[^>]*class="filterbar"/);
  });

  it("has the text input with the prototype's placeholder and a label", () => {
    const { html } = render();
    expect(html).toContain('placeholder="Filter cards  ( / )"');
    expect(html).toContain('aria-label="Filter cards by title"');
  });

  it("shows the typed text in the input", () => {
    expect(render({ filter: { ...NO_FILTER, q: "box" } }).html).toContain('value="box"');
  });

  it("offers Any member, then each person by name or email", () => {
    expect(select(render().html, "Member")).toEqual(["Any member", "Ann Lee", "cy@example.com"]);
  });

  it("offers Any label, then each label", () => {
    expect(select(render().html, "Label")).toEqual(["Any label", "Launch", "Bug"]);
  });

  it("offers the due choices", () => {
    expect(select(render().html, "Due date")).toEqual([
      "Any due date",
      "Overdue",
      "Due in 2 days",
      "No due date",
    ]);
  });

  it("shows neither a count nor Clear while nothing is filtered", () => {
    const { html, text } = render();
    expect(text).not.toContain("Showing");
    expect(html).not.toMatch(/<button[^>]*>\s*Clear\s*<\/button>/);
  });

  it("shows the count and a Clear button while filtering", () => {
    const { html, text } = render({ filter: { ...NO_FILTER, label: 1 }, shown: 2, total: 5 });
    expect(text).toContain("Showing 2 of 5 cards");
    expect(html).toMatch(/<button[^>]*>\s*Clear\s*<\/button>/);
  });

  it("shows the count for a text, a member and a due filter too", () => {
    for (const filter of [
      { ...NO_FILTER, q: "x" },
      { ...NO_FILTER, member: 1 },
      { ...NO_FILTER, due: "over" as const },
    ]) {
      const { text } = render({ filter, shown: 0, total: 4 });
      expect(text).toContain("Showing 0 of 4 cards");
    }
  });
});
