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
    const { n, solution, clue } = generate(ctx.difficulty, ctx.rng);
    const zones = clue.map((c, i) => zone(i, n));
    return LG.shade.board(host, ctx, {
      n, solution,
      label: (i) => (clue[i] >= 0 ? clue[i] : null),
      zone: (i) => clue[i] >= 0 && zones[i],
      mark(st, set) {
        clue.forEach((c, i) => {
          if (c < 0) return;
          const f = zones[i].filter((j) => st[j] === 1).length, u = zones[i].filter((j) => st[j] === 0).length;
          set(i, 'ok', f === c && !u);
          set(i, 'over', ctx.live && (f > c || f + u < c));
        });
      },
    });
  }

  LG.register({
    id: 'mosaico',
    name: 'Mosaico',
    cat: 'pintar',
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
