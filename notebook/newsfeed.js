// The moving drawings on the news feed page.

/* 1. HLD */
{
  const s = new Stage('hld-fig', 500, 'Client and gateway in front of a post service and a feed service. Posts go to DynamoDB and Kafka, fan-out workers push post IDs into Redis feeds, the feed service reads Redis and DynamoDB, and photos go to S3 and a CDN.');
  s.edge('in1', 'M118 237H146', { both: true }); s.edge('toPost', 'M272 222H296V63H316', { both: true }); s.edge('toFeed', 'M272 245H316', { both: true });
  s.edge('pk', 'M472 63H506'); s.edge('kf', 'M622 63H646'); s.edge('fanR', 'M718 106V240H684');
  s.edge('fr', 'M472 240H506', { both: true }); s.edge('pd', 'M472 88H492V356'); s.edge('fd', 'M395 274V356', { both: true });
  s.edge('up', 'M64 274V482H660V464');
  s.node('client', 1, 14, 204, 100, 66, 'Client'); s.node('gw', 2, 150, 204, 120, 66, 'Gateway', 'API gateway');
  s.node('post', 3, 320, 30, 150, 66, 'Post service', ''); s.node('kafka', 6, 510, 30, 110, 66, 'Kafka', 'new posts');
  s.node('fan', 3, 650, 24, 136, 78, 'Fan-out', 'workers');
  s.node('feed', 3, 320, 204, 150, 66, 'Feed service', ''); s.node('redis', 4, 510, 190, 170, 100, 'Redis', 'feed lists');
  s.node('ddb', 5, 320, 360, 180, 100, 'DynamoDB', 'posts, follows'); s.node('s3', 5, 580, 360, 160, 100, 'S3 + CDN', 'photos');
  const bubble = s.text(200, 360, '', 'say'), b2 = s.text(200, 386, '', 'say'), say = (t, u = '') => { bubble.textContent = t; b2.textContent = u; };
  const leave = async (t, bad) => { await s.send('in1', t, { rev: true, ms: 500, bad }); await s.pulse('client', 400); };
  requestFlow(s, $('#hld-steps'), {
    post: { name: 'Someone posts', edges: ['up', 'in1', 'toPost', 'pd', 'pk', 'kf', 'fanR'], steps: [
      async () => { say('photo goes', 'straight to S3'); await s.send('up', 'photo', { ms: 1400 }); await s.pulse('s3'); },
      async () => { say(''); await s.send('in1', 'POST', { ms: 500 }); await s.send('toPost', 'POST', { ms: 800 }); await s.send('pd', 'save', { ms: 900 }); await s.pulse('ddb'); },
      async () => { await s.send('pk', 'new post', { ms: 600 }); await s.pulse('kafka'); await s.send('toPost', '201', { rev: true, ms: 800 }); await leave('201'); },
      async () => { await s.send('kf', 'p_91', { ms: 500 }); say('200 followers', 'get p_91'); await s.pulse('fan', 600); await s.send('fanR', 'p_91 × 200', { ms: 1000 }); await s.pulse('redis', 600); },
    ] },
    read: { name: 'Open the feed', edges: ['in1', 'toFeed', 'fr', 'fd'], steps: [
      async () => { say(''); await s.send('in1', 'GET', { ms: 500 }); await s.send('toFeed', 'GET', { ms: 500 }); await s.pulse('feed', 250); },
      async () => { await s.send('fr', 'feed:u_42', { ms: 600 }); await s.pulse('redis'); await s.send('fr', '500 IDs', { rev: true, ms: 600 }); say('my pushed', 'post IDs'); },
      async () => { await s.send('fr', 'celebs', { ms: 600 }); await s.send('fr', '6 posts', { rev: true, ms: 600 }); say('merge both', 'by time'); await s.pulse('feed', 700); },
      async () => { await s.send('fd', 'get 20', { ms: 700 }); await s.pulse('ddb'); await s.send('fd', '20 posts', { rev: true, ms: 700 }); await s.send('toFeed', '200', { rev: true, ms: 500 }); await leave('200'); },
    ] },
    celeb: { name: 'A celebrity posts', edges: ['in1', 'toPost', 'pd', 'pk', 'kf'], steps: [
      async () => { say('100M followers', ''); await s.send('in1', 'POST', { ms: 500 }); await s.send('toPost', 'POST', { ms: 800 }); },
      async () => { await s.send('pd', 'save', { ms: 900 }); await s.pulse('ddb'); },
      async () => { await s.send('pk', 'new post', { ms: 600 }); await s.send('kf', 'p_92', { ms: 500 }); say('over 1M:', 'skip, no push'); s.nodes.fan.cls('dead'); await s.wait(1600); s.nodes.fan.cls('dead', false); },
      async () => { say('followers get it', 'when they read'); await s.pulse('feed', 1400); },
    ] },
  }, () => say(''));
}

