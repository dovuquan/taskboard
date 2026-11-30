import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { beginSave, resetNet, unreachable } from "../net";
import { Icon } from "./Icon";
import { NetBanner, NetBannerView, SavingPill, SavingPillView } from "./NetStatus";

const T0 = Date.parse("2026-11-20T12:00:00Z");

const BANNER =
  "Can't reach Taskboard. Changes you make now won't be saved. Check your connection, or ask an admin whether the server is running.";

const text = (html: string) =>
  html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  resetNet();
});

afterEach(() => {
  resetNet();
  vi.useRealTimers();
});

describe("NetBannerView", () => {
  it("renders nothing while online", () => {
    expect(renderToString(<NetBannerView offline={false} />)).toBe("");
  });

  it("is an alert with the icon and the exact words while offline", () => {
    const html = renderToString(<NetBannerView offline />);
    expect(html).toMatch(/^<div class="netbanner gutter" role="alert">/);
    expect(html).toContain(renderToString(<Icon name="alert" />));
    expect(text(html)).toBe(BANNER);
  });
});

describe("SavingPillView", () => {
  it("renders nothing without a text", () => {
    expect(renderToString(<SavingPillView text={null} />)).toBe("");
  });

  it("is a status while saving", () => {
    expect(renderToString(<SavingPillView text="Saving…" />)).toBe(
      '<div class="saving" role="status">Saving…</div>',
    );
  });

  it("is marked late once the save is not through", () => {
    expect(renderToString(<SavingPillView text="Not saved yet. Still trying…" />)).toBe(
      '<div class="saving late" role="status">Not saved yet. Still trying…</div>',
    );
  });
});

describe("NetBanner", () => {
  it("follows the net state", () => {
    expect(renderToString(<NetBanner />)).toBe("");
    unreachable();
    expect(text(renderToString(<NetBanner />))).toBe(BANNER);
  });
});

describe("SavingPill", () => {
  it("shows only while a save is pending", () => {
    expect(renderToString(<SavingPill />)).toBe("");
    const end = beginSave();
    expect(text(renderToString(<SavingPill />))).toBe("Saving…");
    end();
    expect(renderToString(<SavingPill />)).toBe("");
  });

  it("says the save is not through after eight seconds", () => {
    beginSave();
    vi.setSystemTime(T0 + 9000);
    expect(text(renderToString(<SavingPill />))).toBe("Not saved yet. Still trying…");
  });
});
