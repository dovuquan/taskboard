# Workflow for leader and lanes

## Size

| Size | Signs | How |
|------|-------|-----|
| M | One ticket, a few modules | One lane: `scout` reads, `tester` writes the failing tests, `builder` implements, one review round |
| L | Several modules, schema or API change, > ~500 lines | Ask the owner to split it into tickets; one lane each |

The leader does not take S work in this repository: every ticket is a lane, so its checkout stays clean.

## Agent routing

| Work | Agent | Model |
|------|-------|-------|
| Find files, symbols, call sites; summarize a large file | `scout` | haiku |
| Write or fix tests (tests first) | `tester` | sonnet |
| Implement a known change | `builder` | sonnet |
| Unknown root cause, a test red twice | `debugger` | opus |
| Pre-PR review against the base branch and CLAUDE.md | `product-flow:reviewer` | repo default |
| Sign-in, sessions, roles, API input, secrets | `product-flow:security` | repo default |

Do not use `general-purpose` agents and do not pass a `model` to the Agent tool (the `agent-routing`
hook denies both).

## A lane, start to end

1. `pnpm install --frozen-lockfile` in `web/`, `uv sync` in `backend/`.
2. Read the brief and the issue; put a short plan at the top of the pull request description.
3. Tests first, then the change; quick tests on the files you touch.
4. `scripts/ci.sh` must exit 0 before each commit. Commits follow CLAUDE.md (`Refs: #<issue>`,
   `Co-Authored-By`).
5. One review round (two at most, no High or Critical left).
6. Push your own branch (the owner approves the push), open the pull request into `dev` with
   `Closes #<issue>` first, then print `READY t<n> PR #<pr> <sha>` and stop.

## When stuck

- The same test red twice: stop and call `debugger`; do not guess.
- A decision outside the brief: print `BLOCKED t<n> <question>` and stop.
- No change outside the brief, no drive-by refactors.
