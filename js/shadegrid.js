// Shared by the "paint the cells" puzzles (Mosaico, Nurikabe, Tapa): the board, plus
// the solver and wall generator for the two where the painted cells form one wall.
// Grids: 1 painted, 0 empty, -1 unknown.
(function (root) {
  const LG = root.LG;

  // ---------- Wall logic ----------
  const squares = (n) => LG.range(n * n).filter((i) => i % n < n - 1 && i < n * (n - 1)).map((i) => [i, i + 1, i + n, i + n + 1]);

  // Neighbour lists per size: the solver asks for them constantly.
  const near = {};
  const nbrsOf = (n) => near[n] || (near[n] = LG.range(n * n).map((i) => LG.nbrs(i, n)));

  // Groups of orthogonally connected cells that satisfy `test`.
  function groups(n, test) {
    const seen = new Uint8Array(n * n), out = [], nb = nbrsOf(n);
    for (let s = 0; s < n * n; s++) {
      if (seen[s] || !test(s)) continue;
      const g = [s];
      seen[s] = 1;
      for (let k = 0; k < g.length; k++) for (const j of nb[g[k]]) if (!seen[j] && test(j)) { seen[j] = 1; g.push(j); }
      out.push(g);
    }
    return out;
  }

  // Rules take a grid, fill in forced cells and return true if they changed it,
  // false if not, or null on a contradiction.
  function wallRules(n) {
    const sq = squares(n);
    return [
      function noPools(g) {
        let moved = false;
        for (const q of sq) {
          let painted = 0, unk = -1, empty = false;
          for (const i of q) { if (g[i] === 1) painted++; else if (g[i] < 0) unk = i; else empty = true; }
          if (empty || painted < 3) continue;
          if (painted === 4) return null;
          g[unk] = 0;
          moved = true;
        }
        return moved;
      },
      function oneWall(g) {
        const gs = groups(n, (i) => g[i] !== 0), full = gs.filter((c) => c.some((i) => g[i] === 1));
        if (full.length > 1) return null;
        if (!full.length || gs.length === 1) return false;
        for (const c of gs) if (c !== full[0]) c.forEach((i) => (g[i] = 0));
        return true;
      },
    ];
  }

  // Applies the rules until nothing changes; with `probe` it also discards any value
  // that leads straight to a contradiction. Returns false if the grid is impossible.
  function deduce(g, rules, probe) {
    for (;;) {
      let moved = false;
      for (const rule of rules) {
        const r = rule(g);
        if (r === null) return false;
        if (r) moved = true;
      }
      if (moved) continue;
      if (!probe) return true;
      for (let i = 0; i < g.length; i++) {
        if (g[i] >= 0) continue;
        for (const v of [1, 0]) {
          const h = g.slice();
          h[i] = v;
          if (deduce(h, rules, false)) continue;
          g[i] = 1 - v;
          if (!deduce(g, rules, false)) return false;
          moved = true;
          break;
        }
      }
      if (!moved) return true;
    }
  }

  // Opens random cells until no 2×2 block is fully painted, keeping the wall in one
  // piece and every empty group within `max` cells. Returns null if it gets stuck.
  function breakPools(g, n, rng, max) {
    const sq = squares(n);
    for (;;) {
      const pools = sq.filter((q) => q.every((i) => g[i] === 1));
      if (!pools.length) return g;
      const fits = rng.shuffle([...new Set(pools.flat())]).filter((i) => {
        g[i] = 0;
        const ok = groups(n, (j) => g[j] === 1).length === 1 && groups(n, (j) => g[j] === 0).find((c) => c.includes(i)).length <= max;
        g[i] = 1;
        return ok;
      });
      if (!fits.length) return null;
      // Growing an existing group most of the time gives more varied sizes.
      const grow = fits.filter((i) => LG.nbrs(i, n).some((j) => g[j] === 0));
      g[grow.length && rng.next() < 0.6 ? grow[0] : fits[0]] = 0;
    }
  }

  // ---------- Board ----------
  // spec: { n, solution, label(i), locked(i)?, zone(i)?, mark(st, set) }
  // Player state: 0 unknown, 1 painted, 2 marked empty. `mark` decorates the cells
  // through set(i, class, on) every time the board changes.
  function board(host, ctx, { n, solution, label, locked = () => false, zone, mark }) {
    const el = LG.el, N = n * n;
    const st = new Int8Array(N);
    const hinted = new Set();
    let hist = [], done = false, mode = 'fill', stroke = null;
    if (ctx.saved) { ctx.saved.st.forEach((v, i) => (st[i] = v)); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }

    const cells = LG.range(N).map((i) => el('div', { class: 'zcell' + (locked(i) ? ' lock' : ''), 'data-i': i }, label(i)));
    const grid = el('div', { class: 'mosaic', style: `--w:${n}` }, cells);
    const fillBtn = el('button', { class: 'seg-btn', onclick: () => setMode('fill') }, el('span', { class: 'swatch fill' }), 'Pintar');
    const crossBtn = el('button', { class: 'seg-btn', onclick: () => setMode('cross') }, el('span', { class: 'swatch cross' }), 'Marcar vacía');
    host.append(el('div', { class: 'nwrap' }, grid, el('div', { class: 'seg mode' }, fillBtn, crossBtn)));
    function setMode(m) { mode = m; fillBtn.classList.toggle('on', m === 'fill'); crossBtn.classList.toggle('on', m === 'cross'); }
    setMode('fill');

    function fit() {
      const w = Math.min(host.clientWidth || window.innerWidth - 32, 640) - 4, h = Math.max(window.innerHeight - 230, 260);
      grid.style.setProperty('--cs', Math.max(18, Math.min(46, Math.floor(Math.min(w, h) / n))) + 'px');
    }
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(host);

    const set = (i, cls, on) => cells[i].classList.toggle(cls, !!on);
    function render() {
      for (let i = 0; i < N; i++) { set(i, 'f', st[i] === 1); set(i, 'x', st[i] === 2); set(i, 'hinted', hinted.has(i)); }
      mark(st, set);
      grid.classList.toggle('solved', done);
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
      if (locked(i) || st[i] !== stroke.from) return;
      stroke.changes.push([i, st[i]]);
      st[i] = stroke.target;
      render();
    }
    LG.dragCells(grid, '.zcell', {
      w: n,
      down(i, e) {
        if (done) return false;
        const m = e.button === 2 || mode === 'cross' ? 2 : 1;
        stroke = { from: st[i], target: st[i] === m ? 0 : m, changes: [] };
        paint(i);
      },
      move: paint,
      up() {
        if (stroke.changes.length) hist.push(stroke.changes);
        stroke = null;
        checkWin();
      },
    });

    if (zone) {
      // Outline the cells counted by the number under the mouse.
      let hot = [];
      const highlight = (next) => { hot.forEach((j) => set(j, 'zone', false)); hot = next; hot.forEach((j) => set(j, 'zone', true)); };
      grid.addEventListener('pointerover', (e) => {
        const c = e.target.closest('.zcell');
        highlight((c && !done && zone(+c.dataset.i)) || []);
      });
      grid.addEventListener('pointerleave', () => highlight([]));
    }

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

  // Marks 2×2 blocks that are fully painted.
  function markPools(n) {
    const sq = squares(n);
    return (st, set, live) => {
      const bad = new Set(live ? sq.filter((q) => q.every((i) => st[i] === 1)).flat() : []);
      for (let i = 0; i < n * n; i++) set(i, 'pool', bad.has(i));
    };
  }

  LG.shade = { nbrsOf, groups, squares, wallRules, deduce, breakPools, board, markPools };
})(typeof window !== 'undefined' ? window : globalThis);
