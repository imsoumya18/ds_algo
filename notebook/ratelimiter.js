// The moving drawings on the rate limiter page.

/* 1. HLD */
scene(P => {
  const s = new Stage('hld-fig', P ? 612 : 480, 'Client to load balancer to gateway. The gateway keeps rules in memory from ZooKeeper, checks counters in Redis, and passes allowed requests to services.');
  const at = (wide, narrow) => P ? narrow : wide;
  s.edge('a1', at('M118 50H176', 'M281 64V104')); s.edge('a2', at('M314 50H396', 'M281 172V218')); s.edge('push', at('M480 90V188', 'M281 292V342'));
  s.edge('in1', at('M118 236H166', 'M60 64V104'), { both: true }); s.edge('in2', at('M284 236H376', 'M30 174V346'), { both: true });
  s.edge('redis', at('M480 284V362', 'M90 434V500'), { both: true }); s.edge('out', at('M596 236H656', 'M286 434V506'), { both: true });
  s.node('admin', 1, ...at([14, 20, 102, 60], [226, 10, 110, 52]), 'Admin'); s.node('api', 3, ...at([180, 20, 132, 60], [211, 108, 140, 60]), 'Rules API'); s.node('zk', 6, ...at([400, 14, 160, 74], [206, 222, 150, 66]), 'ZooKeeper', 'rules, 3 nodes');
  s.node('client', 1, ...at([14, 204, 102, 66], [5, 10, 110, 52]), 'Client'); s.node('lb', 2, ...at([170, 204, 112, 66], [4, 108, 120, 62]), 'LB', 'load balancer');
  svgEl(svgEl(s.base, 'g', { class: 'k3' }), 'rect', { class: 'shape', x: P ? 14 : 390, y: P ? 342 : 182, width: P ? 342 : 204, height: P ? 80 : 90, rx: 4 });
  s.node('gw', 3, ...at([380, 192, 204, 90], [4, 350, 342, 80]), 'Gateway nodes', 'rules in memory');
  s.node('svc', 5, ...at([660, 192, 128, 90], [216, 510, 140, 90]), 'Services', '');
  s.node('redis', 4, ...at([390, 366, 184, 100], [4, 504, 172, 100]), 'Redis, 10 shards', 'the counters');
  const bubble = s.text(...at([690, 330], [58, 248]), '', P ? 'tight start' : 'say'), b2 = s.text(...at([690, 354], [58, 270]), '', P ? 'tight start' : 'say'), say = (t, u = '') => { bubble.textContent = t; b2.textContent = u; };
  const arrive = async () => { await s.send('in1', 'GET', { ms: 500 }); await s.pulse('lb', 200); await s.send('in2', 'GET', { ms: 600 }); };
  const rule = async () => { say('search: 100 a min', 'key u_42 + search'); await s.pulse('gw', 1600); };
  const leave = async (t, bad) => { await s.send('in2', t, { rev: true, ms: 600, bad }); await s.send('in1', t, { rev: true, ms: 500, bad }); await s.pulse('client', 500); };
  requestFlow(s, $('#hld-steps'), {
    ok: { name: 'Under the limit', edges: ['in1', 'in2', 'redis', 'out'], steps: [
      arrive, rule,
      async () => { await s.send('redis', 'take 1'); await s.pulse('redis'); await s.send('redis', 'ok, 41 left', { rev: true }); say('41 left'); },
      async () => { await s.send('out', 'GET', { ms: 600 }); await s.pulse('svc'); await s.send('out', '200', { rev: true, ms: 600 }); await leave('200'); },
    ] },
    deny: { name: 'Over the limit', edges: ['in1', 'in2', 'redis'], steps: [
      arrive, rule,
      async () => { await s.send('redis', 'take 1'); await s.pulse('redis'); await s.send('redis', 'no, 0 left', { rev: true, bad: true }); say('0 left'); },
      async () => { await leave('429', true); },
    ] },
    rule: { name: 'Admin changes a rule', edges: ['a1', 'a2', 'push'], steps: [
      async () => { await s.send('a1', 'PUT', { ms: 700 }); await s.pulse('api'); },
      async () => { await s.send('a2', '100 to 50', { ms: 900 }); await s.pulse('zk', 700); },
      async () => { await s.send('push', 'changed', { ms: 1000 }); say('search: 50 a min', 'in every gateway'); await s.pulse('gw', 1800); },
    ] },
  }, () => say(''));
});

