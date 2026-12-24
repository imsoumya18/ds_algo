// The moving drawings on the searching page.
const num = n => n.toLocaleString('en-US');

/* 1. Linear search */
{
  const s = new Stage('linear-fig', 170, 'Linear search checks each element from the left.');
  const vct = [-2, 7, 2, 95, -76], row = arrayRow(s, vct), pi = pointer(s, row, 'i', 74, false, 'var(--hot)');
  tracer(s, {
    options: [[2, 'Find 2'], [-76, 'Find -76'], [10, 'Find 10, not there']],
    frames(key) {
      const f = [];
      for (let i = 0; i < vct.length; i++) {
        const hit = vct[i] === key;
        f.push({ line: hit ? [4, 5] : [3, 4], i, hit, say: hit ? `${vct[i]} is the key. Return ${i}, after ${i + 1} looks.` : `${vct[i]} is not ${key}. Go on.` });
        if (hit) return f;
      }
      f.push({ line: [7], i: null, say: `Array is over. Return -1, after ${vct.length} looks.` });
      return f;
    },
    draw(f) { pi(f.i); vct.forEach((_, j) => row.mark(j, f.i === null || j < f.i ? 'out' : j > f.i ? '' : f.hit ? 'hit' : 'look')); },
  });
}

// lo, mid and hi over an array, for both kinds of binary search
function halves(id, label, vct) {
  const s = new Stage(id, 220, label);
  const row = arrayRow(s, vct), mid = pointer(s, row, 'mid', 74, false, 'var(--hot)'), lo = pointer(s, row, 'lo', 160, true, 'var(--p2)'), hi = pointer(s, row, 'hi', 160, true, 'var(--p5)');
  const draw = f => {
    const same = f.lo === f.hi ? 17 : 0, end = f.open ? f.hi - 1 : f.hi;       // open: hi itself is outside the range
    mid(f.mid); lo(f.lo, -same); hi(f.hi, same);
    vct.forEach((_, j) => row.mark(j, j === f.hit ? 'hit' : j < f.lo || j > end ? 'out' : j === f.mid ? 'look' : ''));
  };
  return [s, draw];
}

/* 2. Binary search */
{
  const vct = [3, 7, 9, 11, 17, 39], [s, draw] = halves('binary-fig', 'Binary search halves the range between lo and hi.', vct);
  tracer(s, {
    draw,
    options: [[10, 'Find 10, not there'], [17, 'Find 17'], [9, 'Find 9'], [3, 'Find 3']],
    frames(key) {
      let lo = 0, hi = vct.length - 1, looks = 0;
      const f = [{ line: [3], lo, hi, mid: null, say: `Looking for ${key}. It can be anywhere from ${lo} to ${hi}.` }];
      while (lo <= hi) {
        const mid = lo + Math.floor((hi - lo) / 2), v = vct[mid]; looks++;
        f.push({ line: [5, 7], lo, hi, mid, say: `mid = ${lo} + (${hi} - ${lo}) / 2 = ${mid}. The value there is ${v}.` });
        if (v === key) { f.push({ line: [8, 9], lo, hi, mid, hit: mid, say: `${v} is the key. Return ${mid}, after ${looks} look${looks > 1 ? 's' : ''}.` }); return f; }
        if (key < v) { hi = mid - 1; f.push({ line: [10, 11], lo, hi, mid, say: `${key} is smaller than ${v}. Drop ${v} and everything to its right.` }); }
        else { lo = mid + 1; f.push({ line: [12, 13], lo, hi, mid, say: `${key} is bigger than ${v}. Drop ${v} and everything to its left.` }); }
      }
      f.push({ line: [5, 15], lo, hi, mid: null, say: `lo has passed hi, nothing is left. Return -1, after ${looks} looks.` });
      return f;
    },
  });
}

/* 3. How fast the rest shrinks */
{
  const s = new Stage('race-fig', 280, 'After the same number of looks, linear search has barely started while binary search is done.');
  const W = 700, line = (y, name, colour) => {
    s.text(50, y, name, 'say start');
    svgEl(s.base, 'rect', { x: 50, y: y + 12, width: W, height: 34, rx: 4, class: 'shape', style: 'fill:none;stroke:var(--ink)' });
    return { bar: svgEl(s.top, 'rect', { x: 52, y: y + 14, height: 30, width: W - 4, fill: colour }), left: s.text(50, y + 68, '', 'start') };
  };
  const step = s.text(400, 34, '', 'big'), a = line(74, 'Linear, still to check', 'var(--p1)'), b = line(188, 'Binary, still to check', 'var(--p3)');
  s.choice([[16, '16'], [1000, '1 thousand'], [1e6, '1 million'], [1e9, '1 billion']], n => s.loop(async () => {
    let bin = n, lin = n, k = 0;
    const show = () => {
      step.textContent = k === 1 ? '1 look' : `${k} looks`;
      [[a, lin], [b, bin]].forEach(([r, v]) => { r.bar.setAttribute('width', (W - 4) * v / n); r.left.textContent = v ? `${num(v)} left` : 'done'; });
    };
    show(); await s.wait(1200);
    while (bin > 0) { bin = Math.floor(bin / 2); lin--; k++; show(); await s.wait(n > 1e3 ? 330 : 650); }
    await s.wait(1200);
    a.left.textContent = lin ? `${num(lin)} left, it needs ${num(n)} looks` : 'done';
    await s.wait(2500);
  }))(16);
}

/* 4. Lower bound */
{
  const vct = [2, 4, 4, 4, 7, 9], [s, draw] = halves('lower-fig', 'Lower bound finds the first element that is not less than the key.', vct);
  tracer(s, {
    draw,
    options: [[4, 'Find 4'], [5, 'Find 5, not there'], [10, 'Find 10, past the end']],
    frames(key) {
      let lo = 0, hi = vct.length;
      const add = (line, mid, say, hit) => f.push({ line, lo, hi, mid, say, hit, open: true }), f = [];
      add([3], null, `hi starts one past the end, as the answer can be ${hi}.`);
      while (lo < hi) {
        const mid = lo + Math.floor((hi - lo) / 2), v = vct[mid];
        add([5, 7], mid, `mid = ${mid}. The value there is ${v}.`);
        if (v < key) { lo = mid + 1; add([8, 9], mid, `${v} is less than ${key}. The answer is to the right.`); }
        else { hi = mid; add([10, 11], mid, `${v} is not less than ${key}. It can be the answer, but look for an earlier one.`); }
      }
      const at = vct[lo];
      add([13], null, lo === vct.length ? `lo = hi = ${lo}, past the end. Every value is less than ${key}.` : at === key ? `lo = hi = ${lo}. The first ${key} is here.` : `lo = hi = ${lo}. No ${key} here, it would go at ${lo}, before ${at}.`, lo < vct.length ? lo : undefined);
      return f;
    },
  });
}
