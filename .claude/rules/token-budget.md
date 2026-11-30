# Token budget

- One ticket should take about 30-40 tool calls in a lane. Past that without progress: stop and
  report, so the leader writes a narrower brief.
- Run only the tests of the files you change; `scripts/ci.sh` once before each commit, not again on
  the same HEAD. Whole-suite `pnpm test` without a file is denied by the `test-budget` hook.
- One review round; a second one checks only the High or Critical points that were fixed.
- One lane per ticket: a new ticket gets a fresh session.
- Lanes run with `CLAUDE_CODE_AUTO_COMPACT_WINDOW=200000`; after compaction, re-read the brief
  (`KIT_LANE_BRIEF`).
- Hand files over ~400 lines to `scout` instead of reading them whole.
