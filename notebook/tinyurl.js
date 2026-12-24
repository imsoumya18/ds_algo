// The moving drawings on the URL shortener page.
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const code = n => { let s = ''; for (; n; n = Math.floor(n / 62)) s = B62[n % 62] + s; return s.padStart(7, '0'); };
const num = n => n.toLocaleString('en-US');

/* 1. 301 against 302: who gets the second click */
scene(P => {
  const s = new Stage('redirect', P ? 414 : 330, 'With 301 only the first click reaches us. With 302 every click does.');
  const lane = (id, y, name) => {
    s.node(id + 'b', 1, P ? 4 : 20, y, 130, 64, 'Browser', name);
    s.node(id + 'u', 3, P ? 236 : 330, y, P ? 120 : 140, 64, 'Us', '');
    s.node(id + 'l', 5, P ? 190 : 640, y + (P ? 98 : -6), 140, 78, 'Long URL');
    s.edge(id + 'ask', P ? `M137 ${y + 32}H232` : `M152 ${y + 32}H326`, { both: true });
    s.edge(id + 'go', P ? `M69 ${y + 66}C69 ${y + 130} 100 ${y + 138} 186 ${y + 138}` : `M85 ${y + 66}C120 ${y + 122} 600 ${y + 122} 690 ${y + 76}`);
  };
  lane('a', 14, '301'); lane('b', P ? 224 : 184, '302');
  let hits;
  const show = () => ['a', 'b'].forEach(i => { s.nodes[i + 'u'].sub.textContent = hits[i] + (hits[i] === 1 ? ' hit' : ' hits'); });
  const click = async (i, n) => {
    if (i === 'b' || n === 1) {
      await s.send(i + 'ask', 'GET'); hits[i]++; show();
      s.pulse(i + 'u');
      await s.send(i + 'ask', i === 'a' ? '301' : '302', { rev: true });
    } else { s.nodes.ab.sub.textContent = '301, remembered'; await s.pulse('ab'); }
    await s.send(i + 'go', `click ${n}`, { ms: 1100 });
  };
  hits = { a: 0, b: 0 }; show();
  s.loop(async () => {
    hits = { a: 0, b: 0 }; show(); s.nodes.ab.sub.textContent = '301';
    for (let n = 1; n <= 4; n++) { await Promise.all([click('a', n), click('b', n)]); await s.wait(300); }
  });
});

/* 2. HLD: follow one request */
scene(P => {
  const s = new Stage('hld-fig', P ? 566 : 440, 'Client to load balancer to API servers. API servers talk to Redis, DynamoDB and the ID service.');
  s.edge('in1', P ? 'M180 62V100' : 'M128 215H178'); s.edge('in2', P ? 'M180 168V222' : 'M322 215H376');
  s.edge('redis', P ? 'M130 302 80 366' : 'M536 196 636 112', { both: true }); s.edge('db', P ? 'M230 302 280 366' : 'M536 236 636 326', { both: true });
  s.edge('id', P ? 'M180 302V494' : 'M457 258V346', { rare: true });
  const at = (wide, narrow) => P ? narrow : wide;
  s.node('client', 1, ...at([14, 180, 112, 70], [120, 8, 120, 52]), 'Client');
  s.node('lb', 2, ...at([182, 180, 138, 70], [105, 104, 150, 62]), 'Load balancer', '2, both active');
  svgEl(svgEl(s.base, 'g', { class: 'k3' }), 'rect', { class: 'shape', x: P ? 112 : 390, y: P ? 218 : 170, width: 152, height: 76, rx: 4 });
  s.node('api', 3, ...at([380, 180], [102, 226]), 152, P ? 72 : 76, 'API servers', 'stateless');
  s.node('id', 6, ...at([380, 350], [104, 498]), 152, P ? 62 : 70, 'ID service', 'gives out ranges');
  s.node('redis', 4, ...at([640, 40, 146, 108], [4, 370, 130, 96]), 'Redis', 'code : long URL');
  s.node('db', 5, ...at([640, 280, 146, 118], [226, 370, 130, 96]), 'DynamoDB', 'all links, TTL');
  if (P) s.text(192, 486, 'once per 1,000 writes', 'start'); else { s.text(330, 300, 'once per'); s.text(330, 320, '1,000 writes'); }
  const bubble = s.text(...at([460, 150], [180, 201]), '', 'say over');

  const arrive = async l => { await s.send('in1', l, { ms: 600 }); await s.pulse('lb', 200); await s.send('in2', l, { ms: 600 }); await s.pulse('api', 350); };
  const leave = async l => { await s.send('in2', l, { rev: true, ms: 600 }); await s.send('in1', l, { rev: true, ms: 600 }); await s.pulse('client'); };
  const say = t => { bubble.textContent = t; };
  requestFlow(s, $('#hld-steps'), {
    create: { name: 'Create a link', edges: ['in1', 'in2', 'db'], steps: [
      () => arrive('POST'),
      async () => { s.pulse('api', 1800); say('ID 1,413'); await s.wait(900); say(`ID 1,413 = ${code(1413)}`); await s.wait(1300); },
      async () => { say(''); await s.send('db', 'save'); await s.pulse('db'); await s.send('db', 'ok', { rev: true }); await leave('201'); },
    ] },
    hit: { name: 'Open, in cache', edges: ['in1', 'in2', 'redis'], steps: [
      () => arrive('GET'),
      async () => { await s.send('redis', 'look up'); say('hit, 1 ms'); await s.pulse('redis'); await s.send('redis', 'long URL', { rev: true }); say(''); await leave('301'); },
    ] },
    miss: { name: 'Open, not in cache', edges: ['in1', 'in2', 'redis', 'db'], steps: [
      () => arrive('GET'),
      async () => { await s.send('redis', 'look up'); await s.pulse('redis'); say('miss'); await s.send('redis', 'nothing', { rev: true, bad: true }); },
      async () => { say(''); await s.send('db', 'read'); await s.pulse('db'); await s.send('db', 'long URL', { rev: true }); },
      async () => { await s.send('redis', 'save'); await s.pulse('redis'); await leave('301'); },
    ] },
  }, () => say(''));
});

