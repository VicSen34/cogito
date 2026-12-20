(function (root) {
  const LG = root.LG;

  // Can value v (0/1) go at (r,c) without breaking a rule? Cells hold -1 when empty.
  function canPlace(g, n, r, c, v) {
    const at = (rr, cc) => (rr === r && cc === c ? v : g[rr * n + cc]);
    for (let s = c - 2; s <= c; s++) {
      if (s < 0 || s + 2 >= n) continue;
      if (at(r, s) === v && at(r, s + 1) === v && at(r, s + 2) === v) return false;
    }
    for (let s = r - 2; s <= r; s++) {
      if (s < 0 || s + 2 >= n) continue;
      if (at(s, c) === v && at(s + 1, c) === v && at(s + 2, c) === v) return false;
    }
    let rc = 0, cc = 0, rFull = true, cFull = true;
    for (let k = 0; k < n; k++) {
      const a = at(r, k), b = at(k, c);
      if (a === v) rc++;
      if (b === v) cc++;
      if (a < 0) rFull = false;
      if (b < 0) cFull = false;
    }
    if (rc > n / 2 || cc > n / 2) return false;
    if (rFull) {
      for (let rr = 0; rr < n; rr++) {
        if (rr === r) continue;
        let same = true;
        for (let k = 0; k < n && same; k++) same = g[rr * n + k] === at(r, k);
        if (same) return false;
      }
    }
    if (cFull) {
      for (let cc2 = 0; cc2 < n; cc2++) {
        if (cc2 === c) continue;
        let same = true;
        for (let k = 0; k < n && same; k++) same = g[k * n + cc2] === at(k, c);
        if (same) return false;
      }
    }
    return true;
  }

  // Returns -1 if the search exceeds `budget` nodes.
  function countSolutions(grid, n, limit, rng, out, budget = Infinity) {
    const g = grid.slice();
    let count = 0, nodes = 0;
    const res = (function rec() {
      if (++nodes > budget) return 'abort';
      let pick = -1, opts = null;
      for (let i = 0; i < n * n; i++) {
        if (g[i] >= 0) continue;
        const r = (i / n) | 0, c = i % n, o = [];
        if (canPlace(g, n, r, c, 0)) o.push(0);
        if (canPlace(g, n, r, c, 1)) o.push(1);
        if (!o.length) return false;
        if (!opts || o.length < opts.length) { pick = i; opts = o; if (o.length === 1) break; }
      }
      if (pick < 0) {
        count++;
        if (out && count === 1) out.push(...g);
        return count >= limit;
      }
      if (rng) rng.shuffle(opts);
      for (const v of opts) {
        g[pick] = v;
        const stop = rec();
        g[pick] = -1;
        if (stop) return stop;
      }
      return false;
    })();
    return res === 'abort' ? -1 : count;
  }

  const SIZE = { easy: 6, medium: 8, hard: 10, expert: 12 };

  function generate(difficulty, rng) {
    const n = SIZE[difficulty];
    const solution = [];
    countSolutions(new Array(n * n).fill(-1), n, 1, rng, solution);
    const puzzle = solution.slice();
    // Easy puzzles keep some extra givens instead of being stripped to the minimum.
    const keep = difficulty === 'easy' ? Math.round(n * n * 0.42) : 0;
    let givens = n * n;
    for (const i of rng.shuffle(LG.range(n * n))) {
      if (givens <= keep) break;
      // Removing cell i keeps the solution unique iff the opposite value there
      // leads nowhere: any other solution would have to differ at i.
      const v = puzzle[i];
      puzzle[i] = -1;
      let alt = 0;
      if (canPlace(puzzle, n, (i / n) | 0, i % n, 1 - v)) {
        puzzle[i] = 1 - v;
        alt = countSolutions(puzzle, n, 1, null, null, 400);
        puzzle[i] = -1;
      }
      if (alt === 0) givens--; else puzzle[i] = v;
    }
    return { n, puzzle, solution };
  }

  // Cells breaking a rule right now (triples, too many of one color, duplicate lines).
  function violations(g, n) {
    const bad = new Set();
    const line = (k, horiz) => LG.range(n).map((j) => (horiz ? k * n + j : j * n + k));
    const lines = [];
    for (let k = 0; k < n; k++) lines.push(line(k, true), line(k, false));
    for (const L of lines) {
      for (let j = 0; j + 2 < n; j++) {
        const v = g[L[j]];
        if (v >= 0 && g[L[j + 1]] === v && g[L[j + 2]] === v) [L[j], L[j + 1], L[j + 2]].forEach((i) => bad.add(i));
      }
      for (const v of [0, 1]) {
        const cells = L.filter((i) => g[i] === v);
        if (cells.length > n / 2) cells.forEach((i) => bad.add(i));
      }
    }
    for (let a = 0; a < lines.length; a++) {
      const A = lines[a];
      if (A.some((i) => g[i] < 0)) continue;
      for (let b = a + 2; b < lines.length; b += 2) { // same orientation only
        const B = lines[b];
        if (B.every((i, j) => g[i] === g[A[j]])) { A.forEach((i) => bad.add(i)); B.forEach((i) => bad.add(i)); }
      }
    }
    return bad;
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, puzzle, solution } = generate(ctx.difficulty, ctx.rng);
    const N = n * n;
    let g = puzzle.slice(), hist = [], done = false, cursor = -1;
    const hinted = new Set();
    if (ctx.saved) { ctx.saved.g.forEach((v, i) => { if (puzzle[i] < 0) g[i] = v; }); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }
    const board = el('div', { class: 'bgrid', style: `--n:${n}` });
    const cells = LG.range(N).map((i) => {
      const cell = el('div', { class: 'bcell' + (puzzle[i] >= 0 ? ' given' : '') }, el('span', { class: 'disc' }));
      cell.addEventListener('pointerdown', (e) => { e.preventDefault(); cursor = i; cycle(i, e.button === 2 ? -1 : 1); });
      board.append(cell);
      return cell;
    });
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    host.append(el('div', { class: 'bwrap' }, board,
      el('div', { class: 'legend' }, el('span', { class: 'disc-sample a' }), 'Sol', el('span', { class: 'disc-sample b' }), 'Mar')));

    function cycle(i, dir) {
      const v = g[i];
      set(i, dir > 0 ? (v === -1 ? 0 : v === 0 ? 1 : -1) : (v === -1 ? 1 : v === 1 ? 0 : -1));
    }
    function set(i, v, isHint) {
      if (done || puzzle[i] >= 0 || g[i] === v) { render(); return; }
      hist.push([i, g[i]]);
      g[i] = v;
      if (isHint) hinted.add(i);
      render();
      if (g.every((x, k) => x === solution[k])) { done = true; render(); ctx.onWin(); }
    }
    function render() {
      const bad = ctx.live === false ? new Set() : violations(g, n);
      cells.forEach((c, i) => {
        c.classList.toggle('a', g[i] === 0);
        c.classList.toggle('b', g[i] === 1);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('hinted', hinted.has(i));
        c.classList.toggle('cursor', i === cursor);
      });
      board.classList.toggle('solved', done);
    }
    render();

    return {
      save: () => ({ g: g.slice(), h: [...hinted] }),
      undo() { if (done) return; const h = hist.pop(); if (h) { g[h[0]] = h[1]; render(); } },
      restart() { g = puzzle.slice(); hist = []; hinted.clear(); done = false; render(); },
      check() {
        const wrong = LG.range(N).filter((i) => g[i] >= 0 && g[i] !== solution[i]);
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        const miss = LG.range(N).filter((i) => g[i] !== solution[i]);
        const wrong = miss.filter((i) => g[i] >= 0);
        const pool = wrong.length ? wrong : miss;
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        cursor = i;
        set(i, solution[i], true);
        return true;
      },
      onKey(e) {
        const moves = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 };
        if (moves[e.key] !== undefined) {
          if (cursor < 0) cursor = 0;
          else cursor = (cursor + moves[e.key] + N) % N;
          render();
          return true;
        }
        if (cursor < 0) return false;
        if (e.key === '0' || e.key === 'a') { set(cursor, 0); return true; }
        if (e.key === '1' || e.key === 'b') { set(cursor, 1); return true; }
        if (e.key === ' ') { cycle(cursor, 1); return true; }
        if (e.key === 'Backspace' || e.key === 'Delete') { set(cursor, -1); return true; }
        return false;
      },
    };
  }

  LG.register({
    id: 'binary',
    name: 'Binario',
    cat: 'logica',
    tagline: 'Equilibra dos colores: nunca tres seguidos y ninguna línea repetida.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><circle cx="9" cy="9" r="5" fill="var(--disc-a)"/><circle cx="20" cy="9" r="5" fill="var(--disc-b)"/><circle cx="31" cy="9" r="5" fill="var(--disc-a)"/><circle cx="9" cy="20" r="5" fill="var(--disc-b)"/><circle cx="20" cy="20" r="5" fill="var(--disc-a)"/><circle cx="31" cy="20" r="5" fill="var(--disc-b)"/><circle cx="9" cy="31" r="5" fill="var(--disc-a)"/><circle cx="20" cy="31" r="5" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".4"/><circle cx="31" cy="31" r="5" fill="var(--disc-b)"/></svg>',
    rules: [
      'Rellena cada casilla con Sol (ámbar) o Mar (turquesa).',
      'No puede haber más de dos del mismo color seguidos en una fila o columna.',
      'Cada fila y cada columna tiene el mismo número de cada color.',
      'No hay dos filas iguales ni dos columnas iguales.',
    ],
    controls: [
      'Toca para alternar vacío → Sol → Mar. Clic derecho va al revés.',
      'Teclado: flechas para moverte, 0 / 1 colocan un color, Retroceso borra.',
    ],
    generate,
    create,
  });
  LG.binary = { countSolutions, generate, violations };
})(typeof window !== 'undefined' ? window : globalThis);
