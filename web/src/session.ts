/** What happens when the session ends under an open page, without destroying typed text. */
import { EXPIRED_KEPT_TEXT, expiredAction } from "./cards/logic";

/** `data-saved` marks a field that shows saved data: it holds typed text only while it differs. */
type Field = { value: string; isConnected: boolean; dataset?: { saved?: string } };

const NOT_TEXT = ["checkbox", "radio", "search", "button", "submit", "hidden"];

/** The text fields the person has typed in. */
const typed = new Set<Field>();

/** Remembers `target` if it is a text field. */
export function noteTyped(target: unknown): void {
  if (typeof target !== "object" || target === null) return;
  const { tagName, type } = target as { tagName?: unknown; type?: unknown };
  const isText = tagName === "TEXTAREA" || (tagName === "INPUT" && !NOT_TEXT.includes(String(type)));
  if (isText) typed.add(target as Field);
}

/** True when a field that is still on the page holds text that is not saved. */
export function hasTypedText(): boolean {
  let found = false;
  for (const field of typed) {
    if (!field.isConnected) typed.delete(field);
    else if (field.value.trim() !== "" && field.value !== field.dataset?.saved) found = true;
  }
  return found;
}

/** For tests. */
export function forgetTyped(): void {
  typed.clear();
}

/** Notes every field typed in under `doc`; returns the function that stops watching. */
export function watchTyping(doc: Document): () => void {
  const onInput = (event: Event) => noteTyped(event.target);
  doc.addEventListener("input", onInput, true);
  return () => doc.removeEventListener("input", onInput, true);
}

export const EXPIRED_TYPED_TEXT =
  "Your session has ended. What you typed is still here: copy it, then reload the page and sign in again.";

/**
 * A load answered 401: reload to sign in again, unless that would lose typed text. `draft` is true
 * while an unsaved description is held, whether or not its field is on screen.
 */
export function expireSession({
  notify,
  draft = false,
  reload = () => window.location.reload(),
}: {
  notify: (text: string) => void;
  draft?: boolean;
  reload?: () => void;
}): void {
  if (expiredAction(draft) === "keep") notify(EXPIRED_KEPT_TEXT);
  else if (hasTypedText()) notify(EXPIRED_TYPED_TEXT);
  else reload();
}
