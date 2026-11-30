import { Fragment, useEffect, useRef } from "react";

import { SHORTCUT_ROWS } from "../keys/shortcuts";
import { Icon } from "./Icon";

/** The words between two keys of one row: "Ctrl/⌘ + Enter". */
const between = (key: string) => (key === "Enter" ? " + " : "/");

/** The list of keyboard shortcuts, as a side sheet. Esc or a click outside closes it. */
export function ShortcutSheet({ onClose }: { onClose: () => void }) {
  const sheet = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement;
    sheet.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      // Whatever is under the sheet must not also react to this Esc.
      e.stopPropagation();
      close.current();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);

  return (
    <>
      <div className="scrim" style={{ padding: 0 }} onClick={onClose}></div>
      <aside
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="keys-title"
        tabIndex={-1}
        ref={sheet}
      >
        <div className="sheet-head">
          <h2 id="keys-title">Keyboard shortcuts</h2>
          <button className="icon-btn" type="button" aria-label="Close (Esc)" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-body">
          <table className="keys">
            <tbody>
              {SHORTCUT_ROWS.map((row) => (
                <tr key={row.text}>
                  <td>
                    {row.keys.map((key, i) => (
                      <Fragment key={key}>
                        {i > 0 && between(key)}
                        <kbd>{key}</kbd>
                      </Fragment>
                    ))}
                  </td>
                  <td>{row.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fine">
            Shortcuts don't fire while you are typing in a field. Observers can't add cards, so{" "}
            <kbd>n</kbd> does nothing for them.
          </p>
        </div>
      </aside>
    </>
  );
}
