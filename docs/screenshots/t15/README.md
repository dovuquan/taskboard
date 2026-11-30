# T15 screenshots

These show the board filter and the keyboard shortcuts at 1280x800 (saved at 800x500), on 30 Nov 2026.

The app ran locally with `ALLOWED_HD=example.com` and a throwaway database: `taskboard migrate`, then
`taskboard seed`, then test sessions for the seed owner and for a second seed person, whose board role was
changed to observer by the owner. Every name on the board is one of the five invented seed people.

| Screen | Viewer | What it shows |
| --- | --- | --- |
| `filter-text-light-app` | Seed owner | Text "the": "Showing 7 of 9 cards", lane counts 3/4, 2/2 and 1/2 |
| `filter-member-overdue-light-app` | Seed owner | Member Minh Pham and Overdue: only TB-6 (due 28 Nov), "Showing 1 of 9 cards" |
| `filter-label-observer-dark-app` | Observer | Label Ops: TB-1 and TB-5, "Showing 2 of 9 cards", read-only banner |
| `shortcut-sheet-light-app` | Seed owner | The Keyboard shortcuts sheet opened with `?` |
| `shortcut-sheet-dark-app` | Seed owner | The same sheet in the dark theme |

## Checked by hand

- `/` focuses the filter box; typing narrows the board at once; Clear brings every card back.
- "Due in 2 days" shows only TB-5 (due 1 Dec); "Overdue" shows only TB-6 (due 28 Nov).
- `n` opens the composer in "To do"; pressing `n` again after clicking away puts focus back in it.
- With a lane menu and the composer open, the first Esc closes only the menu and the second closes the
  composer.
- As an observer, `n` does nothing (no composer opens).
- `?` opens the sheet; Back closes it and Forward does not bring it back.

## Not checked

- Drag and drop while a filter is on (covered by the `dropSlot` and `isDropBefore` unit tests), phone width,
  signed-in screens inside the Docker container (they need real Google sign-in).
- The browser tool's own `/` key sends an empty key value, so `/` and `?` were sent as keyboard events
  from the page instead.
