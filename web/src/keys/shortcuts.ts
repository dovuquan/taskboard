import { canAddCard } from "../cards/logic";

export { isSubmitKey } from "../cards/feed";

/** True when the key press lands in something a person types into. */
export function isTypingTarget(t: EventTarget | null): boolean {
  if (!t) return false;
  const el = t as Partial<Element> & { isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  return typeof el.closest === "function" && el.closest("input, textarea, select") !== null;
}

export type ShortcutInput = {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  /** An IME is composing text. */
  composing: boolean;
  /** The focus is in a field. */
  typing: boolean;
  /** A dialog or sheet (aria-modal) is open. */
  modalOpen: boolean;
  /** A menu or popup is open; Esc closes it first and leaves everything else alone. */
  popupOpen: boolean;
  onBoard: boolean;
  /** The person can change the board (not an observer). */
  editor: boolean;
  /** The board is under its card limit. */
  canAdd: boolean;
  composerOpen: boolean;
};

export type ShortcutAction = "sheet" | "filter" | "new-card" | "limit" | "blur" | "close-composer";

/** What a key press means for the app, or null when it means nothing. */
export function shortcutAction(i: ShortcutInput): ShortcutAction | null {
  if (i.composing) return null;
  if (i.key === "Escape") {
    // An open dialog closes itself on Esc.
    if (i.modalOpen) return null;
    // The popup closes itself on this Esc; the composer or field waits for the next one.
    if (i.popupOpen) return null;
    if (i.typing) return "blur";
    return i.composerOpen ? "close-composer" : null;
  }
  if (i.typing || i.modalOpen || i.ctrl || i.meta || i.alt) return null;
  if (i.key === "?") return "sheet";
  if (!i.onBoard) return null;
  if (i.key === "/") return "filter";
  if (i.key === "n") {
    if (!i.editor) return null;
    return i.canAdd ? "new-card" : "limit";
  }
  return null;
}

/** The board-related inputs of `shortcutAction`, from the role, the card count and the composer. */
export function boardShortcutState(b: {
  loaded: boolean;
  listCount: number;
  role: string | null | undefined;
  cardCount: number;
  composer: number | null;
}): Pick<ShortcutInput, "onBoard" | "editor" | "canAdd" | "composerOpen"> {
  return {
    onBoard: b.loaded && b.listCount > 0,
    editor: b.role !== "observer",
    canAdd: canAddCard(b.cardCount),
    composerOpen: b.composer !== null,
  };
}

export const SHORTCUT_ROWS: { keys: string[]; text: string }[] = [
  { keys: ["n"], text: "Add a card to the first list" },
  { keys: ["/"], text: "Filter cards" },
  { keys: ["Esc"], text: "Close the dialog, or cancel what you are typing" },
  { keys: ["?"], text: "Show this list" },
  {
    keys: ["Ctrl", "⌘", "Enter"],
    text: "Post the comment, or save the description, you are writing",
  },
  { keys: ["Enter"], text: "Open the focused card; add the card or list you are typing" },
];
