// Mosaico (Fill-a-Pix): each number counts the painted cells in the 3×3 block
// centred on it, itself included.
(function (root) {
  const LG = root.LG;
  // size, share of cells that keep their number (at least), allow comparing two numbers
  const SPEC = { easy: [6, 0.6, false], medium: [10, 0.48, false], hard: [12, 0, false], expert: [15, 0, true] };

  // Cell i and its neighbours, diagonals included.
  function zone(i, n) {
    const r = Math.floor(i / n), c = i % n, out = [];
    for (let y = Math.max(0, r - 1); y <= Math.min(n - 1, r + 1); y++)
      for (let x = Math.max(0, c - 1); x <= Math.min(n - 1, c + 1); x++) out.push(y * n + x);
    return out;
  }

  // Pure deduction, no guessing. Returns the full grid, or null if it gets stuck.
  // With `pairs` it may also compare two numbers whose blocks overlap.
  function solve(n, clue, pairs) {
    const g = new Int8Array(n * n).fill(-1);
    const all = LG.range(n * n).filter((i) => clue[i] >= 0).map((i) => ({ i, cells: zone(i, n), need: clue[i] }));
    for (;;) {
      let moved = false;
      const open = [];
      for (const z of all) {
        const unk = z.cells.filter((j) => g[j] < 0);
        if (!unk.length) continue;
        const need = z.need - z.cells.reduce((a, j) => a + (g[j] === 1 ? 1 : 0), 0);
        if (need === 0 || need === unk.length) { unk.forEach((j) => (g[j] = need ? 1 : 0)); moved = true; }
        else open.push({ i: z.i, unk, need });
      }
      if (moved) continue;
      if (pairs) {
        search: for (const a of open) {
          for (const b of open) {
            if (a === b || Math.abs(Math.floor(a.i / n) - Math.floor(b.i / n)) > 2 || Math.abs((a.i % n) - (b.i % n)) > 2) continue;
            const onlyA = a.unk.filter((j) => !b.unk.includes(j));
            if (a.need - b.need !== onlyA.length) continue;
            const onlyB = b.unk.filter((j) => !a.unk.includes(j));
            if (!onlyA.length && !onlyB.length) continue;
            onlyA.forEach((j) => (g[j] = 1));
            onlyB.forEach((j) => (g[j] = 0));
            moved = true;
            break search;
          }
        }
      }
      if (!moved) return g.includes(-1) ? null : Array.from(g);
    }
  }

  function generate(difficulty, rng) {
    const [n, keep, pairs] = SPEC[difficulty], N = n * n;
    for (;;) {
      // Noise smoothed once, so the painted cells form shapes instead of static.
      const noise = LG.range(N).map(() => (rng.next() < 0.52 ? 1 : 0));
      const solution = LG.range(N).map((i) => {
        const z = zone(i, n), k = z.reduce((a, j) => a + noise[j], 0) * 2 - z.length;
        return Math.abs(k) <= 1 ? noise[i] : k > 0 ? 1 : 0;
      });
      const painted = solution.reduce((a, b) => a + b, 0) / N;
      if (painted < 0.35 || painted > 0.65) continue;
      const clue = LG.range(N).map((i) => zone(i, n).reduce((a, j) => a + solution[j], 0));
      if (!solve(n, clue, pairs)) continue;
      let left = N;
      for (const i of rng.shuffle(LG.range(N))) {
        if (left <= keep * N) break;
        const v = clue[i];
        clue[i] = -1;
        if (solve(n, clue, pairs)) left--; else clue[i] = v;
      }
      return { n, solution, clue };
    }
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, solution, clue } = generate(ctx.difficulty, ctx.rng);
    const N = n * n, zones = LG.range(N).map((i) => zone(i, n));
    const st = new Int8Array(N); // 0 unknown, 1 painted, 2 empty
    const hinted = new Set();
    let hist = [], done = false, mode = 'fill', stroke = null;
    if (ctx.saved) { ctx.saved.st.forEach((v, i) => (st[i] = v)); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }

    const cells = LG.range(N).map((i) => el('div', { class: 'zcell', 'data-i': i }, clue[i] >= 0 ? clue[i] : null));
    const board = el('div', { class: 'mosaic', style: `--w:${n}` }, cells);
    const fillBtn = el('button', { class: 'seg-btn', onclick: () => setMode('fill') }, el('span', { class: 'swatch fill' }), 'Pintar');
    const crossBtn = el('button', { class: 'seg-btn', onclick: () => setMode('cross') }, el('span', { class: 'swatch cross' }), 'Marcar vacía');
    host.append(el('div', { class: 'nwrap' }, board, el('div', { class: 'seg mode' }, fillBtn, crossBtn)));
    function setMode(m) { mode = m; fillBtn.classList.toggle('on', m === 'fill'); crossBtn.classList.toggle('on', m === 'cross'); }
    setMode('fill');

    function fit() {
      const w = Math.min(host.clientWidth || window.innerWidth - 32, 640) - 4, h = Math.max(window.innerHeight - 230, 260);
      board.style.setProperty('--cs', Math.max(18, Math.min(46, Math.floor(Math.min(w, h) / n))) + 'px');
    }
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(host);

    function render() {
      for (let i = 0; i < N; i++) {
        const c = cells[i].classList;
        c.toggle('f', st[i] === 1);
        c.toggle('x', st[i] === 2);
        c.toggle('hinted', hinted.has(i));
        if (clue[i] < 0) continue;
        const f = zones[i].filter((j) => st[j] === 1).length, u = zones[i].filter((j) => st[j] === 0).length;
        c.toggle('ok', f === clue[i] && !u);
        c.toggle('over', ctx.live && (f > clue[i] || f + u < clue[i]));
      }
      board.classList.toggle('solved', done);
    }
    function checkWin() {
      if (done || !solution.every((v, i) => (st[i] === 1) === (v === 1))) return;
      done = true;
      render();
      ctx.onWin();
    }
    const wrongCells = () => LG.range(N).filter((i) => (st[i] === 1 && !solution[i]) || (st[i] === 2 && solution[i]));

    // A stroke only changes cells that looked like the one it started on.
    function paint(i) {
      if (st[i] !== stroke.from || stroke.from === stroke.target) return;
      stroke.changes.push([i, st[i]]);
      st[i] = stroke.target;
      render();
    }
    LG.dragCells(board, '.zcell', {
      w: n,
      down(i, e) {
        if (done) return false;
        const mark = e.button === 2 || mode === 'cross' ? 2 : 1;
        stroke = { from: st[i], target: st[i] === mark ? 0 : mark, changes: [] };
        paint(i);
      },
      move: paint,
      up() {
        if (stroke.changes.length) hist.push(stroke.changes);
        stroke = null;
        checkWin();
      },
    });

    // Outline the 3×3 block of the number under the mouse.
    let hot = -1;
    function highlight(i) {
      if (i === hot) return;
      if (hot >= 0) zones[hot].forEach((j) => cells[j].classList.remove('zone'));
      hot = i;
      if (i >= 0) zones[i].forEach((j) => cells[j].classList.add('zone'));
    }
    board.addEventListener('pointerover', (e) => {
      const c = e.target.closest('.zcell'), i = c ? +c.dataset.i : -1;
      highlight(i >= 0 && clue[i] >= 0 && !done ? i : -1);
    });
    board.addEventListener('pointerleave', () => highlight(-1));

    render();
    return {
      save: () => ({ st: Array.from(st), h: [...hinted] }),
      undo() {
        if (done) return;
        const ch = hist.pop();
        if (!ch) return;
        for (const [i, v] of ch) st[i] = v;
        render();
      },
      restart() { st.fill(0); hist = []; hinted.clear(); done = false; render(); },
      check() {
        const wrong = wrongCells();
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        const wrong = wrongCells(), pool = wrong.length ? wrong : LG.range(N).filter((i) => solution[i] && st[i] !== 1);
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        hist.push([[i, st[i]]]);
        st[i] = solution[i] ? 1 : 2;
        hinted.add(i);
        render();
        checkWin();
        return true;
      },
      onKey(e) {
        if (e.key === 'x' || e.key === 'X') { setMode(mode === 'fill' ? 'cross' : 'fill'); return true; }
        return false;
      },
      destroy() { ro.disconnect(); },
    };
  }

  LG.register({
    id: 'mosaico',
    name: 'Mosaico',
    cat: 'logica',
    tagline: 'Mitad nonograma, mitad buscaminas: pinta las casillas que cuentan los números.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 6×6', medium: 'Media 10×10', hard: 'Difícil 12×12', expert: 'Experto 15×15' },
    icon: '<svg viewBox="0 0 40 40"><g fill="currentColor"><rect x="4" y="4" width="10" height="10" rx="1.5"/><rect x="15" y="4" width="10" height="10" rx="1.5"/><rect x="26" y="4" width="10" height="10" rx="1.5" opacity=".18"/><rect x="4" y="15" width="10" height="10" rx="1.5" opacity=".18"/><rect x="26" y="15" width="10" height="10" rx="1.5"/><rect x="4" y="26" width="10" height="10" rx="1.5" opacity=".18"/><rect x="15" y="26" width="10" height="10" rx="1.5"/><rect x="26" y="26" width="10" height="10" rx="1.5" opacity=".18"/></g><rect x="15" y="15" width="10" height="10" rx="1.5" fill="var(--accent)"/><text x="20" y="23" font-size="8.5" text-anchor="middle" font-weight="800" fill="var(--accent-ink)">5</text></svg>',
    rules: [
      'Cada número indica cuántas casillas pintadas hay en el cuadro de 3×3 que lo rodea, contando la suya.',
      'En los bordes y esquinas el cuadro es más pequeño: solo cuentan las casillas que existen.',
      'La solución es única y siempre se llega con lógica: nunca hace falta adivinar.',
    ],
    controls: [
      'Toca o arrastra para pintar. Clic derecho (o el modo «Marcar vacía») marca la casilla como vacía.',
      'La tecla X cambia de modo; en el móvil usa el selector bajo el tablero.',
      'Un número se atenúa cuando su cuadro está completo. Empieza por los 9 y los 0, y por los 4 y 6 de esquinas y bordes.',
    ],
    generate,
    create,
  });
  LG.mosaico = { generate, solve, zone };
})(typeof window !== 'undefined' ? window : globalThis);
