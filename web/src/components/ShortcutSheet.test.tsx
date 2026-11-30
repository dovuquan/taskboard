import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ShortcutSheet } from "./ShortcutSheet";

function render() {
  const html = renderToString(<ShortcutSheet onClose={() => {}} />);
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return { html, text };
}

describe("ShortcutSheet", () => {
  it("is a modal dialog with the heading", () => {
    const { html } = render();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toMatch(/<h[1-6][^>]*>Keyboard shortcuts<\/h[1-6]>/);
  });

  it("has a close button named Close (Esc)", () => {
    expect(render().html).toMatch(/<button[^>]*aria-label="Close \(Esc\)"/);
  });

  it("lists all six shortcuts", () => {
    const { text } = render();
    for (const words of [
      "Add a card to the first list",
      "Filter cards",
      "Close the dialog, or cancel what you are typing",
      "Show this list",
      "Post the comment, or save the description, you are writing",
      "Open the focused card; add the card or list you are typing",
    ]) {
      expect(text).toContain(words);
    }
  });

  it("shows each key as a kbd", () => {
    const { html } = render();
    const kbds = [...html.matchAll(/<kbd[^>]*>([\s\S]*?)<\/kbd>/g)].map((m) => m[1]);
    for (const key of ["n", "/", "Esc", "?", "Ctrl", "⌘", "Enter"]) {
      expect(kbds).toContain(key);
    }
  });

  it("ends with the note about typing and observers", () => {
    expect(render().text).toContain(
      "Shortcuts don't fire while you are typing in a field. Observers can't add cards, so n does nothing for them.",
    );
  });
});
