// The moving drawings on the sorting page.
const inputs = [[[12, 45, 23, 51, 19, 8], '12, 45, 23 ...'], [[8, 12, 19, 23, 45, 51], 'Already sorted'], [[51, 45, 23, 19, 12, 8], 'Reversed']];

/* Every frame says which box sits in which place.
   record() gives frames(values) for tracer. The algorithm works on a = [box, ...], where a box is { id, v }, and calls
   snap(line, say, { mark: { place: state }, up: box lifted out, down: [boxes in temp], from: first place of temp, i, j }). */
const record = algorithm => values => {
  const list = [], a = values.map((v, id) => ({ id, v }));
  const snap = (line, say, more = {}) => list.push({ line, say, values, places: a.map(b => b?.id), mark: {}, ...more, down: more.down?.map(b => b.id), up: more.up && { id: more.up.id, at: more.at } });
  algorithm(a, snap);
  return list;
};
const range = (from, to, state) => Object.fromEntries([...Array(Math.max(0, to - from))].map((_, k) => [from + k, state]));
const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; };

// One drawing: boxes that slide, a named arrow above and one below. y is the row, dy is where a box out of the row goes.
function sorter(id, label, { height, y = 78, dy = 0, above, below, temp }, algorithm) {
  scene(() => {
    const s = new Stage(id, height, label), row = slidingRow(s, 6, y);
    const top = above && pointer(s, row, above, y - 4, false, 'var(--hot)'), low = below && pointer(s, row, below, y + 82, true, 'var(--p2)');
    if (temp) s.text(s.width / 2, y + dy + 78, 'temp');
    tracer(s, {
      options: inputs, ms: 1300, frames: record(algorithm),
      draw(f) {
        row.fill(f.values);
        f.places.forEach((box, place) => { if (box != null) row.put(box, place, 0, f.mark[place]); });
        if (f.up) row.put(f.up.id, f.up.at, dy, 'pick');
        f.down?.forEach((box, k) => row.put(box, f.from + k, dy, 'done'));
        top?.(f.i >= 0 ? f.i : null); low?.(f.j >= 0 ? f.j : null);
      },
    });
  });
}

/* 1. Selection sort */
sorter('selection-fig', 'Selection sort fills the array from the left with the smallest element that is left.', { height: 220, above: 'i', below: 'j' }, (a, snap) => {
  const n = a.length;
  for (let i = 0; i < n - 1; i++)
    for (let j = i + 1; j < n; j++) {
      const mark = { ...range(0, i, 'done'), [i]: 'look', [j]: 'look' }, x = a[j].v, y = a[i].v, less = x < y;
      snap([5, 6, 7], less ? `${x} is smaller than ${y}.` : `${x} is not smaller than ${y}. Go on.`, { mark, i, j });
      if (less) { swap(a, i, j); snap([8], `Swap them. Place ${i} now has ${x}.`, { mark, i, j }); }
    }
  snap([], 'Sorted.', { mark: range(0, n, 'done') });
});

/* 2. Bubble sort, with a loop and with recursion */
const bubbleRound = (a, snap, last, at, note) => {       // one round over the first `last` places
  for (let j = 0; j < last - 1; j++) {
    const mark = { ...range(last, a.length, 'done'), [j]: 'look', [j + 1]: 'look' }, x = a[j].v, y = a[j + 1].v;
    snap(at.look, note(j) + (x > y ? `${x} is bigger than ${y}.` : `${x} and ${y} are in order. Go on.`), { mark, i: j });
    if (x > y) { swap(a, j, j + 1); snap(at.swap, 'Swap them.', { mark, i: j }); }
  }
};
sorter('bubble-fig', 'Bubble sort swaps neighbours, so the biggest element moves to the end in each round.', { height: 170, above: 'j' }, (a, snap) => {
  const n = a.length;
  for (let i = 0; i < n - 1; i++) bubbleRound(a, snap, n - i, { look: [5, 6, 7], swap: [8] }, j => j ? '' : `Round ${i + 1}. `);
  snap([], 'Sorted.', { mark: range(0, n, 'done') });
});
sorter('bubble-rec-fig', 'Recursive bubble sort does one round, then calls itself for one element less.', { height: 170, above: 'i' }, (a, snap) => {
  for (let n = a.length; n > 1; n--) {
    bubbleRound(a, snap, n, { look: [6, 7], swap: [8] }, i => i ? '' : `n = ${n}. `);
    snap([10], `${a[n - 1].v} is in its place. Call again with n = ${n - 1}.`, { mark: range(n - 1, a.length, 'done') });
  }
  snap([3, 4], 'n = 1, so return. Sorted.', { mark: range(0, a.length, 'done') });
});