/* 2. Counting alone or together */
scene(P => {
  const s = new Stage('shared', P ? 480 : 340, 'Three gateways counting alone allow 15 requests on a limit of 5. With shared counters only 5 pass.');
  const user = s.node('user', 1, ...(P ? [120, 4, 120, 54] : [14, 120, 100, 64]), 'One user'), red = s.node('redis', 4, ...(P ? [100, 320, 160, 100] : [610, 96, 170, 114]), 'Redis', '');
  const gws = [0, 1, 2].map(i => { s.edge('g' + i, P ? `M${150 + i * 30} 60 ${61 + i * 119} 156` : `M118 152 296 ${46 + i * 106}`); s.edge('r' + i, P ? `M${61 + i * 119} 232 ${140 + i * 40} 316` : `M484 ${46 + i * 106} 606 152`, { both: true }); return s.node('g' + i, 3, ...(P ? [4 + i * 119, 160, 114] : [300, 12 + i * 106, 180]), 68, `Gateway ${i + 1}`, ''); });
  const out = s.text(P ? 180 : 690, P ? 446 : 268, '', 'big'), msg = s.text(P ? 180 : 690, P ? 470 : 292, '');
  s.choice([['alone', 'Each counts alone'], ['shared', 'Shared in Redis']], v => {
    const alone = v === 'alone';
    red.g.style.opacity = red.t.style.opacity = alone ? .15 : 1;
    [0, 1, 2].forEach(i => { s.edges['r' + i].style.opacity = alone ? 0 : 1; });
    s.loop(async () => {
      s.reset();
      const n = [0, 0, 0]; let total = 0, ok = 0;
      const show = () => { gws.forEach((g, i) => { g.sub.textContent = alone ? `${n[i]} of 5` : 'asks Redis'; }); red.sub.textContent = alone ? '' : `${total} of 5`; out.textContent = `${ok} got in`; out.style.fill = ok > 5 ? 'var(--accent)' : ''; };
      msg.textContent = 'limit is 5'; show();
      const one = async i => {
        const g = i % 3;
        await s.send('g' + g, '', { ms: 700 });
        let pass;
        if (alone) { pass = n[g] < 5; if (pass) n[g]++; } else { await s.send('r' + g, '', { ms: 450 }); pass = total < 5; if (pass) total++; }
        if (pass) ok++;
        show();
        if (!alone) await s.send('r' + g, '', { rev: true, ms: 450, bad: !pass });
        if (!pass) await s.send('g' + g, '429', { rev: true, ms: 700, bad: true }); else await s.pulse('g' + g, 200);
      };
      const all = [];
      for (let i = 0; i < 15; i++) { all.push(one(i)); await s.wait(420); }
      await Promise.all(all); await s.wait(1200);
    });
  })('alone');
});

