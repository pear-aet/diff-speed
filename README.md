# makefun-diff, faster

A faster drop-in for makefun-diff 1.0.0: byte-identical patches, much less CPU.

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