/* 3. Insertion sort, with a loop and with recursion */
const insert = (a, snap, i, at) => {                     // put the element at place i into the sorted part before it
  const box = a[i], t = box.v;
  let j = i - 1;
  a[i] = null;
  const show = (line, say) => snap(line, say, { mark: range(0, i + 1, 'done'), up: box, at: j + 1, j });
  show(at.take, `Take out ${t}. Everything before it is sorted.`);
  while (j >= 0 && a[j].v > t) {
    const v = a[j].v;
    a[j + 1] = a[j]; a[j] = null; j--;
    show(at.shift, `${v} is bigger than ${t}, so shift it right.`);
  }
  show(at.stop, j < 0 ? 'Nothing is left to compare.' : `${a[j].v} is not bigger than ${t}. Stop.`);
  a[j + 1] = box;
  snap(at.put, `Put ${t} at ${j + 1}.`, { mark: { ...range(0, i + 1, 'done'), [j + 1]: 'pick' } });
};
sorter('insertion-fig', 'Insertion sort takes one element at a time and puts it in its place in the sorted left part.', { height: 230, y: 90, dy: -78, below: 'j' }, (a, snap) => {
  for (let i = 1; i < a.length; i++) insert(a, snap, i, { take: [5, 6], shift: [8, 10, 11], stop: [8], put: [14] });
  snap([], 'Sorted.', { mark: range(0, a.length, 'done') });
});
sorter('insertion-rec-fig', 'Recursive insertion sort first goes down to one element, then inserts one element on the way back.', { height: 230, y: 90, dy: -78, below: 'i' }, (a, snap) => {
  const n = a.length;
  for (let m = n; m > 1; m--) snap([6], `n = ${m}. First sort the ${m - 1 === 1 ? 'first one' : `first ${m - 1}`}.`, { mark: range(m - 1, n, 'out') });
  snap([3, 4], 'n = 1. One element is already sorted, so return.', { mark: { ...range(1, n, 'out'), 0: 'done' } });
  for (let m = 2; m <= n; m++) insert(a, snap, m - 1, { take: [8, 9], shift: [11, 13, 14], stop: [11], put: [17] });
  snap([], 'Sorted.', { mark: range(0, n, 'done') });
});

/* 4. Merge sort */
sorter('merge-fig', 'Merge sort splits the array, then merges sorted halves through a temp array.', { height: 284, dy: 118, above: 'left', below: 'right', temp: true }, (a, snap) => {
  const n = a.length, only = (l, r, state) => ({ ...range(0, n, 'out'), ...range(l, r + 1, state) });
  const sort = (l, r) => {
    if (l >= r) return;
    const mid = Math.floor((l + r) / 2);
    snap([24, 26], `Sort ${l} to ${r}. mid = ${mid}, so the halves are ${l} to ${mid} and ${mid + 1} to ${r}.`, { mark: only(l, r, '') });
    sort(l, mid); sort(mid + 1, r);
    const temp = [];
    let left = l, right = mid + 1;
    const show = (line, say) => {
      const mark = only(l, r, '');
      if (left <= mid) mark[left] = 'look';
      if (right <= r) mark[right] = 'look';
      snap(line, say, { mark, down: [...temp], from: l, i: left <= mid ? left : null, j: right <= r ? right : null });
    };
    show([31, 3, 4], `Merge ${l} to ${mid} with ${mid + 1} to ${r}. Both are sorted.`);
    const take = k => { const b = a[k]; temp.push(b); a[k] = null; return b.v; };
    while (left <= mid && right <= r) {
      const x = a[left].v, y = a[right].v;
      if (x <= y) { take(left++); show([6, 7, 8], `${x} is smaller than ${y}. It goes to temp.`); } else { take(right++); show([6, 9, 10], `${y} is smaller than ${x}. It goes to temp.`); }
    }
    while (left <= mid) { const v = take(left++); show([12, 13], `Only the left half has elements. ${v} goes to temp.`); }
    while (right <= r) { const v = take(right++); show([15, 16], `Only the right half has elements. ${v} goes to temp.`); }
    temp.forEach((b, k) => { a[l + k] = b; });
    snap([18, 19], `Copy temp back. ${l} to ${r} is sorted.`, { mark: only(l, r, 'done') });
  };
  sort(0, n - 1);
  snap([], 'Sorted.', { mark: range(0, n, 'done') });
});

/* 5. Quick sort */
sorter('quick-fig', 'Quick sort puts the pivot in its final place, with smaller elements on its left.', { height: 220, above: 'i', below: 'j' }, (a, snap) => {
  const n = a.length, placed = {};
  const sort = (l, r) => {
    if (l === r) placed[l] = 'done';
    if (l >= r) return;
    const pivot = a[r].v;
    let i = l - 1;
    const show = (line, say, j, more) => snap(line, say, { mark: { ...range(0, n, 'out'), ...range(l, r + 1, ''), [r]: 'pick', ...more, ...placed }, i, j });
    show([21, 3, 4], `Sort ${l} to ${r}. The pivot is ${pivot}, and i = ${i}.`, null);
    for (let j = l; j < r; j++) {
      const v = a[j].v;
      show([6, 7], v < pivot ? `${v} is smaller than ${pivot}.` : `${v} is not smaller than ${pivot}. Go on.`, j, { [j]: 'look' });
      if (v < pivot) { i++; const same = i === j; swap(a, i, j); show([9, 10], same ? `i moves to ${i}. ${v} is already there.` : `i moves to ${i}. Swap ${v} into it.`, j, { [i]: 'look' }); }
    }
    swap(a, i + 1, r);
    placed[i + 1] = 'done';
    snap([13, 14], `${pivot} goes to ${i + 1}, its final place.`, { mark: { ...range(0, n, 'out'), ...range(l, r + 1, ''), ...placed }, i });
    const pi = i + 1;
    sort(l, pi - 1); sort(pi + 1, r);
  };
  sort(0, n - 1);
  snap([], 'Sorted.', { mark: range(0, n, 'done') });
});
