/** The banner for an unreachable server and the pill for saves that are still out. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { netState, reached, savingText, subscribeNet } from "../net";
import { Icon } from "./Icon";

const PROBE_MS = 10_000;

export function NetBannerView({ offline }: { offline: boolean }) {
  if (!offline) return null;
  return (
    <div className="netbanner gutter" role="alert">
      <Icon name="alert" /> Can't reach Taskboard. Changes you make now won't be saved. Check your
      connection, or ask an admin whether the server is running.
    </div>
  );
}

export function SavingPillView({ text }: { text: string | null }) {
  if (text === null) return null;
  const late = text.startsWith("Not saved yet");
  return (
    <div className={late ? "saving late" : "saving"} role="status">
      {text}
    </div>
  );
}

export function NetBanner() {
  const { offline } = useSyncExternalStore(subscribeNet, netState, netState);

  // Not every screen polls, so while offline the banner asks for itself.
  useEffect(() => {
    if (!offline) return;
    const timer = setInterval(() => {
      // A rejected probe means the server is still unreachable: the banner stays.
      void fetch("/health").then(reached, () => {});
    }, PROBE_MS);
    return () => clearInterval(timer);
  }, [offline]);

  return <NetBannerView offline={offline} />;
}

/** Placed on `document.body` like the toast, so an open dialog does not hide it. */
export function SavingPill() {
  const state = useSyncExternalStore(subscribeNet, netState, netState);
  const [, setTick] = useState(0);
  const busy = state.pending > 0;

  // The words change with time alone, so render again every second while a save is out.
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const view = <SavingPillView text={savingText(state, Date.now())} />;
  // There is no document when the markup is rendered on the server (the tests do that).
  if (typeof document === "undefined") return view;
  return createPortal(view, document.body);
}
