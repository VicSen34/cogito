// Nurikabe: each number is an island of that many cells; the rest is one connected sea.
(function (root) {
  const LG = root.LG, S = LG.shade;
  const SPEC = { easy: [5, 4], medium: [7, 6], hard: [8, 7], expert: [9, 8] }; // size, largest island

  // clue: cell -> island size (0 when there is no number)
  function islandRule(n, clue) {
    const nb = S.nbrsOf(n);
    return function islands(g) {
      let moved = false;
      const N = n * n, owner = new Int16Array(N).fill(-1), full = [];
      for (const c of S.groups(n, (i) => g[i] === 0)) {
        const nums = c.filter((i) => clue[i]);
        if (nums.length > 1) return null;
        if (!nums.length) continue;
        if (c.length > clue[nums[0]]) return null;
        c.forEach((i) => (owner[i] = nums[0]));
        full.push(c);
      }
      // Cells that touch two different islands, or one that is already complete, are sea.
      const touch = (i, except) => nb[i].some((j) => owner[j] >= 0 && owner[j] !== except);
      for (const c of full) {
        const id = owner[c[0]], complete = c.length === clue[id];
        for (const i of c) for (const j of nb[i]) {
          if (g[j] < 0 && (complete || touch(j, id))) { g[j] = 1; moved = true; }
        }
      }
      // How far can each island still grow?
      const reach = new Uint8Array(N);
      for (const c of full) {
        const id = owner[c[0]], seen = new Set(c);
        let edge = c;
        for (let d = clue[id] - c.length; d > 0 && edge.length; d--) {
          const next = [];
          for (const i of edge) for (const j of nb[i]) {
            if (seen.has(j) || g[j] === 1 || owner[j] >= 0 || touch(j, id)) continue;
            seen.add(j);
            next.push(j);
          }
          edge = next;
        }
        if (seen.size < clue[id]) return null;
        for (const i of seen) {
          reach[i] = 1;
          if (seen.size === clue[id] && g[i] < 0) { g[i] = 0; moved = true; }
        }
      }
      for (let i = 0; i < N; i++) {
        if (reach[i] || g[i] === 1) continue;
        if (g[i] === 0) return null;
        g[i] = 1;
        moved = true;
      }
      return moved;
    };
  }

  // Returns the grid with everything that logic can settle, or null if impossible.
  function solve(n, clue) {
    const g = new Int8Array(n * n).fill(-1);
    clue.forEach((c, i) => c && (g[i] = 0));
    return S.deduce(g, [islandRule(n, clue), ...S.wallRules(n)], true) ? Array.from(g) : null;
  }

  function generate(difficulty, rng) {
    const [n, max] = SPEC[difficulty], N = n * n;
    // One number per island; islands that did not change keep theirs.
    const number = (sol, prev, anew) => {
      const clue = new Array(N).fill(0);
      for (const c of S.groups(n, (i) => sol[i] === 0)) {
        const old = prev ? c.filter((i) => prev[i] === c.length) : [];
        clue[old.length === 1 && !c.includes(anew) ? old[0] : rng.pick(c)] = c.length;
      }
      return clue;
    };
    const unsolved = (clue) => LG.range(N).filter(((g) => (i) => g[i] < 0)(solve(n, clue)));
    for (;;) {
      let sol = S.breakPools(new Array(N).fill(1), n, rng, max);
      if (!sol) continue;
      let clue = number(sol), open = unsolved(clue);
      // Rework the ambiguous areas until logic alone solves the whole board.
      for (let k = 0; k < 150 && open.length; k++) {
        const at = rng.pick(open);
        let next = sol, anew = -1;
        const near = S.groups(n, (i) => sol[i] === 0).filter((c) => c.some((i) => i === at || LG.nbrs(i, n).includes(at)));
        if (!near.length) { open = open.filter((i) => i !== at); continue; }
        const isle = rng.pick(near);
        if (rng.next() < 0.35) anew = isle[0];
        else {
          next = sol.slice();
          isle.forEach((i) => (next[i] = 1));
          next = S.breakPools(next, n, rng, max);
          if (!next) continue;
        }
        const c2 = number(next, clue, anew), o2 = unsolved(c2);
        if (o2.length <= open.length) { sol = next; clue = c2; open = o2; }
      }
      if (!unsolved(clue).length) return { n, solution: sol, clue };
    }
  }

  function create(host, ctx) {
    const { n, solution, clue } = generate(ctx.difficulty, ctx.rng);
    const pools = S.markPools(n);
    return S.board(host, ctx, {
      n, solution,
      label: (i) => clue[i] || null,
      locked: (i) => clue[i] > 0,
      mark(st, set) {
        pools(st, set, ctx.live);
        const isle = (test) => {
          const size = {};
          for (const c of S.groups(n, test)) { const k = c.filter((i) => clue[i]); k.forEach((i) => (size[i] = k.length > 1 ? Infinity : c.length)); }
          return size;
        };
        const sure = isle((i) => st[i] === 2 || clue[i]), room = isle((i) => st[i] !== 1);
        clue.forEach((c, i) => {
          if (!c) return;
          set(i, 'ok', room[i] === c);
          set(i, 'over', ctx.live && (sure[i] > c || room[i] < c));
        });
      },
    });
  }

  LG.register({
    id: 'nurikabe',
    name: 'Nurikabe',
    cat: 'pintar',
    tagline: 'Pinta el mar y deja islas del tamaño que marca cada número.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 5×5', medium: 'Media 7×7', hard: 'Difícil 8×8', expert: 'Experto 9×9' },
    icon: '<svg viewBox="0 0 40 40"><g fill="currentColor"><rect x="4" y="4" width="10" height="10" rx="1.5"/><rect x="15" y="4" width="10" height="10" rx="1.5"/><rect x="26" y="4" width="10" height="10" rx="1.5"/><rect x="4" y="15" width="10" height="10" rx="1.5"/><rect x="4" y="26" width="10" height="10" rx="1.5"/><rect x="15" y="26" width="10" height="10" rx="1.5"/></g><path d="M16.5 15h18A1.5 1.5 0 0 1 36 16.5v18a1.5 1.5 0 0 1-1.5 1.5h-7a1.5 1.5 0 0 1-1.5-1.5V25h-9.5a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 16.5 15z" fill="var(--accent)"/><text x="20.5" y="23" font-size="8.5" text-anchor="middle" font-weight="800" fill="var(--accent-ink)">3</text></svg>',
    rules: [
      'Cada número pertenece a una isla blanca con exactamente ese número de casillas, contando la suya.',
      'Cada isla tiene un solo número, y dos islas nunca se tocan por un lado (en diagonal sí pueden).',
      'Todo lo que pintas es mar: debe quedar conectado en una sola pieza y sin bloques pintados de 2×2.',
      'La solución es única y se llega a ella con lógica.',
    ],
    controls: [
      'Toca o arrastra para pintar mar. Clic derecho (o el modo «Marcar vacía») marca una casilla como isla.',
      'La tecla X cambia de modo; en el móvil usa el selector bajo el tablero.',
      'Empieza por los 1 (todo su alrededor es mar) y por las casillas que separan dos números cercanos.',
    ],
    generate,
    create,
  });
  LG.nurikabe = { generate, solve };
})(typeof window !== 'undefined' ? window : globalThis);
