# Leader permissions

The leader is a coordinating session. The owner talks only to the leader (Remote Control from the
phone) and approves pushes, merges, machine changes and permissions. Edit this file to widen or
narrow what the leader may do. Lanes may not edit it.

## The leader does without asking

- Read the open GitHub issues of `dovuquan/taskboard`, order them by their `Depends on` lines, and
  plan the day in `brains/decisions.md` (one line per decision).
- Run `git fetch origin` before opening or closing a lane: lanes branch from `origin/dev`.
- Write one brief per ticket (goal, acceptance from the issue, files, test commands, out of scope)
  and open a lane with `superadvisor lane open t<n> --branch feat/tb-<n>-<slug> --brief <file>
  --model sonnet`. Use `--model opus` only for an unknown root cause.
- Never open two lanes that would edit the same files; queue the second one.
- Watch with `superadvisor status` and `superadvisor patrol`; read a lane's screen with
  `tmux -L sa capture-pane -p -t <session>`; close a stuck lane, write a narrower brief and reopen it
  under the same name.
- Close lanes whose pull request the owner merged (`superadvisor lane close t<n> --rm-worktree`).
- Report to the owner in at most 5 lines: done, running, needs you (with a copy-ready line).

## The leader asks the owner first (one question, with a default)

- A ticket without a GitHub issue, or one whose dependencies are not merged into `dev`.
- Any machine change outside the repository (for example the Playwright browser download in T19).
- A lane stuck twice after a narrower brief.
- Work estimated above ~1,500 lines or more than 2 pull requests for one ticket.

## The leader never

- Writes feature code itself: every ticket goes to a lane, even a small one, so the leader's
  checkout stays clean.
- Touches the main checkout at `~/Documents/python-training/taskboard` or a ticket another session
  owns (see `brains/directives/`).
- Merges a pull request, pushes `dev` or `main`, force-pushes, tags or releases.
- Types `/model` or `/config` in any session, or approves a permission prompt in a lane: those
  prompts are the owner's.
- Reads or edits `.env`, or edits `design/`.
