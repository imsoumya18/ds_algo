// The moving drawings on the Pastebin page.
const num = n => Math.round(n).toLocaleString('en-US');

/* 1. HLD */
{
  const s = new Stage('hld-fig', 560, 'Creators go to the load balancer, readers go through the CDN. Create and read services use the ID pool, S3, DynamoDB and Redis.');
  s.edge('post', 'M126 92H255V213'); s.edge('get', 'M69 392V318', { both: true }); s.edge('in', 'M128 268H180', { both: true });
  s.edge('lbc', 'M328 240H358V126H396'); s.edge('lbr', 'M328 272H358V346H396', { both: true });
  s.edge('ids', 'M470 88V48H636', { rare: true, both: true });
  s.edge('cdb', 'M544 122 636 182', { both: true }); s.edge('cs3', 'M544 146C604 190 584 400 636 424');
  s.edge('rdb', 'M544 332 636 232', { both: true }); s.edge('rs3', 'M544 362 636 456', { both: true }); s.edge('rc', 'M470 384V452', { both: true });
  s.node('creator', 1, 14, 62, 110, 60, 'Creator'); s.node('reader', 1, 14, 396, 110, 60, 'Reader');
  s.node('cdn', 2, 14, 230, 112, 84, 'CDN', 'near the user');
  s.node('lb', 2, 184, 217, 140, 78, 'Load balancer', 'and 429');
  s.node('create', 3, 400, 92, 140, 72, 'Create service', 'stateless'); s.node('read', 3, 400, 310, 140, 72, 'Read service', 'stateless');
  s.node('pool', 6, 640, 14, 146, 68, 'ID pool', 'ready-made IDs');
  s.node('db', 5, 640, 146, 146, 112, 'DynamoDB', 'metadata'); s.node('s3', 5, 640, 384, 146, 112, 'S3', 'the text');
  s.node('redis', 4, 400, 456, 140, 94, 'Redis', 'small pastes');
  const bubble = s.text(462, 240, '', 'say'), say = t => { bubble.textContent = t; };
  const fromCdn = async () => { await s.send('get', 'GET', { ms: 600 }); await s.pulse('cdn', 300); say('CDN: not here'); await s.send('in', 'GET', { ms: 450 }); await s.send('lbr', 'GET', { ms: 700 }); say(''); await s.pulse('read', 300); };
  const back = async () => { await s.send('lbr', '200', { rev: true, ms: 700 }); await s.send('in', '200', { rev: true, ms: 450 }); await s.pulse('cdn', 400); await s.send('get', '200', { rev: true, ms: 600 }); await s.pulse('reader', 400); };
  requestFlow(s, $('#hld-steps'), {
    create: { name: 'Create', edges: ['post', 'lbc', 'cs3', 'cdb'], steps: [
      async () => { await s.send('post', 'POST'); await s.pulse('lb', 250); await s.send('lbc', 'POST', { ms: 600 }); },
      async () => { say('ID aB3xK9'); await s.pulse('create', 1300); },
      async () => { await s.send('cs3', 'text', { ms: 1100 }); await s.pulse('s3'); },
      async () => { await s.send('cdb', 'if free'); await s.pulse('db'); await s.send('cdb', 'ok', { rev: true, ms: 600 }); say(''); await s.send('lbc', '201', { rev: true, ms: 600 }); await s.send('post', '201', { rev: true }); await s.pulse('creator'); },
    ] },
    cdn: { name: 'Read, in CDN', edges: ['get'], steps: [
      async () => { await s.send('get', 'GET'); },
      async () => { await s.pulse('cdn', 700); await s.send('get', '200', { rev: true }); await s.pulse('reader', 900); },
    ] },
    redis: { name: 'Read, in Redis', edges: ['get', 'in', 'lbr', 'rc'], steps: [
      fromCdn,
      async () => { await s.send('rc', 'look up', { ms: 600 }); await s.pulse('redis'); await s.send('rc', 'paste', { rev: true, ms: 600 }); say('not expired'); await s.pulse('read', 700); say(''); },
      back,
    ] },
    miss: { name: 'Read, not cached', edges: ['get', 'in', 'lbr', 'rc', 'rdb', 'rs3'], steps: [
      fromCdn,
      async () => { await s.send('rc', 'look up', { ms: 600 }); await s.pulse('redis', 300); await s.send('rc', 'nothing', { rev: true, bad: true, ms: 600 }); },
      async () => { await s.send('rdb', 'read'); await s.pulse('db'); await s.send('rdb', 's3_key', { rev: true }); say('not expired'); },
      async () => { await s.send('rs3', 'read'); await s.pulse('s3'); await s.send('rs3', 'text', { rev: true }); say(''); },
      async () => { await s.send('rc', 'save', { ms: 600 }); await back(); },
    ] },
  }, () => say(''));
}

