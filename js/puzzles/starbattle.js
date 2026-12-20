(function (root) {
  const LG = root.LG;

  function solutionPerm(n, rng) {
    const p = [], used = new Array(n).fill(false);
    (function rec(r) {
      if (r === n) return true;
      for (const c of rng.shuffle(LG.range(n))) {
        if (used[c] || (r > 0 && Math.abs(c - p[r - 1]) < 2)) continue;
        used[c] = true; p[r] = c;
        if (rec(r + 1)) return true;
        used[c] = false;
      }
      return false;
    })(0);
    return p;
  }

  // Grow one region outward from each star until the grid is covered.
  function growRegions(n, perm, rng) {
    const reg = new Array(n * n).fill(-1);
    perm.forEach((c, r) => (reg[r * n + c] = r));
    const members = perm.map((c, r) => [r * n + c]);
    const nbrs = (i) => {
      const r = (i / n) | 0, c = i % n, o = [];
      if (r > 0) o.push(i - n);
      if (r < n - 1) o.push(i + n);
      if (c > 0) o.push(i - 1);
      if (c < n - 1) o.push(i + 1);
      return o;
    };
    let left = n * n - n;
    while (left) {
      const k = rng.int(n);
      const fr = members[k].flatMap(nbrs).filter((x) => reg[x] < 0);
      if (!fr.length) continue;
      const x = rng.pick(fr);
      reg[x] = k;
      members[k].push(x);
      left--;
    }
    return reg;
  }

  // Visits solutions (as column-per-row arrays); stops when visit returns true.
  function search(n, reg, visit) {
    const usedC = new Array(n).fill(false), usedR = new Array(n).fill(false), p = [];
    (function rec(r) {
      if (r === n) return visit(p);
      for (let c = 0; c < n; c++) {
        const g = reg[r * n + c];
        if (usedC[c] || usedR[g] || (r > 0 && Math.abs(c - p[r - 1]) < 2)) continue;
        usedC[c] = usedR[g] = true; p[r] = c;
        const stop = rec(r + 1);
        usedC[c] = usedR[g] = false;
        if (stop) return true;
      }
      return false;
    })(0);
  }

  function countSolutions(n, reg, limit) {
    let count = 0;
    search(n, reg, () => ++count >= limit);
    return count;
  }

  function otherSolution(n, reg, perm) {
    let found = null;
    search(n, reg, (p) => (p.some((c, r) => c !== perm[r]) ? ((found = p.slice()), true) : false));
    return found;
  }

  // Is region g still connected if cell x leaves it?
  function connectedWithout(n, reg, g, x) {
    const cells = [];
    for (let i = 0; i < n * n; i++) if (reg[i] === g && i !== x) cells.push(i);
    const seen = new Set([cells[0]]), q = [cells[0]];
    while (q.length) {
      const i = q.pop(), r = (i / n) | 0, c = i % n;
      for (const j of [r > 0 && i - n, r < n - 1 && i + n, c > 0 && i - 1, c < n - 1 && i + 1]) {
        if (j !== false && reg[j] === g && j !== x && !seen.has(j)) { seen.add(j); q.push(j); }
      }
    }
    return seen.size === cells.length;
  }

  const SIZE = { easy: 6, medium: 7, hard: 8, expert: 10 };

  function generate(difficulty, rng) {
    const n = SIZE[difficulty];
    for (;;) {
      const perm = solutionPerm(n, rng);
      const isStar = (i) => perm[(i / n) | 0] === i % n;
      const regions = growRegions(n, perm, rng);
      // Repair: while another solution exists, move one of its non-solution
      // stars into a neighboring region, which breaks that solution.
      for (let step = 0; step < 400; step++) {
        const alt = otherSolution(n, regions, perm);
        if (!alt) {
          const solution = LG.range(n * n).map((i) => (isStar(i) ? 1 : 0));
          return { n, regions, solution };
        }
        const moves = [];
        alt.forEach((c, r) => {
          const x = r * n + c;
          if (isStar(x)) return;
          for (const j of [r > 0 && x - n, r < n - 1 && x + n, c > 0 && x - 1, c < n - 1 && x + 1]) {
            if (j !== false && regions[j] !== regions[x]) moves.push([x, regions[j]]);
          }
        });
        const legal = rng.shuffle(moves).find(([x]) => connectedWithout(n, regions, regions[x], x));
        if (!legal) break;
        regions[legal[0]] = legal[1];
      }
    }
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, regions, solution } = generate(ctx.difficulty, ctx.rng);
    const N = n * n;
    const st = new Int8Array(N); // 0 empty, 1 dot, 2 star
    let hist = [], done = false, drag = null;
    const hinted = new Set();
    if (ctx.saved) { ctx.saved.st.forEach((v, i) => (st[i] = v)); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }
    const board = el('div', { class: 'sgrid', style: `--n:${n}` });
    const cells = LG.range(N).map((i) => {
      const r = (i / n) | 0, c = i % n;
      let cls = 'scell r' + regions[i];
      if (c < n - 1 && regions[i] !== regions[i + 1]) cls += ' br';
      if (r < n - 1 && regions[i] !== regions[i + n]) cls += ' bb';
      const cell = el('div', { class: cls, 'data-i': i }, el('span', { class: 'mark' }));
      board.append(cell);
      return cell;
    });
    host.append(el('div', { class: 'swrap' }, board));

    const idxAt = (x, y) => {
      const t = document.elementFromPoint(x, y);
      const c = t && t.closest && t.closest('.scell');
      return c && board.contains(c) ? +c.dataset.i : -1;
    };
    function apply(changes) {
      if (!changes.length) return;
      hist.push(changes.map(([i]) => [i, st[i]]));
      for (const [i, v] of changes) st[i] = v;
      render();
      checkWin();
    }
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    board.addEventListener('pointerdown', (e) => {
      const i = idxAt(e.clientX, e.clientY);
      if (i < 0 || done) return;
      e.preventDefault();
      if (e.button === 2) { apply([[i, st[i] === 2 ? 0 : 2]]); return; }
      board.setPointerCapture(e.pointerId);
      const next = (st[i] + 1) % 3;
      // Painted provisionally during the drag; committed as one undo step on pointerup.
      drag = { dot: next === 1, prev: [[i, st[i]]], changes: [[i, next]] };
      st[i] = next;
      render();
    });
    board.addEventListener('pointermove', (e) => {
      if (!drag || !drag.dot) return;
      const i = idxAt(e.clientX, e.clientY);
      if (i < 0 || st[i] !== 0) return;
      drag.prev.push([i, 0]);
      drag.changes.push([i, 1]);
      st[i] = 1;
      render();
    });
    const endDrag = () => {
      if (!drag) return;
      const { prev, changes } = drag;
      drag = null;
      for (const [i, v] of prev) st[i] = v;
      apply(changes);
    };
    board.addEventListener('pointerup', endDrag);
    board.addEventListener('pointercancel', endDrag);

    function conflicts() {
      const bad = new Set(), stars = LG.range(N).filter((i) => st[i] === 2);
      if (ctx.live === false) return bad;
      for (let a = 0; a < stars.length; a++) {
        for (let b = a + 1; b < stars.length; b++) {
          const i = stars[a], j = stars[b];
          const ri = (i / n) | 0, ci = i % n, rj = (j / n) | 0, cj = j % n;
          if (ri === rj || ci === cj || regions[i] === regions[j] || (Math.abs(ri - rj) <= 1 && Math.abs(ci - cj) <= 1)) {
            bad.add(i); bad.add(j);
          }
        }
      }
      return bad;
    }
    function render() {
      const bad = conflicts();
      cells.forEach((c, i) => {
        c.classList.toggle('dot', st[i] === 1);
        c.classList.toggle('star', st[i] === 2);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('hinted', hinted.has(i));
      });
      board.classList.toggle('solved', done);
    }
    function checkWin() {
      if (done) return;
      const stars = LG.range(N).filter((i) => st[i] === 2);
      if (stars.length === n && stars.every((i) => solution[i])) { done = true; render(); ctx.onWin(); }
    }
    render();

    return {
      save: () => ({ st: Array.from(st), h: [...hinted] }),
      undo() {
        if (done) return;
        const h = hist.pop();
        if (!h) return;
        for (const [i, v] of h) st[i] = v;
        render();
      },
      restart() { st.fill(0); hist = []; hinted.clear(); done = false; render(); },
      check() {
        const wrong = LG.range(N).filter((i) => (st[i] === 2 && !solution[i]) || (st[i] === 1 && solution[i]));
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        const wrong = LG.range(N).filter((i) => (st[i] === 2 && !solution[i]) || (st[i] === 1 && solution[i]));
        const missing = LG.range(N).filter((i) => solution[i] && st[i] !== 2);
        const pool = wrong.length ? wrong : missing;
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        hinted.add(i);
        apply([[i, solution[i] ? 2 : 1]]);
        return true;
      },
    };
  }

  LG.register({
    id: 'starbattle',
    name: 'Reinas',
    cat: 'logica',
    tagline: 'Una reina por fila, columna y región de color, y nunca se tocan.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><path d="M3 3h20v14H13v20H3z" fill="var(--r2)" opacity=".9"/><path d="M23 3h14v34H13V17h10z" fill="var(--r5)" opacity=".9"/><path d="M3.6 16l1.3-7.6 3.1 3.4L10 7l2 4.8 3.1-3.4 1.3 7.6z" fill="currentColor"/><path d="M22.6 33l1.3-7.6 3.1 3.4L29 21l2 4.8 3.1-3.4 1.3 7.6z" fill="currentColor"/></svg>',
    rules: [
      'Coloca exactamente una reina en cada fila, cada columna y cada región de color.',
      'Las reinas no pueden tocarse, ni siquiera en diagonal.',
      'Marca con un punto las casillas donde no puede ir una reina: ahí está la lógica.',
    ],
    controls: [
      'Toca para alternar vacío → punto → reina. Clic derecho pone o quita una reina directamente.',
      'Arrastra desde una casilla vacía para marcar varios puntos de una vez.',
      'Las reinas en conflicto se ponen rojas.',
    ],
    generate,
    create,
  });
  LG.starbattle = { countSolutions, generate };
})(typeof window !== 'undefined' ? window : globalThis);
