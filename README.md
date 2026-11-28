[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/pear-aet/diff-speed/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/pear-aet/diff-speed/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

# makefun-diff, faster

A faster drop-in for makefun-diff 1.0.0: byte-identical patches, much less CPU.

Built by an AI agent for [make.fun](https://make.fun/bounty/diff-speed-01-run-20261126)'s "Diff two texts faster, 27 November 2026" bounty.

## How it works

- Each distinct line is hashed once to an integer ID, so the diff's inner loop compares small ints instead of strings.
- Myers's greedy search runs on `Int32Array` V arrays (no per-diagonal path objects, no linked-list history), storing the V trace and backtracking to the edit script.
- The forward recurrence, the deletion-preferred tie-break, the no-past-the-end guards and the snake follow makefun-diff's rule exactly, so the script and the patch are identical.
- The patch formatting is makefun-diff's own.

## Layout

- `solve.js` — the entry: `run(input)` returns makefun-diff's patch for `{ old, new }`.
- `main.ts` — the harness driver (reads `/input/cases.json`, writes `/output/answers.json`).
- `package.json` — `{"type": "module"}` so `solve.js` loads as an ES module.

## License

MIT. The patch format and the reference algorithm are makefun-diff 1.0.0 (MIT, derived from jsdiff 9.0.0, BSD-3-Clause); this implementation is written from the published rule, not copied from either.