/* 2. Crash between the two saves */
{
  const s = new Stage('order', 350, 'If the text is saved first, a crash leaves only an orphan file. If metadata is saved first, readers find a broken paste.');
  s.edge('ws', 'M184 140 316 78'); s.edge('wd', 'M184 170 316 232');
  s.edge('rs', 'M636 140 484 78', { both: true }); s.edge('rd', 'M636 170 484 232', { both: true });
  const c = s.node('create', 3, 20, 118, 160, 74, 'Create service', ''), r = s.node('read', 3, 640, 118, 146, 74, 'Read service', '');
  const s3 = s.node('s3', 5, 320, 20, 160, 100, 'S3', ''), db = s.node('db', 5, 320, 190, 160, 100, 'DynamoDB', '');
  const msg = s.text(400, 330, '', 'say');
  s.choice([['text', 'Text first'], ['meta', 'Metadata first']], v => s.loop(async () => {
    s.reset();
    c.sub.textContent = 'saving'; r.sub.textContent = ''; s3.sub.textContent = db.sub.textContent = 'empty'; msg.textContent = '';
    const text = v === 'text';
    await s.send(text ? 'ws' : 'wd', text ? 'text' : 'metadata', { ms: 1000 });
    (text ? s3 : db).sub.textContent = text ? 'text' : 'metadata'; await s.pulse(text ? 's3' : 'db', 400);
    c.cls('dead'); c.sub.textContent = 'crashed'; msg.textContent = 'Crash before the second save.';
    await s.wait(1200);
    r.sub.textContent = 'GET aB3xK9';
    await s.send('rd', 'read'); await s.pulse('db', 300);
    if (text) {
      await s.send('rd', 'nothing', { rev: true }); r.sub.textContent = 'gives 404';
      msg.textContent = 'Clean 404. The file nobody points to is deleted at night.';
    } else {
      await s.send('rd', 'found it', { rev: true });
      await s.send('rs', 'read'); await s.send('rs', 'nothing', { rev: true, bad: true });
      r.cls('dead'); r.sub.textContent = 'broken paste';
      msg.textContent = 'The paste exists, but its text does not. The reader sees an error.';
    }
    await s.wait(2400);
  }))('text');
}

/* 3. ID pool */
{
  const s = new Stage('pool', 400, 'A refill job fills the pool. Create servers take 100 IDs at a time.');
  s.edge('fill', 'M184 62H296');
  const job = s.node('job', 2, 20, 28, 160, 70, 'Refill job', ''), pool = s.node('pool', 6, 300, 20, 210, 84, 'ID pool', '');
  const max = 1.6e6;
  svgEl(svgEl(s.base, 'g', { class: 'k1' }), 'rect', { class: 'shape', x: 540, y: 34, width: 236, height: 26, rx: 3 });
  const bar = svgEl(s.top, 'rect', { x: 543, y: 37, height: 20, width: 0, fill: 'var(--p3)' }), mx = 543 + 230 * 1e6 / max;
  svgEl(s.top, 'path', { d: `M${mx} 28V68`, stroke: 'var(--accent)', 'stroke-width': 3 });
  s.text(mx, 88, 'refill below 1 million');
  const msg = s.text(400, 382, '', 'say');
  const servers = [0, 1, 2].map(i => {
    const x = 30 + i * 265;
    s.edge('t' + i, `M${355 + i * 50} 106 ${x + 105} 212`);
    const n = s.node('s' + i, 3, x, 216, 210, 62, `Create server ${i + 1}`, '');
    svgEl(svgEl(s.base, 'g', { class: 'k1' }), 'rect', { class: 'shape', x, y: 296, width: 210, height: 24, rx: 3 });
    return { i, n, bar: svgEl(s.top, 'rect', { x: x + 3, y: 299, width: 0, height: 18, fill: 'var(--hot)' }), txt: s.text(x + 105, 344, '') };
  });
  let level = 1.32e6, on = true, busy = false;
  const show = () => { pool.sub.textContent = `${num(level)} ready`; bar.setAttribute('width', 230 * Math.min(1, level / max)); bar.setAttribute('fill', level < 1e6 ? 'var(--accent)' : 'var(--p3)'); };
  const btn = s.button('Stop the refill job', () => {
    on = !on; btn.textContent = on ? 'Stop the refill job' : 'Start the refill job'; job.cls('dead', !on); job.sub.textContent = on ? 'watching' : 'stopped';
    msg.textContent = on ? 'Job is back.' : 'Nobody is refilling. This is why we alert below 1 million.';
    if (s.paused) s.setPaused(false);
  });
  const serve = async v => {
    let from = v.i * 30;
    for (;;) {
      await s.tween(5200 * (1 - from / 100), p => { const left = Math.ceil((100 - from) * (1 - p)); v.txt.textContent = `${left} IDs in hand`; v.bar.setAttribute('width', 2.04 * left); });
      from = 0;
      while (level < 100) { v.n.sub.textContent = 'out of IDs'; v.n.cls('dead'); await s.wait(200); }
      v.n.cls('dead', false); v.n.sub.textContent = 'taking 100';
      await s.send('t' + v.i, '100 IDs', { ms: 700 }); v.n.sub.textContent = 'using its own batch';
    }
  };
  const drain = async () => { for (;;) { await s.wait(100); level = Math.max(0, level - 9000); show(); if (on && !busy && level < 1e6) refill(); } };
  const refill = async () => {
    busy = true; job.sub.textContent = 'making IDs';
    if (level > 9e5) msg.textContent = 'Below 1 million, so the job adds more.';
    await s.pulse('job', 500); await s.send('fill', '500,000', { ms: 900 }); level += 5e5; show(); await s.pulse('pool', 300);
    job.sub.textContent = on ? 'watching' : 'stopped'; busy = false;
  };
  job.sub.textContent = 'watching'; msg.textContent = 'The pool drains much faster here than in real life.'; show();
  servers.forEach(v => { v.n.sub.textContent = 'using its own batch'; serve(v); }); drain();
}

