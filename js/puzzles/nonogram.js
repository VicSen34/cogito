(function (root) {
  const LG = root.LG;

  const runs = (line) => {
    const out = [];
    let k = 0;
    for (const v of line) {
      if (v === 1) k++;
      else if (k) { out.push(k); k = 0; }
    }
    if (k) out.push(k);
    return out;
  };

  // Blocks of a line as [length, value] pairs; a 2 is the player's ✕, so it counts as empty.
  const blocks = (line) => {
    const out = [];
    line.forEach((v, p) => {
      if (!v || v === 2) return;
      if (p && line[p - 1] === v) out[out.length - 1][0]++;
      else out.push([1, v]);
    });
    return out;
  };

  // Given a clue and a partial line (-1 unknown, 0 empty, 1 filled), returns the
  // line with every cell that is forced in *all* valid placements filled in,
  // or null if no placement fits.
  function solveLine(clue, line) {
    const n = line.length, k = clue.length;
    const memo = new Map();
    const fits = (pos, b) => {
      const L = clue[b];
      if (pos + L > n) return false;
      for (let p = pos; p < pos + L; p++) if (line[p] === 0) return false;
      return !(pos + L < n && line[pos + L] === 1);
    };
    const next = (pos, b) => (pos + clue[b] < n ? pos + clue[b] + 1 : n);
    const ok = (pos, b) => {
      const key = pos * (k + 1) + b;
      let r = memo.get(key);
      if (r !== undefined) return r;
      r = false;
      if (b === k) {
        r = true;
        for (let p = pos; p < n; p++) if (line[p] === 1) { r = false; break; }
      } else if (pos < n) {
        if (line[pos] !== 1 && ok(pos + 1, b)) r = true;
        if (!r && fits(pos, b)) r = ok(next(pos, b), b + 1);
      }
      memo.set(key, r);
      return r;
    };
    if (!ok(0, 0)) return null;
    const canF = new Uint8Array(n), canE = new Uint8Array(n), seen = new Set();
    const mark = (pos, b) => {
      const key = pos * (k + 1) + b;
      if (seen.has(key)) return;
      seen.add(key);
      if (b === k) { for (let p = pos; p < n; p++) canE[p] = 1; return; }
      if (pos >= n) return;
      if (line[pos] !== 1 && ok(pos + 1, b)) { canE[pos] = 1; mark(pos + 1, b); }
      if (fits(pos, b) && ok(next(pos, b), b + 1)) {
        for (let p = pos; p < pos + clue[b]; p++) canF[p] = 1;
        if (pos + clue[b] < n) canE[pos + clue[b]] = 1;
        mark(next(pos, b), b + 1);
      }
    };
    mark(0, 0);
    return Array.from(line, (_, p) => (canF[p] && canE[p] ? -1 : canF[p] ? 1 : 0));
  }

  // Pure line-by-line deduction. Returns true if it fully determines the grid,
  // which also guarantees the solution is unique and needs no guessing.
  function lineSolvable(rows, cols, w, h) {
    const g = new Int8Array(w * h).fill(-1);
    const dirty = new Set([...LG.range(h).map((r) => 'r' + r), ...LG.range(w).map((c) => 'c' + c)]);
    while (dirty.size) {
      const id = dirty.values().next().value;
      dirty.delete(id);
      const isRow = id[0] === 'r', k = +id.slice(1);
      const idx = isRow ? LG.range(w).map((c) => k * w + c) : LG.range(h).map((r) => r * w + k);
      const res = solveLine(isRow ? rows[k] : cols[k], idx.map((i) => g[i]));
      if (!res) return false;
      idx.forEach((i, p) => {
        if (g[i] === -1 && res[p] !== -1) {
          g[i] = res[p];
          dirty.add(isRow ? 'c' + (i % w) : 'r' + Math.floor(i / w));
        }
      });
    }
    return g.every((v) => v !== -1);
  }

  const SPEC = { easy: [5, 0.6], medium: [10, 0.58], hard: [15, 0.57], expert: [20, 0.56] };

  function cluesOf(sol, w, h) {
    const rows = LG.range(h).map((r) => runs(LG.range(w).map((c) => sol[r * w + c])));
    const cols = LG.range(w).map((c) => runs(LG.range(h).map((r) => sol[r * w + c])));
    return { rows, cols };
  }

  // `legacy` rebuilds games saved before v2, when half the pictures were mirrored
  // (which gave away half the board as soon as you noticed).
  function generate(difficulty, rng, legacy = false) {
    const [size, density] = SPEC[difficulty];
    const w = size, h = size;
    for (let attempt = 0; ; attempt++) {
      const mirror = legacy && rng.next() < 0.5;
      const d = density + Math.min(attempt, 60) * 0.002;
      const sol = new Array(w * h).fill(0);
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          sol[r * w + c] = mirror && c >= Math.ceil(w / 2) ? sol[r * w + (w - 1 - c)] : rng.next() < d ? 1 : 0;
        }
      }
      const { rows, cols } = cluesOf(sol, w, h);
      if (lineSolvable(rows, cols, w, h)) return { w, h, solution: sol, rows, cols };
    }
  }

  function create(host, ctx) {
    const g = generate(ctx.difficulty, ctx.rng, !!ctx.saved && !ctx.saved.v);
    const plain = (lines) => lines.map((l) => l.map((x) => [x, 1]));
    return board(host, ctx, { ...g, rows: plain(g.rows), cols: plain(g.cols) }, [1]);
  }

  // The playable board, shared with Nonograma color. Clues are [length, value] pairs
  // and `values` are the paintable cell values (more than one means colours).
  function board(host, ctx, { w, h, solution, rows, cols }, values) {
    const el = LG.el, colour = values.length > 1;
    const N = w * h;
    const st = new Int8Array(N); // 0 empty, 2 crossed, anything else a painted value
    let hist = [], done = false, mode = 1, drag = null;
    const hinted = new Set();
    if (ctx.saved) { ctx.saved.st.forEach((v, i) => (st[i] = v)); (ctx.saved.h || []).forEach((i) => hinted.add(i)); }
    const maxR = Math.max(...rows.map((r) => Math.max(r.length, 1)));
    const maxC = Math.max(...cols.map((c) => Math.max(c.length, 1)));

    const clueOf = (c) => (c.length ? c : [[0, 0]]).map(([x, v]) => el('span', { class: 'v' + v }, x));
    const colClue = cols.map((c) => el('div', { class: 'cc' }, clueOf(c)));
    const rowClue = rows.map((r) => el('div', { class: 'rc' }, clueOf(r)));
    const board = el('div', { class: 'nboard', style: `--w:${w}` });
    const cells = LG.range(N).map((i) => {
      const r = Math.floor(i / w), c = i % w;
      let cls = 'ncell';
      if (c % 5 === 4 && c < w - 1) cls += ' br';
      if (r % 5 === 4 && r < h - 1) cls += ' bb';
      const cell = el('div', { class: cls, 'data-i': i });
      board.append(cell);
      return cell;
    });
    const nono = el('div', { class: 'nono' + (colour ? ' colour' : '') },
      el('div', { class: 'corner' }),
      el('div', { class: 'colclues', style: `--w:${w}` }, colClue),
      el('div', { class: 'rowclues', style: `--h:${h}` }, rowClue),
      board);
    const modes = [...values, 2];
    const NAMES = { 1: 'Azul', 3: 'Naranja', 4: 'Tinta' };
    const modeBtns = modes.map((m) => el('button', { class: 'seg-btn', onclick: () => setMode(m) },
      el('span', { class: 'swatch ' + (m === 2 ? 'cross' : colour ? 'v' + m : 'fill') }),
      m === 2 ? (colour ? 'Vacía' : 'Marcar vacía') : colour ? NAMES[m] : 'Rellenar'));
    const wrap = el('div', { class: 'nwrap' }, nono, el('div', { class: 'seg mode' }, modeBtns));
    host.append(wrap);

    function setMode(m) { mode = m; modeBtns.forEach((b, k) => b.classList.toggle('on', modes[k] === m)); }
    setMode(1);

    function fit() {
      const availW = Math.min(host.clientWidth || window.innerWidth - 32, 760);
      const availH = Math.max(window.innerHeight - 230, 260);
      const cs = Math.floor(Math.min(availW / (w + maxR * 0.62 + 0.5), availH / (h + maxC * 0.72 + 0.5)));
      nono.style.setProperty('--cs', Math.max(13, Math.min(38, cs)) + 'px');
    }
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(host);

    const row = (i) => Math.floor(i / w), col = (i) => i % w;
    const lineDone = (isRow, k) => {
      const vals = isRow ? LG.range(w).map((c) => st[k * w + c]) : LG.range(h).map((r) => st[r * w + k]);
      const clue = isRow ? rows[k] : cols[k], got = blocks(vals);
      return got.length === clue.length && got.every(([x, v], j) => x === clue[j][0] && v === clue[j][1]);
    };
    const isPaint = (v) => v !== 0 && v !== 2;
    const wrongCells = () => LG.range(N).filter((i) => (isPaint(st[i]) && st[i] !== solution[i]) || (st[i] === 2 && solution[i]));
    function renderCell(i) {
      cells[i].classList.toggle('f', isPaint(st[i]));
      values.forEach((v) => cells[i].classList.toggle('v' + v, st[i] === v));
      cells[i].classList.toggle('x', st[i] === 2);
      cells[i].classList.toggle('hinted', hinted.has(i));
    }
    function renderClues() {
      rowClue.forEach((e, r) => e.classList.toggle('done', lineDone(true, r)));
      colClue.forEach((e, c) => e.classList.toggle('done', lineDone(false, c)));
    }
    function renderAll() { for (let i = 0; i < N; i++) renderCell(i); renderClues(); board.classList.toggle('solved', done); }
    function checkWin() {
      if (done) return;
      if (LG.range(h).every((r) => lineDone(true, r)) && LG.range(w).every((c) => lineDone(false, c))) {
        done = true;
        renderAll();
        ctx.onWin();
      }
    }

    const idxAt = (x, y) => {
      const t = document.elementFromPoint(x, y);
      const c = t && t.closest && t.closest('.ncell');
      return c && board.contains(c) ? +c.dataset.i : -1;
    };
    function paint(i) {
      const cur = st[i];
      if (cur === drag.target) return;
      if (drag.target === 0 ? cur !== drag.from : cur !== 0 && i !== drag.start) return;
      drag.changes.push([i, cur]);
      st[i] = drag.target;
      renderCell(i);
    }
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    board.addEventListener('pointerdown', (e) => {
      const i = idxAt(e.clientX, e.clientY);
      if (i < 0 || done) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      const val = e.button === 2 ? 2 : mode;
      const cur = st[i];
      drag = { target: cur === val ? 0 : val, from: cur, start: i, last: i, axis: null, changes: [] };
      paint(i);
      renderClues();
    });
    board.addEventListener('pointermove', (e) => {
      const hi = idxAt(e.clientX, e.clientY);
      highlight(hi);
      if (!drag || hi < 0 || hi === drag.last) return;
      const s = drag.start;
      if (!drag.axis && hi !== s) {
        const dr = Math.abs(row(hi) - row(s)), dc = Math.abs(col(hi) - col(s));
        drag.axis = dr > dc ? 'c' : 'r';
      }
      // Lock the stroke to the starting row or column and fill any skipped cells.
      const end = drag.axis === 'r' ? row(s) * w + col(hi) : row(hi) * w + col(s);
      const step = drag.axis === 'r' ? 1 : w;
      const [a, b] = end > s ? [s, end] : [end, s];
      for (let j = a; j <= b; j += step) paint(j);
      drag.last = hi;
      renderClues();
    });
    const endDrag = () => {
      if (!drag) return;
      if (drag.changes.length) hist.push(drag.changes);
      drag = null;
      checkWin();
    };
    board.addEventListener('pointerup', endDrag);
    board.addEventListener('pointercancel', endDrag);
    board.addEventListener('pointerleave', () => highlight(-1));

    let hiR = -1, hiC = -1;
    function highlight(i) {
      const r = i < 0 ? -1 : row(i), c = i < 0 ? -1 : col(i);
      if (r === hiR && c === hiC) return;
      if (hiR >= 0) rowClue[hiR].classList.remove('hover');
      if (hiC >= 0) colClue[hiC].classList.remove('hover');
      hiR = r; hiC = c;
      if (r >= 0) rowClue[r].classList.add('hover');
      if (c >= 0) colClue[c].classList.add('hover');
    }

    renderAll();
    return {
      save: () => ({ v: 2, st: Array.from(st), h: [...hinted] }),
      undo() {
        if (done) return;
        const ch = hist.pop();
        if (!ch) return;
        for (let k = ch.length - 1; k >= 0; k--) st[ch[k][0]] = ch[k][1];
        renderAll();
      },
      restart() { st.fill(0); hist = []; hinted.clear(); done = false; renderAll(); },
      check() {
        const wrong = wrongCells();
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        const wrong = wrongCells();
        const missing = LG.range(N).filter((i) => solution[i] && st[i] !== solution[i]);
        const pool = wrong.length ? wrong : missing;
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        hist.push([[i, st[i]]]);
        st[i] = solution[i] || 2;
        hinted.add(i);
        renderAll();
        checkWin();
        return true;
      },
      onKey(e) {
        if (e.key === 'x' || e.key === 'X') { setMode(modes[(modes.indexOf(mode) + 1) % modes.length]); return true; }
        return false;
      },
      destroy() { ro.disconnect(); },
    };
  }

  LG.register({
    id: 'nonogram',
    name: 'Nonograma',
    cat: 'pintar',
    tagline: 'Las pistas numéricas esconden un dibujo. Deduce qué casillas se pintan.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><g fill="currentColor"><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="21" y="4" width="6" height="6" rx="1"/><rect x="14" y="11" width="6" height="6" rx="1"/><rect x="28" y="11" width="6" height="6" rx="1"/><rect x="21" y="18" width="6" height="6" rx="1" fill="var(--accent)"/><rect x="28" y="18" width="6" height="6" rx="1"/><rect x="14" y="25" width="6" height="6" rx="1"/><rect x="21" y="25" width="6" height="6" rx="1"/><rect x="28" y="25" width="6" height="6" rx="1"/></g><g font-size="6" fill="currentColor" opacity=".7" font-weight="700"><text x="5" y="9.5">2</text><text x="3" y="16.5">1 1</text><text x="5" y="23.5">2</text><text x="5" y="30.5">3</text></g></svg>',
    rules: [
      'Los números de cada fila y columna indican, en orden, la longitud de los bloques pintados de esa línea.',
      'Entre bloque y bloque hay al menos una casilla vacía. Un 0 significa que la línea está vacía.',
      'Todos se resuelven línea a línea, solo con lógica: nunca hace falta adivinar.',
    ],
    controls: [
      'Toca o arrastra para pintar. Clic derecho (o el modo «Marcar vacía») pone una ✕.',
      'La tecla X cambia de modo; en el móvil usa el selector bajo el tablero.',
      'Una pista se atenúa cuando su línea ya cuadra.',
    ],
    generate,
    create,
  });
  LG.nonogram = { solveLine, lineSolvable, generate, blocks, board };
})(typeof window !== 'undefined' ? window : globalThis);
