(function (root) {
  const LG = root.LG;

  // Each theme: category 0 names the people, category 1 is ordered (it powers
  // "earlier/later" clues), the rest are plain attributes. Every list has 6 items.
  const PETS = { gato: 'el gato', perro: 'el perro', loro: 'el loro', tortuga: 'la tortuga', conejo: 'el conejo', pez: 'el pez' };
  const GENRES = { misterio: 'el misterio', 'ciencia ficción': 'la ciencia ficción', poesía: 'la poesía', historia: 'la historia', romántica: 'la novela romántica', viajes: 'los libros de viajes' };
  const THEMES = [
    {
      title: 'Los vecinos de la calle Alerce',
      intro: (n) => `${n} vecinos de la calle Alerce tienen edades, mascotas y bebidas favoritas distintas.`,
      cats: [
        { name: 'Nombre', items: ['Ada', 'Bruno', 'Chiara', 'Dmitri', 'Elif', 'Farid'], ref: (v) => v },
        {
          name: 'Edad', ordered: true, start: [24, 27, 30], step: 3, label: (x) => String(x),
          ref: (v) => `la persona de ${v} años`, less: 'es más joven que',
          plus: (a, b, d, step) => `${a} tiene exactamente ${d * step} años más que ${b}`,
        },
        { name: 'Mascota', items: Object.keys(PETS), ref: (v) => `quien tiene ${PETS[v]}` },
        { name: 'Bebida', items: ['té', 'café', 'cacao', 'limonada', 'mate', 'kéfir'], ref: (v) => `quien bebe ${v}` },
      ],
    },
    {
      title: 'Encargos en la panadería del sábado',
      intro: (n) => `${n} clientes recogen sus encargos en la panadería a horas distintas, cada uno con una caja de un color diferente.`,
      cats: [
        { name: 'Cliente', items: ['Hana', 'Ivo', 'Jonas', 'Kemi', 'Lior', 'Mira'], ref: (v) => v },
        {
          name: 'Hora', ordered: true, start: [480, 495, 510], step: 15,
          label: (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`,
          ref: (v) => `quien recoge a las ${v}`, less: 'recoge antes que',
          plus: (a, b, d, step) => `${a} recoge exactamente ${d * step} minutos después que ${b}`,
        },
        { name: 'Dulce', items: ['cruasán', 'bagel', 'scone', 'pretzel', 'strudel', 'brioche'], ref: (v) => `quien se lleva el ${v}` },
        { name: 'Caja', items: ['roja', 'azul', 'verde', 'amarilla', 'blanca', 'negra'], ref: (v) => `quien lleva la caja ${v}` },
      ],
    },
    {
      title: 'La carrera popular del puerto',
      intro: (n) => `${n} corredores acabaron la carrera del puerto en puestos distintos, cada uno con una camiseta de un color y de una ciudad diferente.`,
      cats: [
        { name: 'Corredor', items: ['Nia', 'Omar', 'Petra', 'Quinn', 'Ravi', 'Sol'], ref: (v) => v },
        {
          name: 'Puesto', ordered: true, start: [1], step: 1,
          label: (x) => x + 'º',
          ref: (v) => `quien quedó ${v}`, less: 'llegó antes que',
          plus: (a, b, d) => `${a} llegó exactamente ${d} puesto${d > 1 ? 's' : ''} por detrás de ${b}`,
        },
        { name: 'Camiseta', items: ['naranja', 'turquesa', 'violeta', 'lima', 'azul marino', 'coral'], ref: (v) => `quien viste de ${v}` },
        { name: 'Ciudad', items: ['Lisboa', 'Oslo', 'Quito', 'Kioto', 'Dakar', 'Perth'], ref: (v) => `quien viene de ${v}` },
      ],
    },
    {
      title: 'El club de lectura de los martes',
      intro: (n) => `${n} miembros de un club de lectura se apuntaron en años distintos, prefieren géneros distintos y cada uno lleva un aperitivo diferente.`,
      cats: [
        { name: 'Miembro', items: ['Uma', 'Viktor', 'Wen', 'Xavi', 'Yara', 'Zane'], ref: (v) => v },
        {
          name: 'Año', ordered: true, start: [2017, 2018, 2019], step: 1, label: (x) => String(x),
          ref: (v) => `quien se apuntó en ${v}`, less: 'se apuntó antes que',
          plus: (a, b, d) => `${a} se apuntó exactamente ${d} año${d > 1 ? 's' : ''} después que ${b}`,
        },
        { name: 'Género', items: Object.keys(GENRES), ref: (v) => `quien prefiere ${GENRES[v]}` },
        { name: 'Aperitivo', items: ['aceitunas', 'higos', 'pretzels', 'uvas', 'almendras', 'dátiles'], ref: (v) => `quien lleva ${v}` },
      ],
    },
  ];

  const O = 1; // the ordered category

  // ---------- Clue evaluation on a (possibly partial) state ----------
  // state.val[c][e]: value index of category c for entity e (-1 unknown); state.inv is its inverse.
  // Returns 1 (true), 0 (false) or -1 (not yet decidable).
  function same(a, b, s) {
    const ea = s.inv[a.c][a.v], eb = s.inv[b.c][b.v];
    if (ea >= 0 && eb >= 0) return ea === eb ? 1 : 0;
    if (ea >= 0 && s.val[b.c][ea] >= 0) return s.val[b.c][ea] === b.v ? 1 : 0;
    if (eb >= 0 && s.val[a.c][eb] >= 0) return s.val[a.c][eb] === a.v ? 1 : 0;
    return -1;
  }
  function rank(x, s) {
    if (x.c === O) return x.v;
    const e = s.inv[x.c][x.v];
    return e < 0 ? -1 : s.val[O][e];
  }
  function evalClue(cl, s) {
    switch (cl.t) {
      case 'same': return same(cl.a, cl.b, s);
      case 'diff': { const r = same(cl.a, cl.b, s); return r < 0 ? -1 : 1 - r; }
      case 'either': {
        const x = same(cl.a, cl.b, s), y = same(cl.a, cl.c, s);
        if (x === 1 || y === 1) return 1;
        return x === 0 && y === 0 ? 0 : -1;
      }
      case 'less': case 'plus': {
        const ra = rank(cl.a, s), rb = rank(cl.b, s);
        if (ra < 0 || rb < 0) return -1;
        return (cl.t === 'less' ? ra < rb : ra === rb + cl.d) ? 1 : 0;
      }
    }
    return -1;
  }
  const catsOf = (cl) => {
    const cs = [cl.a.c, cl.b.c];
    if (cl.c) cs.push(cl.c.c);
    if (cl.t === 'less' || cl.t === 'plus') cs.push(O);
    return cs;
  };

  // Assigns categories 1..k-1 one at a time, checking each clue as soon as
  // its last category is being filled in.
  function countSolutions(p, limit) {
    const { k, n, clues } = p;
    const s = {
      val: LG.range(k).map((c) => Int8Array.from(LG.range(n), (e) => (c === 0 ? e : -1))),
      inv: LG.range(k).map((c) => Int8Array.from(LG.range(n), (v) => (c === 0 ? v : -1))),
    };
    const byCat = LG.range(k).map(() => []);
    for (const cl of clues) byCat[Math.max(...catsOf(cl))].push(cl);
    let count = 0;
    (function rec(c, e) {
      if (c === k) return ++count >= limit;
      if (e === n) return rec(c + 1, 0);
      for (let v = 0; v < n; v++) {
        if (s.inv[c][v] >= 0) continue;
        s.val[c][e] = v; s.inv[c][v] = e;
        const ok = byCat[c].every((cl) => evalClue(cl, s) !== 0);
        const stop = ok && rec(c, e + 1);
        s.val[c][e] = -1; s.inv[c][v] = -1;
        if (stop) return true;
      }
      return false;
    })(1, 0);
    return count;
  }

  const SPEC = {
    easy: { k: 3, n: 4, w: { same: 3, diff: 3, either: 2, less: 1 } },
    medium: { k: 4, n: 4, w: { same: 2, diff: 3, either: 2, less: 3, plus: 1 } },
    hard: { k: 4, n: 5, w: { same: 1, diff: 3, either: 3, less: 3, plus: 2 } },
    expert: { k: 4, n: 5, w: { same: 0.4, diff: 2, either: 3, less: 3, plus: 3 } },
  };

  function generate(difficulty, rng) {
    const spec = SPEC[difficulty], { k, n } = spec;
    const theme = rng.pick(THEMES);
    // Pick n items per category (ordered values stay consecutive).
    const cats = theme.cats.slice(0, k).map((cat) => {
      if (cat.ordered) {
        const start = rng.pick(cat.start);
        return { ...cat, labels: LG.range(n).map((i) => cat.label(start + i * cat.step)) };
      }
      const items = rng.shuffle(cat.items.slice()).slice(0, n);
      if (cat === theme.cats[0]) items.sort();
      return { ...cat, labels: items };
    });
    const val = LG.range(k).map((c) => (c === 0 ? LG.range(n) : rng.shuffle(LG.range(n))));
    const inv = val.map((perm) => { const a = []; perm.forEach((v, e) => (a[v] = e)); return a; });
    const solutionState = { val, inv };
    const item = (c, e) => ({ c, v: val[c][e] });
    const twoCats = (exclude) => {
      const pool = LG.range(k).filter((c) => c !== exclude);
      const a = rng.pick(pool);
      return [a, rng.pick(pool.filter((c) => c !== a))];
    };
    const plainCat = () => rng.pick(LG.range(k).filter((c) => c !== O));
    const twoEntities = () => { const a = rng.int(n); let b = rng.int(n - 1); if (b >= a) b++; return [a, b]; };
    const makers = {
      same() { const e = rng.int(n), [ca, cb] = twoCats(); return { t: 'same', a: item(ca, e), b: item(cb, e) }; },
      diff() { const [e1, e2] = twoEntities(), [ca, cb] = twoCats(); return { t: 'diff', a: item(ca, e1), b: item(cb, e2) }; },
      either() {
        const [e1, e2] = twoEntities(), [ca, cb] = twoCats();
        const opts = rng.shuffle([item(cb, e1), item(cb, e2)]);
        return { t: 'either', a: item(ca, e1), b: opts[0], c: opts[1] };
      },
      less() {
        const [e1, e2] = twoEntities();
        const [lo, hi] = val[O][e1] < val[O][e2] ? [e1, e2] : [e2, e1];
        return { t: 'less', a: item(plainCat(), lo), b: item(plainCat(), hi) };
      },
      plus() {
        const d = rng.next() < 0.7 ? 1 : 2;
        const pairs = [];
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (val[O][a] === val[O][b] + d) pairs.push([a, b]);
        if (!pairs.length) return null;
        const [a, b] = rng.pick(pairs);
        return { t: 'plus', d, a: item(plainCat(), a), b: item(plainCat(), b) };
      },
    };
    const types = Object.keys(spec.w), total = types.reduce((x, t) => x + spec.w[t], 0);
    const randomClue = () => {
      let x = rng.next() * total;
      for (const t of types) { x -= spec.w[t]; if (x <= 0) return makers[t](); }
      return makers[types[0]]();
    };
    const keyOf = (cl) => [cl.t, cl.d, cl.a.c, cl.a.v, cl.b.c, cl.b.v, cl.c && cl.c.c, cl.c && cl.c.v].join(',');

    for (;;) {
      const seen = new Set(), clues = [];
      let unique = false;
      for (let tries = 0; tries < 600 && !unique; tries++) {
        const cl = randomClue();
        if (!cl || seen.has(keyOf(cl))) continue;
        seen.add(keyOf(cl));
        clues.push(cl);
        unique = countSolutions({ k, n, clues }, 2) === 1;
      }
      if (!unique) continue;
      // Drop every clue that isn't needed; try the most direct ones first.
      const order = rng.shuffle(clues.slice()).sort((a, b) => (a.t === 'same' ? 0 : 1) - (b.t === 'same' ? 0 : 1));
      let kept = clues.slice();
      for (const cl of order) {
        const without = kept.filter((x) => x !== cl);
        if (countSolutions({ k, n, clues: without }, 2) === 1) kept = without;
      }
      rng.shuffle(kept);
      const ref = (x) => cats[x.c].ref(cats[x.c].labels[x.v]);
      const cap = (s) => s[0].toUpperCase() + s.slice(1);
      const text = (cl) => {
        const A = ref(cl.a), B = ref(cl.b);
        switch (cl.t) {
          case 'same': return `${cap(A)} es ${B}.`;
          case 'diff': return `${cap(A)} no es ${B}.`;
          case 'either': return `${cap(A)} es o bien ${B}, o bien ${ref(cl.c)}.`;
          case 'less': return `${cap(A)} ${cats[O].less} ${B}.`;
          default: return `${cap(cats[O].plus(A, B, cl.d, cats[O].step))}.`;
        }
      };
      return {
        k, n, clues: kept, solutionState,
        title: theme.title, intro: theme.intro(['', '', '', 'Tres', 'Cuatro', 'Cinco', 'Seis'][n]),
        cats: cats.map((c) => ({ name: c.name, labels: c.labels })),
        texts: kept.map(text),
      };
    }
  }

  function create(host, ctx) {
    const el = LG.el;
    const P = generate(ctx.difficulty, ctx.rng);
    const { k, n, cats, solutionState: S } = P;
    // Staircase layout: rows are category 0 then k-1 … 2; columns are 1 … k-1.
    const rowCats = [0, ...LG.range(k - 2).map((i) => k - 1 - i)];
    const colCats = LG.range(k - 1).map((i) => i + 1);
    const hasBlock = (rc, cc) => rc === 0 || cc < rc;
    const key = (c1, v1, c2, v2) => (c1 < c2 ? `${c1}.${v1}.${c2}.${v2}` : `${c2}.${v2}.${c1}.${v1}`);
    const truth = (c1, v1, c2, v2) => S.inv[c1][v1] === S.inv[c2][v2];
    const st = new Map(); // key -> 1 (X) | 2 (O)
    const cellEls = new Map();
    let hist = [], done = false, autoX = LG.store.get('logicgrid:autox', true);
    const hinted = new Set();
    if (ctx.saved) { ctx.saved.st.forEach(([k2, v]) => st.set(k2, v)); (ctx.saved.h || []).forEach((k2) => hinted.add(k2)); }
    const table = el('table', { class: 'lgrid' });
    const thead = el('thead', null,
      el('tr', null, el('th', { class: 'corner', colspan: 2, rowspan: 2 }),
        colCats.map((c) => el('th', { class: 'cat-h gl', colspan: n }, cats[c].name))),
      el('tr', null, colCats.flatMap((c) => cats[c].labels.map((l, v) => el('th', { class: 'item-h' + (v === 0 ? ' gl' : '') }, el('span', null, l))))));
    const tbody = el('tbody');
    for (const rc of rowCats) {
      for (let rv = 0; rv < n; rv++) {
        const tr = el('tr', { class: rv === 0 ? 'gt' : null },
          rv === 0 ? el('th', { class: 'cat-v', rowspan: n }, el('span', null, cats[rc].name)) : null,
          el('th', { class: 'item-v' }, cats[rc].labels[rv]));
        for (const cc of colCats) {
          if (!hasBlock(rc, cc)) { if (rv === 0) tr.append(el('td', { class: 'void', colspan: n, rowspan: n })); continue; }
          for (let cv = 0; cv < n; cv++) {
            const kk = key(rc, rv, cc, cv);
            const edges = (cv === 0 ? ' el' : '') + (cv === n - 1 ? ' er' : '') + (rv === 0 ? ' et' : '') + (rv === n - 1 ? ' eb' : '');
            const td = el('td', { class: 'lc' + edges });
            td.addEventListener('pointerdown', (e) => {
              e.preventDefault();
              const cur = st.get(kk) || 0;
              set(rc, rv, cc, cv, e.button === 2 ? (cur === 1 ? 0 : 1) : (cur + 1) % 3);
            });
            cellEls.set(kk, td);
            tr.append(td);
          }
        }
        tbody.append(tr);
      }
    }
    table.append(thead, tbody);
    table.addEventListener('contextmenu', (e) => e.preventDefault());

    const clueItems = P.texts.map((t) => {
      const li = el('li', { tabindex: 0 }, t);
      const toggle = () => li.classList.toggle('used');
      li.addEventListener('click', toggle);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') toggle(); });
      return li;
    });
    if (ctx.saved) (ctx.saved.used || []).forEach((i) => clueItems[i] && clueItems[i].classList.add('used'));
    const autoBox = el('input', { type: 'checkbox', id: 'lg-autox' });
    autoBox.checked = autoX;
    autoBox.addEventListener('change', () => { autoX = autoBox.checked; LG.store.set('logicgrid:autox', autoX); });

    host.append(el('div', { class: 'lgwrap' },
      el('div', { class: 'lg-story' }, el('h2', null, P.title), el('p', null, P.intro)),
      el('div', { class: 'lg-body' },
        el('div', { class: 'lg-gridcol' },
          el('div', { class: 'lg-scroll' }, table),
          el('label', { class: 'lg-auto', for: 'lg-autox' }, autoBox, 'Poner ✕ automáticamente al marcar un ●')),
        el('div', { class: 'lg-clues' }, el('h3', null, 'Pistas'), el('ol', null, clueItems), el('p', { class: 'muted small' }, 'Toca una pista para tacharla.')))));

    // Size cells to the available width, leaving room for the clues beside the grid on wide screens.
    const totalCols = (k - 1) * n;
    function fit() {
      const hw = host.clientWidth || window.innerWidth;
      const w = hw > 700 ? Math.min(hw - 290, 520) : hw;
      const cs = Math.floor((w - 130) / totalCols);
      table.style.setProperty('--c', Math.max(22, Math.min(34, cs)) + 'px');
    }
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(host);

    function apply(changes, isHint) {
      if (!changes.length) return;
      hist.push(changes.map(([kk]) => [kk, st.get(kk) || 0]));
      for (const [kk, v] of changes) { if (v) st.set(kk, v); else st.delete(kk); if (isHint) hinted.add(kk); }
      render();
      checkWin();
    }
    function set(c1, v1, c2, v2, v, isHint) {
      if (done) return;
      const kk = key(c1, v1, c2, v2);
      const changes = [[kk, v]];
      if (v === 2 && autoX) {
        for (let x = 0; x < n; x++) {
          for (const k2 of [key(c1, v1, c2, x), key(c1, x, c2, v2)]) {
            if (k2 !== kk && !st.get(k2) && !changes.some(([q]) => q === k2)) changes.push([k2, 1]);
          }
        }
      }
      apply(changes, isHint);
    }
    function render() {
      for (const [kk, td] of cellEls) {
        const v = st.get(kk) || 0;
        td.classList.toggle('x', v === 1);
        td.classList.toggle('o', v === 2);
        td.classList.toggle('hinted', hinted.has(kk));
      }
      // A line with two ● is impossible; flag it.
      const bad = new Set();
      for (const rc of rowCats) for (const cc of colCats) {
        if (!hasBlock(rc, cc)) continue;
        for (let a = 0; a < n; a++) {
          const row = LG.range(n).map((b) => key(rc, a, cc, b)).filter((q) => st.get(q) === 2);
          const col = LG.range(n).map((b) => key(rc, b, cc, a)).filter((q) => st.get(q) === 2);
          if (row.length > 1) row.forEach((q) => bad.add(q));
          if (col.length > 1) col.forEach((q) => bad.add(q));
        }
      }
      for (const [kk, td] of cellEls) td.classList.toggle('bad', bad.has(kk));
      table.classList.toggle('solved', done);
    }
    const allCells = () => {
      const out = [];
      for (const rc of rowCats) for (const cc of colCats) {
        if (!hasBlock(rc, cc)) continue;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) out.push([rc, a, cc, b]);
      }
      return out;
    };
    const wrongCells = () => allCells().filter(([c1, v1, c2, v2]) => {
      const v = st.get(key(c1, v1, c2, v2)) || 0;
      return (v === 2 && !truth(c1, v1, c2, v2)) || (v === 1 && truth(c1, v1, c2, v2));
    });
    function checkWin() {
      if (done) return;
      const ok = allCells().every(([c1, v1, c2, v2]) => (st.get(key(c1, v1, c2, v2)) === 2) === truth(c1, v1, c2, v2));
      if (ok) { done = true; render(); ctx.onWin(); }
    }
    render();

    return {
      save: () => ({ st: [...st.entries()], h: [...hinted], used: clueItems.map((li, i) => (li.classList.contains('used') ? i : -1)).filter((i) => i >= 0) }),
      undo() {
        if (done) return;
        const h = hist.pop();
        if (!h) return;
        for (const [kk, v] of h) { if (v) st.set(kk, v); else st.delete(kk); }
        render();
      },
      restart() { st.clear(); hist = []; hinted.clear(); done = false; clueItems.forEach((li) => li.classList.remove('used')); render(); },
      check() {
        const wrong = wrongCells();
        LG.flash(wrong.map(([c1, v1, c2, v2]) => cellEls.get(key(c1, v1, c2, v2))), 'wrong');
        return wrong.length;
      },
      hint() {
        if (done) return false;
        const wrong = wrongCells();
        if (wrong.length) {
          const [c1, v1, c2, v2] = wrong[Math.floor(Math.random() * wrong.length)];
          apply([[key(c1, v1, c2, v2), truth(c1, v1, c2, v2) ? 2 : 1]], true);
          return true;
        }
        const missing = allCells().filter(([c1, v1, c2, v2]) => truth(c1, v1, c2, v2) && st.get(key(c1, v1, c2, v2)) !== 2);
        if (!missing.length) return false;
        const [c1, v1, c2, v2] = missing[Math.floor(Math.random() * missing.length)];
        set(c1, v1, c2, v2, 2, true);
        return true;
      },
      destroy() { ro.disconnect(); },
    };
  }

  LG.register({
    id: 'logicgrid',
    name: 'Acertijo de Einstein',
    cat: 'logica',
    tagline: 'Deduce quién tiene qué a partir de unas pocas pistas escritas.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><path d="M14 4h22v22H14z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M14 11.3h22M14 18.6h22M21.3 4v22M28.6 4v22" stroke="currentColor" stroke-width=".9" opacity=".5"/><path d="M4 14h10M4 21h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".6"/><circle cx="17.6" cy="7.6" r="2.4" fill="var(--accent)"/><path d="M23.3 13.3l4 4m0-4l-4 4M30.6 6l4 4m0-4l-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M4 30h18M4 35h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    rules: [
      'Cada persona tiene exactamente un elemento de cada categoría, y nadie comparte elemento.',
      'Usa las pistas para descubrir todas las parejas. Marca ✕ donde una pareja es imposible y ● donde es segura.',
      '«O bien A, o bien B» significa que exactamente una de las dos es cierta.',
      'Cada puzle tiene una única solución y todas las pistas son necesarias.',
    ],
    controls: [
      'Toca una casilla para alternar ✕ → ● → vacía. Clic derecho pone o quita ✕.',
      'Con el relleno automático, al poner ● se tachan el resto de su fila y columna en ese bloque.',
      'Dos ● en la misma línea de un bloque se ponen rojos.',
    ],
    generate,
    create,
  });
  LG.logicgrid = { countSolutions, evalClue, generate };
})(typeof window !== 'undefined' ? window : globalThis);
