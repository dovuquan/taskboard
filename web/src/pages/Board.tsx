import { type ReactNode, type Ref, useEffect, useRef, useState } from "react";

import {
  type BoardDetail,
  type BoardList,
  type BoardMember,
  type Card,
  type Label,
  type Me,
  getArchived,
  getBoard,
  getBoardMembers,
  getCards,
  getLabels,
  getLists,
} from "../api";
import { canAddCard, groupByList, shouldApply, ungroup } from "../cards/logic";
import { setHandoff } from "../archive/handoff";
import { archivedBoardText, archivedButtonText } from "../archive/text";
import { startBoardPoller } from "../cards/poller";
import { type CardFilter, NO_FILTER, filterByList, isFiltering } from "../cards/filter";
import { CARD_LIMIT_TEXT } from "../cards/text";
import { boardShortcutState, isTypingTarget, shortcutAction } from "../keys/shortcuts";
import { AvatarStack } from "../components/Avatar";
import { BoardSettings } from "../components/BoardSettings";
import { CardDialog, useCardEditor } from "../components/CardDialog";
import type { CardPerson } from "../components/Cards";
import { Icon } from "../components/Icon";
import { FilterBar } from "../components/FilterBar";
import { type LanesControls, LanesView, useLanes } from "../components/Lanes";
import { Link } from "../components/Link";
import { LanesSkeleton, LoadFailure, SlowNote } from "../components/LoadStates";
import { Toast, useToast } from "../components/Toast";
import { roleChip } from "../boards/logic";
import { visibilityText } from "../boards/text";
import { navigate } from "../routes";
import { expireSession } from "../session";

type State = "loading" | "network" | "server" | "gone" | "ready";

type ViewProps = {
  state: State;
  board: BoardDetail | null;
  settings?: ReactNode;
  /** The card dialog, when a card is open. */
  dialog?: ReactNode;
  message?: string | null;
  onUndo?: (() => void) | null;
  lists?: BoardList[];
  cards?: Card[];
  labels?: Label[];
  people?: CardPerson[];
  /** Archived lists plus archived cards, for the header button; null while unknown. */
  archivedCount?: number | null;
  lanes?: Partial<LanesControls>;
  /** What the filter bar holds; the lanes show only the cards that pass. */
  filter?: CardFilter;
  onFilter?: (filter: CardFilter) => void;
  /** The filter's search box, so the page can focus it. */
  searchRef?: Ref<HTMLInputElement>;
  onRetry?: () => void;
};

/** Everything one load of the board screen brings, or why it failed. */
type Snapshot =
  | {
      kind: "ok";
      board: BoardDetail;
      lists: BoardList[];
      cards: Card[];
      labels: Label[];
      people: BoardMember[];
      /** How many rows the Archived view has; null when that call failed (the board still shows). */
      archived: number | null;
    }
  | { kind: "expired" | "not_found" | "network" | "server" };

async function fetchSnapshot(id: number): Promise<Snapshot> {
  const [board, lists, cards, labels, people, archived] = await Promise.all([
    getBoard(id),
    getLists(id),
    getCards(id),
    getLabels(),
    getBoardMembers(id),
    getArchived(id),
  ]);
  if (
    board.kind === "ok" &&
    lists.kind === "ok" &&
    cards.kind === "ok" &&
    labels.kind === "ok" &&
    people.kind === "ok"
  ) {
    return {
      kind: "ok",
      board: board.data,
      lists: lists.data,
      cards: cards.data,
      labels: labels.data,
      people: people.data,
      archived: archived.kind === "ok" ? archived.data.lists.length + archived.data.cards.length : null,
    };
  }
  const kinds: string[] = [board.kind, lists.kind, cards.kind, labels.kind, people.kind];
  if (kinds.includes("expired")) return { kind: "expired" };
  if (kinds.includes("not_found")) return { kind: "not_found" };
  return { kind: kinds.includes("network") ? "network" : "server" };
}

const POLL_MS = 30_000;