/* 4. Two writers, one ID */
{
  const s = new Stage('race', 330, 'Checking and then saving lets two writers use the same ID. A conditional put lets only one.');
  s.edge('a', 'M194 70 536 128', { both: true }); s.edge('b', 'M194 232 536 176', { both: true });
  const a = s.node('a', 3, 20, 32, 170, 74, 'Server A', ''), b = s.node('b', 3, 20, 196, 170, 74, 'Server B', '');
  const db = s.node('db', 5, 540, 70, 230, 166, 'DynamoDB', '');
  const row2 = s.text(655, 212, '', 'sub'), msg = s.text(400, 312, '', 'say');
  s.choice([['check', 'Check, then save'], ['cond', 'Conditional put']], v => s.loop(async () => {
    s.reset(); db.sub.textContent = 'aB3xK9: free'; row2.textContent = ''; a.sub.textContent = b.sub.textContent = 'wants aB3xK9'; msg.textContent = 'By bad luck, both hold the same ID.';
    await s.wait(1400);
    if (v === 'check') {
      msg.textContent = 'Both ask if it is free.';
      await Promise.all([s.send('a', 'free?', { ms: 1000 }), s.send('b', 'free?', { ms: 1000 })]);
      await Promise.all([s.send('a', 'yes', { rev: true, ms: 1000 }), s.send('b', 'yes', { rev: true, ms: 1000 })]);
      msg.textContent = 'Both heard yes, so both save.';
      await s.send('a', 'save', { ms: 900 }); db.sub.textContent = "aB3xK9: A's paste"; await s.pulse('db', 600);
      await s.send('b', 'save', { ms: 900, bad: true }); db.sub.textContent = "aB3xK9: B's paste"; db.cls('dead');
      msg.textContent = "A's paste is gone, and nobody got an error.";
    } else {
      msg.textContent = 'Both say: save this only if the ID is free.';
      await Promise.all([s.send('a', 'save if free', { ms: 1000 }), s.send('b', 'save if free', { ms: 1300 })]);
      db.sub.textContent = "aB3xK9: A's paste"; await s.pulse('db', 300);
      await Promise.all([s.send('a', 'ok', { rev: true, ms: 1000 }), s.send('b', 'taken', { rev: true, ms: 1000, bad: true })]);
      a.sub.textContent = 'done'; b.sub.textContent = 'next ID, x7Qm2P'; msg.textContent = 'B takes the next ID and tries again.';
      await s.wait(900); await s.send('b', 'save if free', { ms: 1000 }); row2.textContent = "x7Qm2P: B's paste"; await s.pulse('db', 300);
      await s.send('b', 'ok', { rev: true, ms: 900 }); b.sub.textContent = 'done'; msg.textContent = 'Two pastes, two IDs.';
    }
    await s.wait(2200);
  }))('check');
}

