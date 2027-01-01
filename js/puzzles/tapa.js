// Tapa: the numbers in a cell are the lengths of the painted runs around it.
(function (root) {
  const LG = root.LG, S = LG.shade;
  // size, share of cells that keep their clue (at least), may try a cell and discard it
  const SPEC = { easy: [5, 0.24, false], medium: [7, 0.2, false], hard: [8, 0, true], expert: [10, 0, true] };
  const RING = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]];

  // Clue for each of the 256 ways to paint the 8 cells around one, as a sorted string.
  const RUNS = LG.range(256).map((m) => {
    if (m === 255) return '8';
    const out = [];
    for (let k = 0; k < 8; k++) {
      if (!(m >> k & 1) || (m >> ((k + 7) % 8) & 1)) continue;
      let len = 1;
      while (m >> ((k + len) % 8) & 1) len++;
      out.push(len);
    }
    return out.sort().join('') || '0';
  });
  // The 8 cells around i in order, -1 outside the board.
  const ring = (i, n) => RING.map(([y, x]) => {
    const r = Math.floor(i / n) + y, c = (i % n) + x;
    return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c;
  });
  // Ways to paint the ring that match the clue and what is already known.
  const options = (clue, cells, val) => LG.range(256).filter((m) => RUNS[m] === clue && cells.every((j, k) => {
    const v = j < 0 ? 0 : val(j);
    return v < 0 || v === (m >> k & 1);
  }));

  function clueRule(n, clue) {
    const list = LG.range(n * n).filter((i) => clue[i] != null).map((i) => {
      const cells = ring(i, n);
      return { cells, masks: options(clue[i], cells, () => -1) };
    });
    return function clues(g) {
      let moved = false;
      for (const { cells, masks } of list) {
        let must = 255, may = 0;
        for (const m of masks) {
          let ok = true;
          for (let k = 0; k < 8 && ok; k++) { const v = cells[k] < 0 ? 0 : g[cells[k]]; ok = v < 0 || v === (m >> k & 1); }
          if (ok) { must &= m; may |= m; }
        }
        if (must & ~may) return null; // no option left
        for (let k = 0; k < 8; k++) {
          const j = cells[k];
          if (j < 0 || g[j] >= 0) continue;
          if (must >> k & 1) { g[j] = 1; moved = true; } else if (!(may >> k & 1)) { g[j] = 0; moved = true; }
        }
      }
      return moved;
    };
  }

  // Returns the full grid, or null if logic cannot settle every cell.
  function solve(n, clue, probe) {
    const g = new Int8Array(n * n).fill(-1);
    clue.forEach((c, i) => c != null && (g[i] = 0));
    return S.deduce(g, [clueRule(n, clue), ...S.wallRules(n)], probe) && !g.includes(-1) ? Array.from(g) : null;
  }

  function generate(difficulty, rng) {
    const [n, keep, probe] = SPEC[difficulty], N = n * n;
    for (;;) {
      const solution = S.breakPools(new Array(N).fill(1), n, rng, N);
      if (!solution) continue;
      const clue = solution.map((v, i) => (v ? null : RUNS[ring(i, n).reduce((m, j, k) => m | (j >= 0 && solution[j] ? 1 << k : 0), 0)]));
      if (!solve(n, clue, probe)) continue;
      let left = clue.filter((c) => c != null).length;
      for (const i of rng.shuffle(LG.range(N).filter((j) => clue[j] != null))) {
        if (left <= keep * N) break;
        const c = clue[i];
        clue[i] = null;
        if (solve(n, clue, probe)) left--; else clue[i] = c;
      }
      return { n, solution, clue };
    }
  }

  function create(host, ctx) {
    const { n, solution, clue } = generate(ctx.difficulty, ctx.rng);
    const pools = S.markPools(n), rings = clue.map((c, i) => (c == null ? null : ring(i, n)));
    return S.board(host, ctx, {
      n, solution,
      label: (i) => (clue[i] == null ? null : LG.el('span', { class: 'tapa t' + clue[i].length }, [...clue[i]].map((d) => LG.el('b', null, d)))),
      locked: (i) => clue[i] != null,
      zone: (i) => rings[i] && rings[i].filter((j) => j >= 0),
      mark(st, set) {
        pools(st, set, ctx.live);
        clue.forEach((c, i) => {
          if (c == null) return;
          const known = (j) => (st[j] === 1 ? 1 : st[j] === 2 || clue[j] != null ? 0 : -1);
          const now = RUNS[rings[i].reduce((m, j, k) => m | (j >= 0 && st[j] === 1 ? 1 << k : 0), 0)];
          set(i, 'ok', now === c);
          set(i, 'over', ctx.live && !options(c, rings[i], known).length);
        });
      },
    });
  }

  LG.register({
    id: 'tapa',
    name: 'Tapa',
    cat: 'pintar',
    tagline: 'Pinta un muro continuo guiándote por los bloques que rodean cada pista.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 5×5', medium: 'Media 7×7', hard: 'Difícil 8×8', expert: 'Experto 10×10' },
    icon: '<svg viewBox="0 0 40 40"><g fill="currentColor"><rect x="4" y="4" width="10" height="10" rx="1.5"/><rect x="15" y="4" width="10" height="10" rx="1.5"/><rect x="26" y="4" width="10" height="10" rx="1.5"/><rect x="26" y="15" width="10" height="10" rx="1.5" opacity=".18"/><rect x="4" y="15" width="10" height="10" rx="1.5" opacity=".18"/><rect x="4" y="26" width="10" height="10" rx="1.5" opacity=".18"/><rect x="15" y="26" width="10" height="10" rx="1.5"/><rect x="26" y="26" width="10" height="10" rx="1.5" opacity=".18"/></g><rect x="15" y="15" width="10" height="10" rx="1.5" fill="var(--accent)"/><text x="20" y="22.6" font-size="7" text-anchor="middle" font-weight="800" fill="var(--accent-ink)">1 3</text></svg>',
    rules: [
      'Los números de una casilla son las longitudes de los bloques pintados seguidos entre las 8 casillas que la rodean.',
      'Si hay varios números, entre bloque y bloque queda al menos una casilla sin pintar. El orden no importa.',
      'Las casillas con números no se pintan. Un 0 significa que no hay nada pintado alrededor.',
      'Todo lo pintado forma un solo muro conectado por los lados, sin bloques de 2×2.',
    ],
    controls: [
      'Toca o arrastra para pintar. Clic derecho (o el modo «Marcar vacía») marca la casilla como vacía.',
      'La tecla X cambia de modo; en el móvil usa el selector bajo el tablero.',
      'Empieza por las pistas de esquinas y bordes: tienen menos casillas alrededor.',
    ],
    generate,
    create,
  });
  LG.tapa = { generate, solve };
})(typeof window !== 'undefined' ? window : globalThis);
