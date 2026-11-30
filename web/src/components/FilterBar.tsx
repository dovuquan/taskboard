import { type Ref } from "react";

import type { Label } from "../api";
import { type CardFilter, filterCountText, isFiltering, NO_FILTER } from "../cards/filter";
import type { CardPerson } from "./Cards";
import { Icon } from "./Icon";

const DUES: { value: CardFilter["due"]; text: string }[] = [
  { value: "", text: "Any due date" },
  { value: "over", text: "Overdue" },
  { value: "soon", text: "Due in 2 days" },
  { value: "none", text: "No due date" },
];

/** The id a select reports, or null for "Any". */
const idOf = (value: string): number | null => (value === "" ? null : Number(value));

export function FilterBar({
  filter,
  onChange,
  people,
  labels,
  shown,
  total,
  ref,
}: {
  filter: CardFilter;
  onChange: (filter: CardFilter) => void;
  /** Every board member, observers included. */
  people: CardPerson[];
  labels: Label[];
  shown: number;
  total: number;
  /** The search box, so the page can focus it. */
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <div className="filterbar" role="search">
      <span className="search">
        <Icon name="search" />
        <input
          ref={ref}
          className="input"
          placeholder="Filter cards  ( / )"
          aria-label="Filter cards by title"
          value={filter.q}
          onChange={(e) => onChange({ ...filter, q: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
        />
      </span>
      <select
        className="input"
        aria-label="Member"
        value={filter.member === null ? "" : String(filter.member)}
        onChange={(e) => onChange({ ...filter, member: idOf(e.target.value) })}
      >
        <option value="">Any member</option>
        {people.map((p) => (
          <option value={p.id} key={p.id}>
            {p.name ?? p.email}
          </option>
        ))}
      </select>
      <select
        className="input"
        aria-label="Label"
        value={filter.label === null ? "" : String(filter.label)}
        onChange={(e) => onChange({ ...filter, label: idOf(e.target.value) })}
      >
        <option value="">Any label</option>
        {labels.map((l) => (
          <option value={l.id} key={l.id}>
            {l.name}
          </option>
        ))}
      </select>
      <select
        className="input"
        aria-label="Due date"
        value={filter.due}
        onChange={(e) => onChange({ ...filter, due: e.target.value as CardFilter["due"] })}
      >
        {DUES.map((d) => (
          <option value={d.value} key={d.value}>
            {d.text}
          </option>
        ))}
      </select>
      {isFiltering(filter) && (
        <>
          <span className="count">{filterCountText(shown, total)}</span>
          <button className="btn ghost sm" type="button" onClick={() => onChange(NO_FILTER)}>
            Clear
          </button>
        </>
      )}
    </div>
  );
}
