// Fusión: slide numbered tiles; equal tiles merge into their sum.
(function (root) {
  const LG = root.LG;
  const SPEC = { easy: { n: 5, goal: 2048 }, medium: { n: 4, goal: 2048 }, hard: { n: 4, goal: 4096 } };
  const DIRS = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };
  const ARROW = { left: '⬅️ izquierda', right: '➡️ derecha', up: '⬆️ arriba', down: '⬇️ abajo' };

  // Pure move on a value grid. Returns { g, gained, moved, steps } where steps
  // lists [from, to, merged] for animation.
  function slide(g, n, dir) {
    const [dr, dc] = DIRS[dir], out = new Array(n * n).fill(0), steps = [];
    let gained = 0, moved = false;
    for (let k = 0; k < n; k++) {
      // Cells of this line ordered from the edge we slide toward.
      const line = LG.range(n).map((j) => {
        const r = dr === 0 ? k : dr > 0 ? n - 1 - j : j;
        const c = dc === 0 ? k : dc > 0 ? n - 1 - j : j;
        return r * n + c;
      });
      let t = 0, lastVal = 0, lastIdx = -1;
      for (const i of line) {
        const v = g[i];
        if (!v) continue;
        if (v === lastVal) {
          out[line[lastIdx]] = v * 2;
          gained += v * 2;
          steps.push([i, line[lastIdx], true]);
          lastVal = 0;
          moved = true;
        } else {
          out[line[t]] = v;
          steps.push([i, line[t], false]);
          if (line[t] !== i) moved = true;
          lastVal = v; lastIdx = t; t++;
        }
      }
    }
    return { g: out, gained, moved, steps };
  }
  const canMove = (g, n) => Object.keys(DIRS).some((d) => slide(g, n, d).moved);

  // A simple heuristic for hints: empty cells, merges and a corner-weighted board.
  function score(g, n) {
    let empty = 0, mono = 0, smooth = 0, maxV = 0, maxI = 0;
    for (let i = 0; i < n * n; i++) {
      if (!g[i]) empty++;
      if (g[i] > maxV) { maxV = g[i]; maxI = i; }
      const r = (i / n) | 0, c = i % n;
      if (c < n - 1 && g[i] && g[i + 1]) { smooth -= Math.abs(Math.log2(g[i]) - Math.log2(g[i + 1])); mono += g[i] >= g[i + 1] ? 1 : -1; }
      if (r < n - 1 && g[i] && g[i + n]) { smooth -= Math.abs(Math.log2(g[i]) - Math.log2(g[i + n])); mono += g[i] >= g[i + n] ? 1 : -1; }
    }
    const corner = [0, n - 1, n * (n - 1), n * n - 1].includes(maxI) ? 3 : 0;
    return empty * 2.7 + Math.abs(mono) * 0.4 + smooth * 0.2 + corner;
  }
  function bestMove(g, n) {
    let best = null, bv = -Infinity;
    for (const d of Object.keys(DIRS)) {
      const s = slide(g, n, d);
      if (!s.moved) continue;
      // Average over where a new 2 could land.
      const empties = LG.range(n * n).filter((i) => !s.g[i]);
      let tot = 0;
      for (const e of empties) {
        const g2 = s.g.slice(); g2[e] = 2;
        let inner = -Infinity;
        for (const d2 of Object.keys(DIRS)) { const s2 = slide(g2, n, d2); if (s2.moved) inner = Math.max(inner, score(s2.g, n) + Math.log2(1 + s2.gained) * 0.6); }
        tot += inner === -Infinity ? -50 : inner;
      }
      const v = (empties.length ? tot / empties.length : score(s.g, n)) + Math.log2(1 + s.gained) * 0.6;
      if (v > bv) { bv = v; best = d; }
    }
    return best;
  }

  function create(host, ctx) {
    const el = LG.el;
    const { n, goal } = SPEC[ctx.difficulty];
    const rng = ctx.rng;
    let g = new Array(n * n).fill(0), sc = 0, hist = [], done = false, over = false;
    let tiles = new Map(), nextId = 1, fuseTimer = 0; // id -> { v, i, el }
    const layer = el('div', { class: 'f-tiles' });
    const bg = el('div', { class: 'f-bg' }, LG.range(n * n).map(() => el('div', { class: 'f-slot' })));
    const board = el('div', { class: 'fboard', style: `--n:${n}` }, bg, layer);
    const scoreEl = el('strong', null, '0'), maxEl = el('strong', null, '0');
    host.append(el('div', { class: 'fwrap' },
      el('div', { class: 'fstats' },
        el('div', null, el('span', null, 'Puntos'), scoreEl),
        el('div', null, el('span', null, 'Mayor ficha'), maxEl),
        el('div', null, el('span', null, 'Meta'), el('strong', null, String(goal)))),
      board,
      el('p', { class: 'muted small center' }, 'Desliza sobre el tablero o usa las flechas del teclado.')));

    const place = (t) => { t.el.style.setProperty('--r', (t.i / n) | 0); t.el.style.setProperty('--c', t.i % n); };
    function addTile(i, v, cls) {
      const t = { id: nextId++, v, i, el: el('div', { class: 'ftile v' + Math.min(v, 8192) + (cls ? ' ' + cls : '') }, el('span', null, v)) };
      place(t);
      layer.append(t.el);
      tiles.set(t.id, t);
      return t;
    }
    function rebuild() {
      clearTimeout(fuseTimer); fuseTimer = 0;
      layer.replaceChildren();
      tiles = new Map();
      g.forEach((v, i) => v && addTile(i, v));
      stats();
    }
    function spawn(random) {
      const empties = LG.range(n * n).filter((i) => !g[i]);
      if (!empties.length) return;
      const r = random ? Math.random : rng.next;
      const i = empties[Math.floor(r() * empties.length)];
      g[i] = r() < 0.9 ? 2 : 4;
      addTile(i, g[i], 'new');
    }
    function stats() {
      scoreEl.textContent = String(sc);
      const mx = Math.max(0, ...g);
      maxEl.textContent = String(mx);
      if (mx > LG.store.get('max:fusion', 0)) LG.store.set('max:fusion', mx);
    }
    function fresh() {
      g = new Array(n * n).fill(0); sc = 0; hist = []; done = false; over = false;
      clearTimeout(fuseTimer); fuseTimer = 0;
      layer.replaceChildren(); tiles = new Map();
      spawn(false); spawn(false);
      stats();
    }
    if (ctx.saved) { g = ctx.saved.g.slice(); sc = ctx.saved.s || 0; rebuild(); } else fresh();

    function move(dir) {
      if (done || over) return false;
      const s = slide(g, n, dir);
      if (!s.moved) { LG.flash([board], 'nudge', 300); return false; }
      // A fast second swipe: settle the previous animation first.
      if (fuseTimer) rebuild();
      hist.push({ g: g.slice(), sc });
      if (hist.length > 50) hist.shift();
      // Animate: every tile slides to its target; merged pairs fuse at the end.
      const byPos = new Map([...tiles.values()].map((t) => [t.i, t]));
      const merged = new Map();
      for (const [from, to, isMerge] of s.steps) {
        const t = byPos.get(from);
        if (!t) continue;
        t.i = to;
        place(t);
        if (isMerge) merged.set(to, t);
      }
      fuseTimer = setTimeout(() => {
        fuseTimer = 0;
        for (const [to, t] of merged) {
          const keep = [...tiles.values()].find((x) => x.i === to && x !== t);
          t.el.remove(); tiles.delete(t.id);
          if (keep) { keep.v *= 2; keep.el.className = 'ftile v' + Math.min(keep.v, 8192) + ' merged'; keep.el.firstChild.textContent = keep.v; }
        }
      }, 110);
      g = s.g;
      sc += s.gained;
      spawn(true); // its tile fades in after the slide (CSS delay)
      stats();
      if (Math.max(...g) >= goal) { done = true; ctx.onWin({ title: `¡${goal}!`, stat: [String(sc), 'puntos'] }); }
      else if (!canMove(g, n)) { over = true; ctx.onLose('Sin movimientos', `Has hecho ${sc} puntos con una ficha de ${Math.max(...g)}. Deshaz unos movimientos o vuelve a empezar.`); }
      if (s.gained) LG.buzz(8);
      return true;
    }

    // Swipe detection.
    let start = null;
    board.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; e.preventDefault(); });
    board.addEventListener('pointerup', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    board.addEventListener('pointercancel', () => (start = null));

    return {
      save: () => ({ g: g.slice(), s: sc }),
      undo() {
        const h = hist.pop();
        if (!h || done) return;
        g = h.g; sc = h.sc; over = false;
        rebuild();
      },
      restart() { fresh(); },
      hint() {
        if (done || over) return false;
        const d = bestMove(g, n);
        if (!d) return false;
        ctx.toast('Prueba: ' + ARROW[d]);
        return true;
      },
      onKey(e) {
        const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key];
        if (!k) return false;
        move(k);
        return true;
      },
    };
  }

  LG.register({
    id: 'fusion',
    name: 'Fusión',
    cat: 'rapidos',
    daily: false,
    timed: false,
    tagline: 'Desliza y fusiona fichas iguales hasta llegar a 2048.',
    difficulties: ['easy', 'medium', 'hard'],
    labels: { easy: 'Fácil 5×5', medium: 'Clásico 4×4', hard: 'Reto 4096' },
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="6" fill="currentColor" opacity=".12"/><rect x="6" y="6" width="13" height="13" rx="3" fill="var(--disc-a)"/><rect x="21" y="6" width="13" height="13" rx="3" fill="var(--disc-a)" opacity=".55"/><rect x="6" y="21" width="13" height="13" rx="3" fill="var(--accent)"/><text x="12.5" y="15.6" font-size="7" text-anchor="middle" font-weight="800" fill="#fff">4</text><text x="27.5" y="15.6" font-size="7" text-anchor="middle" font-weight="800" fill="#fff">4</text><text x="12.5" y="30.6" font-size="6" text-anchor="middle" font-weight="800" fill="#fff">8</text><path d="M24 27.5h8m-3-3 3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    rules: [
      'Desliza en una dirección: todas las fichas se mueven hasta chocar.',
      'Dos fichas iguales que chocan se fusionan en una con su suma.',
      'Tras cada movimiento aparece un 2 (o, a veces, un 4).',
      'Llega a la ficha meta antes de quedarte sin huecos.',
    ],
    controls: [
      'Desliza el dedo sobre el tablero, o usa las flechas / WASD.',
      'Pista te sugiere el movimiento más prometedor.',
    ],
    generate: () => ({}),
    create,
  });
  LG.fusion = { slide, bestMove };
})(typeof window !== 'undefined' ? window : globalThis);