/* 3. Number to Base62 */
scene(P => {
  const s = new Stage('base62', P ? 146 : 220, 'Divide the ID by 62 again and again. Each remainder is one character, filled from the right.');
  const CX = s.width / 2, line = s.message(44), rem = s.text(CX, P ? 40 : 84, '', 'big');
  const x = i => P ? 33 + i * 49 : 216 + i * 61, y = P ? 80 : 128, w = P ? 44 : 52;   // middle of box i
  const boxes = [...Array(7)].map((_, i) => {
    svgEl(svgEl(s.base, 'g', { class: 'k6' }), 'rect', { class: 'shape', x: x(i) - w / 2, y, width: w, height: 60, rx: 4 });
    return svgEl(s.top, 'text', { class: 'title', x: x(i), y: y + 40, style: 'font-size:28px' });
  });
  const start = () => {
    const id = 62 ** 6 + Math.floor(Math.random() * 1.8e11);
    s.loop(async () => {
      let n = id;
      boxes.forEach(b => { b.textContent = ''; });
      rem.textContent = `ID ${num(id)}`; line.textContent = '';
      await s.wait(1300);
      for (let i = 6; i >= 0; i--) {
        const r = n % 62, q = Math.floor(n / 62);
        line.textContent = `${num(n)} ÷ 62 = ${num(q)}, remainder ${r}`;
        rem.textContent = `${r} is ${B62[r]}`;
        await s.wait(650);
        const p = s.packet(B62[r]);
        await s.tween(450, t => { const e = ease(t); p.at(CX + (x(i) - CX) * e, y - 18 + 50 * e); });
        p.remove(); boxes[i].textContent = B62[r]; n = q;
      }
      line.textContent = 'quotient is 0, done'; rem.textContent = code(id);
      await s.wait(1500);
    });
  };
  s.button('Another ID', start);
  boxes.forEach((b, i) => { b.textContent = code(125e9)[i]; }); rem.textContent = `ID ${num(125e9)}`;
  start();
});

