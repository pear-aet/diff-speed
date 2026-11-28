// Fast drop-in for makefun-diff 1.0.0: byte-identical output, much less CPU.
// Strategy: hash each distinct line to an integer ID once, then run Myers's greedy
// search on Int32Array V arrays (no per-diagonal path objects, no linked-list
// history), store the V trace, and backtrack to the edit script. The forward
// recurrence, the deletion-preferred tie-break, the no-past-the-end guards and the
// snake follow makefun-diff's rule exactly, so the script (and therefore the patch)
// is identical. The patch formatting is makefun-diff's own.

const FORMAT = 'makefun-diff/1';
const CONTEXT = 3;
const KEEP = '=';
const DELETE = '-';
const INSERT = '+';

function tokenize(text) {
  const parts = text.split('\n');
  const lines = [];
  const last = parts.length - 1;
  for (let i = 0; i < last; i++) lines.push(`${parts[i]}\n`);
  if (parts[last] !== '') lines.push(parts[last]);
  return lines;
}

function written(op, line) {
  return line.endsWith('\n') ? `${op}${line}` : `${op}${line}\n%\n`;
}

// Myers on integer line IDs. a, b are Int32Array (trimmed). Returns runs
// [{kind, count}] in forward order, using makefun-diff's exact rule.
function editRuns(a, b) {
  const n = a.length;
  const m = b.length;
  if (n === 0 && m === 0) return [];
  // V[d] is Int32Array(d+1); index j=(k+d)/2 for k=-d,-d+2,..,d. Value is the
  // post-snake count of old lines consumed, or -1 when the diagonal is dead.
  const V = [];
  // d = 0: the initial snake from (0,0).
  {
    const v0 = new Int32Array(1);
    let x = 0;
    while (x < n && x < m && a[x] === b[x]) x++;
    v0[0] = x;
    V.push(v0);
    if (x >= n && x >= m) return x > 0 ? [{ kind: KEEP, count: x }] : [];
  }
  let D = -1, kFinal = 0;
  for (let d = 1; d <= n + m; d++) {
    const vd = new Int32Array(d + 1).fill(-1);
    const prev = V[d - 1];
    for (let k = -d; k <= d; k += 2) {
      const j = (k + d) >> 1;
      // deletion candidate: from diagonal k-1 (prev index j-1)
      let xDel = -1, xIns = -1;
      if (j - 1 >= 0) {
        const pv = prev[j - 1];
        if (pv >= 0 && pv < n) xDel = pv + 1;
      }
      // insertion candidate: from diagonal k+1 (prev index j)
      if (j <= d - 1) {
        const pv = prev[j];
        if (pv >= 0 && pv - k - 1 < m) xIns = pv;
      }
      if (xDel < 0 && xIns < 0) continue;
      // makefun-diff's tie-break: the deletion when both reach the same point.
      let x = xDel >= xIns ? xDel : xIns;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      vd[j] = x;
      if (x >= n && y >= m) { D = d; kFinal = k; break; }
    }
    V.push(vd);
    if (D >= 0) break;
  }
  if (D < 0) throw new Error('makefun-diff: the search ended without reaching both ends');
  // Backtrack from (D, kFinal). Collect (kind,count) runs in reverse, then flip.
  const rev = [];
  const pushRun = (kind, count) => {
    if (count <= 0) return;
    const top = rev[rev.length - 1];
    if (top !== undefined && top.kind === kind) top.count += count;
    else rev.push({ kind, count });
  };
  let k = kFinal;
  for (let d = D; d >= 1; d--) {
    const j = (k + d) >> 1;
    const x = V[d][j];
    const prev = V[d - 1];
    let xDel = -1, xIns = -1;
    if (j - 1 >= 0) {
      const pv = prev[j - 1];
      if (pv >= 0 && pv < n) xDel = pv + 1;
    }
    if (j <= d - 1) {
      const pv = prev[j];
      if (pv >= 0 && pv - k - 1 < m) xIns = pv;
    }
    const isDel = xDel >= xIns;
    const xPrime = isDel ? xDel : xIns;
    // the snake after this edit, in reverse: kept lines
    pushRun(KEEP, x - xPrime);
    // the edit itself
    pushRun(isDel ? DELETE : INSERT, 1);
    k = isDel ? k - 1 : k + 1;
  }
  // the initial snake (d = 0)
  pushRun(KEEP, V[0][0]);
  rev.reverse();
  return rev;
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const a = tokenize(input.old);
  const b = tokenize(input.new);
  const n = a.length;
  const m = b.length;
  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix++;
  // hash the trimmed middle to integer IDs for the fast inner loop
  const aMid = a.slice(prefix, n - suffix);
  const bMid = b.slice(prefix, m - suffix);
  const ids = new Map();
  let nextId = 0;
  const toIds = (lines) => {
    const out = new Int32Array(lines.length);
    for (let i = 0; i < lines.length; i++) {
      let id = ids.get(lines[i]);
      if (id === undefined) { id = nextId++; ids.set(lines[i], id); }
      out[i] = id;
    }
    return out;
  };
  const ai = toIds(aMid);
  const bi = toIds(bMid);
  const runs = [];
  if (prefix > 0) runs.push({ kind: KEEP, count: prefix });
  runs.push(...editRuns(ai, bi));
  if (suffix > 0) runs.push({ kind: KEEP, count: suffix });

  const changes = [];
  let o = 0, p = 0, deleted = 0, inserted = 0;
  for (const r of runs) {
    if (r.kind === KEEP) { o += r.count; p += r.count; continue; }
    let c = changes.at(-1);
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (r.kind === DELETE) { c.dels += r.count; o += r.count; deleted += r.count; }
    else { c.ins += r.count; p += r.count; inserted += r.count; }
  }
  const hunks = [];
  for (const c of changes) {
    const h = hunks.at(-1);
    const prev = h?.at(-1);
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 2 * CONTEXT) h.push(c);
    else hunks.push([c]);
  }
  const out = [`${FORMAT} old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (const h of hunks) {
    const first = h[0];
    const last = h.at(-1);
    const oldStart = Math.max(0, first.o - CONTEXT);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(CONTEXT, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (const c of h) {
      for (; at < c.o; at++) out.push(written(KEEP, a[at]));
      for (let i = 0; i < c.dels; i++) out.push(written(DELETE, a[c.o + i]));
      for (let i = 0; i < c.ins; i++) out.push(written(INSERT, b[c.p + i]));
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) out.push(written(KEEP, a[at]));
  }
  return out.join('');
}
