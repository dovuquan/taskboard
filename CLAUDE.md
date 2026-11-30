# Taskboard

Training demo of a kanban app for a Google Workspace domain (`ALLOWED_HD`, `example.com` in the repo). FastAPI + SQLite backend that also
serves a React/TypeScript web app. Runs locally with `docker compose up` at http://localhost:8000.

The build plan (Claude Doc, the only spec): https://claude.ai/artifact/YHk8KfjB6T9zWz2uEqSyvd
The design reference: `design/` (prototype, `tokens.css`, `README.md` with the screen index).

## Rules

- Build one milestone at a time. Do not start the next until every Done-when check of the current
  one passes.
- Tie-break: when demo simplicity and feature parity conflict, simplicity wins. The plan wins on
  data, permissions and limits; `design/` wins on look and interaction. Log every difference in
  `docs/assumptions.md`.
- Sign-in is Google OIDC only. Accept only verified accounts with `hd == ALLOWED_HD` (the domain comes from `.env`; the repo says `example.com`). Identify
  people by Google `sub`. Log every attempt in `auth_events`.
- Every state change writes an `events` row in the same transaction.
- Roles: workspace admin/member; board owner/member/observer. Enforce them on the server and test
  each one.
- Secrets (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`) live only in `.env`.
  Never write them to the repo, logs or chat.
- Clean-room: never name another product anywhere; work only from the plan and `design/`;
  permissive licenses only.
- Never edit `design/`.
- Conventional Commits, keep the `Co-Authored-By` trailer, branches `feat/tb-<n>-<slug>`,
  `fix/tb-<n>-<slug>`, `chore/<slug>`.
- Tickets are GitHub issues in `dovuquan/taskboard` (title `T<n>: <title>`, milestone M1, M2
  or M3). Work only on a ticket that has an issue; if there is none, stop and ask for one.
  Every commit ends with a `Refs: #<issue>` footer line before the `Co-Authored-By` trailer,
  and the pull request body starts with `Closes #<issue>` so merging closes it.
- Branch flow: `dev` is the integration branch and `main` holds released milestones only.
  Every ticket branches from `dev` and opens its pull request into `dev`; the owner merges it.
  At each milestone gate (G1, G2, G3) the owner checks `dev` with `docker compose up --build`
  and the milestone's Done-when checks, then merges a `dev` → `main` pull request and tags
  `m1`, `m2` or `m3`.
- Push only your own feature branch, to open or update its pull request. Never push `dev` or
  `main` directly, never force-push, never merge pull requests yourself.
- Use pnpm for the web app, never npm. Use uv for the backend.
- Stop and ask only for: the Google Cloud step, machine changes outside the repo, a check that
  cannot pass, destructive or outward-facing actions.

## Commands

- `scripts/ci.sh`: ruff, pytest, pnpm lint, typecheck, test. Run before every commit, without a
  pipe that hides the exit code.
- `docker compose up --build`: run the app at http://localhost:8000.
- `cd backend && uv run taskboard <migrate|admin --email|seed|check>`.
- `cd web && pnpm dev`: web at http://localhost:5173 with `/api` proxied to 8000.

## Claude Code setup in this repo

- Agents come from the `product-flow` plugin (read-only, they report and never edit). Call them
  by their full names; the repo keeps no copies in `.claude/agents/`:
  - `product-flow:planner`: turns the next milestone of the plan plus its prototype screens into
    an ordered task list with tests first. Use before starting a milestone.
  - `product-flow:reviewer`: pre-PR review of the diff against the base branch and these rules.
  - `product-flow:security`: review of sign-in, sessions, roles and permissions, API input and
    secrets.
- Hook `fmt-on-edit` (`.claude/hooks/fmt-on-edit.sh`): after every Edit/Write, formats the file
  (ruff for `backend/**/*.py`, prettier for `web/**`). It skips `design/` and never blocks.
- Permissions (`.claude/settings.json`): tests, lint, formatting and read-only git run without a
  prompt; `git push`, dependency changes and `docker compose down` ask first; `.env` reads, edits
  to `design/`, `sudo`, `rm -rf`, force push and `npm` are blocked.

<!-- superadvisor:begin -->
## Leader and lanes (AgiAgentKit Session Superadvisor)

One leader session plans the day and opens one lane session per ticket in tmux. The rules above
still apply to both; this block only adds how the work is split.

- Integration branch: `dev`. Lanes branch from `origin/dev` after a `git fetch` (`brains/config.json`).
- Leader permissions: `brains/lead.md`. Work order and agent routing: `.claude/rules/workflow.md`.
  Token budget: `.claude/rules/token-budget.md`.
- One lane = one ticket = one worktree under `.claude/worktrees/<lane>` = one pull request into `dev`.
  Open it with `superadvisor lane open t<n> --branch feat/tb-<n>-<slug> --brief <file> --model sonnet`.
- A lane starts with `pnpm install --frozen-lockfile` in `web/` and `uv sync` in `backend/` (a new
  worktree has neither).
- Quick tests (files being changed): `cd web && pnpm test <file>`, `cd backend && uv run pytest <file>`.
  Full gate before every commit: `scripts/ci.sh`.
- Sensitive areas (review with `product-flow:security`): sign-in, sessions, roles and permissions,
  API input, secrets.
- A lane ends its work with one line `READY t<n> PR #<pr> <sha>` or `BLOCKED t<n> <reason>`.
- The owner merges every pull request on GitHub. The leader and lanes never merge, never push `dev`
  or `main`, and never change `.claude/settings*.json`, `.claude/hooks/` or `brains/lead.md`.
- Do not type `/model` in any session: it saves the model as the machine default. Pick a lane's model
  with `lane open --model`.
<!-- superadvisor:end -->