/* 4. Token ranges */
scene(P => {
  const s = new Stage('ranges', P ? 362 : 440, 'One counter hands out ranges of 1,000 IDs. Each server counts inside its own range and asks again when it runs out.');
  const counter = s.node('counter', 6, P ? 4 : 300, 16, 200, 74, 'Counter', '');
  const standby = s.node('standby', 6, P ? 240 : 610, 22, P ? 116 : 150, 62, 'Standby', 'waiting');
  standby.cls('ghost');
  const msg = s.message(424);
  const span = from => `${num(from)}${P ? '–' : ' to '}${num(from + 999)}`;
  let next, up;
  const label = () => { counter.sub.textContent = up ? `next range: ${num(next)}` : 'down'; };
  const servers = [0, 1, 2].map(i => {
    const w = P ? 114 : 210, x = P ? 4 + i * 119 : 30 + i * 265, y = P ? 190 : 220, id = 's' + i;
    s.node(id, 3, x, y, w, 62, `Server ${i + 1}`, '');
    s.edge(id, `M${P ? 60 + i * 45 : 350 + i * 50} 92 ${x + w / 2} ${y - 4}`, { both: true });
    svgEl(svgEl(s.base, 'g', { class: 'k1' }), 'rect', { class: 'shape', x, y: y + 80, width: w, height: 24, rx: 3 });
    const bar = svgEl(s.top, 'rect', { x: x + 3, y: y + 83, width: 0, height: 18, fill: 'var(--hot)' });
    return { id, i, bar, n: s.nodes[id], range: s.text(x + w / 2, y + 128, ''), last: s.text(x + w / 2, y + (P ? 149 : 154), '', P ? 'tight' : 'say'), code: P && s.text(x + w / 2, y + 167, '', 'tight'), full: w - 6, gen: 0 };
  });
  const run = async (v, first) => {
    const g = ++v.gen, live = () => g === v.gen;
    for (;;) {
      if (first) { v.start = v.i * 1000 + 1; } else {
        v.n.sub.textContent = 'needs a range'; v.last.textContent = ''; v.range.textContent = ''; if (P) v.code.textContent = ''; v.bar.setAttribute('width', 0);
        await s.send(v.id, 'more?', { rev: true, ms: 600 }); if (!live()) return;
        while (!up) { v.n.sub.textContent = P ? 'waiting' : 'waiting for counter'; await s.wait(100); if (!live()) return; }
        v.start = next; next += 1000; label(); s.pulse('counter', 300);
        await s.send(v.id, span(v.start), { ms: 800 }); if (!live()) return;
      }
      const from = first ? [.55, .2, .02][v.i] : 0;
      first = false;
      v.n.sub.textContent = P ? 'counting' : 'counting by itself'; v.range.textContent = span(v.start);
      await s.tween(9000 * (1 - from), p => {
        if (!live()) return;
        const f = from + (1 - from) * p;
        v.used = Math.max(1, Math.round(f * 1000));
        const id = v.start + v.used - 1;
        v.last.textContent = P ? `${num(id)} =` : `${num(id)} = ${code(id)}`;
        if (P) v.code.textContent = code(id);
        v.bar.setAttribute('width', v.full * f);
      });
      if (!live()) return;
    }
  };
  const crash = async v => {
    if (s.paused) s.setPaused(false);
    const g = ++v.gen, lost = v.range.textContent ? 1000 - v.used : 0;
    v.n.cls('dead'); v.n.sub.textContent = 'crashed'; v.range.textContent = ''; v.last.textContent = `${num(lost)} IDs lost`; if (P) v.code.textContent = '';
    msg.textContent = `Server ${v.i + 1} forgot its range. ${num(lost)} IDs are never used, and nothing clashes.`;
    await s.wait(2200); if (g !== v.gen) return;
    v.n.cls('dead', false); run(v);
  };
  servers.forEach(v => s.button(`Crash server ${v.i + 1}`, () => crash(v)));
  s.button('Kill the counter', async () => {
    if (!up) return;
    if (s.paused) s.setPaused(false);
    up = false; counter.cls('dead'); label();
    msg.textContent = 'Counter is down. Servers keep going with the ranges they hold.';
    await s.wait(5000);
    up = true; counter.cls('dead', false); label();
    msg.textContent = 'Standby took over and carries on from the same number.';
  });
  next = 3001; up = true; label();
  msg.textContent = 'Watch what happens when a bar fills up.';
  servers.forEach(v => run(v, true));
  servers.forEach(v => { v.range.textContent = span(v.start); });
});

