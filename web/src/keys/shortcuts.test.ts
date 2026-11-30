import { describe, expect, it } from "vitest";

import { CARD_LIMIT } from "../cards/limit";
import { SHORTCUT_ROWS, boardShortcutState, isTypingTarget, shortcutAction } from "./shortcuts";

type Input = Parameters<typeof shortcutAction>[0];

const base: Input = {
  key: "",
  ctrl: false,
  meta: false,
  alt: false,
  composing: false,
  typing: false,
  modalOpen: false,
  popupOpen: false,
  onBoard: true,
  editor: true,
  canAdd: true,
  composerOpen: false,
};

const act = (over: Partial<Input>) => shortcutAction({ ...base, ...over });

/** A minimal stand-in for an element: no DOM here, so only what isTypingTarget reads. */
function fake(tag: string, over: { editable?: boolean; inside?: string } = {}) {
  const lower = tag.toLowerCase();
  return {
    tagName: tag.toUpperCase(),
    isContentEditable: over.editable ?? false,
    closest(selector: string) {
      const parts = selector.split(",").map((s) => s.trim().toLowerCase());
      if (parts.includes(lower)) return this;
      if (over.inside && parts.some((p) => p.includes(over.inside!.toLowerCase()))) return this;
      return null;
    },
  } as unknown as EventTarget;
}

describe("isTypingTarget", () => {
  it.each(["input", "textarea", "select"])("is true for a %s", (tag) => {
    expect(isTypingTarget(fake(tag))).toBe(true);
  });

  it("is true for a contenteditable element", () => {
    expect(isTypingTarget(fake("div", { editable: true }))).toBe(true);
  });

  it("is false for a card tile and a button", () => {
    expect(isTypingTarget(fake("div"))).toBe(false);
    expect(isTypingTarget(fake("button"))).toBe(false);
  });

  it("is false for no target", () => {
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("shortcutAction: n", () => {
  it("opens the card composer for an editor on the board", () => {
    expect(act({ key: "n" })).toBe("new-card");
  });

  it("does nothing for an observer", () => {
    expect(act({ key: "n", editor: false })).toBeNull();
  });

  it("says the limit is reached when no card can be added", () => {
    expect(act({ key: "n", canAdd: false })).toBe("limit");
  });

  it("does nothing for an observer even at the limit", () => {
    expect(act({ key: "n", editor: false, canAdd: false })).toBeNull();
  });

  it("does nothing with a dialog open or off the board", () => {
    expect(act({ key: "n", modalOpen: true })).toBeNull();
    expect(act({ key: "n", onBoard: false })).toBeNull();
    expect(act({ key: "n", modalOpen: true, canAdd: false })).toBeNull();
  });
});

describe("shortcutAction: /", () => {
  it("focuses the filter on the board", () => {
    expect(act({ key: "/" })).toBe("filter");
  });

  it("works for an observer", () => {
    expect(act({ key: "/", editor: false })).toBe("filter");
  });

  it("does nothing with a dialog open or off the board", () => {
    expect(act({ key: "/", modalOpen: true })).toBeNull();
    expect(act({ key: "/", onBoard: false })).toBeNull();
  });
});

describe("shortcutAction: ?", () => {
  it("opens the sheet, on any screen", () => {
    expect(act({ key: "?" })).toBe("sheet");
    expect(act({ key: "?", onBoard: false })).toBe("sheet");
    expect(act({ key: "?", editor: false })).toBe("sheet");
  });

  it("does nothing with a dialog open", () => {
    expect(act({ key: "?", modalOpen: true })).toBeNull();
  });
});

describe("shortcutAction: typing, modifiers and composition", () => {
  it.each(["n", "/", "?"])("ignores %s while typing in a field", (key) => {
    expect(act({ key, typing: true })).toBeNull();
  });

  it.each(["n", "/", "?"])("ignores %s while composing text", (key) => {
    expect(act({ key, composing: true })).toBeNull();
  });

  it.each(["n", "/", "?"])("ignores %s with Ctrl, Meta or Alt held", (key) => {
    expect(act({ key, ctrl: true })).toBeNull();
    expect(act({ key, meta: true })).toBeNull();
    expect(act({ key, alt: true })).toBeNull();
  });
});

describe("shortcutAction: Enter and Escape", () => {
  it("does nothing for Ctrl+Enter at the global level", () => {
    expect(act({ key: "Enter", ctrl: true })).toBeNull();
    expect(act({ key: "Enter", meta: true })).toBeNull();
  });

  it("does nothing for a plain Enter", () => {
    expect(act({ key: "Enter" })).toBeNull();
  });

  it("blurs the field on Escape while typing", () => {
    expect(act({ key: "Escape", typing: true })).toBe("blur");
  });

  it("closes the open composer on Escape when not typing", () => {
    expect(act({ key: "Escape", composerOpen: true })).toBe("close-composer");
  });

  it("does nothing on Escape with nothing to close", () => {
    expect(act({ key: "Escape" })).toBeNull();
  });

  it("does nothing for any other key", () => {
    expect(act({ key: "x" })).toBeNull();
    expect(act({ key: "N" })).toBeNull();
  });
});

describe("SHORTCUT_ROWS", () => {
  it("lists the six shortcuts in order, with their words", () => {
    expect(SHORTCUT_ROWS).toEqual([
      { keys: ["n"], text: "Add a card to the first list" },
      { keys: ["/"], text: "Filter cards" },
      { keys: ["Esc"], text: "Close the dialog, or cancel what you are typing" },
      { keys: ["?"], text: "Show this list" },
      {
        keys: ["Ctrl", "⌘", "Enter"],
        text: "Post the comment, or save the description, you are writing",
      },
      { keys: ["Enter"], text: "Open the focused card; add the card or list you are typing" },
    ]);
  });
});

describe("Esc with a popup open", () => {
  it("leaves the composer and the field alone", () => {
    expect(act({ key: "Escape", popupOpen: true, composerOpen: true })).toBeNull();
    expect(act({ key: "Escape", popupOpen: true, typing: true })).toBeNull();
  });
  it("closes the composer once the popup is gone", () => {
    expect(act({ key: "Escape", composerOpen: true })).toBe("close-composer");
  });
});

describe("boardShortcutState", () => {
  const b: Parameters<typeof boardShortcutState>[0] = {
    loaded: true,
    listCount: 2,
    role: "member",
    cardCount: 3,
    composer: null,
  };
  const state = (over: Partial<typeof b>) => boardShortcutState({ ...b, ...over });

  it("is not an editor for an observer, so n does nothing", () => {
    const s = state({ role: "observer" });
    expect(s.editor).toBe(false);
    expect(act({ key: "n", ...s })).toBeNull();
  });
  it("is an editor for an owner, a member, or while the role is unknown", () => {
    for (const role of ["owner", "member", null, undefined]) {
      expect(state({ role }).editor).toBe(true);
    }
  });
  it("answers limit at the card limit and new-card below it", () => {
    expect(act({ key: "n", ...state({ cardCount: CARD_LIMIT }) })).toBe("limit");
    expect(act({ key: "n", ...state({ cardCount: CARD_LIMIT - 1 }) })).toBe("new-card");
  });
  it("is on the board only when loaded and there is a list", () => {
    expect(state({}).onBoard).toBe(true);
    expect(state({ loaded: false }).onBoard).toBe(false);
    expect(state({ listCount: 0 }).onBoard).toBe(false);
  });
  it("reports whether a composer is open, list id 0 included", () => {
    expect(state({ composer: null }).composerOpen).toBe(false);
    expect(state({ composer: 0 }).composerOpen).toBe(true);
  });
});
