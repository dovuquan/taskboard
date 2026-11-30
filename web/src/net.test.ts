import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  SLOW_MS,
  afterSlow,
  beginSave,
  netState,
  reached,
  resetNet,
  savingText,
  subscribeNet,
  unreachable,
} from "./net";

const T0 = Date.parse("2026-11-20T12:00:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  resetNet();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("netState", () => {
  it("starts online with nothing pending", () => {
    expect(netState()).toEqual({ offline: false, pending: 0, since: null });
  });

  it("is the same object until something changes", () => {
    const first = netState();
    expect(netState()).toBe(first);
    reached();
    expect(netState()).toBe(first);
    unreachable();
    const down = netState();
    expect(down).not.toBe(first);
    unreachable();
    expect(netState()).toBe(down);
  });

  it("goes offline when unreachable and back online when reached", () => {
    unreachable();
    expect(netState().offline).toBe(true);
    reached();
    expect(netState().offline).toBe(false);
  });

  it("is cleared by resetNet", () => {
    unreachable();
    beginSave();
    resetNet();
    expect(netState()).toEqual({ offline: false, pending: 0, since: null });
  });
});

describe("subscribeNet", () => {
  it("tells listeners about changes until they unsubscribe", () => {
    const listener = vi.fn();
    const stop = subscribeNet(listener);
    unreachable();
    expect(listener).toHaveBeenCalledTimes(1);
    const end = beginSave();
    expect(listener).toHaveBeenCalledTimes(2);
    end();
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
    reached();
    expect(listener).toHaveBeenCalledTimes(3);
  });
});

describe("beginSave", () => {
  it("counts saves and keeps the start time of the oldest run", () => {
    const first = beginSave();
    expect(netState()).toMatchObject({ pending: 1, since: T0 });
    vi.setSystemTime(T0 + 3000);
    const second = beginSave();
    expect(netState()).toMatchObject({ pending: 2, since: T0 });
    first();
    expect(netState()).toMatchObject({ pending: 1, since: T0 });
    second();
    expect(netState()).toMatchObject({ pending: 0, since: null });
  });

  it("ends a save only once, however often its end is called", () => {
    const first = beginSave();
    beginSave();
    first();
    first();
    expect(netState().pending).toBe(1);
  });

  it("starts a new time after everything finished", () => {
    beginSave()();
    vi.setSystemTime(T0 + 60_000);
    beginSave();
    expect(netState().since).toBe(T0 + 60_000);
  });
});

describe("savingText", () => {
  const state = (pending: number, since: number | null) => ({ offline: false, pending, since });

  it("is null with nothing pending", () => {
    expect(savingText(state(0, null), T0)).toBeNull();
  });

  it.each([0, 1, 7999, 8000])("says Saving… after %i ms", (ms) => {
    expect(savingText(state(1, T0), T0 + ms)).toBe("Saving…");
  });

  it.each([8001, 600_000])("says it is not saved yet after %i ms", (ms) => {
    expect(savingText(state(2, T0), T0 + ms)).toBe("Not saved yet. Still trying…");
  });
});

describe("afterSlow", () => {
  it("is eight seconds", () => {
    expect(SLOW_MS).toBe(8000);
  });

  it("calls back once, after SLOW_MS and not before", () => {
    const onLate = vi.fn();
    afterSlow(onLate);
    vi.advanceTimersByTime(7999);
    expect(onLate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(onLate).toHaveBeenCalledTimes(1);
  });

  it("never calls back once cancelled", () => {
    const onLate = vi.fn();
    const cancel = afterSlow(onLate);
    vi.advanceTimersByTime(5000);
    cancel();
    vi.advanceTimersByTime(60_000);
    expect(onLate).not.toHaveBeenCalled();
  });
});