/* 2. Page number or cursor */
{
  const s = new Stage('cursor', 330, 'Two new posts arrive between page 1 and page 2. Asking by page number shows two posts again. Asking for posts older than the last one seen does not.');
  s.text(160, 30, 'Newest first'); s.text(520, 30, 'Page 1'); s.text(690, 30, 'Page 2');
  const row = i => 64 + i * 34, msg = s.text(400, 318, '', 'say');
  s.choice([['page', 'Page number'], ['cursor', 'Cursor']], v => s.loop(async () => {
    s.reset(); msg.textContent = 'Page size 3.';
    let list = [10, 9, 8, 7, 6, 5].map((n, i) => { const p = s.packet('post ' + n); p.n = n; p.at(160, row(i)); return p; });
    await s.wait(900);
    const page1 = list.slice(0, 3);
    for (const [i, p] of page1.entries()) { const q = s.packet('post ' + p.n); await glide(s, q, [160, row(i)], [520, row(i)], 450); }
    msg.textContent = 'Two new posts arrive at the top.'; await s.wait(700);
    await s.tween(700, t => list.forEach((p, i) => p.at(160, row(i) + 68 * ease(t))));
    const fresh = [12, 11].map((n, i) => { const p = s.packet('post ' + n); p.n = n; p.at(160, row(i)); return p; });
    list = fresh.concat(list); await s.wait(700);
    const page2 = v === 'page' ? list.slice(3, 6) : list.filter(p => p.n < 8).slice(0, 3);
    msg.textContent = v === 'page' ? 'Page 2 = places 4 to 6.' : 'Page 2 = older than post 8.';
    for (const [i, p] of page2.entries()) {
      const dup = page1.some(q => q.n === p.n), q = s.packet('post ' + p.n, dup);
      await glide(s, q, [160, row(list.indexOf(p))], [690, row(i)], 450);
      if (dup) svgEl(s.fx, 'text', { x: 762, y: row(i) + 6, class: 'say', style: 'fill:var(--accent)' }, 'again');
    }
    msg.textContent = v === 'page' ? 'Posts 9 and 8 show up twice.' : 'No repeats. New posts shift nothing.';
    await s.wait(2200);
  }))('page');
}

/* 3. The celebrity post */
{
  const s = new Stage('celeb', 340, 'Pushing one celebrity post means a write into every follower feed. In the mix, the post is stored once and each follower reads it when they open the app.');
  const dots = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) dots.push(svgEl(s.base, 'circle', { cx: 440 + c * 44, cy: 50 + r * 50, r: 12, class: 'shape', style: 'fill:var(--c3);stroke:var(--ink);stroke-width:2' }));
  s.text(594, 300, 'each dot = 2.5M follower feeds');
  s.node('star', 1, 14, 120, 150, 70, 'Celebrity', '100M followers');
  const cache = s.node('cache', 4, 200, 220, 170, 90, 'Redis', 'celebrity posts');
  const count = s.text(290, 70, '', 'big'), msg = s.text(400, 330, '', 'say');
  s.choice([['push', 'Push to everyone'], ['mix', 'Mix: pull for celebrities']], v => s.loop(async () => {
    s.reset(); dots.forEach(d => { d.style.opacity = .35; });
    cache.cls('ghost', v === 'push');
    if (v === 'push') {
      let n = 0; count.textContent = '0 writes'; msg.textContent = 'One post, written into every feed.';
      const all = dots.map((d, i) => s.wait(i * 70).then(async () => {
        const p = s.packet(); await glide(s, p, [168, 155], [+d.getAttribute('cx'), +d.getAttribute('cy')], 600); p.remove();
        d.style.opacity = 1; n += 2.5; count.textContent = `${Math.round(n)}M writes`;
      }));
      await Promise.all(all);
      msg.textContent = '100M writes. About 100 s at 1M writes a second.';
    } else {
      count.textContent = '0 writes'; msg.textContent = 'Stored once. Nothing is pushed.';
      const p = s.packet('post'); await glide(s, p, [168, 175], [285, 228], 700); p.remove(); await s.pulse('cache', 400);
      msg.textContent = 'Followers read it when they open the app.';
      const order = [3, 17, 25, 8, 31, 12, 38, 21, 5, 29];
      for (const i of order) {
        const d = dots[i], q = s.packet(); await glide(s, q, [370, 265], [+d.getAttribute('cx'), +d.getAttribute('cy')], 380); q.remove(); d.style.opacity = 1;
      }
      msg.textContent = 'Still 0 feed writes. Each read adds a few posts.';
    }
    await s.wait(2200);
  }))('push');
}

