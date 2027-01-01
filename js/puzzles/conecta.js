// Conecta (Numberlink): join each pair of same-coloured dots with a path,
// filling the whole board. Any full, non-crossing set of paths wins.
(function (root) {
  const LG = root.LG;
  const SPEC = { easy: { n: 5, k: 5 }, medium: { n: 6, k: 6 }, hard: { n: 8, k: 8 }, expert: { n: 9, k: 10 } };
  const COLORS = ['#e5484d', '#3e63dd', '#30a46c', '#f5d90a', '#f76b15', '#00a2c7', '#d6409f', '#8e4ec6', '#a18072', '#86ead4'];

  // Start with every cell its own path, then keep joining adjacent path ends,
  // shortest paths first, until only k paths remain.
  function generate(difficulty, rng) {
    const { n, k } = SPEC[difficulty], N = n * n;
    const maxLen = Math.ceil((N / k) * 1.9);
    for (;;) {
      let paths = LG.range(N).map((i) => [i]);
      const owner = LG.range(N);
      let alive = N, stuck = false;
      while (alive > k && !stuck) {
        const live = paths.map((p, id) => [p, id]).filter(([p]) => p);
        rng.shuffle(live);
        live.sort((a, b) => a[0].length - b[0].length);
        stuck = true;
        for (const [P, pid] of live) {
          const ends = P.length === 1 ? [P[0]] : [P[0], P[P.length - 1]];
          const opts = [];
          for (const e of ends) {
            for (const f of LG.nbrs(e, n)) {
              const qid = owner[f], Q = paths[qid];
              if (qid === pid || (Q[0] !== f && Q[Q.length - 1] !== f)) continue;
              if (P.length + Q.length > maxLen) continue;
              opts.push([e, f, qid]);
            }
          }
          if (!opts.length) continue;
          const [e, f, qid] = rng.pick(opts);
          const A = P[P.length - 1] === e ? P : P.slice().reverse();
          const Q = paths[qid], B = Q[0] === f ? Q : Q.slice().reverse();
          const merged = A.concat(B);
          paths[pid] = merged;
          paths[qid] = null;
          merged.forEach((i) => (owner[i] = pid));
          alive--;
          stuck = false;
          break;
        }
      }
      const final = paths.filter(Boolean);
      if (final.length !== k || final.some((p) => p.length < 3)) continue;
      // Reject paths that touch themselves side by side: they make dull, ambiguous boards.
      const hugs = final.some((p) => {
        const pos = new Map(p.map((c, j) => [c, j]));
        return p.some((c, j) => LG.nbrs(c, n).some((d) => pos.has(d) && Math.abs(pos.get(d) - j) > 1));
      });
      if (hugs && rng.next() < 0.85) continue;
      rng.shuffle(final);
      return { n, k, paths: final };
    }
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, k, paths: sol } = generate(ctx.difficulty, ctx.rng);
    const N = n * n;
    const endOf = new Array(N).fill(-1); // colour of the dot on this cell
    sol.forEach((p, c) => { endOf[p[0]] = c; endOf[p[p.length - 1]] = c; });
    let paths = LG.range(k).map(() => []);
    if (ctx.saved) paths = ctx.saved.p.map((p) => p.slice());
    let hist = [], done = false, cur = -1, before = null;
    const hinted = new Set();

    const board = el('div', { class: 'cgrid', style: `--n:${n}` });
    const cells = LG.range(N).map((i) => {
      const c = el('div', { class: 'ccell', 'data-i': i });
      if (endOf[i] >= 0) c.append(el('span', { class: 'cdot', style: `--col:${COLORS[endOf[i]]}` }));
      board.append(c);
      return c;
    });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('class', 'clines');
    board.append(svg);
    const status = el('p', { class: 'cstatus' });
    host.append(el('div', { class: 'cwrap' }, board, status));

    const ownerMap = () => {
      const o = new Array(N).fill(-1);
      paths.forEach((p, c) => p.forEach((i) => (o[i] = c)));
      return o;
    };
    const isDone = (c) => {
      const p = paths[c];
      return p.length > 1 && endOf[p[0]] === c && endOf[p[p.length - 1]] === c && p[0] !== p[p.length - 1];
    };
    const adj = (a, b) => LG.nbrs(a, n).includes(b);

    function render() {
      const own = ownerMap();
      let filled = 0, linked = 0;
      for (let i = 0; i < N; i++) {
        const c = own[i];
        if (c >= 0 || endOf[i] >= 0) filled++;
        cells[i].style.setProperty('--fill', c >= 0 ? COLORS[c] : 'transparent');
        cells[i].classList.toggle('on', c >= 0);
      }
      svg.replaceChildren();
      paths.forEach((p, c) => {
        if (isDone(c)) linked++;
        if (p.length < 2) return;
        const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        pl.setAttribute('points', p.map((i) => `${(i % n) + 0.5},${((i / n) | 0) + 0.5}`).join(' '));
        pl.setAttribute('stroke', COLORS[c]);
        pl.setAttribute('class', isDone(c) ? 'done' : '');
        svg.append(pl);
      });
      const pct = Math.round((filled / N) * 100);
      status.textContent = `Conexiones ${linked}/${k} · Relleno ${pct}%`;
      board.classList.toggle('solved', done);
      return { linked, pct };
    }

    function cutAt(c, i) {
      const p = paths[c], j = p.indexOf(i);
      if (j >= 0) paths[c] = p.slice(0, j);
    }
    LG.dragCells(board, '.ccell', {
      w: n,
      down(i) {
        if (done) return false;
        before = paths.map((p) => p.slice());
        if (endOf[i] >= 0) { cur = endOf[i]; paths[cur] = [i]; }
        else {
          cur = ownerMap()[i];
          if (cur < 0) return false;
          const p = paths[cur];
          paths[cur] = p.slice(0, p.indexOf(i) + 1);
        }
        render();
        return true;
      },
      move(i) {
        if (cur < 0) return;
        const p = paths[cur], last = p[p.length - 1];
        if (p.length >= 2 && i === p[p.length - 2]) { p.pop(); render(); return; }
        if (p.includes(i)) { paths[cur] = p.slice(0, p.indexOf(i) + 1); render(); return; }
        if (!adj(last, i) || isDone(cur)) return;
        if (endOf[i] >= 0 && endOf[i] !== cur) return;
        if (endOf[i] === cur && i === p[0]) return;
        const o = ownerMap()[i];
        if (o >= 0 && o !== cur) cutAt(o, i);
        p.push(i);
        if (endOf[i] === cur) LG.buzz(12);
        render();
      },
      up() {
        cur = -1;
        if (before && JSON.stringify(before) !== JSON.stringify(paths)) hist.push(before);
        before = null;
        checkWin();
      },
    });

    function checkWin() {
      const { linked, pct } = render();
      if (!done && linked === k && pct === 100) { done = true; render(); ctx.onWin(); }
    }
    render();

    return {
      save: () => ({ p: paths.map((p) => p.slice()) }),
      undo() { if (done) return; const h = hist.pop(); if (h) { paths = h; render(); } },
      restart() { paths = LG.range(k).map(() => []); hist = []; hinted.clear(); done = false; render(); },
      check() {
        const own = ownerMap();
        const empty = LG.range(N).filter((i) => own[i] < 0 && endOf[i] < 0);
        const open = LG.range(k).filter((c) => !isDone(c));
        LG.flash(empty.map((i) => cells[i]), 'wrong');
        if (!empty.length && !open.length) return 'Todo correcto';
        return `${open.length ? `Faltan ${open.length} conexion${open.length === 1 ? '' : 'es'}` : 'Todas conectadas'}${empty.length ? ` · ${empty.length} casilla${empty.length === 1 ? '' : 's'} vacía${empty.length === 1 ? '' : 's'}` : ''}`;
      },
      hint() {
        if (done) return false;
        const same = (c) => JSON.stringify(paths[c]) === JSON.stringify(sol[c]) || JSON.stringify(paths[c]) === JSON.stringify(sol[c].slice().reverse());
        const todo = LG.range(k).filter((c) => !same(c));
        if (!todo.length) return false;
        hist.push(paths.map((p) => p.slice()));
        const c = todo.find((x) => !hinted.has(x)) ?? todo[0];
        const cellsOf = new Set(sol[c]);
        paths.forEach((p, d) => { if (d !== c) { const j = p.findIndex((i) => cellsOf.has(i)); if (j >= 0) paths[d] = p.slice(0, j); } });
        paths[c] = sol[c].slice();
        hinted.add(c);
        checkWin();
        return true;
      },
    };
  }

  LG.register({
    id: 'conecta',
    name: 'Conecta',
    cat: 'rapidos',
    tagline: 'Une cada pareja de colores y llena todo el tablero sin cruzar caminos.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 5×5', medium: 'Media 6×6', hard: 'Difícil 8×8', expert: 'Experto 9×9' },
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="5" fill="currentColor" opacity=".08"/><path d="M9 9h22v9H9v13h11" fill="none" stroke="#e5484d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="9" r="4.5" fill="#e5484d"/><circle cx="20" cy="31" r="4.5" fill="#e5484d"/><path d="M31 26v5" stroke="#3e63dd" stroke-width="5" stroke-linecap="round"/><circle cx="31" cy="25" r="4.5" fill="#3e63dd"/><circle cx="31" cy="32" r="4.5" fill="#3e63dd"/></svg>',
    rules: [
      'Une cada par de puntos del mismo color con un camino.',
      'Los caminos van en horizontal o vertical y no pueden cruzarse ni bifurcarse.',
      'Para ganar, todas las parejas deben estar unidas y no puede quedar ninguna casilla vacía.',
    ],
    controls: [
      'Arrastra desde un punto para trazar su camino. Vuelve atrás para recogerlo.',
      'Arrastra desde un camino a medias para continuarlo; pasar por encima de otro lo corta.',
    ],
    generate,
    create,
  });
  LG.conecta = { generate };
})(typeof window !== 'undefined' ? window : globalThis);
