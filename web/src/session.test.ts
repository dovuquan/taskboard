import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EXPIRED_KEPT_TEXT } from "./cards/logic";
import {
  EXPIRED_TYPED_TEXT,
  expireSession,
  forgetTyped,
  hasTypedText,
  noteTyped,
  watchTyping,
} from "./session";

/** A stand-in for a form field: the module looks only at these properties. */
const field = (over: Partial<Record<"tagName" | "type" | "value", string>> & { isConnected?: boolean } = {}) => ({
  tagName: "INPUT",
  type: "text",
  value: "half a thought",
  isConnected: true,
  ...over,
});

beforeEach(() => {
  forgetTyped();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("noteTyped and hasTypedText", () => {
  it("has nothing before anyone types", () => {
    expect(hasTypedText()).toBe(false);
  });

  it.each([null, undefined, "text", 7, {}])("ignores the target %j", (target) => {
    noteTyped(target);
    expect(hasTypedText()).toBe(false);
  });

  it.each(["checkbox", "radio", "search", "button", "submit", "hidden"])(
    "ignores an input of type %s",
    (type) => {
      noteTyped(field({ type }));
      expect(hasTypedText()).toBe(false);
    },
  );

  it("ignores elements that are not text fields", () => {
    noteTyped(field({ tagName: "SELECT" }));
    noteTyped(field({ tagName: "DIV" }));
    expect(hasTypedText()).toBe(false);
  });

  it.each([
    ["a text input", field()],
    ["a textarea", field({ tagName: "TEXTAREA", type: "textarea" })],
  ])("remembers %s with text in it", (_name, target) => {
    noteTyped(target);
    expect(hasTypedText()).toBe(true);
  });

  it.each(["", "   ", "\n\t"])("does not count the blank value %j", (value) => {
    noteTyped(field({ value }));
    expect(hasTypedText()).toBe(false);
  });

  it("reads the field's value at the time of asking", () => {
    const target = field({ value: "" });
    noteTyped(target);
    expect(hasTypedText()).toBe(false);
    target.value = "back again";
    expect(hasTypedText()).toBe(true);
    target.value = "";
    expect(hasTypedText()).toBe(false);
  });

  it("drops a field that left the page", () => {
    const target = field();
    noteTyped(target);
    target.isConnected = false;
    expect(hasTypedText()).toBe(false);
    target.isConnected = true;
    expect(hasTypedText()).toBe(false);
  });

  it("finds text in any remembered field, not only the last one", () => {
    noteTyped(field());
    noteTyped(field({ value: "" }));
    expect(hasTypedText()).toBe(true);
  });

  it("is cleared by forgetTyped", () => {
    noteTyped(field());
    forgetTyped();
    expect(hasTypedText()).toBe(false);
  });
});

describe("fields that show saved data", () => {
  it("does not count a field that holds exactly what is saved", () => {
    noteTyped({ ...field({ value: "Office move" }), dataset: { saved: "Office move" } });
    expect(hasTypedText()).toBe(false);
  });

  it("counts it while it differs from what is saved, and not after the save lands", () => {
    const target = { ...field({ value: "Office mov" }), dataset: { saved: "Office move" } };
    noteTyped(target);
    expect(hasTypedText()).toBe(true);
    target.dataset.saved = "Office mov";
    expect(hasTypedText()).toBe(false);
  });
});

describe("watchTyping", () => {
  it("notes the target of input events, in the capture phase, until removed", () => {
    const doc = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const stop = watchTyping(doc as unknown as Document);
    expect(doc.addEventListener).toHaveBeenCalledTimes(1);
    const [type, handler, capture] = doc.addEventListener.mock.calls[0];
    expect(type).toBe("input");
    expect(capture).toBe(true);
    expect(hasTypedText()).toBe(false);
    (handler as (e: unknown) => void)({ target: field() });
    expect(hasTypedText()).toBe(true);
    expect(doc.removeEventListener).not.toHaveBeenCalled();
    stop();
    expect(doc.removeEventListener).toHaveBeenCalledWith("input", handler, true);
  });
});

describe("expireSession", () => {
  const run = (draft?: boolean) => {
    const notify = vi.fn();
    const reload = vi.fn();
    expireSession({ notify, reload, draft });
    return { notify, reload };
  };

  it("has the exact text for typed work", () => {
    expect(EXPIRED_TYPED_TEXT).toBe(
      "Your session has ended. What you typed is still here: copy it, then reload the page and sign in again.",
    );
  });

  it("reloads when there is nothing to lose", () => {
    const { notify, reload } = run();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(notify).not.toHaveBeenCalled();
  });

  it("keeps the page and says so when something is typed", () => {
    noteTyped(field());
    const { notify, reload } = run();
    expect(notify).toHaveBeenCalledWith(EXPIRED_TYPED_TEXT);
    expect(reload).not.toHaveBeenCalled();
  });

  it("keeps the page for an unsaved description, ahead of other typed text", () => {
    noteTyped(field());
    const { notify, reload } = run(true);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(EXPIRED_KEPT_TEXT);
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads the window by default", () => {
    const reload = vi.fn();
    vi.stubGlobal("window", { location: { reload } });
    expireSession({ notify: vi.fn() });
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
