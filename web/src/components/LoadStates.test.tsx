import { type ReactElement, type ReactNode, isValidElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LanesSkeleton, LoadFailure, SlowNote, SlowNoteView } from "./LoadStates";

const text = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

type ButtonProps = { onClick?: () => void; children?: ReactNode };

/** The first `button` element in the tree that a hook-free component returns. */
function findButton(node: ReactNode): ReactElement<ButtonProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findButton(child);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement<ButtonProps>(node)) return null;
  if (node.type === "button") return node;
  return findButton(node.props.children);
}

describe("LoadFailure", () => {
  it("says Taskboard cannot be reached, naming what did not load", () => {
    const html = renderToString(<LoadFailure kind="network" what="boards" onRetry={() => {}} />);
    expect(html).toContain('<div class="empty error">');
    expect(text(html)).toBe(
      "Can't reach Taskboard boards could not be loaded because Taskboard isn't answering. Check your connection, or ask an admin whether the server is running. Try again",
    );
    expect(html).toMatch(/<h2>Can&#x27;t reach Taskboard<\/h2>/);
    expect(html).toContain('<button class="btn" type="button">Try again</button>');
  });

  it("says the server failed with a 500", () => {
    const html = renderToString(<LoadFailure kind="server" what="boards" onRetry={() => {}} />);
    expect(text(html)).toBe(
      "Couldn't load boards Something went wrong on the server (error 500). Nothing you saved is lost. Try again; if it keeps happening, tell a workspace admin. Try again",
    );
  });

  it("uses the subject in the sentence and what in the heading", () => {
    const network = renderToString(
      <LoadFailure kind="network" what="this board" subject="This board" onRetry={() => {}} />,
    );
    expect(text(network)).toContain("This board could not be loaded because");
    const server = renderToString(
      <LoadFailure kind="server" what="this board" subject="This board" onRetry={() => {}} />,
    );
    expect(text(server)).toContain("Couldn't load this board");
  });

  it("retries from its button", () => {
    const onRetry = vi.fn();
    findButton(LoadFailure({ kind: "server", what: "boards", onRetry }))?.props.onClick?.();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("SlowNoteView", () => {
  it("is a status line with a Try again link button", () => {
    const html = renderToString(<SlowNoteView onRetry={() => {}} />);
    expect(html).toBe(
      '<p class="fine slow" role="status">This is taking longer than usual. <button type="button" class="linkish">Try again</button></p>',
    );
  });

  it("retries from its button", () => {
    const onRetry = vi.fn();
    findButton(SlowNoteView({ onRetry }))?.props.onClick?.();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("SlowNote", () => {
  it("renders only a hidden marker at first", () => {
    expect(renderToString(<SlowNote onRetry={() => {}} />)).toBe(
      '<p data-slow="waiting" hidden=""></p>',
    );
  });
});

describe("LanesSkeleton", () => {
  const html = renderToString(
    <LanesSkeleton>
      <i id="note"></i>
    </LanesSkeleton>,
  );

  it("is a busy wrapper around the lanes", () => {
    expect(html).toMatch(/^<div class="lanes-wrap gutter" aria-busy="true"><div class="lanes">/);
  });

  it("shows four lanes with a title and 3, 2, 4 and 1 cards", () => {
    const lanes = html.split('<div class="lane">').slice(1);
    expect(lanes).toHaveLength(4);
    expect(lanes.map((l) => l.match(/class="skel skel-card"/g)?.length)).toEqual([3, 2, 4, 1]);
    expect(lanes.map((l) => l.match(/class="skel skel-title"/g)?.length)).toEqual([1, 1, 1, 1]);
  });

  it("puts its children after the lanes, inside the wrapper", () => {
    expect(html).toMatch(/<\/div><\/div><\/div><i id="note"><\/i><\/div>$/);
  });
});