/* 3. Token bucket to play with */
scene(P => {
  const CAP = 10, RATE = 1, MID = P ? 180 : 400;
  const s = new Stage('bucket', P ? 318 : 360, 'A bucket with 10 tokens refilled at one per second. Each request takes one token.');
  svgEl(svgEl(s.base, 'g', { class: 'k6' }), 'path', { class: 'shape', d: P ? 'M80 70 102 250H258L280 70' : 'M300 70 322 250H478L500 70', style: 'fill:none' });
  const coins = [...Array(CAP)].map((_, i) => svgEl(s.top, 'circle', { cx: MID - 56 + i % 4 * 37 + (i > 7 ? 37 : 0), cy: 230 - Math.floor(i / 4) * 36, r: 14, style: 'fill:var(--c6);stroke:var(--ink);stroke-width:2' }));
  const drip = svgEl(s.top, 'circle', { cx: MID, r: 14, style: 'fill:var(--c6);stroke:var(--ink);stroke-width:2' });
  s.text(MID, 30, '1 token a second, 10 at most');
  s.text(P ? 38 : 95, 262, 'requests'); s.text(P ? 322 : 705, 262, 'service');
  const now = s.text(MID, 286, '', 'say'), score = s.text(MID, P ? 310 : 346, '', 'say'), stored = P ? s.caption() : s.text(400, 320, '');
  const [far, rim] = P ? [170, 114] : [360, 110];          // how far from the middle a request starts, and stops
  let clock = 0, tokens = CAP, last = 0, ok = 0, no = 0;
  const level = () => Math.min(CAP, tokens + (clock - last) * RATE);
  const draw = () => {
    const l = level(), f = l % 1;
    coins.forEach((c, i) => { c.style.opacity = i < Math.floor(l + 1e-6) ? 1 : .1; });
    drip.setAttribute('cy', 50 + 70 * f); drip.style.opacity = l >= CAP ? 0 : 1 - f * .6;
    now.textContent = `${l.toFixed(1)} tokens right now`;
    stored.textContent = `Redis holds: tokens ${tokens.toFixed(1)}, time ${last.toFixed(1)} s. Changes only when a request comes.`;
    score.textContent = `${ok} allowed, ${no} got 429`;
  };
  const request = async (dy = 0) => {
    const p = s.packet('');
    await glide(s, p, [MID - far, 160 + dy], [MID - rim, 160 + dy], 700);
    const l = level(), pass = l >= 1;                          // refill, check, write back
    tokens = pass ? l - 1 : l; last = clock;
    if (pass) { ok++; await glide(s, p, [MID + rim, 160 + dy], [MID + far, 160 + dy], 700); }
    else { no++; p.remove(); const q = s.packet('429', true); await glide(s, q, [P ? 60 : 270, 160 + dy], [P ? 28 : 40, 215 + dy], 900); q.remove(); return; }
    p.remove();
  };
  const burst = n => () => { if (s.paused) s.setPaused(false); for (let i = 0; i < n; i++) s.wait(1 + i * 90).then(() => request((i % 5 - 2) * 16)); };
  s.button('Send 1', burst(1)); s.button('Send 5 together', burst(5)); s.button('Send 15 together', burst(15));
  draw();
  // a quiet client that now and then sends a burst
  (async () => { let t = 0, n = 0; for (;;) { await s.wait(50); clock += .05; t += .05; if (t > 2.5) { t = 0; if (++n % 4 === 2) burst(13)(); else request(); } draw(); } })();
});

/* 4. The edge of a fixed window */
scene(P => {
  const s = new Stage('window', P ? 250 : 330, 'A burst at the end of one minute and another at the start of the next both fit a fixed window, which is 200 in 60 seconds.');
  const U = P ? 2.65 : 6, x = t => (P ? 21 : 40) + t * U, y0 = 170, dot = P ? 1.3 : 3;
  svgEl(s.base, 'path', { d: `M${x(0)} ${y0}H${x(120)}`, class: 'edge' });
  [0, 60, 120].forEach(t => { svgEl(s.base, 'path', { d: `M${x(t)} 60V${y0 + 8}`, class: 'edge rare' }); s.text(x(t), y0 + 28, ['0 s', '60 s', '120 s'][t / 60]); });
  const heads = [s.text(x(30), 48, '', 'say'), s.text(x(90), 48, '', 'say')];
  const frame = svgEl(s.top, 'rect', { y: 74, height: 108, width: 60 * U, rx: 6, style: 'fill:var(--hot);fill-opacity:.1;stroke:var(--hot);stroke-width:3' });
  const out = s.text(s.width / 2, P ? 234 : 250, '', 'big'), msg = s.message(290);
  const times = [...Array(10)].map((_, i) => 50 + i).concat([...Array(10)].map((_, i) => 60 + i));
  s.choice([['fixed', 'Fixed window'], ['slide', 'Sliding window counter']], v => s.loop(async () => {
    s.reset(); frame.style.display = 'none'; out.textContent = '';
    const c = [0, 0], good = [], names = () => heads.forEach((h, i) => { h.textContent = v === 'fixed' ? `${P ? 'min' : 'minute'} ${i + 1}: ${c[i]} of 100` : `minute ${i + 1}: ${c[i]}`; });
    names(); msg.textContent = '10 dots come late in minute 1.';
    for (const [i, t] of times.entries()) {
      if (i === 10) msg.textContent = v === 'fixed' ? 'New minute, counter is back to 0.' : 'Minute 1 still counts, by how much of it is in the last 60 s.';
      const w = t < 60 ? 0 : 1, seen = v === 'fixed' || !w ? c[w] : c[0] * (1 - (t - 60) / 60) + c[1], pass = seen + 10 <= 100 + 1e-9;
      if (pass) { c[w] += 10; good.push(t); }
      const p = s.packet('', !pass); if (!pass) p.style.opacity = .3; else $('circle', p).style.fill = 'var(--p3)';
      await glide(s, p, [x(t) + dot, 80], [x(t) + dot, y0 - 9 - (P ? i % 5 * 14 : i % 2 * 15)], 220); names();
    }
    await s.wait(900);
    frame.style.display = ''; msg.textContent = 'Now slide any 60 seconds over it.';
    let most = 0;
    await s.tween(3000, p => { const a = 40 * ease(p), n = good.filter(t => t >= a && t < a + 60).length * 10; most = Math.max(most, n); frame.setAttribute('x', x(a)); out.textContent = `${n} in 60 seconds`; out.style.fill = n > 120 ? 'var(--accent)' : ''; });
    msg.textContent = v === 'fixed' ? `${most} went through on a limit of 100.` : `At most ${most}. Close to the limit, with only 2 counters.`;
    await s.wait(1800);
  }))('fixed');
});

