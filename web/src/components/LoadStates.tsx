/** What a screen shows while it loads, when the load is slow and when it failed. */
import { type ReactNode, useEffect, useState } from "react";

import { afterSlow } from "../net";

export function LoadFailure({
  kind,
  what,
  subject = what,
  onRetry,
}: {
  kind: "network" | "server";
  /** What did not load, as it reads inside a sentence. */
  what: string;
  /** The same, as it reads at the start of one. */
  subject?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="empty error">
      {kind === "network" ? (
        <>
          <h2>Can't reach Taskboard</h2>
          <p>
            {`${subject} could not be loaded because Taskboard isn't answering. Check your connection, or ask an admin whether the server is running.`}
          </p>
        </>
      ) : (
        <>
          <h2>{`Couldn't load ${what}`}</h2>
          <p>
            Something went wrong on the server (error 500). Nothing you saved is lost. Try again;
            if it keeps happening, tell a workspace admin.
          </p>
        </>
      )}
      <button className="btn" type="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function SlowNoteView({ onRetry }: { onRetry?: () => void }) {
  return (
    <p className="fine slow" role="status">
      {"This is taking longer than usual. "}
      <button type="button" className="linkish" onClick={onRetry}>
        Try again
      </button>
    </p>
  );
}

/** Goes under a loading placeholder: after SLOW_MS it says so and offers Try again. */
export function SlowNote({ onRetry }: { onRetry?: () => void }) {
  const [late, setLate] = useState(false);
  // Each retry starts the wait over.
  const [round, setRound] = useState(0);

  useEffect(() => afterSlow(() => setLate(true)), [round]);

  // The hidden marker lets the screen tests see that the note is in place.
  if (!late) return <p data-slow="waiting" hidden />;
  return (
    <SlowNoteView
      onRetry={() => {
        setLate(false);
        setRound((n) => n + 1);
        onRetry?.();
      }}
    />
  );
}

const SKELETON_LANES = [3, 2, 4, 1];

/** The board while it loads: four lanes of placeholder cards. */
export function LanesSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div className="lanes-wrap gutter" aria-busy="true">
      <div className="lanes">
        {SKELETON_LANES.map((cards, lane) => (
          <div className="lane" key={lane}>
            <div className="skel skel-title"></div>
            {Array.from({ length: cards }, (_, i) => (
              <div className="skel skel-card" key={i}></div>
            ))}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}