export function BoardView({
  state,
  board,
  settings,
  dialog,
  message,
  onUndo,
  lists = [],
  cards = [],
  labels = [],
  people = [],
  archivedCount = null,
  lanes,
  filter = NO_FILTER,
  onFilter,
  searchRef,
  onRetry,
}: ViewProps) {
  let content;
  if (state === "ready" && board) {
    const owner = board.my_role === "owner";
    const editor = board.my_role !== "observer";
    const byList = groupByList(lists, cards);
    const total = lists.reduce((n, l) => n + byList[l.id].length, 0);
    const filtering = isFiltering(filter);
    const visible = filtering ? filterByList(byList, filter, new Date()) : undefined;
    const shown = visible ? lists.reduce((n, l) => n + visible[l.id].length, 0) : total;
    content = (
      <>
        <div className="gutter">
          <div className="board-head">
            <h1>{board.name}</h1>
            <span className="chip">
              <Icon name={board.visibility === "private" ? "lock" : "globe"} />{" "}
              {visibilityText(board.visibility)}
            </span>
            <span className="chip accent">{`You: ${roleChip(board.my_role)}`}</span>
            <span className="spacer"></span>
            <AvatarStack people={board.members} total={board.member_count} />
            <Link className="btn" to={`/boards/${board.id}/archived`}>
              <Icon name="box" /> {archivedButtonText(archivedCount)}
            </Link>
            <Link className="btn" to={`/boards/${board.id}/settings`}>
              {owner ? (
                <>
                  <Icon name="gear" /> Settings and members
                </>
              ) : (
                <>
                  <Icon name="users" /> Board info
                </>
              )}
            </Link>
          </div>
          {editor && !canAddCard(total) && (
            <div className="banner warn" style={{ marginBottom: 12 }}>
              <Icon name="alert" /> {CARD_LIMIT_TEXT}
            </div>
          )}
          {!editor && (
            <div className="banner" style={{ marginBottom: 12 }}>
              <Icon name="eye" /> You can view this board but not change it. Ask a board owner for
              member access.
            </div>
          )}
          {lists.length > 0 && (
            <FilterBar
              ref={searchRef}
              filter={filter}
              onChange={(next) => onFilter?.(next)}
              people={people}
              labels={labels}
              shown={shown}
              total={total}
            />
          )}
        </div>
        {lists.length > 0 ? (
          <LanesView
            lists={lists}
            editor={editor}
            cards={byList}
            visible={visible}
            labels={labels}
            people={people}
            controls={lanes}
          />
        ) : (
          <div className="page gutter">
            <div className="empty">
              <h2>This board has no lists yet</h2>
              <p>Lists are the columns cards move through, for example To do, Doing and Done.</p>
              {editor ? (
                <button
                  className="btn primary"
                  type="button"
                  disabled={lanes?.seeding ?? false}
                  onClick={() => lanes?.onSeed?.()}
                >
                  <Icon name="plus" /> Add To do, Doing, Done
                </button>
              ) : (
                <p>Ask a board member to add the first lists.</p>
              )}
            </div>
          </div>
        )}
      </>
    );
  } else if (state === "gone") {
    content = (
      <div className="page gutter">
        <div className="empty">
          <h2>This board isn't here</h2>
          <p>
            It may have been archived, or you may not have access to it. Boards you can open are
            on the boards list.
          </p>
          <Link className="btn" to="/boards">
            Back to boards
          </Link>
        </div>
      </div>
    );
  } else if (state === "network" || state === "server") {
    content = (
      <div className="page gutter">
        <LoadFailure kind={state} what="this board" subject="This board" onRetry={onRetry} />
      </div>
    );
  } else {
    content = (
      <LanesSkeleton>
        <SlowNote onRetry={onRetry} />
      </LanesSkeleton>
    );
  }

  return (
    <>
      {content}
      {settings}
      {dialog}
      <Toast message={message ?? null} onUndo={onUndo} />
    </>
  );
}

type Loaded = { state: State; board: BoardDetail | null };