/* 5. One token, two gateways */
scene(P => {
  const s = new Stage('race', P ? 344 : 330, 'With GET then SET both gateways use the last token. With one Lua script only one does.');
  s.edge('a', P ? 'M82 80 122 206' : 'M194 70 556 128', { both: true }); s.edge('b', P ? 'M278 80 238 206' : 'M194 232 556 176', { both: true });
  const a = s.node('a', 3, ...(P ? [4, 4, 160, 72] : [20, 32, 170, 74]), 'Gateway A', ''), b = s.node('b', 3, ...(P ? [196, 4, 160, 72] : [20, 196, 170, 74]), 'Gateway B', '');
  const r = s.node('redis', 4, ...(P ? [70, 210, 220, 128] : [560, 76, 200, 150]), 'Redis', ''), msg = s.message(312);
  s.choice([['get', 'GET, then SET'], ['lua', 'One Lua script']], v => s.loop(async () => {
    s.reset(); r.sub.textContent = 'tokens = 1'; a.sub.textContent = b.sub.textContent = 'same user'; msg.textContent = 'One token left, two requests.';
    await s.wait(1200);
    if (v === 'get') {
      await Promise.all([s.send('a', 'GET', { ms: 900 }), s.send('b', 'GET', { ms: 900 })]);
      await Promise.all([s.send('a', '1', { rev: true, ms: 900 }), s.send('b', '1', { rev: true, ms: 900 })]);
      msg.textContent = 'Both see 1, so both say yes.'; a.sub.textContent = b.sub.textContent = 'allowed';
      await Promise.all([s.send('a', 'SET 0', { ms: 900 }), s.send('b', 'SET 0', { ms: 1200 })]);
      r.sub.textContent = 'tokens = 0'; b.cls('dead'); msg.textContent = 'Two requests went in on one token.';
    } else {
      await Promise.all([s.send('a', 'script', { ms: 900 }), s.send('b', 'script', { ms: 1100 })]);
      r.sub.textContent = "running A's"; msg.textContent = 'Redis runs one script at a time. B waits.'; await s.pulse('redis', 900);
      r.sub.textContent = 'tokens = 0'; await s.send('a', 'yes', { rev: true, ms: 800 }); a.sub.textContent = 'allowed';
      r.sub.textContent = "running B's"; await s.pulse('redis', 900);
      r.sub.textContent = 'tokens = 0'; await s.send('b', 'no', { rev: true, ms: 800, bad: true }); b.sub.textContent = 'sends 429'; msg.textContent = 'One token, one request.';
    }
    await s.wait(2200);
  }))('get');
});

