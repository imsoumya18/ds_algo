// Shared by every topic page: cover mode, tabs, and the small animation engine.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---- cover the answers ---- */
const coverBtn = $('#cover'), facts = $$('.k');
const see = el => { el.classList.add('seen'); ['role', 'tabindex', 'aria-label'].forEach(a => el.removeAttribute(a)); };
coverBtn.onclick = () => {
  const on = document.body.classList.toggle('covering');
  coverBtn.setAttribute('aria-pressed', on);
  coverBtn.textContent = on ? 'Show everything' : 'Cover the answers';
  facts.forEach(el => {
    see(el);
    if (!on) return;
    el.classList.remove('seen');
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', 'covered, press to show');
  });
};
facts.forEach(el => {
  el.addEventListener('click', () => see(el));
  el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); see(el); } });
});

/* ---- side tabs ---- */
const tabs = $$('.tabs a');
const mark = () => {
  let cur = null;
  tabs.forEach(t => { if ($(t.hash).getBoundingClientRect().top < innerHeight * 0.4) cur = t; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = tabs.at(-1);
  tabs.forEach(t => t.classList.toggle('here', t === cur));
};
addEventListener('scroll', mark, { passive: true });
mark();

/* ---- animation engine ----
   A Stage is one drawing with its own clock. The clock runs only while the drawing is on screen and not paused.
   reset() drops all pending tweens; their promises never resolve, which ends whatever script was awaiting them. */
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <filter id="wobble"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
  <marker id="tip" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M2 1.5 10 6 2 10.5" fill="none" stroke="context-stroke" stroke-width="2"/></marker>
</defs></svg>`);
const svgEl = (parent, tag, attrs = {}, text) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
};
const ease = p => p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stages = [];

/* Each drawing is made by a scene. P is true on a phone, where it uses its own narrow layout, 360 units wide in place of 800.
   Turning the phone can cross that line, so then every scene is made again. */
const phone = matchMedia('(max-width: 647px)');
const scenes = [];
const scene = make => { scenes.push(make); make(phone.matches); };
phone.addEventListener('change', () => { stages.splice(0).forEach(s => s.remove()); scenes.forEach(make => make(phone.matches)); });

class Stage {
  constructor(id, height, label) {
    this.fig = $('#' + id);
    this.tweens = new Set(); this.nodes = {}; this.edges = {};
    this.seen = false; this.width = phone.matches ? 360 : 800;
    const scroll = document.createElement('div');
    scroll.className = 'scroll';
    this.svg = svgEl(scroll, 'svg', { viewBox: `0 0 ${this.width} ${height}`, class: phone.matches ? 'stage phone' : 'stage', role: 'img', 'aria-label': label });
    this.base = svgEl(this.svg, 'g', { class: 'hand' });   // boxes and arrows
    this.fx = svgEl(this.svg, 'g');                          // moving things
    this.top = svgEl(this.svg, 'g');                         // labels
    this.controls = document.createElement('div');
    this.controls.className = 'row';
    this.parts = [this.controls, scroll];                    // what remove() has to take out
    this.fig.append(...this.parts);
    this.playBtn = this.button('', () => this.setPaused(!this.paused));
    this.setPaused(calm);
    this.watch = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; }, { threshold: .15 });
    this.watch.observe(this.svg);
    stages.push(this);
  }
  remove() { this.tweens.clear(); this.watch.disconnect(); this.parts.forEach(p => p.remove()); }
  setPaused(p) { this.paused = p; this.playBtn.textContent = p ? 'Play' : 'Pause'; this.fig.classList.toggle('playing', !p); }
  button(text, fn) {
    const b = document.createElement('button');
    b.className = 'pen'; b.textContent = text; b.onclick = fn;
    this.controls.append(b);
    return b;
  }
  // a set of buttons where one is chosen
  choice(options, fn) {
    const bs = options.map(([value, text]) => this.button(text, () => pick(value)));
    const pick = v => { bs.forEach((b, i) => b.setAttribute('aria-pressed', options[i][0] === v)); fn(v); };
    return pick;
  }
  node(id, kind, x, y, w, h, title, sub) {
    const g = svgEl(this.base, 'g', { class: 'k' + kind }), t = svgEl(this.top, 'g', { class: 'k' + kind });
    if (kind === 4 || kind === 5) {
      const r = w / 2, c = 11;
      svgEl(g, 'path', { class: 'shape', d: `M${x} ${y + c}v${h - 2 * c}a${r} ${c} 0 0 0 ${w} 0v${-(h - 2 * c)}a${r} ${c} 0 0 0 ${-w} 0a${r} ${c} 0 0 0 ${w} 0` });
    } else svgEl(g, 'rect', { class: 'shape', x, y, width: w, height: h, rx: 4 });
    const cx = x + w / 2, cy = y + h / 2 + (kind === 4 || kind === 5 ? 8 : 0);
    const n = { x, y, w, h, cx, cy, g, t };
    n.title = svgEl(t, 'text', { class: 'title', x: cx, y: sub == null ? cy + 6 : cy - 3 }, title);
    if (sub != null) n.sub = svgEl(t, 'text', { class: 'sub', x: cx, y: cy + 17 }, sub);
    n.cls = (c, on = true) => { g.classList.toggle(c, on); t.classList.toggle(c, on); };
    return this.nodes[id] = n;
  }
  edge(id, d, { rare, plain, both } = {}) {
    const a = { class: 'edge' + (rare ? ' rare' : ''), d };
    if (!plain) a['marker-end'] = 'url(#tip)';
    if (both) a['marker-start'] = 'url(#tip)';
    const e = svgEl(this.base, 'path', a);
    this.base.prepend(e);
    return this.edges[id] = e;
  }
  text(x, y, str, cls = '') { return svgEl(this.top, 'text', { x, y, class: cls }, str); }
  // the line that says what is going on: inside the drawing, or on a phone below it, where it can wrap
  message(y) { return phone.matches ? this.caption() : this.text(400, y, '', 'say'); }
  caption() {
    const p = document.createElement('p');
    p.className = 'say';
    this.parts.push(p); this.fig.append(p);
    return p;
  }
  tween(ms, fn = () => {}) { return new Promise(done => this.tweens.add({ t: 0, ms, fn, done })); }
  wait(ms) { return this.tween(ms); }
  tick(dt) {
    for (const w of [...this.tweens]) {
      w.t += dt;
      const p = Math.min(1, w.t / w.ms);
      w.fn(p);
      if (p === 1) { this.tweens.delete(w); w.done(); }
    }
  }
  packet(label, bad) {
    const g = svgEl(this.fx, 'g', { class: 'packet' + (bad ? ' bad' : '') });
    if (label) {
      const t = svgEl(g, 'text', { y: 5 }, label), w = t.getComputedTextLength() + 18;
      g.prepend(svgEl(g, 'rect', { x: -w / 2, y: -13, width: w, height: 26, rx: 13 }));
    } else svgEl(g, 'circle', { r: 6 });
    g.at = (x, y) => g.setAttribute('transform', `translate(${x} ${y})`);
    g.at(-99, -99);   // out of sight until it is placed
    return g;
  }
  // move something along an edge; rev goes backwards
  async send(id, label, { rev, ms = 800, bad } = {}) {
    const path = this.edges[id], len = path.getTotalLength(), g = this.packet(label, bad);
    await this.tween(ms, p => { const e = ease(p), q = path.getPointAtLength(len * (rev ? 1 - e : e)); g.at(q.x, q.y); });
    g.remove();
  }
  async pulse(id, ms = 450) { this.nodes[id].cls('lit'); await this.wait(ms); this.nodes[id].cls('lit', false); }
  reset() {
    this.tweens.clear();
    this.fx.replaceChildren();
    Object.values(this.nodes).forEach(n => ['lit', 'dead'].forEach(c => n.cls(c, false)));
  }
  // run a script again and again
  async loop(script, gap = 1500) { this.reset(); for (;;) { await script(); await this.wait(gap); } }
}
// Move a packet in a straight line between two points.
const glide = (stage, p, a, b, ms) => stage.tween(ms, t => { const e = ease(t); p.at(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e); });

/* The "follow one request" drawing: buttons choose a flow, its arrows light up, and its steps are read out below.
   flows = { key: { name, edges: [...], steps: [async fn, ...] } }, matching <ol data-for="key"> inside stepsBox. */
function requestFlow(stage, stepsBox, flows, clear = () => {}) {
  stage.fig.append(stepsBox);
  const keys = Object.keys(flows);
  stage.choice(keys.map(k => [k, flows[k].name]), key => {
    $$('ol', stepsBox).forEach(o => { o.hidden = o.dataset.for !== key; });
    Object.entries(stage.edges).forEach(([k, e]) => e.classList.toggle('on', flows[key].edges.includes(k)));
    const lis = $$(`[data-for=${key}] li`, stepsBox);
    stage.loop(async () => {
      clear();
      for (let i = 0; i < lis.length; i++) { lis.forEach((l, j) => l.classList.toggle('now', i === j)); await flows[key].steps[i](); await stage.wait(250); }
    });
  })(keys[0]);
}

let before = 0;
requestAnimationFrame(function frame(now) {
  const dt = Math.min(50, now - before);
  before = now;
  stages.forEach(s => { if (s.seen && !s.paused) s.tick(dt); });
  requestAnimationFrame(frame);
});
