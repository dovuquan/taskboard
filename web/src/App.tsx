import { type ReactNode, useEffect, useRef, useState } from "react";

import { type Me, type MeResult, getConfig, getMe, getMemberCount } from "./api";
import { AppBar } from "./components/AppBar";
import { LoadFailure, SlowNote } from "./components/LoadStates";
import { NetBanner, SavingPill } from "./components/NetStatus";
import { ShortcutSheet } from "./components/ShortcutSheet";
import { isTypingTarget, shortcutAction } from "./keys/shortcuts";
import { Archived } from "./pages/Archived";
import { Board } from "./pages/Board";
import { Boards } from "./pages/Boards";
import { Expired } from "./pages/Expired";
import { Members } from "./pages/Members";
import { Refused } from "./pages/Refused";
import { SignIn } from "./pages/SignIn";
import {
  type Screen,
  boardIdFromPath,
  cardKeyFromPath,
  needsMemberCount,
  resolveScreen,
} from "./routes";
import { watchTyping } from "./session";

type AppViewProps = {
  screen: Screen;
  domain: string | null;
  reason: string | null;
  user: Me | null;
  memberCount: number | null;
  boardId?: number | null;
  cardKey?: string | null;
  boardName?: string | null;
  onBoardName?: (name: string | null) => void;
  /** Why the "error" screen is shown. */
  errorKind?: "network" | "server";
  /** Opens the shortcuts sheet from the app bar. */
  onShortcuts?: () => void;
  /** The shortcuts sheet, when it is open. */
  sheet?: ReactNode;
};

function barScreen(screen: Screen): "boards" | "members" | "board" | "archived" | null {
  switch (screen) {
    case "boards":
    case "members":
      return screen;
    case "board-archived":
      return "archived";
    case "board":
    case "board-settings":
    case "board-card":
      return "board";
    default:
      return null;
  }
}

export function AppView(props: AppViewProps) {
  const { screen, user, boardName, boardId, onShortcuts, sheet } = props;
  const bar = barScreen(screen);
  return (
    <>
      {bar && user && (
        <AppBar
          user={user}
          screen={bar}
          boardName={boardName}
          boardId={boardId}
          onShortcuts={onShortcuts}
        />
      )}
      <NetBanner />
      <main id="screen">
        <Screen {...props} />
      </main>
      <SavingPill />
      {sheet}
    </>
  );
}

function Screen({
  screen,
  domain,
  reason,
  memberCount,
  user,
  boardId,
  cardKey,
  onBoardName,
  errorKind = "network",
}: AppViewProps) {
  switch (screen) {
    case "signin":
      return <SignIn domain={domain} />;
    case "refused":
      return <Refused domain={domain} reason={reason} />;
    case "expired":
      return <Expired />;
    case "boards":
      return user && <Boards me={user} domain={domain} memberCount={memberCount} />;
    case "board":
    case "board-settings":
    case "board-card":
      // The three share one element, so opening a card or the settings never remounts the board.
      return (
        user &&
        boardId != null && (
          <Board
            id={boardId}
            settings={screen === "board-settings"}
            cardKey={screen === "board-card" ? (cardKey ?? null) : null}
            me={user}
            domain={domain}
            onBoardName={onBoardName}
          />
        )
      );
    case "board-archived":
      return user && boardId != null && <Archived id={boardId} onBoardName={onBoardName} />;
    case "members":
      return user && <Members me={user} domain={domain} />;
    case "error":
      return (
        <div className="page gutter">
          <LoadFailure
            kind={errorKind}
            what="this page"
            subject="This page"
            onRetry={() => window.location.reload()}
          />
        </div>
      );
  }
}

type Boot = {
  domain: string | null;
  me: MeResult["kind"];
  user: Me | null;
  reason: string | null;
  errorKind?: "network" | "server";
};

export function App() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [path, setPath] = useState(window.location.pathname);
  const [boardName, setBoardName] = useState<string | null>(null);
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const [domain, me]: [string | null, MeResult] = await Promise.all([getConfig(), getMe()]);
      const user = me.kind === "user" ? me.user : null;
      const screen = resolveScreen(window.location.pathname, me.kind);
      const count = user && needsMemberCount(screen) ? await getMemberCount() : null;
      const reason = new URLSearchParams(window.location.search).get("reason");
      if (!live) return;
      setMemberCount(count);
      const errorKind = me.kind === "error" ? me.cause : undefined;
      setBoot({ domain, me: me.kind, user, reason, errorKind });
    })();
    return () => {
      live = false;
    };
  }, []);

  // A session that ends must not reload away what the person has typed.
  useEffect(() => watchTyping(document), []);

  // Links call `navigate`, which pushes history and fires `popstate`; Back and Forward do too.
  useEffect(() => {
    const onPop = () => {
      setPath(window.location.pathname);
      // Leaving a page closes the shortcuts sheet.
      setSheetOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const screen = boot ? resolveScreen(path, boot.me) : null;
  // The sheet is opened from the app bar, so only screens that have one can show it.
  const hasBar = boot?.user != null && screen !== null && barScreen(screen) !== null;
  const barRef = useRef(hasBar);
  barRef.current = hasBar;

  // "?" opens the shortcuts sheet, but not while typing or with a dialog open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!barRef.current) return;
      const action = shortcutAction({
        key: e.key,
        ctrl: e.ctrlKey,
        meta: e.metaKey,
        alt: e.altKey,
        composing: e.isComposing,
        typing: isTypingTarget(e.target),
        modalOpen: document.querySelector('[aria-modal="true"]') !== null,
        popupOpen: false,
        onBoard: false,
        editor: false,
        canAdd: false,
        composerOpen: false,
      });
      if (action === "sheet") {
        e.preventDefault();
        setSheetOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const wantsCount = boot?.user != null && screen !== null && needsMemberCount(screen);

  // Coming back to Boards after the first screen was something else: the count is still unknown.
  useEffect(() => {
    if (!wantsCount || memberCount !== null) return;
    let live = true;
    void getMemberCount().then((n) => {
      if (live) setMemberCount(n);
    });
    return () => {
      live = false;
    };
  }, [wantsCount, memberCount]);

  if (!boot || !screen) {
    return (
      <div className="page gutter">
        <SlowNote onRetry={() => window.location.reload()} />
      </div>
    );
  }
  return (
    <AppView
      screen={screen}
      domain={boot.domain}
      reason={boot.reason}
      user={boot.user}
      memberCount={memberCount}
      boardId={boardIdFromPath(path)}
      cardKey={cardKeyFromPath(path)}
      boardName={boardName}
      onBoardName={setBoardName}
      errorKind={boot.errorKind}
      onShortcuts={() => setSheetOpen(true)}
      sheet={hasBar && sheetOpen ? <ShortcutSheet onClose={() => setSheetOpen(false)} /> : null}
    />
  );
}