/* 6. Circuit breaker */
scene(P => {
  const s = new Stage('breaker', P ? 404 : 340, 'Redis gets slow, calls time out, the breaker opens and the gateway uses its local limit until a test call works.');
  s.edge('r', P ? 'M110 194V292' : 'M324 116H556', { both: true });
  const gw = s.node('gw', 3, ...(P ? [60, 114, 240, 76] : [130, 74, 190, 84]), 'Gateway', ''), r = s.node('redis', 4, ...(P ? [4, 296, 160, 104] : [560, 60, 180, 112]), 'Redis', '');
  const loc = s.node('local', 2, ...(P ? [200, 312, 156, 64] : [130, 206, 190, 60]), 'Local limit', ''); s.edge('l', P ? 'M250 194 274 308' : 'M225 162V202');
  const state = s.text(P ? 180 : 440, P ? 36 : 60, '', 'big'), msg = s.message(320);
  const req = async y => { const p = s.packet(); await glide(s, p, ...(P ? [[180, 56], [180, 106]] : [[10, 116], [122, 116]]), 350); p.remove(); };
  s.loop(async () => {
    s.reset(); state.style.fill = ''; loc.cls('ghost'); loc.sub.textContent = 'not in use';
    state.textContent = 'breaker closed'; r.sub.textContent = '1 ms'; gw.sub.textContent = 'asks Redis'; msg.textContent = 'All fine. Every check goes to Redis.';
    for (let i = 0; i < 3; i++) { await req(); await s.send('r', 'check', { ms: 400 }); await s.send('r', 'ok', { rev: true, ms: 400 }); }
    r.cls('dead'); r.sub.textContent = '50 ms';
    loc.cls('ghost', false); loc.sub.textContent = 'limit ÷ nodes';
    for (let i = 1; i <= 3; i++) {
      await req(); msg.textContent = 'Redis is slow. Wait 5 ms, give up, use the local limit.';
      s.send('r', 'check', { ms: 2600, bad: true });
      await s.wait(700); gw.sub.textContent = `timeout ${i} of 3`; await s.send('l', '', { ms: 300 }); await s.pulse('local', 250);
    }
    state.textContent = 'breaker open'; state.style.fill = 'var(--accent)'; gw.sub.textContent = 'skips Redis'; msg.textContent = 'Too many timeouts. Stop calling Redis, and send an alert.';
    await s.wait(500);
    for (let i = 0; i < 6; i++) { await req(); await s.send('l', '', { ms: 250 }); }
    r.cls('dead', false); r.sub.textContent = '1 ms';
    state.textContent = 'half-open'; state.style.fill = ''; gw.sub.textContent = 'one test call'; msg.textContent = 'After some seconds, try one call.';
    await s.wait(600); await s.send('r', 'test', { ms: 900 }); await s.send('r', 'ok', { rev: true, ms: 700 });
    state.textContent = 'breaker closed'; gw.sub.textContent = 'asks Redis'; loc.cls('ghost'); loc.sub.textContent = 'not in use'; msg.textContent = 'It worked. Back to normal.';
  }, 1800);
});

/* 7. Leasing tokens */
scene(P => {
  const s = new Stage('lease', P ? 412 : 290, 'Asking Redis for each request needs 30 calls. Leasing 10 tokens at a time needs 3.');
  s.edge('r', P ? 'M180 142V232' : 'M344 110H546', { both: true });
  const gw = s.node('gw', 3, ...(P ? [90, 62, 180, 76] : [160, 66, 180, 88]), 'Gateway', ''); s.node('redis', 4, ...(P ? [90, 236, 180, 104] : [550, 52, 180, 116]), 'Redis', 'the bucket');
  const [x1, x2, y] = P ? [90, 270, 380] : [250, 640, 222];
  const n1 = s.text(x1, y, '', 'big'), n2 = s.text(x2, y, '', 'big'); s.text(x1, y + 26, 'requests let in'); s.text(x2, y + 26, 'calls to Redis');
  s.choice([[1, 'One token per call'], [10, 'Lease 10']], k => s.loop(async () => {
    let done = 0, calls = 0, have = 0;
    const show = () => { n1.textContent = done; n2.textContent = calls; gw.sub.textContent = k === 1 ? 'asks every time' : `${have} tokens in hand`; };
    show();
    for (let i = 0; i < 30; i++) {
      const p = s.packet(); await glide(s, p, ...(P ? [[180, 8], [180, 54]] : [[10, 110], [152, 110]]), 160); p.remove();
      if (!have) { calls++; show(); await s.send('r', `give ${k}`, { ms: 260 }); await s.send('r', `${k}`, { rev: true, ms: 260 }); have = k; }
      have--; done++; show();
    }
    await s.wait(1200);
  }))(1);
});
