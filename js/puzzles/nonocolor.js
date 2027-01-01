// Nonograma de colores: like a nonogram, but every block has a colour, and blocks of
// different colours may touch. Cell values: 0 empty, 1, 3 and 4 the colours (2 is the
// player's ✕ on the shared board in nonogram.js).
(function (root) {
  const LG = root.LG;
  const VALUES = [1, 3, 4];
  const SPEC = { easy: [5, 2], medium: [10, 3], hard: [15, 3], expert: [20, 3] }; // size, colours

  // `line` holds a bitmask of the values each cell may still take. Returns it reduced
  // to the values seen in some valid placement of the blocks, or null if none fits.
  function solveLine(clue, line) {
    const n = line.length, k = clue.length, memo = new Map(), out = new Array(n).fill(0);
    const fits = (pos, b) => {
      if (pos + clue[b][0] > n) return false;
      for (let p = pos; p < pos + clue[b][0]; p++) if (!(line[p] >> clue[b][1] & 1)) return false;
      const gap = pos + clue[b][0];
      return !(b + 1 < k && clue[b + 1][1] === clue[b][1]) || (gap < n && (line[gap] & 1) === 1);
    };
    const after = (pos, b) => pos + clue[b][0] + (b + 1 < k && clue[b + 1][1] === clue[b][1] ? 1 : 0);
    // Can blocks b.. be placed from pos on? Records every cell value used on the way.
    const walk = (pos, b) => {
      if (pos === n) return b === k;
      const key = pos * (k + 1) + b;
      if (memo.has(key)) return memo.get(key);
      let ok = false;
      if (line[pos] & 1 && walk(pos + 1, b)) { out[pos] |= 1; ok = true; }
      if (b < k && fits(pos, b) && walk(after(pos, b), b + 1)) {
        const end = pos + clue[b][0];
        for (let p = pos; p < end; p++) out[p] |= 1 << clue[b][1];
        if (after(pos, b) > end) out[end] |= 1;
        ok = true;
      }
      memo.set(key, ok);
      return ok;
    };
    return walk(0, 0) ? out : null;
  }

  // Pure line-by-line deduction: true when it settles every cell, so the solution is unique.
  function lineSolvable(rows, cols, w, h) {
    const any = [...rows, ...cols].flat().reduce((m, [, v]) => m | (1 << v), 1);
    const g = new Array(w * h).fill(any);
    for (let moved = true; moved;) {
      moved = false;
      for (let k = 0; k < h + w; k++) {
        const idx = k < h ? LG.range(w).map((c) => k * w + c) : LG.range(h).map((r) => r * w + k - h);
        const res = solveLine(k < h ? rows[k] : cols[k - h], idx.map((i) => g[i]));
        if (!res) return false;
        idx.forEach((i, p) => { if (g[i] !== res[p]) { g[i] = res[p]; moved = true; } });
      }
    }
    return g.every((m) => (m & (m - 1)) === 0);
  }

  function generate(difficulty, rng) {
    const [size, colours] = SPEC[difficulty], w = size, h = size;
    for (let attempt = 0; ; attempt++) {
      // Each colour owns the cells nearest to its points, so colours form patches.
      const spots = LG.range(size + 1).map((i) => [rng.next() * h, rng.next() * w, VALUES[i % colours]]);
      const fill = 0.62 + Math.min(attempt, 60) * 0.002;
      const solution = LG.range(w * h).map((i) => {
        const y = Math.floor(i / w) + 0.5, x = (i % w) + 0.5;
        const near = spots.reduce((a, s) => { const d = (s[0] - y) ** 2 + (s[1] - x) ** 2; return d < a[0] ? [d, s[2]] : a; }, [Infinity, 0]);
        return rng.next() < fill ? near[1] : 0;
      });
      if (!VALUES.slice(0, colours).every((v) => solution.includes(v))) continue;
      const rows = LG.range(h).map((r) => LG.nonogram.blocks(LG.range(w).map((c) => solution[r * w + c])));
      const cols = LG.range(w).map((c) => LG.nonogram.blocks(LG.range(h).map((r) => solution[r * w + c])));
      if (lineSolvable(rows, cols, w, h)) return { w, h, solution, rows, cols };
    }
  }

  LG.register({
    id: 'nonocolor',
    name: 'Nonograma color',
    cat: 'pintar',
    tagline: 'El nonograma de siempre, ahora con bloques de varios colores.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 5×5', medium: 'Media 10×10', hard: 'Difícil 15×15', expert: 'Experto 20×20' },
    icon: '<svg viewBox="0 0 40 40"><rect x="14" y="4" width="6" height="6" rx="1" fill="var(--nc1)"/><rect x="21" y="4" width="6" height="6" rx="1" fill="var(--nc1)"/><rect x="14" y="11" width="6" height="6" rx="1" fill="var(--nc1)"/><rect x="28" y="11" width="6" height="6" rx="1" fill="var(--nc3)"/><rect x="21" y="18" width="6" height="6" rx="1" fill="var(--nc3)"/><rect x="28" y="18" width="6" height="6" rx="1" fill="var(--nc3)"/><rect x="14" y="25" width="6" height="6" rx="1" fill="var(--nc4)"/><rect x="21" y="25" width="6" height="6" rx="1" fill="var(--nc4)"/><rect x="28" y="25" width="6" height="6" rx="1" fill="var(--nc3)"/><g font-size="6" font-weight="700"><text x="6" y="9.5" fill="var(--nc1)">2</text><text x="3" y="16.5" fill="var(--nc1)">1</text><text x="8" y="16.5" fill="var(--nc3)">1</text><text x="6" y="23.5" fill="var(--nc3)">2</text><text x="3" y="30.5" fill="var(--nc4)">2</text><text x="8" y="30.5" fill="var(--nc3)">1</text></g></svg>',
    rules: [
      'Los números de cada fila y columna indican, en orden, la longitud y el color de los bloques de esa línea.',
      'Entre dos bloques del mismo color hay al menos una casilla vacía. Si son de colores distintos, pueden ir pegados.',
      'Todos se resuelven línea a línea, solo con lógica: nunca hace falta adivinar.',
    ],
    controls: [
      'Elige un color bajo el tablero y toca o arrastra para pintar. Clic derecho (o ✕ Vacía) marca una casilla vacía.',
      'La tecla X pasa al siguiente color.',
      'Una pista se atenúa cuando su línea ya cuadra.',
    ],
    generate,
    create: (host, ctx) => LG.nonogram.board(host, ctx, generate(ctx.difficulty, ctx.rng), VALUES.slice(0, SPEC[ctx.difficulty][1])),
  });
  LG.nonocolor = { generate, solveLine, lineSolvable };
})(typeof window !== 'undefined' ? window : globalThis);
