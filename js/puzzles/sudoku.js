(function (root) {
  const LG = root.LG;
  const ALL = 0x3fe; // bits 1..9
  const pop = LG.popcount;

  const UNITS = [];
  for (let r = 0; r < 9; r++) UNITS.push(LG.range(9).map((c) => r * 9 + c));
  for (let c = 0; c < 9; c++) UNITS.push(LG.range(9).map((r) => r * 9 + c));
  for (let b = 0; b < 9; b++) {
    const br = Math.floor(b / 3) * 3, bc = (b % 3) * 3;
    UNITS.push(LG.range(9).map((k) => (br + Math.floor(k / 3)) * 9 + bc + (k % 3)));
  }
  const BOXES = UNITS.slice(18);
  const boxOf = (i) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
  const digits = (m) => LG.range(9).map((k) => k + 1).filter((d) => m & (1 << d));

  // Counts solutions up to `limit`. With `rng`, explores candidates randomly
  // (used to build a random full grid). The first solution is pushed into `out`.
  function countSolutions(grid, limit, rng, out) {
    const g = grid.slice(), R = new Int32Array(9), C = new Int32Array(9), B = new Int32Array(9);
    for (let i = 0; i < 81; i++) {
      if (!g[i]) continue;
      const b = 1 << g[i], r = (i / 9) | 0, c = i % 9, x = boxOf(i);
      if ((R[r] | C[c] | B[x]) & b) return 0;
      R[r] |= b; C[c] |= b; B[x] |= b;
    }
    let count = 0;
    (function rec() {
      let best = -1, bm = 0, bc = 10;
      for (let i = 0; i < 81; i++) {
        if (g[i]) continue;
        const m = ALL & ~(R[(i / 9) | 0] | C[i % 9] | B[boxOf(i)]);
        const k = pop(m);
        if (k < bc) { bc = k; best = i; bm = m; if (k <= 1) break; }
      }
      if (best < 0) {
        count++;
        if (out && count === 1) out.push(...g);
        return count >= limit;
      }
      if (bc === 0) return false;
      const ds = digits(bm);
      if (rng) rng.shuffle(ds);
      const r = (best / 9) | 0, c = best % 9, x = boxOf(best);
      for (const d of ds) {
        const b = 1 << d;
        g[best] = d; R[r] |= b; C[c] |= b; B[x] |= b;
        const stop = rec();
        g[best] = 0; R[r] &= ~b; C[c] &= ~b; B[x] &= ~b;
        if (stop) return true;
      }
      return false;
    })();
    return count;
  }

  // ---------- Human-style technique solver, used to grade puzzles ----------
  const PEERS = LG.range(81).map((i) => {
    const s = new Set();
    for (const u of UNITS) if (u.includes(i)) u.forEach((j) => j !== i && s.add(j));
    return [...s];
  });
  const isPeer = LG.range(81).map((i) => { const a = new Uint8Array(81); PEERS[i].forEach((j) => (a[j] = 1)); return a; });
  const ROWS = UNITS.slice(0, 9), COLS = UNITS.slice(9, 18);
  const rowOf = (i) => (i / 9) | 0, colOf = (i) => i % 9;
  function combos(arr, k) {
    const out = [];
    (function rec(s, cur) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (let j = s; j < arr.length; j++) { cur.push(arr[j]); rec(j + 1, cur); cur.pop(); }
    })(0, []);
    return out;
  }

  function nakedSingle(S) {
    let moved = false;
    for (let i = 0; i < 81; i++) if (!S.g[i] && pop(S.cand[i]) === 1) { S.place(i, digits(S.cand[i])[0]); moved = true; }
    return moved;
  }
  function hiddenSingle(S) {
    for (const u of UNITS) {
      for (let d = 1; d <= 9; d++) {
        const pos = u.filter((i) => !S.g[i] && S.cand[i] & (1 << d));
        if (pos.length === 1) { S.place(pos[0], d); return true; }
      }
    }
    return false;
  }
  function lockedCandidates(S) {
    let moved = false;
    for (let d = 1; d <= 9; d++) {
      const b = 1 << d;
      // Pointing: a box's candidates for d lie on one line.
      for (const box of BOXES) {
        const pos = box.filter((i) => !S.g[i] && S.cand[i] & b);
        if (pos.length < 2) continue;
        for (const [lineOf, lines] of [[rowOf, ROWS], [colOf, COLS]]) {
          if (pos.every((i) => lineOf(i) === lineOf(pos[0]))) {
            for (const j of lines[lineOf(pos[0])]) if (!box.includes(j)) moved = S.elim(j, b) || moved;
          }
        }
      }
      // Claiming: a line's candidates for d lie in one box.
      for (const line of ROWS.concat(COLS)) {
        const pos = line.filter((i) => !S.g[i] && S.cand[i] & b);
        if (pos.length < 2 || !pos.every((i) => boxOf(i) === boxOf(pos[0]))) continue;
        for (const j of BOXES[boxOf(pos[0])]) if (!line.includes(j)) moved = S.elim(j, b) || moved;
      }
      if (moved) return true;
    }
    return false;
  }
  const nakedSubset = (k) => (S) => {
    for (const u of UNITS) {
      const cells = u.filter((i) => !S.g[i] && pop(S.cand[i]) >= 2 && pop(S.cand[i]) <= k);
      for (const set of combos(cells, k)) {
        const mask = set.reduce((m, i) => m | S.cand[i], 0);
        if (pop(mask) !== k) continue;
        let moved = false;
        for (const j of u) if (!set.includes(j)) moved = S.elim(j, mask) || moved;
        if (moved) return true;
      }
    }
    return false;
  };
  const hiddenSubset = (k) => (S) => {
    for (const u of UNITS) {
      const ds = [];
      for (let d = 1; d <= 9; d++) {
        const n = u.filter((i) => !S.g[i] && S.cand[i] & (1 << d)).length;
        if (n >= 2 && n <= k) ds.push(d);
      }
      for (const set of combos(ds, k)) {
        const pos = new Set();
        for (const d of set) u.forEach((i) => !S.g[i] && S.cand[i] & (1 << d) && pos.add(i));
        if (pos.size !== k) continue;
        const keep = set.reduce((m, d) => m | (1 << d), 0);
        let moved = false;
        for (const i of pos) moved = S.elim(i, ALL & ~keep) || moved;
        if (moved) return true;
      }
    }
    return false;
  };
  const fish = (k) => (S) => {
    for (let d = 1; d <= 9; d++) {
      const b = 1 << d;
      for (const [base, cross, crossOf] of [[ROWS, COLS, colOf], [COLS, ROWS, rowOf]]) {
        const lines = [];
        base.forEach((line, li) => {
          const xs = line.filter((i) => !S.g[i] && S.cand[i] & b).map(crossOf);
          if (xs.length >= 2 && xs.length <= k) lines.push([li, xs]);
        });
        for (const set of combos(lines, k)) {
          const xs = new Set(set.flatMap(([, x]) => x));
          if (xs.size !== k) continue;
          const chosen = new Set(set.map(([li]) => li));
          let moved = false;
          for (const x of xs) cross[x].forEach((j, li) => { if (!chosen.has(li)) moved = S.elim(j, b) || moved; });
          if (moved) return true;
        }
      }
    }
    return false;
  };
  function xyWing(S) {
    for (let p = 0; p < 81; p++) {
      if (S.g[p] || pop(S.cand[p]) !== 2) continue;
      const wings = PEERS[p].filter((j) => !S.g[j] && pop(S.cand[j]) === 2 && pop(S.cand[j] & S.cand[p]) === 1);
      for (const a of wings) {
        const z = S.cand[a] & ~S.cand[p];
        const other = S.cand[p] & ~S.cand[a]; // the pivot digit a doesn't share
        for (const c of wings) {
          if (c === a || S.cand[c] !== (other | z)) continue;
          let moved = false;
          for (let j = 0; j < 81; j++) if (j !== a && j !== c && isPeer[a][j] && isPeer[c][j]) moved = S.elim(j, z) || moved;
          if (moved) return true;
        }
      }
    }
    return false;
  }

  const TECH_ES = {
    'Naked single': 'Single desnudo', 'Hidden single': 'Single oculto', 'Locked candidates': 'Candidatos bloqueados',
    'Naked pair': 'Pareja desnuda', 'Hidden pair': 'Pareja oculta', 'Naked triple': 'Trío desnudo', 'Hidden triple': 'Trío oculto',
    'X-Wing': 'X-Wing', 'XY-Wing': 'XY-Wing', 'Swordfish': 'Swordfish',
  };
  // Ordered from easiest to hardest; the level drives difficulty grading.
  const TECHNIQUES = [
    ['Naked single', 1, nakedSingle],
    ['Hidden single', 2, hiddenSingle],
    ['Locked candidates', 3, lockedCandidates],
    ['Naked pair', 3, nakedSubset(2)],
    ['Hidden pair', 3, hiddenSubset(2)],
    ['Naked triple', 4, nakedSubset(3)],
    ['Hidden triple', 4, hiddenSubset(3)],
    ['X-Wing', 4, fish(2)],
    ['XY-Wing', 4, xyWing],
    ['Swordfish', 4, fish(3)],
  ];

  // Solves like a person would, using techniques up to maxLevel.
  function grade(grid, maxLevel) {
    const g = grid.slice(), cand = new Int32Array(81);
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      let m = ALL;
      for (const p of PEERS[i]) if (g[p]) m &= ~(1 << g[p]);
      cand[i] = m;
    }
    const S = {
      g, cand,
      place(i, d) { g[i] = d; cand[i] = 0; for (const p of PEERS[i]) cand[p] &= ~(1 << d); },
      elim(i, mask) { if (g[i] || !(cand[i] & mask)) return false; cand[i] &= ~mask; return true; },
    };
    const used = new Set();
    let level = 0;
    for (;;) {
      if (g.every(Boolean)) return { solved: true, level, used: [...used], grid: g };
      for (let i = 0; i < 81; i++) if (!g[i] && !cand[i]) return { solved: false, level, used: [...used] };
      const t = TECHNIQUES.find(([, lv, fn]) => lv <= maxLevel && fn(S));
      if (!t) return { solved: false, level, used: [...used] };
      used.add(t[0]);
      level = Math.max(level, t[1]);
    }
  }

  // max: hardest technique level allowed; need: level the puzzle must require.
  const SPEC = {
    easy: { clues: 40, max: 1 },
    medium: { clues: 32, max: 2 },
    hard: { clues: 26, max: 3, need: 3 },
    expert: { clues: 22, max: 4, need: 3 },
    master: { clues: 21, max: 4, need: 4 },
  };

  function carve(spec, rng) {
    const solution = [];
    countSolutions(new Array(81).fill(0), 1, rng, solution);
    const puzzle = solution.slice();
    let clues = 81;
    for (const i of rng.shuffle(LG.range(81))) {
      if (clues <= spec.clues) break;
      const v = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) === 1 && grade(puzzle, spec.max).solved) clues--;
      else puzzle[i] = v;
    }
    return { puzzle, solution };
  }

  function generate(difficulty, rng) {
    const spec = SPEC[difficulty];
    let fallback = null;
    for (let t = 0; t < (spec.need ? 150 : 1); t++) {
      const r = carve(spec, rng);
      const gr = grade(r.puzzle, spec.max);
      r.techniques = TECHNIQUES.map(([name]) => name).filter((n) => gr.used.includes(n));
      r.level = gr.level;
      if (!spec.need || gr.level >= spec.need) return r;
      fallback = r;
    }
    return fallback;
  }

  LG.register({
    id: 'sudoku',
    name: 'Sudoku',
    cat: 'numeros',
    tagline: 'El clásico. Del 1 al 9 sin repetir en fila, columna ni caja.',
    difficulties: ['easy', 'medium', 'hard', 'expert', 'master'],
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M14.3 3v34M25.7 3v34M3 14.3h34M3 25.7h34" stroke="currentColor" stroke-width="1.2" opacity=".55"/><text x="8.6" y="12.4" font-size="8" text-anchor="middle" fill="currentColor" font-weight="700">5</text><text x="20" y="23.8" font-size="8" text-anchor="middle" fill="var(--accent)" font-weight="700">3</text><text x="31.4" y="35.2" font-size="8" text-anchor="middle" fill="currentColor" font-weight="700">8</text></svg>',
    rules: [
      'Rellena cada casilla vacía con un número del 1 al 9.',
      'Cada fila, cada columna y cada caja de 3×3 debe contener todos los números una sola vez.',
      'Cada puzle tiene una única solución, alcanzable con lógica pura y sin adivinar.',
      'Fácil y Media solo necesitan «singles». Difícil necesita candidatos bloqueados o parejas. Maestro exige alguna técnica avanzada: tríos, X-Wing, XY-Wing o Swordfish.',
    ],
    controls: [
      'Toca una casilla y luego un número.',
      'Modo notas (botón Notas o tecla N; también Mayús + número) para apuntar candidatos.',
      'Flechas para moverte · Retroceso borra · Ctrl+Z deshace.',
    ],
    generate,
    create(host, ctx) {
      const { puzzle, solution, techniques } = generate(ctx.difficulty, ctx.rng);
      const inst = LG.NumberGrid(host, { n: 9, givens: puzzle, solution, groupOf: boxOf, boxes: BOXES, onWin: ctx.onWin, saved: ctx.saved, live: ctx.live });
      inst.info = { label: 'Técnicas que necesita', items: techniques.map((t) => TECH_ES[t] || t) };
      return inst;
    },
  });
  LG.sudoku = { countSolutions, generate, grade };
})(typeof window !== 'undefined' ? window : globalThis);
