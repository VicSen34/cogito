(function (root) {
  const LG = root.LG;

  function latin(n, rng) {
    const g = new Array(n * n).fill(0), R = new Int32Array(n), C = new Int32Array(n);
    (function rec(i) {
      if (i === n * n) return true;
      const r = (i / n) | 0, c = i % n;
      for (const v of rng.shuffle(LG.range(n).map((k) => k + 1))) {
        const b = 1 << v;
        if ((R[r] | C[c]) & b) continue;
        g[i] = v; R[r] |= b; C[c] |= b;
        if (rec(i + 1)) return true;
        R[r] &= ~b; C[c] &= ~b;
      }
      g[i] = 0;
      return false;
    })(0);
    return g;
  }

  const nbrs = (i, n) => {
    const r = (i / n) | 0, c = i % n, o = [];
    if (r > 0) o.push(i - n);
    if (r < n - 1) o.push(i + n);
    if (c > 0) o.push(i - 1);
    if (c < n - 1) o.push(i + 1);
    return o;
  };

  // Are all cells where !shaded[i] orthogonally connected?
  function whitesConnected(shaded, n) {
    const N = n * n;
    let start = -1, total = 0;
    for (let i = 0; i < N; i++) if (!shaded[i]) { total++; if (start < 0) start = i; }
    if (start < 0) return true;
    const seen = new Uint8Array(N), stack = [start];
    seen[start] = 1;
    let count = 1;
    while (stack.length) {
      for (const j of nbrs(stack.pop(), n)) {
        if (!shaded[j] && !seen[j]) { seen[j] = 1; count++; stack.push(j); }
      }
    }
    return count === total;
  }

  // Lines (rows then columns) as index arrays.
  const linesOf = (n) => [
    ...LG.range(n).map((r) => LG.range(n).map((c) => r * n + c)),
    ...LG.range(n).map((c) => LG.range(n).map((r) => r * n + c)),
  ];

  // Counts shadings that satisfy the rules, where a cell may only be shaded
  // if its number repeats in its row or column (the usual convention).
  function countSolutions(grid, n, limit, out) {
    const N = n * n, lines = linesOf(n);
    const lineIds = LG.range(N).map((i) => [(i / n) | 0, n + (i % n)]);
    const candidate = LG.range(N).filter((i) =>
      lineIds[i].some((L) => lines[L].some((j) => j !== i && grid[j] === grid[i])));
    const st = new Int8Array(N); // 0 undecided/white, 1 shaded, 2 decided white
    for (let i = 0; i < N; i++) if (!candidate.includes(i)) st[i] = 2;
    let count = 0;
    const whiteDup = (i) => lineIds[i].some((L) => lines[L].some((j) => j !== i && st[j] === 2 && grid[j] === grid[i]));
    (function rec(k) {
      if (k === candidate.length) {
        // Every shaded cell must duplicate a white cell in its row or column.
        for (let i = 0; i < N; i++) if (st[i] === 1 && !whiteDup(i)) return false;
        count++;
        if (out && count === 1) out.push(...LG.range(N).map((i) => (st[i] === 1 ? 1 : 0)));
        return count >= limit;
      }
      const i = candidate[k];
      // Try white.
      if (!whiteDup(i)) {
        st[i] = 2;
        if (rec(k + 1)) return true;
      }
      // Try shaded.
      if (!nbrs(i, n).some((j) => st[j] === 1)) {
        st[i] = 1;
        const shaded = Array.from(st, (v) => v === 1);
        if (whitesConnected(shaded, n) && rec(k + 1)) return true;
      }
      st[i] = 0;
      return false;
    })(0);
    return count;
  }

  const SPEC = { easy: [5, 0.6], medium: [6, 0.75], hard: [8, 0.85], expert: [9, 0.9] };

  function generate(difficulty, rng) {
    const [n, density] = SPEC[difficulty];
    const N = n * n, lines = linesOf(n);
    for (;;) {
      const sol = latin(n, rng);
      const shaded = new Array(N).fill(false);
      for (const i of rng.shuffle(LG.range(N))) {
        if (rng.next() > density) continue;
        if (nbrs(i, n).some((j) => shaded[j])) continue;
        shaded[i] = true;
        if (!whitesConnected(shaded, n)) shaded[i] = false;
      }
      // Each shaded cell gets a number copied from a white cell in its row or column.
      const grid = sol.slice();
      for (let i = 0; i < N; i++) {
        if (!shaded[i]) continue;
        const r = (i / n) | 0, c = i % n;
        const pool = [...lines[r], ...lines[n + c]].filter((j) => !shaded[j]).map((j) => sol[j]);
        grid[i] = rng.pick(pool);
      }
      const found = [];
      if (countSolutions(grid, n, 2, found) === 1) {
        return { n, grid, solution: found };
      }
    }
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, grid, solution } = generate(ctx.difficulty, ctx.rng);
    const N = n * n, lines = linesOf(n);
    const st = new Int8Array(N); // 0 plain, 1 shaded, 2 circled (kept)
    let hist = [], done = false, cursor = -1;
    const hinted = new Set();
    if (ctx.saved) { ctx.saved.st.forEach((v, i) => (st[i] = v)); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }
    const board = el('div', { class: 'hgrid', style: `--n:${n}` });
    const cells = LG.range(N).map((i) => {
      const cell = el('div', { class: 'hcell' }, el('span', null, grid[i]));
      cell.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        cursor = i;
        if (e.button === 2) set(i, st[i] === 2 ? 0 : 2);
        else set(i, (st[i] + 1) % 3);
      });
      board.append(cell);
      return cell;
    });
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    host.append(el('div', { class: 'hwrap' }, board));

    function set(i, v, isHint) {
      if (done) return;
      if (st[i] === v) { render(); return; }
      hist.push([i, st[i]]);
      st[i] = v;
      if (isHint) hinted.add(i);
      render();
      if (LG.range(N).every((k) => (st[k] === 1 ? 1 : 0) === solution[k])) { done = true; render(); ctx.onWin(); }
    }
    function problems() {
      const bad = new Set();
      if (ctx.live === false) return bad;
      for (let i = 0; i < N; i++) {
        if (st[i] === 1) {
          for (const j of nbrs(i, n)) if (st[j] === 1) { bad.add(i); bad.add(j); }
        }
      }
      // Circled cells sharing a number in a line.
      for (const L of lines) {
        for (const i of L) {
          if (st[i] !== 2) continue;
          for (const j of L) if (j !== i && st[j] === 2 && grid[j] === grid[i]) bad.add(i);
        }
      }
      // White cells cut off from the rest.
      const shaded = Array.from(st, (v) => v === 1);
      if (!whitesConnected(shaded, n)) {
        const seen = new Uint8Array(N), comps = [];
        for (let s = 0; s < N; s++) {
          if (shaded[s] || seen[s]) continue;
          const comp = [s], stack = [s];
          seen[s] = 1;
          while (stack.length) for (const j of nbrs(stack.pop(), n)) if (!shaded[j] && !seen[j]) { seen[j] = 1; comp.push(j); stack.push(j); }
          comps.push(comp);
        }
        comps.sort((a, b) => b.length - a.length).slice(1).flat().forEach((i) => bad.add(i));
      }
      return bad;
    }
    function render() {
      const bad = problems();
      cells.forEach((c, i) => {
        c.classList.toggle('shaded', st[i] === 1);
        c.classList.toggle('kept', st[i] === 2);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('hinted', hinted.has(i));
        c.classList.toggle('cursor', i === cursor && !done);
      });
      board.classList.toggle('solved', done);
    }
    render();

    const wrongCells = () => LG.range(N).filter((i) => (st[i] === 1 && !solution[i]) || (st[i] === 2 && solution[i]));
    return {
      save: () => ({ st: Array.from(st), h: [...hinted] }),
      undo() { if (done) return; const h = hist.pop(); if (h) { st[h[0]] = h[1]; render(); } },
      restart() { st.fill(0); hist = []; hinted.clear(); done = false; render(); },
      check() {
        const wrong = wrongCells();
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        const wrong = wrongCells();
        const missing = LG.range(N).filter((i) => solution[i] && st[i] !== 1);
        const pool = wrong.length ? wrong : missing;
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        cursor = i;
        set(i, solution[i] ? 1 : 2, true);
        return true;
      },
      onKey(e) {
        const moves = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 };
        if (moves[e.key] !== undefined) { cursor = cursor < 0 ? 0 : (cursor + moves[e.key] + N) % N; render(); return true; }
        if (cursor < 0) return false;
        if (e.key === ' ' || e.key === 'x' || e.key === 'X') { set(cursor, st[cursor] === 1 ? 0 : 1); return true; }
        if (e.key === 'o' || e.key === 'O') { set(cursor, st[cursor] === 2 ? 0 : 2); return true; }
        if (e.key === 'Backspace' || e.key === 'Delete') { set(cursor, 0); return true; }
        return false;
      },
    };
  }

  LG.register({
    id: 'hitori',
    name: 'Hitori',
    cat: 'numeros',
    tagline: 'Tacha números repetidos sin dejar ninguna zona aislada.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="3" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".55"/><rect x="14.5" y="3" width="11" height="11.3" fill="currentColor"/><rect x="25.7" y="25.7" width="11.3" height="11.3" fill="currentColor"/><g font-size="8" font-weight="700" text-anchor="middle" fill="currentColor"><text x="8.7" y="11.6">2</text><text x="31.3" y="11.6">1</text><text x="20" y="23">3</text><text x="8.7" y="34.3">1</text></g><circle cx="20" cy="20.2" r="5.6" fill="none" stroke="var(--accent)" stroke-width="1.6"/></svg>',
    rules: [
      'Tacha casillas para que ningún número se repita entre las casillas sin tachar de cada fila y columna.',
      'Dos casillas tachadas no pueden tocarse por un lado (en diagonal sí).',
      'Todas las casillas sin tachar deben formar una sola zona conectada.',
      'Solo se tacha un número si se repite en su fila o columna.',
    ],
    controls: [
      'Toca para alternar normal → tachada → con círculo. Rodea las que seguro se quedan.',
      'Clic derecho pone o quita un círculo.',
      'Teclado: flechas, Espacio tacha, O rodea, Retroceso borra.',
    ],
    generate,
    create,
  });
  LG.hitori = { countSolutions, generate };
})(typeof window !== 'undefined' ? window : globalThis);