/* 4. Merging two lists */
{
  const s = new Stage('merge', 330, 'The pushed feed and the celebrity posts, both newest first, are merged by always taking the newer of the two heads.');
  s.text(130, 30, 'My pushed feed'); s.text(340, 30, 'Celebrities'); s.text(640, 30, 'What I see');
  const A = ['12:05', '11:40', '10:58', '09:30'], B = ['11:52', '10:10'];
  const msg = s.text(400, 318, '', 'say'), y = i => 70 + i * 40;
  s.loop(async () => {
    s.reset(); msg.textContent = 'Both lists are newest first.';
    const pa = A.map((t, i) => { const p = s.packet(t); p.at(130, y(i)); return p; });
    const pb = B.map((t, i) => { const p = s.packet('★ ' + t); p.at(340, y(i)); return p; });
    await s.wait(1000);
    let i = 0, j = 0, k = 0;
    while (i < A.length || j < B.length) {
      const takeA = j >= B.length || (i < A.length && A[i] > B[j]);
      msg.textContent = i < A.length && j < B.length ? `${A[i]} or ${B[j]}? Take the newer.` : 'One list is empty. Take the rest.';
      const [src, x, row] = takeA ? [pa[i], 130, i++] : [pb[j], 340, j++];
      await s.wait(500);
      await glide(s, src, [x, y(row)], [640, y(k++)], 600);
    }
    msg.textContent = 'One list, newest first. Return the first 20.';
    await s.wait(2400);
  });
}

/* 5. Fan-out lag */
{
  const s = new Stage('lag', 310, 'A burst of posts makes the Kafka lag grow. Workers are added until the lag drains, then the extra ones are removed.');
  const yc = i => 48 + i * 68;
  const k = s.node('kafka', 6, 30, 90, 170, 90, 'Kafka', '');
  s.node('redis', 4, 600, 80, 180, 110, 'Redis', 'feeds');
  const ws = [0, 1, 2].map(i => {
    s.edge('k' + i, `M204 135C262 135 270 ${yc(i)} 326 ${yc(i)}`); s.edge('r' + i, `M482 ${yc(i)}C540 ${yc(i)} 548 135 596 135`);
    return s.node('w' + i, 3, 330, yc(i) - 28, 150, 56, `Worker ${i + 1}`, '');
  });
  const msg = s.text(400, 296, '', 'say');
  s.loop(async () => {
    s.reset();
    let lag = 0, on = 1;
    const show = () => { k.sub.textContent = `lag: ${lag}`; k.cls('dead', lag > 10); ws.forEach((w, i) => w.cls('ghost', i >= on)); [0, 1, 2].forEach(i => { s.edges['k' + i].style.opacity = s.edges['r' + i].style.opacity = i < on ? 1 : .15; }); };
    show(); msg.textContent = 'Normal: one worker keeps up.';
    for (let round = 0; round < 22; round++) {
      const burst = round >= 3 && round < 13, inflow = burst ? 4 : 1;
      if (round === 3) msg.textContent = 'A burst of posts. Lag grows.';
      lag += inflow; show();
      if (burst && lag > 10 && on < 3) { on++; msg.textContent = `Lag over the limit: add worker ${on}.`; show(); await s.wait(500); }
      await Promise.all([...Array(on)].map(async (_, i) => { await s.send('k' + i, '', { ms: 350 }); await s.send('r' + i, '', { ms: 350 }); }));
      lag = Math.max(0, lag - on * 2); show();
      if (!burst && round > 13 && lag === 0 && on > 1) { on = 1; msg.textContent = 'Lag is 0 again: remove the extra workers.'; show(); }
    }
    await s.wait(1500);
  }, 1200);
}
