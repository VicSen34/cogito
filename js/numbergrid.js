// Shared board for digit-entry puzzles (Sudoku, Calcudoku): selection, keyboard,
// pencil notes, conflict highlighting, undo, hints and checking.
(function (root) {
  const LG = root.LG;

  LG.NumberGrid = function (host, o) {
    const el = LG.el;
    const n = o.n, N = n * n, sol = o.solution;
    const givens = o.givens || new Array(N).fill(0);
    const groupOf = o.groupOf || (() => 0);

    const units = [];
    for (let r = 0; r < n; r++) units.push(LG.range(n).map((c) => r * n + c));
    for (let c = 0; c < n; c++) units.push(LG.range(n).map((r) => r * n + c));
    if (o.boxes) units.push(...o.boxes);
    const peers = LG.range(N).map(() => new Set());
    for (const u of units) for (const i of u) for (const j of u) if (i !== j) peers[i].add(j);

    let vals = givens.slice(), notes = new Array(N).fill(0), history = [];
    const live = o.live !== false;
    let notesMode = false, done = false;
    let sel = Math.max(0, givens.indexOf(0));
    const hinted = new Set();
    if (o.saved) {
      o.saved.v.forEach((v, i) => { if (!givens[i]) vals[i] = v; });
      o.saved.m.forEach((m, i) => (notes[i] = m));
      (o.saved.h || []).forEach((i) => hinted.add(i));
    }

    const board = el('div', { class: 'ngrid', style: `--n:${n}` });
    const cells = [], vEls = [], nEls = [];
    for (let i = 0; i < N; i++) {
      const r = (i / n) | 0, c = i % n;
      let cls = 'cell';
      if (c < n - 1 && groupOf(i) !== groupOf(i + 1)) cls += ' br';
      if (r < n - 1 && groupOf(i) !== groupOf(i + n)) cls += ' bb';
      if (givens[i]) cls += ' given';
      const v = el('span', { class: 'v' });
      const nt = el('div', { class: 'notes', style: `--k:${n <= 4 ? 2 : 3}` }, LG.range(n).map(() => el('span')));
      const lab = o.label && o.label(i);
      const cell = el('div', { class: cls }, lab ? el('span', { class: 'cage-label' }, lab) : null, v, nt);
      cell.addEventListener('pointerdown', (e) => { e.preventDefault(); sel = i; render(); });
      board.append(cell);
      cells.push(cell); vEls.push(v); nEls.push(nt);
    }

    const keys = LG.range(n).map((k) => el('button', { class: 'key', onclick: () => input(k + 1) }, String(k + 1)));
    const notesBtn = el('button', { class: 'key wide', onclick: () => { notesMode = !notesMode; render(); } }, 'Notas');
    const eraseBtn = el('button', { class: 'key wide', onclick: () => input(0) }, 'Borrar');
    host.append(el('div', { class: 'ng' }, board,
      el('div', { class: 'pad' }, el('div', { class: 'keys', style: `--n:${n}` }, keys), el('div', { class: 'keys-row' }, notesBtn, eraseBtn))));

    function input(d, asNote = notesMode) {
      const i = sel;
      if (done || givens[i]) return;
      if (d && asNote) {
        if (vals[i]) return;
        commit([{ i, v: 0, m: notes[i] ^ (1 << d) }]);
        return;
      }
      if (d === vals[i]) return;
      if (!d && !vals[i] && !notes[i]) return;
      const ch = [{ i, v: d, m: 0 }];
      if (d) {
        const b = 1 << d;
        for (const p of peers[i]) if (notes[p] & b) ch.push({ i: p, v: vals[p], m: notes[p] & ~b });
      }
      commit(ch);
    }
    function commit(ch) {
      history.push(ch.map((c) => ({ i: c.i, v: vals[c.i], m: notes[c.i] })));
      for (const c of ch) { vals[c.i] = c.v; notes[c.i] = c.m; }
      render();
      if (vals.every((v, i) => v === sol[i])) { done = true; render(); o.onWin && o.onWin(); }
    }
    function conflicts() {
      const bad = new Set();
      if (!live) return bad;
      for (const u of units) {
        const seen = {};
        for (const i of u) if (vals[i]) (seen[vals[i]] = seen[vals[i]] || []).push(i);
        for (const k in seen) if (seen[k].length > 1) seen[k].forEach((i) => bad.add(i));
      }
      if (o.extraBad) for (const i of o.extraBad(vals)) bad.add(i);
      return bad;
    }
    function render() {
      const bad = conflicts(), sv = vals[sel];
      const used = new Array(n + 1).fill(0);
      for (let i = 0; i < N; i++) {
        const c = cells[i];
        if (vals[i]) used[vals[i]]++;
        c.classList.toggle('sel', i === sel && !done);
        c.classList.toggle('peer', peers[sel].has(i) && !done);
        c.classList.toggle('same', !!sv && vals[i] === sv && i !== sel && !done);
        c.classList.toggle('bad', bad.has(i));
        c.classList.toggle('hinted', hinted.has(i));
        vEls[i].textContent = vals[i] || '';
        const m = vals[i] ? 0 : notes[i];
        for (let d = 1; d <= n; d++) nEls[i].children[d - 1].textContent = m & (1 << d) ? d : '';
      }
      keys.forEach((k, j) => k.classList.toggle('used', used[j + 1] >= n));
      notesBtn.classList.toggle('on', notesMode);
      board.classList.toggle('solved', done);
    }
    render();

    return {
      save: () => ({ v: vals.slice(), m: notes.slice(), h: [...hinted] }),
      undo() {
        if (done) return;
        const inv = history.pop();
        if (!inv) return;
        for (const c of inv) { vals[c.i] = c.v; notes[c.i] = c.m; }
        render();
      },
      restart() {
        vals = givens.slice(); notes.fill(0); history = []; hinted.clear(); done = false;
        render();
      },
      check() {
        const wrong = LG.range(N).filter((i) => vals[i] && vals[i] !== sol[i]);
        LG.flash(wrong.map((i) => cells[i]), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        let i = sel;
        if (givens[i] || vals[i] === sol[i]) {
          const miss = LG.range(N).filter((j) => vals[j] !== sol[j]);
          const wrong = miss.filter((j) => vals[j]);
          const pool = wrong.length ? wrong : miss;
          if (!pool.length) return false;
          i = pool[Math.floor(Math.random() * pool.length)];
        }
        sel = i;
        hinted.add(i);
        input(sol[i], false);
        return true;
      },
      onKey(e) {
        const moves = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 };
        if (moves[e.key] !== undefined) { sel = (sel + moves[e.key] + N) % N; render(); return true; }
        const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
        if (m && +m[1] <= n) { input(+m[1], e.shiftKey || notesMode); return true; }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { input(0); return true; }
        if (e.key === 'n' || e.key === 'N') { notesMode = !notesMode; render(); return true; }
        return false;
      },
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