export function Board({
  id,
  settings,
  cardKey = null,
  me,
  domain,
  onBoardName,
}: {
  id: number;
  settings: boolean;
  /** The key of the card whose dialog is open (from the address), or null. */
  cardKey?: string | null;
  me: Me;
  domain: string | null;
  onBoardName?: (name: string | null) => void;
}) {
  const [load, setLoad] = useState<Loaded>({ state: "loading", board: null });
  const [attempt, setAttempt] = useState(0);
  const [message, show, undo] = useToast();
  const [lists, setLists] = useState<BoardList[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [people, setPeople] = useState<BoardMember[]>([]);
  const [polled, setPolled] = useState(0);
  const [archivedCount, setArchivedCount] = useState<number | null>(null);
  const [filter, setFilter] = useState<CardFilter>(NO_FILTER);
  const searchRef = useRef<HTMLInputElement>(null);

  // A reload may replace the screen only if nothing local happened since it began: `epoch` counts
  // local changes, `pending` the saves in flight, `dragging` a drag under way.
  const epoch = useRef(0);
  const pending = useRef(0);
  const dragging = useRef(false);
  const ready = useRef(false);
  ready.current = load.state === "ready";
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  // Any description draft with unsaved text: a reload would destroy it.
  const unsavedText = useRef(false);

  /** A load found the session ended: reload to sign in again, unless that would lose typed text. */
  function expire() {
    expireSession({ notify: show, draft: unsavedText.current });
  }

  useEffect(() => {
    let live = true;
    setLoad({ state: "loading", board: null });
    setLists([]);
    setCards([]);
    setLabels([]);
    setPeople([]);
    setArchivedCount(null);
    async function fetchAll() {
      const res = await fetchSnapshot(id);
      if (!live) return;
      if (res.kind === "expired") expire();
      else if (res.kind === "not_found") setLoad({ state: "gone", board: null });
      else if (res.kind !== "ok") setLoad({ state: res.kind, board: null });
      else {
        setLists(res.lists);
        setCards(res.cards);
        setLabels(res.labels);
        setPeople(res.people);
        setArchivedCount(res.archived);
        setLoad({ state: "ready", board: res.board });
      }
    }
    void fetchAll();
    return () => {
      live = false;
    };
  }, [id, attempt]);

  // Other people's changes arrive by polling: every 30 s while the tab is visible, and when the
  // tab becomes visible or the window gets focus. One reload at a time.
  useEffect(() => {
    const poller = startBoardPoller<Extract<Snapshot, { kind: "ok" }>>({
      load: async () => {
        const res = await fetchSnapshot(id);
        if (res.kind === "expired") expire();
        else if (res.kind === "not_found") setLoad({ state: "gone", board: null });
        else if (res.kind === "ok") return res;
        return null;
      },
      onResult: (res) => {
        setLists(res.lists);
        setCards(res.cards);
        setLabels(res.labels);
        setPeople(res.people);
        // A failed count keeps the last one.
        setArchivedCount((n) => res.archived ?? n);
        setLoad({ state: "ready", board: res.board });
        // The open card's description is fetched again once the new cards are on screen.
        setPolled((n) => n + 1);
      },
      epoch: () => epoch.current,
      canApply: (start) => shouldApply(start, epoch.current, pending.current, dragging.current),
      enabled: () => ready.current,
      setInterval: (tick, ms) => window.setInterval(tick, ms),
      clearInterval: (timer) => window.clearInterval(timer),
      doc: document,
      win: window,
      intervalMs: POLL_MS,
    });
    refreshRef.current = poller.refresh;
    return () => {
      poller.stop();
      refreshRef.current = async () => {};
    };
  }, [id]);

  const name = load.board?.name ?? null;
  useEffect(() => {
    onBoardName?.(name);
    return () => onBoardName?.(null);
  }, [name]);

  /** Fetches the board again without the skeleton, after a change in the settings sheet. */
  async function reload() {
    const start = epoch.current;
    const [res, members, fresh] = await Promise.all([getBoard(id), getBoardMembers(id), getCards(id)]);
    // Who can be put on a card follows the board's people, which the settings sheet changes, and
    // taking someone off the board takes them off its cards too.
    if (members.kind === "ok") setPeople(members.data);
    const apply = shouldApply(start, epoch.current, pending.current, dragging.current);
    // A poll that began before this must not bring the old board, people or cards back.
    epoch.current += 1;
    if (fresh.kind === "ok") {
      if (apply) setCards(fresh.data);
      else void refreshRef.current();
    }
    if (res.kind === "ok") setLoad({ state: "ready", board: res.data });
    else if (res.kind === "not_found") setLoad({ state: "gone", board: null });
    else if (res.kind === "expired") expire();
  }

  /** Runs a save: while it is out, and after it, an older reload is not allowed to win. */
  function track<T>(save: Promise<T>): Promise<T> {
    pending.current += 1;
    epoch.current += 1;
    return save.finally(() => {
      pending.current -= 1;
      epoch.current += 1;
    });
  }

  /** A change of the cards made here: a reload that began before it must not overwrite it. */
  const changeCards = (update: (cards: Card[]) => Card[]) => {
    epoch.current += 1;
    setCards(update);
  };

  const lanes = useLanes({
    boardId: id,
    lists,
    setLists: (update) => {
      epoch.current += 1;
      setLists(update);
    },
    cards,
    setCards: changeCards,
    track,
    setDragging: (on) => {
      dragging.current = on;
    },
    refresh: () => refreshRef.current(),
    notify: show,
    onForbidden: () => void reload(),
    onGone: () => setLoad({ state: "gone", board: null }),
    onExpired: expire,
  });

  const cardEditor = useCardEditor({
    boardId: id,
    cardKey,
    cards,
    setCards: changeCards,
    track,
    notify: show,
    refresh: () => refreshRef.current(),
    onForbidden: () => void reload(),
    onGone: () => setLoad({ state: "gone", board: null }),
    onExpired: expire,
    role: load.board?.my_role ?? null,
    polled,
  });
  unsavedText.current = cardEditor.hasDirty;

  // The filter belongs to one board and lives only in memory; polling keeps it.
  useEffect(() => setFilter(NO_FILTER), [id]);

  // One key listener for the board's shortcuts. It reads the newest state through a ref.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    const action = shortcutAction({
      key: e.key,
      ctrl: e.ctrlKey,
      meta: e.metaKey,
      alt: e.altKey,
      composing: e.isComposing,
      typing: isTypingTarget(e.target),
      modalOpen: document.querySelector('[aria-modal="true"]') !== null,
      // Menus open later than this listener, so on one Esc it still sees the menu in the page.
      popupOpen: document.querySelector(".pop") !== null,
      ...boardShortcutState({
        loaded: load.state === "ready",
        listCount: lists.length,
        role: load.board?.my_role,
        cardCount: ungroup(groupByList(lists, cards)).length,
        composer: lanes.composer,
      }),
    });
    if (action === "filter") {
      e.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    } else if (action === "new-card") {
      e.preventDefault();
      lanes.onOpenComposer(lists[0].id);
    } else if (action === "limit") {
      e.preventDefault();
      show(CARD_LIMIT_TEXT);
    } else if (action === "blur") {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (action === "close-composer") {
      lanes.onCloseComposer();
    }
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey.current(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const dialog =
    cardKey !== null && load.state === "ready" && load.board ? (
      <CardDialog
        board={load.board}
        lists={lists}
        labels={labels}
        people={people}
        total={ungroup(groupByList(lists, cards)).length}
        editor={cardEditor}
        onMoveCardTo={lanes.onMoveCardTo}
        onCopyCard={lanes.onCopyCard}
        onArchiveCard={lanes.onArchiveCard}
      />
    ) : null;

  const sheet =
    settings && load.state === "ready" && load.board ? (
      <BoardSettings
        board={load.board}
        me={me}
        domain={domain}
        notify={show}
        onChanged={() => void reload()}
        onGone={() => setLoad({ state: "gone", board: null })}
        onExpired={expire}
        onClose={() => navigate(`/boards/${id}`)}
        onArchived={(archived) => {
          setHandoff({ text: archivedBoardText(archived.name), undoBoardId: archived.id });
          navigate("/boards");
        }}
      />
    ) : null;

  return (
    <BoardView
      state={load.state}
      board={load.board}
      settings={sheet}
      dialog={dialog}
      message={message}
      onUndo={undo}
      lists={lists}
      cards={cards}
      labels={labels}
      people={people}
      archivedCount={archivedCount}
      lanes={lanes}
      filter={filter}
      onFilter={setFilter}
      searchRef={searchRef}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}
