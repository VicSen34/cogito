// Recorrido: draw one path from 1 that visits every cell exactly once,
// passing the numbered cells in order and ending on the last number.
(function (root) {
  const LG = root.LG;
  const SPEC = { easy: { n: 5, k: 8 }, medium: { n: 6, k: 9 }, hard: { n: 7, k: 10 }, expert: { n: 8, k: 11 } };

  // Random Hamiltonian path on an n×n grid via "backbite" moves on a snake path.
  function hamiltonian(n, rng) {
    let path = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) path.push(r * n + (r % 2 ? n - 1 - c : c));
    const N = n * n;
    for (let step = 0; step < N * 40; step++) {
      if (rng.next() < 0.5) path.reverse();
      const end = path[N - 1];
      const pos = new Map(path.map((c, j) => [c, j]));
      const opts = LG.nbrs(end, n).filter((x) => x !== path[N - 2]);
      const x = rng.pick(opts);
      const j = pos.get(x);
      // Link end to x and reverse the tail after x.
      path = path.slice(0, j + 1).concat(path.slice(j + 1).reverse());
    }
    return path;
  }

  function generate(difficulty, rng) {
    const { n, k } = SPEC[difficulty], N = n * n;
    const path = hamiltonian(n, rng);
    // Checkpoints: both ends plus k-2 spread-out stops in between.
    const idx = new Set([0, N - 1]);
    const gap = (N - 1) / (k - 1);
    for (let t = 1; t < k - 1; t++) {
      const base = Math.round(t * gap), jitter = Math.floor(gap / 3);
      idx.add(Math.min(N - 2, Math.max(1, base + rng.int(2 * jitter + 1) - jitter)));
    }
    const stops = [...idx].sort((a, b) => a - b);
    const num = new Array(N).fill(0);
    stops.forEach((j, t) => (num[path[j]] = t + 1));
    return { n, k: stops.length, path, num };
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, k, path: sol, num } = generate(ctx.difficulty, ctx.rng);
    const N = n * n, first = num.indexOf(1), lastCell = num.indexOf(k);
    let path = ctx.saved ? ctx.saved.p.slice() : [first];
    let hist = [], done = false, before = null;
    const hinted = new Set();

    const board = el('div', { class: 'zgrid', style: `--n:${n}` });
    const cells = LG.range(N).map((i) => {
      const c = el('div', { class: 'zcell', 'data-i': i }, num[i] ? el('span', { class: 'znum' }, num[i]) : null);
      board.append(c);
      return c;
    });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`);
    svg.setAttribute('class', 'zline');
    board.prepend(svg);
    const status = el('p', { class: 'cstatus' });
    host.append(el('div', { class: 'cwrap' }, board, status));

    const nextNum = () => path.reduce((m, i) => Math.max(m, num[i]), 0) + 1;
    const adj = (a, b) => LG.nbrs(a, n).includes(b);
    function render() {
      const on = new Set(path);
      cells.forEach((c, i) => {
        c.classList.toggle('on', on.has(i));
        c.classList.toggle('head', i === path[path.length - 1] && !done);
        c.classList.toggle('next', !done && num[i] === nextNum());
      });
      svg.replaceChildren();
      if (path.length > 1) {
        const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        pl.setAttribute('points', path.map((i) => `${(i % n) + 0.5},${((i / n) | 0) + 0.5}`).join(' '));
        svg.append(pl);
      }
      status.textContent = `${path.length}/${N} casillas · siguiente número: ${Math.min(nextNum(), k)}`;
      board.classList.toggle('solved', done);
    }
    function extend(i) {
      const last = path[path.length - 1];
      if (path.length >= 2 && i === path[path.length - 2]) { path.pop(); return; }
      if (path.includes(i)) { path = path.slice(0, path.indexOf(i) + 1); return; }
      if (!adj(last, i) || last === lastCell) return; // the last number ends the path
      if (num[i] && num[i] !== nextNum()) { LG.flash([cells[i]], 'wrong', 600); return; }
      path.push(i);
      if (num[i]) LG.buzz(10);
    }
    LG.dragCells(board, '.zcell', {
      w: n,
      down(i) {
        if (done) return false;
        before = path.slice();
        if (path.includes(i)) path = path.slice(0, path.indexOf(i) + 1);
        else if (adj(path[path.length - 1], i)) extend(i);
        else return false;
        render();
        return true;
      },
      move(i) { extend(i); render(); },
      up() {
        if (before && before.join() !== path.join()) hist.push(before);
        before = null;
        if (!done && path.length === N && path[N - 1] === lastCell) { done = true; render(); ctx.onWin(); }
      },
    });
    render();

    return {
      save: () => ({ p: path.slice() }),
      undo() { if (done) return; const h = hist.pop(); if (h) { path = h; render(); } },
      restart() { path = [first]; hist = []; done = false; render(); },
      hint() {
        if (done) return false;
        hist.push(path.slice());
        let j = 0;
        while (j < path.length && path[j] === sol[j]) j++;
        path = sol.slice(0, Math.max(1, j));
        // Extend along the solution to the next numbered cell.
        let t = path.length;
        do { path.push(sol[t]); t++; } while (t < N && !num[sol[t - 1]]);
        path.forEach((i) => hinted.add(i));
        render();
        if (path.length === N) { done = true; render(); ctx.onWin(); }
        return true;
      },
    };
  }

  LG.register({
    id: 'recorrido',
    name: 'Recorrido',
    cat: 'caminos',
    tagline: 'Un solo trazo por todas las casillas, pasando por los números en orden.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 5×5', medium: 'Media 6×6', hard: 'Difícil 7×7', expert: 'Experto 8×8' },
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="5" fill="currentColor" opacity=".08"/><path d="M9 9h22v11H9v11h22" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="9" cy="9" r="5" fill="currentColor"/><text x="9" y="11.6" font-size="7" text-anchor="middle" font-weight="800" fill="var(--bg)">1</text><circle cx="31" cy="31" r="5" fill="currentColor"/><text x="31" y="33.6" font-size="7" text-anchor="middle" font-weight="800" fill="var(--bg)">3</text><circle cx="9" cy="20" r="5" fill="currentColor"/><text x="9" y="22.6" font-size="7" text-anchor="middle" font-weight="800" fill="var(--bg)">2</text></svg>',
    rules: [
      'Traza un único camino que empiece en el 1 y pase por todas las casillas exactamente una vez.',
      'El camino debe pasar por los números en orden (1, 2, 3…) y terminar en el último.',
      'Solo se avanza en horizontal o vertical.',
    ],
    controls: [
      'Arrastra desde el final del camino para continuarlo; vuelve atrás para recogerlo.',
      'Toca cualquier casilla del camino para cortarlo ahí.',
      'El siguiente número que debes alcanzar parpadea.',
    ],
    generate,
    create,
  });
  LG.recorrido = { generate };
})(typeof window !== 'undefined' ? window : globalThis);
