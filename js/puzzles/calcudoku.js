(function (root) {
  const LG = root.LG;
  const pop = LG.popcount;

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

  function neighbors(i, n) {
    const r = (i / n) | 0, c = i % n, out = [];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }

  function satisfies(op, t, v) {
    switch (op) {
      case '+': return v.reduce((a, b) => a + b, 0) === t;
      case '×': return v.reduce((a, b) => a * b, 1) === t;
      case '−': return Math.abs(v[0] - v[1]) === t;
      case '÷': { const hi = Math.max(...v), lo = Math.min(...v); return hi % lo === 0 && hi / lo === t; }
      default: return v[0] === t;
    }
  }

  // All value tuples a cage could take (respecting row/column distinctness inside the cage).
  function tuplesFor(cage, n) {
    const { cells, op, t } = cage, out = [], cur = [];
    (function rec(j) {
      if (j === cells.length) { if (satisfies(op, t, cur)) out.push(cur.slice()); return; }
      const r = (cells[j] / n) | 0, c = cells[j] % n;
      for (let v = 1; v <= n; v++) {
        let ok = true;
        for (let k = 0; k < j && ok; k++) {
          const rk = (cells[k] / n) | 0, ck = cells[k] % n;
          if (cur[k] === v && (rk === r || ck === c)) ok = false;
        }
        if (!ok) continue;
        cur[j] = v;
        rec(j + 1);
      }
    })(0);
    return out;
  }

  function countSolutions(n, cages, limit) {
    const N = n * n, g = new Int8Array(N), R = new Int32Array(n), C = new Int32Array(n);
    const T = cages.map((cg) => cg.tuples || tuplesFor(cg, n));
    let count = 0;
    (function rec() {
      let best = -1, bestCnt = 99, bestMask = 0;
      for (let k = 0; k < cages.length; k++) {
        const cells = cages[k].cells, L = cells.length;
        if (cells.every((i) => g[i])) continue;
        const acc = new Int32Array(L);
        for (const t of T[k]) {
          let ok = true;
          for (let j = 0; j < L && ok; j++) {
            const i = cells[j];
            if (g[i]) ok = g[i] === t[j];
            else ok = !((R[(i / n) | 0] | C[i % n]) & (1 << t[j]));
          }
          if (ok) for (let j = 0; j < L; j++) acc[j] |= 1 << t[j];
        }
        for (let j = 0; j < L; j++) {
          const i = cells[j];
          if (g[i]) continue;
          if (!acc[j]) return false;
          const cnt = pop(acc[j]);
          if (cnt < bestCnt) { bestCnt = cnt; best = i; bestMask = acc[j]; }
        }
      }
      if (best < 0) return ++count >= limit;
      const r = (best / n) | 0, c = best % n;
      for (let v = 1; v <= n; v++) {
        const b = 1 << v;
        if (!(bestMask & b)) continue;
        g[best] = v; R[r] |= b; C[c] |= b;
        const stop = rec();
        g[best] = 0; R[r] &= ~b; C[c] &= ~b;
        if (stop) return true;
      }
      return false;
    })();
    return count;
  }

  const SPEC = {
    easy: { n: 4, max: 3, ops: 'addsub' },
    medium: { n: 5, max: 3, ops: 'all' },
    hard: { n: 6, max: 4, ops: 'all' },
    expert: { n: 7, max: 4, ops: 'all' },
  };

  function makeCages(n, sol, rng, spec) {
    const N = n * n, cageOf = new Array(N).fill(-1), groups = [];
    const pickSize = () => {
      const x = rng.next();
      const s = x < 0.07 ? 1 : x < 0.5 ? 2 : x < 0.85 ? 3 : 4;
      return Math.min(s, spec.max);
    };
    for (const s of rng.shuffle(LG.range(N))) {
      if (cageOf[s] >= 0) continue;
      const want = pickSize(), cells = [s], id = groups.length;
      cageOf[s] = id;
      while (cells.length < want) {
        const fr = [...new Set(cells.flatMap((c) => neighbors(c, n)).filter((x) => cageOf[x] < 0))];
        if (!fr.length) break;
        const x = rng.pick(fr);
        cageOf[x] = id;
        cells.push(x);
      }
      groups.push({ cells, want });
    }
    // Absorb accidental singletons (boxed in by other cages) into a small neighbor.
    for (const gp of groups) {
      if (gp.cells.length !== 1 || gp.want === 1) continue;
      const nb = neighbors(gp.cells[0], n).map((x) => groups[cageOf[x]]).filter((o) => o !== gp && o.cells.length && o.cells.length < spec.max);
      if (!nb.length) continue;
      const target = nb.sort((a, b) => a.cells.length - b.cells.length)[0];
      target.cells.push(gp.cells[0]);
      cageOf[gp.cells[0]] = groups.indexOf(target);
      gp.cells = [];
    }
    return groups.filter((gp) => gp.cells.length).map(({ cells }) => {
      cells.sort((a, b) => a - b);
      const v = cells.map((i) => sol[i]);
      let op = '', t = v[0];
      if (cells.length === 2) {
        const hi = Math.max(...v), lo = Math.min(...v);
        const opts = spec.ops === 'addsub' ? ['+', '−', '−'] : ['+', '−', '×', ...(hi % lo === 0 && lo > 1 ? ['÷', '÷', '÷'] : [])];
        op = rng.pick(opts);
        t = op === '+' ? hi + lo : op === '−' ? hi - lo : op === '×' ? hi * lo : hi / lo;
      } else if (cells.length > 2) {
        op = spec.ops === 'addsub' || rng.next() < 0.6 ? '+' : '×';
        t = op === '+' ? v.reduce((a, b) => a + b, 0) : v.reduce((a, b) => a * b, 1);
      }
      return { cells, op, t };
    });
  }

  function generate(difficulty, rng) {
    const spec = SPEC[difficulty], n = spec.n;
    for (;;) {
      const solution = latin(n, rng);
      for (let tries = 0; tries < 25; tries++) {
        const cages = makeCages(n, solution, rng, spec);
        cages.forEach((cg) => (cg.tuples = tuplesFor(cg, n)));
        if (countSolutions(n, cages, 2) === 1) {
          cages.forEach((cg) => delete cg.tuples);
          return { n, cages, solution };
        }
      }
    }
  }

  function create(host, ctx) {
    const { n, cages, solution } = generate(ctx.difficulty, ctx.rng);
    const cageOf = new Array(n * n);
    cages.forEach((cg, k) => cg.cells.forEach((i) => (cageOf[i] = k)));
    return LG.NumberGrid(host, {
      n,
      solution,
      groupOf: (i) => cageOf[i],
      label: (i) => {
        const cg = cages[cageOf[i]];
        return cg.cells[0] === i ? cg.t + cg.op : null;
      },
      extraBad: (vals) => {
        const bad = [];
        for (const cg of cages) {
          const v = cg.cells.map((i) => vals[i]);
          if (v.every(Boolean) && !satisfies(cg.op, cg.t, v)) bad.push(...cg.cells);
        }
        return bad;
      },
      onWin: ctx.onWin,
      saved: ctx.saved,
      live: ctx.live,
    });
  }

  LG.register({
    id: 'calcudoku',
    name: 'Calcudoku',
    cat: 'numeros',
    tagline: 'Sin repetir en filas ni columnas, y cada jaula suma (o multiplica) su objetivo.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="3" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".5"/><path d="M3 20h17V3M20 20v17" fill="none" stroke="currentColor" stroke-width="2.4"/><text x="5.5" y="11" font-size="7" fill="var(--accent)" font-weight="700">6+</text><text x="22.5" y="11" font-size="7" fill="currentColor" font-weight="700">2÷</text><text x="5.5" y="28" font-size="7" fill="currentColor" font-weight="700">12×</text></svg>',
    rules: [
      'Rellena una cuadrícula N×N con números del 1 al N sin repetir en ninguna fila ni columna.',
      'Los bordes gruesos marcan jaulas. Sus números deben dar el objetivo con la operación indicada.',
      'En las jaulas de − y ÷ (siempre de dos casillas) el orden no importa.',
      'Un número puede repetirse dentro de una jaula si no está en la misma fila o columna.',
    ],
    controls: [
      'Toca una casilla y luego un número.',
      'Modo notas (N) o Mayús + número para apuntar candidatos.',
      'Una jaula se pone roja cuando está llena pero no da su objetivo.',
    ],
    generate,
    create,
  });
  LG.calcudoku = { countSolutions, generate, tuplesFor, satisfies };
})(typeof window !== 'undefined' ? window : globalThis);