/* 5. Expiry timeline of a 1-hour paste */
{
  const s = new Stage('expiry', 370, 'A one hour paste. Caches must drop it at one hour. DynamoDB and S3 delete it days later.');
  const X = [150, 390, 550, 630, 690, 780];                    // 0, 1 h, 1 h 40, 2 h, days: row gone, S3 file gone
  const H = 240, fillAt = 150 + H * 40 / 60;
  const tick = (x, t) => { svgEl(s.base, 'path', { d: `M${x} 84V312`, class: 'edge rare' }); s.text(x, 74, t); };
  tick(X[0], 'made'); tick(fillAt, 'first read'); tick(X[1], '1 hour'); s.text(X[3] + 45, 74, 'days later');
  const rows = [['CDN', 1], ['Redis', 4], ['DynamoDB', 5], ['S3', 3]].map(([name, k], i) => {
    const y = 96 + i * 54;
    const l = s.text(134, y + 25, name, 'say'); l.style.textAnchor = 'end';
    return svgEl(s.base, 'rect', { y, height: 38, rx: 4, class: 'shape', style: `fill:var(--c${k === 1 ? 2 : k});stroke:var(--ink)` });
  });
  const head = svgEl(s.top, 'path', { stroke: 'var(--hot)', 'stroke-width': 3 }), out = s.text(400, 38, '', 'big'), msg = s.text(400, 350, '', 'say');
  s.choice([['left', 'TTL = time left'], ['full', 'TTL = full 1 hour']], v => {
    const cacheEnd = v === 'left' ? X[1] : X[2], span = [[fillAt, cacheEnd], [fillAt, cacheEnd], [X[0], X[4]], [X[0], X[5]]];
    const at = x => {
      head.setAttribute('d', `M${x} 84V316`);
      rows.forEach((r, i) => { const [a, b] = span[i], w = Math.min(x, b) - a; r.setAttribute('x', a); r.setAttribute('width', Math.max(0, w)); r.style.display = w > 0 ? '' : 'none'; r.style.opacity = x > b ? .3 : 1; });
      const stale = x > X[1] && x <= cacheEnd;
      out.textContent = x <= X[1] ? 'GET gives 200' : stale ? 'GET gives 200, wrong!' : x <= X[4] ? 'GET gives 410' : 'GET gives 404';
      out.style.fill = stale ? 'var(--accent)' : '';
      msg.textContent = x < fillAt ? 'Nobody has read it yet, so no cache has it. First read is at 40 minutes.' : x <= X[1] ? (v === 'left' ? 'Caches keep it for the 20 minutes left.' : 'Caches keep it for one more hour.')
        : stale ? 'Expired, but the CDN still serves its copy.' : x <= X[4] ? 'Data is still there. The expiry check hides it.' : 'Row is gone, then the file.';
    };
    s.loop(async () => { await s.tween(10000, p => at(X[0] + (X[5] + 10 - X[0]) * p)); }, 1800);
    at(X[1] - 20);
  })('left');
}

/* 6. How many reads get through */
{
  const s = new Stage('funnel', 300, 'Reads pass the CDN, then the read service with Redis, then DynamoDB. Each stops most of them.');
  const xs = [150, 400, 650];
  s.edge('e1', 'M268 130H390'); s.edge('e2', 'M538 130H646');
  s.node('cdn', 2, 150, 80, 114, 100, 'CDN', ''); s.node('svc', 3, 394, 80, 140, 100, 'Read service', 'Redis 95%'); s.node('db', 5, 650, 70, 126, 116, 'DynamoDB', '');
  const big = [207, 463, 713].map(x => s.text(x, 232, '', 'big')); ['reads/s come in', 'pass the CDN', 'reach the DB'].forEach((t, i) => s.text([207, 463, 713][i], 258, t));
  let load = 10, hit = 80, d1 = 0, d2 = .5;
  const one = async () => {
    const y = 92 + Math.random() * 76, p = s.packet();
    const bounce = async x => { await s.tween(500, t => { p.at(x - 110 * t, y); p.style.opacity = 1 - t; }); p.remove(); };
    await s.tween(500, t => p.at(-10 + 150 * t, y));
    d1 += (100 - hit) / 100; if (d1 < 1) return bounce(140); d1--;
    await s.tween(500, t => p.at(272 + 118 * t, y));
    d2 += .05; if (d2 < 1) return bounce(390); d2--;
    p.classList.add('bad'); await s.tween(700, t => p.at(536 + 106 * t, y)); p.remove(); s.pulse('db', 250);
  };
  const show = () => { const r = 3000 * load, a = r * (100 - hit) / 100; big[0].textContent = num(r); big[1].textContent = num(a); big[2].textContent = num(a * .05); s.nodes.cdn.sub.textContent = `${hit}% hits`; };
  s.choice([[1, 'Today'], [10, '10 times']], v => { load = v; show(); })(10);
  s.choice([[80, 'CDN 80%'], [95, 'CDN 95%']], v => { hit = v; show(); })(80);
  (async () => { for (;;) { await s.wait(load === 10 ? 45 : 200); one(); } })();
}