/* 5. Consistent hashing against hash % N */
scene(P => {
  const s = new Stage('ring', P ? 590 : 380, 'Adding a node moves few keys on a hash ring, but most keys with hash modulo N.');
  const CX = P ? 180 : 170, CY = P ? 162 : 190, R = P ? 112 : 118, GX = P ? 7 : 380, GAP = P ? 29 : 33, names = 'ABCDEF';
  const spots = [20, 140, 260, 80, 200, 320];                       // where each node sits on the ring, degrees
  const keys = [...Array(24)].map((_, i) => (i * 2654435761 % 2 ** 32) >>> 0);
  const at = (deg, r) => [CX + r * Math.sin(deg * Math.PI / 180), CY - r * Math.cos(deg * Math.PI / 180)];
  svgEl(s.base, 'circle', { cx: CX, cy: CY, r: R, class: 'edge' });
  const fill = i => `var(--p${i + 1})`;
  const nodeEls = spots.map((d, i) => {
    const [x, y] = at(d, R), g = svgEl(s.top, 'g', {});
    svgEl(g, 'circle', { cx: x, cy: y, r: 19, style: `fill:var(--paper2, var(--paper));stroke:${fill(i)};stroke-width:5` });
    svgEl(g, 'text', { x, y: y + 6, class: 'say' }, names[i]);
    return g;
  });
  const degs = keys.map((k, i) => (i * 15 + 7 + k % 5) % 360);
  const dots = degs.map(d => { const [cx, cy] = at(d, R + 32); return svgEl(s.top, 'circle', { cx, cy, r: 6 }); });
  const grid = (y, title) => {
    svgEl(s.top, 'text', { x: GX, y, class: 'say start' }, title);
    const cells = keys.map((_, i) => {
      const x = GX + i % 12 * GAP, cy = y + 14 + Math.floor(i / 12) * GAP;
      return { box: svgEl(s.top, 'rect', { x, y: cy, width: GAP - 5, height: GAP - 5, rx: 3, style: 'fill:none' }), t: svgEl(s.top, 'text', { x: x + (GAP - 5) / 2, y: cy + GAP / 2 + 3.5, class: 'say' }) };
    });
    return { cells, out: svgEl(s.top, 'text', { x: GX, y: y + 2 * GAP + (P ? 34 : 40), class: 'say start' }) };
  };
  const g1 = grid(P ? 350 : 50, 'Ring: go clockwise to the next node'), g2 = grid(P ? 482 : 230, 'hash % N');
  let n = 3, old = null;
  const ringOwner = d => { let best = 0, gap = 999; for (let i = 0; i < n; i++) { const x = (spots[i] - d + 360) % 360; if (x < gap) { gap = x; best = i; } } return best; };
  const draw = () => {
    const now = [degs.map(ringOwner), keys.map(k => k % n)];
    nodeEls.forEach((e, i) => { e.style.display = i < n ? '' : 'none'; });
    dots.forEach((d, i) => { d.style.fill = fill(now[0][i]); });
    const moved = [];
    [g1, g2].forEach((g, j) => {
      let c = 0;
      g.cells.forEach(({ box, t }, i) => {
        const o = now[j][i], m = old && old[j][i] !== o;
        t.textContent = names[o]; box.style.stroke = fill(o); box.style.strokeWidth = 2.5;
        if (m) { c++; moved.push([box, j ? null : dots[i], o]); }
      });
      g.out.textContent = old ? `${c} of 24 keys moved` : 'each box is one key, letter is its node';
    });
    s.tweens.clear();
    s.tween(1400, p => moved.forEach(([box, dot, o]) => {
      box.style.fill = fill(o); box.style.fillOpacity = p === 1 ? 0 : .7 * (1 - p);
      dot?.setAttribute('r', 6 + 7 * Math.sin(p * Math.PI));
    }));
    old = now;
  };
  const go = d => { n = Math.min(6, Math.max(2, n + d)); g1.cells.concat(g2.cells).forEach(c => { c.box.style.fill = 'none'; }); dots.forEach(x => x.setAttribute('r', 6)); draw(); };
  const user = d => () => { if (n + d < 2 || n + d > 6) return; go(d); if (s.paused) s.setPaused(false); };
  s.button('Add a node', user(1)); s.button('Remove a node', user(-1));
  draw();
  (async () => { await s.wait(2500); go(1); })();
});

