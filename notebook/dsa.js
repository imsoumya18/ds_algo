// Shared by the DSA pages: run an algorithm step by step, with its code beside it.

/* The figure holds a <pre class="src"> with the code.
   options: [[value, button text], ...], frames(value) -> [{ line: [..], say, ...state }], draw(frame) paints the state. */
function tracer(stage, { options, frames, draw, ms = 1700 }) {
  if (!phone.matches) stage.svg.setAttribute('viewBox', `110 0 590 ${stage.svg.viewBox.baseVal.height}`);   // just the array
  stage.svg.classList.add('fit');
  const pre = $('.src', stage.fig), say = stage.caption();
  pre.code ??= pre.innerHTML;
  pre.innerHTML = pre.code.split('\n').map(l => `<span>${l || ' '}</span>`).join('');
  stage.fig.append(pre);
  const lines = [...pre.children];
  let list = [], i = 0;
  const show = () => {
    const f = list[i];
    lines.forEach((l, n) => l.classList.toggle('now', f.line.includes(n + 1)));
    say.textContent = f.say;
    draw(f);
  };
  const move = d => () => { stage.setPaused(true); i = Math.min(list.length - 1, Math.max(0, i + d)); show(); };
  stage.button('Back', move(-1)); stage.button('Next', move(1));
  stage.choice(options, v => {
    list = frames(v); i = 0; stage.reset();
    (async () => { for (;;) { show(); await stage.wait(i === list.length - 1 ? ms * 2 : ms); i = (i + 1) % list.length; } })();
  })(options[0][0]);
}

// An array drawn as boxes. mark(i, state): '' | 'look' | 'hit' | 'out'
function arrayRow(stage, values, y = 78, size = phone.matches ? 57 : 78) {
  const x = i => stage.width / 2 + (i - (values.length - 1) / 2) * size;
  const cells = values.map((v, i) => {
    const g = svgEl(stage.top, 'g', { class: 'cell' });
    svgEl(g, 'rect', { x: x(i) - size / 2 + 4, y, width: size - 8, height: 56, rx: 5 });
    svgEl(g, 'text', { x: x(i), y: y + 36, class: 'val' }, v);
    svgEl(stage.top, 'text', { x: x(i), y: y + 76 }, i);
    return g;
  });
  return { x, mark: (i, state) => cells[i].setAttribute('class', 'cell ' + state) };
}

// A named arrow that slides along the array. up = it sits below the boxes and points up.
function pointer(stage, row, name, y, up, colour) {
  const g = svgEl(stage.top, 'g', { class: 'ptr', style: `--p:${colour}` });
  svgEl(g, 'path', { d: up ? `M0 ${y + 26}V${y + 4}M-6 ${y + 11}L0 ${y + 3} 6 ${y + 11}` : `M0 ${y - 26}V${y - 4}M-6 ${y - 11}L0 ${y - 3} 6 ${y - 11}` });
  svgEl(g, 'text', { y: up ? y + 46 : y - 33 }, name);
  return (i, dx = 0) => { g.style.opacity = i == null ? 0 : 1; if (i != null) g.style.transform = `translateX(${row.x(i) + dx}px)`; };
}
