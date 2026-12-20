// Minas: minesweeper where every board can be cleared by logic alone.
// The opening area is revealed for you, and the generator only keeps boards
// that a rule-based solver can finish from there without guessing.
(function (root) {
  const LG = root.LG;
  const SPEC = { easy: { w: 8, h: 8, m: 10 }, medium: { w: 10, h: 10, m: 17 }, hard: { w: 12, h: 12, m: 28 }, expert: { w: 14, h: 14, m: 42 } };

  function around(i, w, h) {
    const r = (i / w) | 0, c = i % w, o = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < h && cc >= 0 && cc < w) o.push(rr * w + cc);
    }
    return o;
  }

  // Reveals from `start` and repeatedly applies single-cell, subset and
  // global-count rules. Returns true if every safe cell gets revealed.
  function solvable(w, h, mine, count, start, totalMines) {
    const N = w * h, st = new Int8Array(N); // 0 unknown, 1 open, 2 flag
    const nb = LG.range(N).map((i) => around(i, w, h));
    const open = (i) => {
      const stack = [i];
      while (stack.length) {
        const j = stack.pop();
        if (st[j] !== 0) continue;
        if (mine[j]) throw new Error('solver opened a mine');
        st[j] = 1;
        if (count[j] === 0) for (const k of nb[j]) if (st[k] === 0) stack.push(k);
      }
    };
    open(start);
    for (;;) {
      let changed = false;
      const frontier = [];
      for (let i = 0; i < N; i++) {
        if (st[i] !== 1 || !count[i]) continue;
        const U = nb[i].filter((k) => st[k] === 0);
        if (!U.length) continue;
        const rem = count[i] - nb[i].filter((k) => st[k] === 2).length;
        if (rem === 0) { U.forEach(open); changed = true; }
        else if (rem === U.length) { U.forEach((k) => (st[k] = 2)); changed = true; }
        else frontier.push({ U, rem });
      }
      if (changed) continue;
      // Subset rule: if A's unknowns are inside B's, the difference holds rem(B) - rem(A) mines.
      for (let a = 0; a < frontier.length && !changed; a++) {
        const A = frontier[a];
        for (let b = 0; b < frontier.length && !changed; b++) {
          if (a === b) continue;
          const B = frontier[b];
          if (A.U.length >= B.U.length || !A.U.every((k) => B.U.includes(k))) continue;
          const diff = B.U.filter((k) => !A.U.includes(k)), rd = B.rem - A.rem;
          if (rd === 0) { diff.forEach(open); changed = true; }
          else if (rd === diff.length) { diff.forEach((k) => (st[k] = 2)); changed = true; }
        }
      }
      if (changed) continue;
      let unknown = 0, flags = 0;
      for (let i = 0; i < N; i++) { if (st[i] === 0) unknown++; else if (st[i] === 2) flags++; }
      if (!unknown) break;
      if (flags === totalMines) { for (let i = 0; i < N; i++) if (st[i] === 0) open(i); continue; }
      if (totalMines - flags === unknown) { for (let i = 0; i < N; i++) if (st[i] === 0) st[i] = 2; continue; }
      break;
    }
    for (let i = 0; i < N; i++) if (!mine[i] && st[i] !== 1) return false;
    return true;
  }

  function generate(difficulty, rng) {
    const { w, h, m } = SPEC[difficulty], N = w * h;
    for (;;) {
      // Start somewhere in the middle third of the board.
      const sr = Math.floor(h / 3) + rng.int(Math.ceil(h / 3)), sc = Math.floor(w / 3) + rng.int(Math.ceil(w / 3));
      const start = sr * w + sc;
      const banned = new Set([start, ...around(start, w, h)]);
      const pool = rng.shuffle(LG.range(N).filter((i) => !banned.has(i)));
      const mine = new Uint8Array(N);
      pool.slice(0, m).forEach((i) => (mine[i] = 1));
      const count = LG.range(N).map((i) => around(i, w, h).reduce((a, k) => a + mine[k], 0));
      if (solvable(w, h, mine, count, start, m)) return { w, h, m, mine: Array.from(mine), count, start };
    }
  }

  function create(host, ctx) {
    const el = LG.el;
    const P = generate(ctx.difficulty, ctx.rng);
    const { w, h, m, mine, count, start } = P, N = w * h;
    const nb = LG.range(N).map((i) => around(i, w, h));
    let st = new Int8Array(N); // 0 hidden, 1 open, 2 flag
    let hist = [], done = false, lost = -1, flagMode = false;
    const hinted = new Set();

    const board = el('div', { class: 'mgrid', style: `--w:${w};--h:${h}` });
    const cells = LG.range(N).map((i) => {
      const c = el('div', { class: 'mcell', 'data-i': i }, el('span'));
      board.append(c);
      return c;
    });
    const left = el('strong');
    const modeBtns = [
      el('button', { class: 'seg-btn', onclick: () => setMode(false) }, '⛏️ Descubrir'),
      el('button', { class: 'seg-btn', onclick: () => setMode(true) }, '🚩 Bandera'),
    ];
    host.append(el('div', { class: 'mwrap' },
      el('div', { class: 'mbar' }, el('span', { class: 'mcount' }, '💣 ', left), el('div', { class: 'seg mode' }, modeBtns)),
      board));
    function setMode(f) { flagMode = f; modeBtns.forEach((b, k) => b.classList.toggle('on', !!k === f)); }
    setMode(false);

    function openFrom(i, ch) {
      const stack = [i];
      while (stack.length) {
        const j = stack.pop();
        if (st[j] !== 0) continue;
        ch.push([j, st[j]]);
        st[j] = 1;
        if (!mine[j] && count[j] === 0) for (const k of nb[j]) if (st[k] === 0) stack.push(k);
      }
    }
    if (ctx.saved) {
      ctx.saved.st.forEach((v, i) => (st[i] = v));
      (ctx.saved.h || []).forEach((i) => hinted.add(i));
    } else openFrom(start, []);

    function commit(ch) {
      if (!ch.length) return;
      hist.push(ch);
      const boom = ch.find(([j]) => st[j] === 1 && mine[j]);
      if (boom) {
        lost = boom[0];
        render();
        ctx.onLose('¡Boom!', 'Has pisado una mina. Puedes deshacer la jugada o reintentar el mismo tablero.');
        return;
      }
      render();
      if (LG.range(N).every((j) => mine[j] || st[j] === 1)) {
        for (let j = 0; j < N; j++) if (mine[j]) st[j] = 2;
        done = true;
        render();
        ctx.onWin();
      }
    }
    function act(i, flag) {
      if (done || lost >= 0) return;
      const ch = [];
      if (st[i] === 1) {
        // Chord: a satisfied number opens the rest of its neighbours.
        const f = nb[i].filter((k) => st[k] === 2).length;
        if (count[i] && f === count[i]) nb[i].forEach((k) => st[k] === 0 && openFrom(k, ch));
      } else if (flag) {
        ch.push([i, st[i]]);
        st[i] = st[i] === 2 ? 0 : 2;
      } else if (st[i] === 0) openFrom(i, ch);
      if (ch.length) LG.buzz(flag ? 15 : 8);
      commit(ch);
    }

    // Tap opens (or flags in flag mode); right-click or a long press flags.
    let press = null;
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    board.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('.mcell');
      if (!c) return;
      e.preventDefault();
      const i = +c.dataset.i;
      if (e.button === 2) { act(i, true); return; }
      press = { i, x: e.clientX, y: e.clientY, long: false };
      press.timer = setTimeout(() => { if (press) { press.long = true; act(i, !flagMode); } }, 420);
    });
    board.addEventListener('pointermove', (e) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) { clearTimeout(press.timer); press = null; }
    });
    const endPress = (e) => {
      if (!press) return;
      clearTimeout(press.timer);
      if (!press.long && e.type === 'pointerup') act(press.i, flagMode);
      press = null;
    };
    board.addEventListener('pointerup', endPress);
    board.addEventListener('pointercancel', endPress);

    function render() {
      let flags = 0;
      for (let i = 0; i < N; i++) {
        const c = cells[i], s = st[i];
        if (s === 2) flags++;
        c.className = 'mcell' + (s === 1 ? ' open n' + (mine[i] ? 'x' : count[i]) : s === 2 ? ' flag' : '') + (hinted.has(i) ? ' hinted' : '') +
          (lost === i ? ' boom' : '') + (lost >= 0 && mine[i] && s !== 1 ? ' reveal' : '');
        c.firstChild.textContent = s === 1 ? (mine[i] ? '💣' : count[i] || '') : s === 2 ? '🚩' : lost >= 0 && mine[i] ? '💣' : '';
      }
      left.textContent = String(m - flags);
      board.classList.toggle('solved', done);
    }
    render();

    return {
      save: () => ({ st: Array.from(st), h: [...hinted] }),
      undo() {
        if (done) return;
        const ch = hist.pop();
        if (!ch) return;
        for (let k = ch.length - 1; k >= 0; k--) st[ch[k][0]] = ch[k][1];
        lost = -1;
        render();
      },
      restart() { st = new Int8Array(N); hist = []; hinted.clear(); done = false; lost = -1; openFrom(start, []); render(); },
      check() {
        const wrong = LG.range(N).filter((i) => st[i] === 2 && !mine[i]);
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done || lost >= 0) return false;
        const wrong = LG.range(N).filter((i) => st[i] === 2 && !mine[i]);
        if (wrong.length) { hinted.add(wrong[0]); act(wrong[0], true); return true; }
        // A safe hidden cell next to the opened area.
        const cand = LG.range(N).filter((i) => st[i] === 0 && !mine[i] && nb[i].some((k) => st[k] === 1));
        if (!cand.length) return false;
        const i = cand[Math.floor(Math.random() * cand.length)];
        hinted.add(i);
        act(i, false);
        return true;
      },
      onKey(e) {
        if (e.key === 'f' || e.key === 'F') { setMode(!flagMode); return true; }
        return false;
      },
    };
  }

  LG.register({
    id: 'minas',
    name: 'Minas',
    cat: 'rapidos',
    tagline: 'El buscaminas de siempre, pero sin tener que adivinar nunca.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    labels: { easy: 'Fácil 8×8', medium: 'Media 10×10', hard: 'Difícil 12×12', expert: 'Experto 14×14' },
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="3" width="34" height="34" rx="4" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/><path d="M3 14.3h34M3 25.7h34M14.3 3v34M25.7 3v34" stroke="currentColor" stroke-width="1" opacity=".35"/><rect x="3.8" y="3.8" width="10" height="10" fill="currentColor" opacity=".15"/><text x="20" y="23.2" font-size="9" text-anchor="middle" font-weight="800" fill="var(--disc-b)">2</text><text x="8.7" y="34.6" font-size="9" text-anchor="middle" font-weight="800" fill="var(--accent)">1</text><circle cx="31.3" cy="8.7" r="3.6" fill="currentColor"/><path d="M31.3 3.5v10.4M26.1 8.7h10.4" stroke="currentColor" stroke-width="1.3"/><path d="M29.5 28v7M29.5 28l5 2-5 2" fill="var(--bad)" stroke="var(--bad)" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    rules: [
      'Descubre todas las casillas que no tienen mina.',
      'Cada número indica cuántas minas hay en las 8 casillas que lo rodean.',
      'La zona inicial ya está descubierta y todo el tablero se puede resolver con lógica: nunca hace falta arriesgarse.',
    ],
    controls: [
      'Toca para descubrir. Mantén pulsado (o clic derecho) para poner una bandera.',
      'Cambia al modo 🚩 Bandera si prefieres marcar con un toque (tecla F).',
      'Toca un número con todas sus banderas puestas para abrir el resto de vecinas.',
    ],
    generate,
    create,
  });
  LG.minas = { generate, solvable };
})(typeof window !== 'undefined' ? window : globalThis);
