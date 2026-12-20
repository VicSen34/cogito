// Sol y Luna: a 6×6 balance puzzle with = / × signs between cells.
// Rows and columns hold three of each symbol, never three in a row, and the
// signs say whether two neighbours match (=) or differ (×).
(function (root) {
  const LG = root.LG;
  const n = 6, N = 36;
  const SPEC = { easy: { signs: 6, keep: 10 }, medium: { signs: 7, keep: 0 }, hard: { signs: 9, keep: 0, dropSigns: true } };

  // signs: Map "a-b" (a<b, orthogonal neighbours) -> '=' | 'x'
  function ok(g, i, v, signs) {
    const r = (i / n) | 0, c = i % n;
    const at = (j) => (j === i ? v : g[j]);
    for (let s = c - 2; s <= c; s++) if (s >= 0 && s + 2 < n && [0, 1, 2].every((d) => at(r * n + s + d) === v)) return false;
    for (let s = r - 2; s <= r; s++) if (s >= 0 && s + 2 < n && [0, 1, 2].every((d) => at((s + d) * n + c) === v)) return false;
    let rc = 0, cc = 0;
    for (let k = 0; k < n; k++) { if (at(r * n + k) === v) rc++; if (at(k * n + c) === v) cc++; }
    if (rc > 3 || cc > 3) return false;
    for (const j of LG.nbrs(i, n)) {
      const s = signs.get(i < j ? `${i}-${j}` : `${j}-${i}`);
      if (!s || g[j] < 0) continue;
      if ((s === '=') !== (g[j] === v)) return false;
    }
    return true;
  }
  function count(g0, signs, limit, rng, out) {
    const g = g0.slice();
    let found = 0;
    (function rec() {
      let pick = -1, opts = null;
      for (let i = 0; i < N; i++) {
        if (g[i] >= 0) continue;
        const o = [0, 1].filter((v) => ok(g, i, v, signs));
        if (!o.length) return false;
        if (!opts || o.length < opts.length) { pick = i; opts = o; if (o.length === 1) break; }
      }
      if (pick < 0) { found++; if (out && found === 1) out.push(...g); return found >= limit; }
      if (rng) rng.shuffle(opts);
      for (const v of opts) { g[pick] = v; if (rec()) return true; g[pick] = -1; }
      return false;
    })();
    return found;
  }

  function generate(difficulty, rng) {
    const spec = SPEC[difficulty];
    const solution = [];
    count(new Array(N).fill(-1), new Map(), 1, rng, solution);
    const edges = [];
    for (let i = 0; i < N; i++) for (const j of LG.nbrs(i, n)) if (j > i) edges.push([i, j]);
    const signs = new Map();
    for (const [a, b] of rng.shuffle(edges).slice(0, spec.signs)) signs.set(`${a}-${b}`, solution[a] === solution[b] ? '=' : 'x');
    const puzzle = solution.slice();
    let givens = N;
    for (const i of rng.shuffle(LG.range(N))) {
      if (givens <= spec.keep) break;
      const v = puzzle[i];
      puzzle[i] = -1;
      if (count(puzzle, signs, 2) === 1) givens--; else puzzle[i] = v;
    }
    if (spec.dropSigns) {
      for (const key of rng.shuffle([...signs.keys()])) {
        const s = signs.get(key);
        signs.delete(key);
        if (count(puzzle, signs, 2) !== 1) signs.set(key, s);
      }
    }
    return { puzzle, solution, signs: [...signs.entries()] };
  }

  function create(host, ctx) {
    const el = LG.el;
    const { puzzle, solution, signs: signList } = generate(ctx.difficulty, ctx.rng);
    const signs = new Map(signList);
    let g = puzzle.slice(), hist = [], done = false, cursor = -1;
    const hinted = new Set();
    if (ctx.saved) { ctx.saved.g.forEach((v, i) => { if (puzzle[i] < 0) g[i] = v; }); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }

    const board = el('div', { class: 'tgrid' });
    const cells = LG.range(N).map((i) => {
      const c = el('div', { class: 'tcell' + (puzzle[i] >= 0 ? ' given' : ''), 'data-i': i }, el('span', { class: 'sym' }));
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); cursor = i; cycle(i, e.button === 2 ? -1 : 1); });
      board.append(c);
      return c;
    });
    for (const [key, s] of signs) {
      const [a, b] = key.split('-').map(Number);
      const r = (a / n) | 0, c = a % n, horiz = b === a + 1;
      board.append(el('span', { class: 'tsign ' + (horiz ? 'h' : 'v'), style: `--r:${r};--c:${c}` }, s === '=' ? '=' : '×'));
    }
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    host.append(el('div', { class: 'twrap' }, board,
      el('div', { class: 'legend' }, el('span', { class: 'sym-sample sun' }), 'Sol', el('span', { class: 'sym-sample moon' }), 'Luna', el('span', { class: 'muted' }, ' ·  = iguales  · × distintas'))));

    function cycle(i, dir) { const v = g[i]; set(i, dir > 0 ? (v === -1 ? 0 : v === 0 ? 1 : -1) : (v === -1 ? 1 : v === 1 ? 0 : -1)); }
    function set(i, v, isHint) {
      if (done || puzzle[i] >= 0 || g[i] === v) { render(); return; }
      hist.push([i, g[i]]);
      g[i] = v;
      if (isHint) hinted.add(i);
      render();
      if (g.every((x, k) => x === solution[k])) { done = true; render(); ctx.onWin(); }
    }
    function violations() {
      const bad = new Set();
      if (ctx.live === false) return bad;
      for (let k = 0; k < n; k++) {
        for (const line of [LG.range(n).map((j) => k * n + j), LG.range(n).map((j) => j * n + k)]) {
          for (let j = 0; j + 2 < n; j++) {
            const v = g[line[j]];
            if (v >= 0 && g[line[j + 1]] === v && g[line[j + 2]] === v) [0, 1, 2].forEach((d) => bad.add(line[j + d]));
          }
          for (const v of [0, 1]) { const cs = line.filter((i) => g[i] === v); if (cs.length > 3) cs.forEach((i) => bad.add(i)); }
        }
      }
      for (const [key, s] of signs) {
        const [a, b] = key.split('-').map(Number);
        if (g[a] >= 0 && g[b] >= 0 && (s === '=') !== (g[a] === g[b])) { bad.add(a); bad.add(b); }
      }
      return bad;
    }
    function render() {
      const bad = violations();
      cells.forEach((c, i) => {
        c.classList.toggle('sun', g[i] === 0);
        c.classList.toggle('moon', g[i] === 1);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('hinted', hinted.has(i));
        c.classList.toggle('cursor', i === cursor && !done);
      });
      board.classList.toggle('solved', done);
    }
    render();
    const wrong = () => LG.range(N).filter((i) => g[i] >= 0 && g[i] !== solution[i]);
    return {
      save: () => ({ g: g.slice(), h: [...hinted] }),
      undo() { if (done) return; const h = hist.pop(); if (h) { g[h[0]] = h[1]; render(); } },
      restart() { g = puzzle.slice(); hist = []; hinted.clear(); done = false; render(); },
      check() { const w = wrong(); LG.flash(w.map((i) => cells[i]), 'wrong'); return w.length; },
      hint() {
        if (done) return false;
        const w = wrong(), miss = LG.range(N).filter((i) => g[i] < 0);
        const pool = w.length ? w : miss;
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        cursor = i;
        set(i, solution[i], true);
        return true;
      },
      onKey(e) {
        const mv = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 };
        if (mv[e.key] !== undefined) { cursor = cursor < 0 ? 0 : (cursor + mv[e.key] + N) % N; render(); return true; }
        if (cursor < 0) return false;
        if (e.key === '1' || e.key === 's') { set(cursor, 0); return true; }
        if (e.key === '2' || e.key === 'l') { set(cursor, 1); return true; }
        if (e.key === ' ') { cycle(cursor, 1); return true; }
        if (e.key === 'Backspace' || e.key === 'Delete') { set(cursor, -1); return true; }
        return false;
      },
    };
  }

  LG.register({
    id: 'solyluna',
    name: 'Sol y Luna',
    cat: 'logica',
    tagline: 'Tres soles y tres lunas por línea, y los signos = y × mandan.',
    difficulties: ['easy', 'medium', 'hard'],
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="5" fill="currentColor" opacity=".08"/><circle cx="12" cy="12" r="5.5" fill="var(--disc-a)"/><g stroke="var(--disc-a)" stroke-width="1.6" stroke-linecap="round"><path d="M12 3.5v1.6M12 18.9v1.6M3.5 12h1.6M18.9 12h1.6"/></g><path d="M31.5 24.5a6.5 6.5 0 1 1-5.7-8.4 5 5 0 0 0 5.7 8.4z" fill="var(--disc-b)"/><text x="28" y="14.5" font-size="9" text-anchor="middle" font-weight="800" fill="currentColor">=</text><text x="12" y="31.5" font-size="9" text-anchor="middle" font-weight="800" fill="currentColor">×</text></svg>',
    rules: [
      'Rellena el tablero de 6×6 con soles y lunas.',
      'Cada fila y cada columna tiene exactamente 3 soles y 3 lunas.',
      'Nunca puede haber más de dos símbolos iguales seguidos.',
      'Un = entre dos casillas significa que son iguales; un × significa que son distintas.',
    ],
    controls: [
      'Toca para alternar vacío → sol → luna. Clic derecho va al revés.',
      'Teclado: flechas, 1 / 2 colocan sol / luna, Retroceso borra.',
    ],
    generate,
    create,
  });
  LG.solyluna = { generate, count };
})(typeof window !== 'undefined' ? window : globalThis);