/* 6. Cache stampede */
scene(P => {
  const s = new Stage('stampede', P ? 420 : 330, 'Without a lock every request goes to the database. With a lock one goes and the rest wait.');
  s.node('app', 3, ...(P ? [95, 140, 170, 84] : [250, 105, 150, 120]), 'API + Redis', '');
  s.node('db', 5, ...(P ? [95, 314, 170, 100] : [620, 95, 150, 140]), 'DynamoDB', '');
  s.edge('db', P ? 'M180 228V310' : 'M404 165H616', { both: true });
  const msg = s.message(306);
  const atDb = P ? [180, 296] : [600, 165], atApp = P ? [180, 242] : [418, 165];
  const N = 14, home = i => P ? [48 + i % 7 * 44, 20 + Math.floor(i / 7) * 30] : [40 + i % 2 * 34, 40 + Math.floor(i / 2) * 38];
  const { app, db } = s.nodes;
  const play = lock => s.loop(async () => {
    s.reset();
    app.sub.textContent = 'entry is there'; db.sub.textContent = 'idle'; msg.textContent = 'Everyone wants the same viral link.';
    const ps = [...Array(N)].map((_, i) => { const p = s.packet(); p.at(...home(i)); return p; });
    const move = (i, a, b, ms, delay = 0) => s.wait(delay + 1).then(() => s.tween(ms, t => { const e = ease(t); ps[i].at(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e); }));
    const all = f => Promise.all(ps.map((_, i) => f(i)));
    const wall = i => P ? [72 + i % 7 * 36, 126 - Math.floor(i / 7) * 20] : [218 - i % 2 * 24, 52 + Math.floor(i / 2) * 38];
    const dbIn = i => P ? [120 + i % 7 * 20, 300 - Math.floor(i / 7) * 18] : [602 - i % 2 * 20, 110 + Math.floor(i / 2) * 18];
    await s.wait(1100);
    app.sub.textContent = 'entry expired'; app.cls('dead');
    await s.wait(900);
    await all(i => move(i, home(i), wall(i), 600, i * 35));
    if (lock) {
      msg.textContent = 'First one takes the lock. The rest wait.'; app.sub.textContent = 'locked';
      await move(0, wall(0), atDb, 900);
      db.sub.textContent = '1 query'; await s.pulse('db', 600);
      await move(0, atDb, atApp, 800);
      app.cls('dead', false); app.sub.textContent = 'filled again'; msg.textContent = 'Entry is back. Everyone reads it from Redis.';
      await s.pulse('app', 500);
      await all(i => move(i, i ? wall(i) : atApp, home(i), 600, i * 30));
    } else {
      msg.textContent = 'Nobody finds it, so all of them go to the DB.';
      await all(i => move(i, wall(i), dbIn(i), 900, i * 45));
      db.cls('dead'); db.sub.textContent = '50,000 queries'; msg.textContent = '50,000 identical queries in one second.';
      await s.wait(2200);
    }
    await s.wait(900);
  });
  s.choice([[false, 'No lock'], [true, 'Lock per key']], play)(false);
});

/* 7. What gets past the cache */
scene(P => {
  const s = new Stage('misses', P ? 386 : 300, 'Reads arrive at Redis. Hits turn back, misses go on to DynamoDB.');
  s.node('redis', 4, ...(P ? [14, 70, 150, 104] : [330, 70, 140, 130]), 'Redis', '');
  s.node('db', 5, ...(P ? [14, 270, 150, 110] : [640, 70, 140, 130]), 'DynamoDB', '');
  s.edge('db', P ? 'M89 178V266' : 'M474 142H636');
  const [ix, iy, ox, oy] = P ? [264, 120, 264, 324] : [110, 240, 710, 240];
  const inTxt = s.text(ix, iy, '', 'big'), outTxt = s.text(ox, oy, '', 'big');
  s.text(ix, iy + 24, 'reads/s come in'); s.text(ox, oy + 24, 'reads/s reach the DB');
  let hit = 99, load = 10, debt = .6;
  const one = async () => {
    // on a phone the reads fall from the top, so along and across change places
    const mid = P ? 89 : 142, y = P ? 34 + Math.random() * 110 : 85 + Math.random() * 105, p = s.packet(), at = (a, b) => P ? p.at(b, a) : p.at(a, b);
    const [edge, out, end] = P ? [62, 180, 262] : [320, 480, 635];
    await s.tween(900, t => at(-10 + (edge + 10) * t, y));
    debt += (100 - hit) / 100;
    if (debt >= 1) {
      debt--; p.classList.add('bad');
      await s.tween(1300, t => at(out + (end - out) * t, mid + (y - mid) * .3 * (1 - t)));
      p.remove(); s.pulse('db', 250);
    } else { await s.tween(600, t => { at(edge - (P ? 50 : 200) * t, y); p.style.opacity = 1 - t; }); p.remove(); }
  };
  const show = () => {
    inTxt.textContent = num(120000 * load); outTxt.textContent = num(Math.round(120000 * load * (100 - hit) / 100));
    s.nodes.redis.sub.textContent = `${hit}% hits`;
  };
  s.choice([[1, 'Today'], [10, '10 times']], v => { load = v; show(); })(10);
  s.choice([[90, '90% hits'], [99, '99%'], [99.9, '99.9%']], v => { hit = v; show(); })(99);
  (async () => { for (;;) { await s.wait(load === 10 ? 45 : 200); one(); } })();
});
