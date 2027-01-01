(function () {
  const LG = window.LG, el = LG.el, store = LG.store;
  const app = document.getElementById('app');
  const LABEL = { easy: 'Fácil', medium: 'Media', hard: 'Difícil', expert: 'Experto', master: 'Maestro' };
  const XP = { easy: 10, medium: 20, hard: 35, expert: 50, master: 75 };
  const DAILY_DIFF = ['medium', 'hard', 'easy', 'hard', 'medium', 'expert', 'hard'];
  const CATS = [
    { id: 'pintar', name: 'Pintar casillas' },
    { id: 'logica', name: 'Lógica y números' },
    { id: 'rapidos', name: 'Partidas rápidas' },
  ];
  const TITLES = ['Novato', 'Aprendiz', 'Pensador', 'Analista', 'Estratega', 'Detective', 'Sabio', 'Maestro', 'Gran maestro', 'Leyenda'];
  let session = null; // active play view: { inst, stopTimer, modalOpen, ... }
  let view = '';

  const labelOf = (p, d) => (p.labels && p.labels[d]) || LABEL[d];
  const pad2 = (x) => String(x).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const todayKey = () => dayKey(new Date());
  const yesterdayKey = () => { const y = new Date(); y.setDate(y.getDate() - 1); return dayKey(y); };
  const dailyPuzzles = () => LG.puzzles.filter((p) => p.daily !== false);
  function dailyFor(key) {
    const [y, m, d] = key.split('-').map(Number);
    const day = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    const pool = dailyPuzzles(), puzzle = pool[day % pool.length];
    let diff = DAILY_DIFF[day % DAILY_DIFF.length];
    if (!puzzle.difficulties.includes(diff)) diff = puzzle.difficulties[Math.min(1, puzzle.difficulties.length - 1)];
    return { puzzle, diff, seed: 'daily-' + key };
  }
  const statsKey = (id, diff) => `stats:${id}:${diff}`;
  const getStats = (id, diff) => store.get(statsKey(id, diff), { solved: 0, best: null });
  const getSave = (id) => store.get('save:' + id, null);

  // ---------- Progress: XP, level, streak, achievements (all derived from stats) ----------
  function progress() {
    let total = 0, xp = 0;
    const perGame = {};
    for (const p of LG.puzzles) {
      let n = 0;
      for (const d of p.difficulties) { const s = getStats(p.id, d).solved; n += s; xp += s * XP[d]; }
      perGame[p.id] = n;
      total += n;
    }
    const dailies = Object.keys(store.get('daily', {})).length;
    const riddles = store.get('riddles:solved', []).length;
    xp += dailies * 20 + riddles * 15;
    let level = 1;
    while (25 * (level + 1) * level <= xp) level++;
    const from = 25 * level * (level - 1), to = 25 * (level + 1) * level;
    return { total, xp, level, from, to, perGame, dailies, riddles, title: TITLES[Math.min(Math.floor((level - 1) / 3), TITLES.length - 1)] };
  }
  function streakNow() {
    const st = store.get('streak', { count: 0, last: null });
    return st.last === todayKey() || st.last === yesterdayKey() ? st.count : 0;
  }
  const best = (id, d) => getStats(id, d).best;
  const ACH = [
    { id: 'first', icon: '🌱', name: 'Primer paso', desc: 'Resuelve tu primer puzle.', ok: (P) => P.total >= 1 },
    { id: 'ten', icon: '🔥', name: 'Calentando motores', desc: 'Resuelve 10 puzles.', ok: (P) => P.total >= 10 },
    { id: 'fifty', icon: '🧠', name: 'Mente inquieta', desc: 'Resuelve 50 puzles.', ok: (P) => P.total >= 50 },
    { id: 'hundred', icon: '💯', name: 'Centenario', desc: 'Resuelve 100 puzles.', ok: (P) => P.total >= 100 },
    { id: 'explorer', icon: '🧭', name: 'Explorador', desc: 'Resuelve puzles de 6 juegos distintos.', ok: (P) => Object.values(P.perGame).filter(Boolean).length >= 6 },
    { id: 'collector', icon: '🏅', name: 'Coleccionista', desc: 'Resuelve al menos un puzle de cada juego.', ok: (P) => Object.values(P.perGame).every(Boolean) },
    { id: 'daily', icon: '📅', name: 'Reto del día', desc: 'Completa tu primer reto diario.', ok: (P) => P.dailies >= 1 },
    { id: 'streak3', icon: '✨', name: 'Constancia', desc: 'Racha diaria de 3 días.', ok: () => store.get('max:streak', 0) >= 3 },
    { id: 'streak7', icon: '🌟', name: 'Semana perfecta', desc: 'Racha diaria de 7 días.', ok: () => store.get('max:streak', 0) >= 7 },
    { id: 'streak30', icon: '🚀', name: 'Imparable', desc: 'Racha diaria de 30 días.', ok: () => store.get('max:streak', 0) >= 30 },
    { id: 'nohint', icon: '🎯', name: 'Sin red', desc: 'Resuelve un puzle Experto sin pistas.', ok: () => LG.puzzles.some((p) => ['expert', 'master'].some((d) => p.difficulties.includes(d) && best(p.id, d) != null)) },
    { id: 'master', icon: '👑', name: 'Maestro del Sudoku', desc: 'Resuelve un Sudoku Maestro.', ok: () => getStats('sudoku', 'master').solved > 0 },
    { id: 'fast', icon: '⚡', name: 'Relámpago', desc: 'Sudoku Fácil en menos de 3 minutos sin pistas.', ok: () => (best('sudoku', 'easy') ?? 1e9) < 180 },
    { id: 'tile2048', icon: '🧩', name: '¡2048!', desc: 'Consigue la ficha 2048 en Fusión.', ok: () => store.get('max:fusion', 0) >= 2048 },
    { id: 'sweeper', icon: '💣', name: 'Artificiero', desc: 'Despeja un campo de Minas Difícil.', ok: () => getStats('minas', 'hard').solved + getStats('minas', 'expert').solved > 0 },
    { id: 'riddle5', icon: '💡', name: 'Pensamiento lateral', desc: 'Resuelve 5 acertijos.', ok: (P) => P.riddles >= 5 },
    { id: 'riddleAll', icon: '📚', name: 'Enciclopedia', desc: 'Resuelve todos los acertijos.', ok: (P) => P.riddles >= LG.riddles.length },
    { id: 'level10', icon: '🏆', name: 'Nivel 10', desc: 'Alcanza el nivel 10.', ok: (P) => P.level >= 10 },
  ];
  // Achievements earned since last announced; marks them as seen.
  function newAchievements() {
    const P = progress(), seen = store.get('ach:seen', {});
    const fresh = ACH.filter((a) => !seen[a.id] && a.ok(P));
    if (fresh.length) {
      const next = Object.assign({}, seen);
      fresh.forEach((a) => (next[a.id] = true));
      store.set('ach:seen', next);
    }
    return fresh;
  }

  // ---------- Shell ----------
  function applyTheme() {
    const t = store.get('pref:theme', 'auto');
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
  }
  applyTheme();

  const SYNC_LABEL = { local: 'Local', connecting: 'Conectando…', synced: 'Sincronizado', offline: 'Sin conexión', error: 'Error de sync' };
  function syncPill() {
    const pill = el('a', { class: 'sync-pill', href: '#/ajustes', title: LG.sync.detail });
    const draw = () => {
      pill.className = 'sync-pill ' + LG.sync.state;
      pill.title = LG.sync.detail;
      pill.replaceChildren(el('span', { class: 'dot' }), SYNC_LABEL[LG.sync.state]);
    };
    draw();
    const off = LG.sync.on(() => (pill.isConnected ? draw() : off()));
    return pill;
  }

  const NAV = [
    { id: '', label: 'Inicio', icon: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' },
    { id: 'progreso', label: 'Progreso', icon: '<svg viewBox="0 0 24 24"><path d="M5 20V10M12 20V4M19 20v-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' },
    { id: 'acertijos', label: 'Acertijos', icon: '<svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 1.9v.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.3" fill="currentColor"/></svg>' },
    { id: 'ajustes', label: 'Ajustes', icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' },
  ];
  function shell(active, ...content) {
    const P = progress();
    const tabs = (cls) => el('nav', { class: cls }, NAV.map((n) =>
      el('a', { class: 'tab' + (n.id === active ? ' on' : ''), href: '#/' + n.id }, el('span', { class: 'tab-icon', html: n.icon }), el('span', null, n.label))));
    app.replaceChildren(
      el('header', { class: 'top' },
        el('a', { class: 'brand', href: '#/' }, el('span', { class: 'logo' }, '∴'), el('span', { class: 'brand-name' }, 'Cogito')),
        tabs('tabs-top'),
        el('div', { class: 'top-right' },
          syncPill(),
          el('a', { class: 'lvl-chip', href: '#/progreso', title: `${P.xp} XP` }, el('strong', null, 'Nv ' + P.level), el('span', { class: 'mini-bar' }, el('i', { style: `width:${Math.round(((P.xp - P.from) / (P.to - P.from)) * 100)}%` }))))),
      ...content,
      tabs('tabs-bottom'));
    document.body.classList.remove('in-play');
  }

  function teardown() {
    if (!session) return;
    session.persist && session.persist(true);
    session.stopTimer();
    session.inst && session.inst.destroy && session.inst.destroy();
    session = null;
    document.querySelectorAll('.modal-back').forEach((m) => m.remove());
  }

  function route() {
    teardown();
    document.querySelectorAll('.modal-back').forEach((m) => m.remove());
    window.scrollTo(0, 0);
    const [v, id, diff, seed] = current.replace(/^#\/?/, '').split('/');
    view = v || '';
    if (v === 'play' && id) {
      const p = LG.puzzles.find((x) => x.id === id);
      const d = diff || (p && p.difficulties[0]) || 'easy';
      if (!seed) {
        // Resume this game's saved puzzle when it matches; otherwise start a fresh one.
        const sv = getSave(id);
        const s = sv && sv.diff === d ? sv.seed : LG.randomSeed();
        setPath(`#/play/${id}/${d}/${s}`, true);
        return play(id, d, s);
      }
      return play(id, d, seed);
    }
    if (v === 'riddles' || v === 'acertijos') return riddles();
    if (v === 'progreso') return progressView();
    if (v === 'ajustes') return settings();
    home();
  }

  // Re-render list views when another device's progress arrives.
  let pending = 0;
  store.onChange((keys, remote) => {
    if (!remote || session) return;
    if (document.querySelector('.modal-back')) return;
    clearTimeout(pending);
    pending = setTimeout(() => { if (!session) { const y = window.scrollY; route(); window.scrollTo(0, y); } }, 300);
  });

  // ---------- Home ----------
  function home() {
    document.title = 'Cogito';
    const P = progress();
    const key = todayKey(), daily = dailyFor(key), dailyDone = !!store.get('daily', {})[key];
    const streak = streakNow();
    const hour = new Date().getHours();
    const hello = hour < 6 ? 'Buenas noches' : hour < 13 ? 'Buenos días' : hour < 21 ? 'Buenas tardes' : 'Buenas noches';

    const hero = el('section', { class: 'hero' },
      el('div', null,
        el('p', { class: 'eyebrow' }, hello),
        el('h1', null, P.total ? `${P.title} · nivel ${P.level}` : '¿Listo para pensar?'),
        el('div', { class: 'xp-bar' }, el('i', { style: `width:${Math.round(((P.xp - P.from) / (P.to - P.from)) * 100)}%` })),
        el('p', { class: 'muted small' }, P.total ? `${P.xp} XP · ${P.to - P.xp} para el nivel ${P.level + 1} · ${P.total} puzles resueltos` : 'Cada tablero se genera al momento y tiene una única solución. Gana XP, sube de nivel y desbloquea logros.')),
      el('div', { class: 'streak-badge' + (streak ? ' hot' : '') }, el('span', { class: 'flame' }, '🔥'), el('strong', null, String(streak)), el('span', null, streak === 1 ? 'día' : 'días')));

    const dailyCard = el('a', { class: 'daily' + (dailyDone ? ' done' : ''), href: `#/play/${daily.puzzle.id}/${daily.diff}/${daily.seed}` },
      el('div', { class: 'daily-icon', html: daily.puzzle.icon }),
      el('div', { class: 'daily-body' },
        el('p', { class: 'eyebrow' }, 'Reto del día · ' + new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })),
        el('h2', null, `${daily.puzzle.name} · ${labelOf(daily.puzzle, daily.diff)}`),
        el('p', { class: 'muted' }, dailyDone ? '¡Hecho! Vuelve mañana para mantener la racha.' : 'El mismo puzle para todos hoy. +20 XP extra y suma a tu racha.')),
      el('span', { class: 'btn primary' }, dailyDone ? 'Repetir' : 'Jugar'));

    // In-progress games, newest first.
    const saves = store.keys('save:').map((k) => ({ id: k.slice(5), s: store.get(k) }))
      .filter(({ id, s }) => s && LG.puzzles.some((p) => p.id === id && p.difficulties.includes(s.diff)))
      .sort((a, b) => (b.s.at || 0) - (a.s.at || 0)).slice(0, 6);
    const cont = saves.length ? el('section', { class: 'continue' },
      el('h2', { class: 'section-title' }, 'Continuar'),
      el('div', { class: 'cont-row' }, saves.map(({ id, s }) => {
        const p = LG.puzzles.find((x) => x.id === id);
        return el('a', { class: 'cont-card', href: `#/play/${id}/${s.diff}/${s.seed}` },
          el('div', { class: 'card-icon', html: p.icon }),
          el('div', null, el('strong', null, p.name), el('span', { class: 'muted small' }, `${labelOf(p, s.diff)}${s.seed.startsWith('daily-') ? ' · Diario' : ''} · ${LG.fmtTime(s.secs || 0)}`)));
      }))) : null;

    // Small tiles by group; tapping one opens its difficulties.
    const tile = (p) => {
      const n = P.perGame[p.id];
      return el('button', { class: 'tile' + (getSave(p.id) ? ' started' : ''), onclick: () => modal((close) => [
        el('button', { class: 'btn ghost icon-btn sheet-close', title: 'Cerrar', onclick: close }, '✕'), card(p)], { cls: 'sheet' }) },
        el('span', { class: 'card-icon', html: p.icon }), el('strong', null, p.name),
        el('span', { class: 'muted' }, n ? `${n} resuelto${n === 1 ? '' : 's'}` : 'Sin estrenar'));
    };
    const group = (name, games) => el('section', { class: 'group' }, el('h2', { class: 'section-title' }, name), el('div', { class: 'tiles' }, games.map(tile)));
    const favs = LG.puzzles.filter((p) => P.perGame[p.id]).sort((a, b) => P.perGame[b.id] - P.perGame[a.id]).slice(0, 3);
    function card(p) {
      let diff = store.get('pref:diff:' + p.id, p.difficulties[0]);
      if (!p.difficulties.includes(diff)) diff = p.difficulties[0];
      const actions = el('div', { class: 'card-actions' });
      const stat = el('p', { class: 'card-stat' });
      const segs = p.difficulties.map((d) => el('button', { class: 'seg-btn', onclick: () => { diff = d; store.set('pref:diff:' + p.id, d); sync(); } }, labelOf(p, d)));
      function sync() {
        segs.forEach((b, k) => b.classList.toggle('on', p.difficulties[k] === diff));
        const sv = getSave(p.id);
        if (sv && sv.diff === diff) {
          actions.replaceChildren(
            el('a', { class: 'btn ghost', href: `#/play/${p.id}/${diff}/${LG.randomSeed()}` }, 'Nuevo'),
            el('a', { class: 'btn primary', href: `#/play/${p.id}/${diff}/${sv.seed}` }, 'Continuar'));
        } else actions.replaceChildren(el('a', { class: 'btn primary', href: `#/play/${p.id}/${diff}/${LG.randomSeed()}` }, 'Jugar'));
        const s = getStats(p.id, diff);
        stat.textContent = s.solved ? `${s.solved} resuelto${s.solved === 1 ? '' : 's'}${s.best != null ? ' · récord ' + LG.fmtTime(s.best) : ''}` : 'Sin resolver aún';
      }
      sync();
      return el('article', { class: 'card' },
        el('div', { class: 'card-top' }, el('div', { class: 'card-icon', html: p.icon }),
          el('div', null, el('h3', null, p.name), el('p', { class: 'card-desc' }, p.tagline))),
        el('div', { class: 'seg' }, segs),
        el('div', { class: 'card-foot' }, stat, actions));
    }

    shell('', el('main', { class: 'home' }, hero, dailyCard, cont,
      favs.length ? group('Tus favoritos', favs) : null,
      CATS.map((c) => group(c.name, LG.puzzles.filter((p) => p.cat === c.id))),
      el('footer', { class: 'foot muted small' }, LG.sync.state === 'synced' ? 'Tu progreso se sincroniza con tu cuenta.' : 'Tu progreso se guarda automáticamente.')));
  }

  // ---------- Progress ----------
  function progressView() {
    document.title = 'Progreso · Cogito';
    const P = progress(), seen = store.get('ach:seen', {});
    const got = ACH.filter((a) => a.ok(P));
    const pct = Math.round(((P.xp - P.from) / (P.to - P.from)) * 100);
    const rows = LG.puzzles.map((p) => el('tr', null,
      el('th', null, el('span', { class: 'mini-icon', html: p.icon }), p.name),
      ...['easy', 'medium', 'hard', 'expert', 'master'].map((d) => {
        if (!p.difficulties.includes(d)) return el('td', { class: 'na' }, '·');
        const s = getStats(p.id, d);
        return el('td', null, s.solved ? el('span', null, el('strong', null, String(s.solved)), s.best != null ? el('small', null, LG.fmtTime(s.best)) : null) : '—');
      })));
    shell('progreso', el('main', { class: 'progress-page' },
      el('section', { class: 'lvl-card' },
        el('div', { class: 'lvl-big' }, el('span', null, 'Nivel'), el('strong', null, String(P.level))),
        el('div', { class: 'lvl-info' },
          el('h1', null, P.title),
          el('div', { class: 'xp-bar' }, el('i', { style: `width:${pct}%` })),
          el('p', { class: 'muted small' }, `${P.xp} XP · faltan ${P.to - P.xp} XP para el nivel ${P.level + 1}`))),
      el('section', { class: 'kpis' },
        [['Puzles resueltos', P.total], ['Racha actual', streakNow() + ' d'], ['Mejor racha', store.get('max:streak', 0) + ' d'], ['Retos diarios', P.dailies], ['Acertijos', `${P.riddles}/${LG.riddles.length}`], ['Logros', `${got.length}/${ACH.length}`]]
          .map(([l, v]) => el('div', { class: 'kpi' }, el('strong', null, String(v)), el('span', null, l)))),
      el('h2', { class: 'section-title' }, 'Logros'),
      el('section', { class: 'ach-grid' }, ACH.map((a) => el('div', { class: 'ach' + (a.ok(P) ? ' got' : '') + (a.ok(P) && !seen[a.id] ? ' new' : '') },
        el('span', { class: 'ach-icon' }, a.ok(P) ? a.icon : '🔒'),
        el('div', null, el('strong', null, a.name), el('span', null, a.desc))))),
      el('h2', { class: 'section-title' }, 'Por juego'),
      el('div', { class: 'table-scroll' }, el('table', { class: 'stats' },
        el('thead', null, el('tr', null, el('th', null, 'Juego'), ...['Fácil', 'Media', 'Difícil', 'Experto', 'Maestro'].map((h) => el('th', null, h)))),
        el('tbody', null, rows))),
      el('p', { class: 'muted small' }, 'El número es cuántos has resuelto; debajo, tu mejor tiempo sin pistas.')));
  }

  // ---------- Settings ----------
  function settings() {
    document.title = 'Ajustes · Cogito';
    const seg = (key, def, opts, after) => {
      const cur = store.get(key, def);
      const btns = opts.map(([v, l]) => el('button', { class: 'seg-btn' + (v === cur ? ' on' : ''), onclick: () => { store.set(key, v); after && after(); settings(); } }, l));
      return el('div', { class: 'seg' }, btns);
    };
    const status = el('p', { class: 'sync-status' });
    const drawStatus = () => status.replaceChildren(el('span', { class: 'sync-pill ' + LG.sync.state }, el('span', { class: 'dot' }), SYNC_LABEL[LG.sync.state]), ' ', LG.sync.detail);
    drawStatus();
    const off = LG.sync.on(() => (status.isConnected ? drawStatus() : off()));
    const codeBox = el('textarea', { class: 'code-box', rows: 3, placeholder: 'Pega aquí un código de respaldo para importarlo…', spellcheck: 'false' });
    shell('ajustes', el('main', { class: 'settings' },
      el('h1', null, 'Ajustes'),
      el('section', { class: 'panel' },
        el('h2', null, 'Sincronización'), status,
        el('p', { class: 'muted small' }, 'Dentro de Claude (claude.ai o la app móvil de Claude) tu progreso y tus partidas a medias se guardan en tu cuenta automáticamente. Fuera de Claude, usa el código de respaldo para pasar el progreso de un dispositivo a otro.'),
        el('div', { class: 'row-btns' },
          el('button', { class: 'btn', onclick: async () => {
            const code = LG.sync.exportCode();
            codeBox.value = code;
            try { await navigator.clipboard.writeText(code); LG.toast('Código copiado'); } catch { codeBox.select(); LG.toast('Copia el código del cuadro'); }
          } }, 'Copiar código de respaldo'),
          el('button', { class: 'btn', onclick: () => {
            if (!codeBox.value.trim()) { codeBox.focus(); return; }
            try { const n = LG.sync.importCode(codeBox.value); LG.toast(n ? `Importado: ${n} datos actualizados` : 'Nada nuevo que importar'); codeBox.value = ''; } catch { LG.toast('El código no es válido', 'bad'); }
          } }, 'Importar')),
        codeBox),
      el('section', { class: 'panel' },
        el('h2', null, 'Apariencia'),
        el('div', { class: 'setting' }, el('span', null, 'Tema'), seg('pref:theme', 'auto', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']], applyTheme)),
        el('div', { class: 'setting' }, el('span', null, 'Vibración al ganar'), seg('pref:vibrate', true, [[true, 'Sí'], [false, 'No']])),
        el('div', { class: 'setting' }, el('span', null, 'Resaltar errores al momento'), seg('pref:live', true, [[true, 'Sí'], [false, 'No']]))),
      el('section', { class: 'panel' },
        el('h2', null, 'Datos'),
        el('p', { class: 'muted small' }, 'Borra estadísticas, rachas, logros y partidas guardadas en todos tus dispositivos sincronizados.'),
        el('button', { class: 'btn danger', onclick: () => confirmModal('¿Borrar todo el progreso?', 'No se puede deshacer.', 'Borrar', () => {
          store.keys('').forEach((k) => store.set(k, null));
          applyTheme();
          LG.toast('Progreso borrado');
          settings();
        }) }, 'Borrar progreso')),
      el('p', { class: 'muted small center' }, `Cogito · ${LG.puzzles.length} juegos + ${LG.riddles.length} acertijos`)));
  }

  function modal(children, { onClose, cls } = {}) {
    const close = () => { back.remove(); onClose && onClose(); };
    const back = el('div', { class: 'modal-back', onclick: (e) => e.target === back && close() },
      el('div', { class: 'modal' + (cls ? ' ' + cls : ''), role: 'dialog' }, ...children(close)));
    document.body.append(back);
    return close;
  }
  function confirmModal(title, text, ok, fn) {
    modal((close) => [el('h2', null, title), el('p', { class: 'muted' }, text),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn ghost', onclick: close }, 'Cancelar'), el('button', { class: 'btn danger', onclick: () => { close(); fn(); } }, ok))]);
  }

  // ---------- Riddles ----------
  function riddles() {
    document.title = 'Acertijos · Cogito';
    const body = el('main', { class: 'riddle-page' }, el('h1', null, 'Acertijos'));
    shell('acertijos', body);
    LG.renderRiddles(body);
  }

  // ---------- Play ----------
  function howTo(p, onClose) {
    return modal((close) => [
      el('div', { class: 'howto-icon', html: p.icon }),
      el('h2', null, p.name),
      el('p', { class: 'muted' }, p.tagline),
      el('h3', null, 'Reglas'), el('ul', { class: 'howto' }, p.rules.map((r) => el('li', null, r))),
      el('h3', null, 'Controles'), el('ul', { class: 'howto' }, p.controls.map((r) => el('li', null, r))),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn primary', onclick: close }, '¡A jugar!'))], { onClose, cls: 'left' });
  }

  function play(id, diff, seed) {
    const p = LG.puzzles.find((x) => x.id === id);
    if (!p || !p.difficulties.includes(diff)) { go('#/', true); return; }
    document.title = `${p.name} · Cogito`;
    document.body.classList.add('in-play');
    const isDaily = seed.startsWith('daily-');
    const saved = getSave(id);
    const resume = saved && saved.seed === seed && saved.diff === diff ? saved : null;
    const timerEl = el('span', { class: 'timer' }, '0:00');
    const host = el('div', { class: 'board-host' }, el('div', { class: 'loading' }, el('span', { class: 'spinner' }), 'Generando un puzle nuevo…'));
    let secs = resume ? resume.secs || 0 : 0, hints = resume ? resume.hints || 0 : 0, running = false, last = 0;
    const tick = setInterval(() => {
      const now = performance.now();
      if (running && !document.hidden && !me.modalOpen) {
        secs += (now - last) / 1000;
        timerEl.textContent = LG.fmtTime(Math.floor(secs));
      }
      last = now;
    }, 250);
    session = { inst: null, stopTimer: () => clearInterval(tick) };
    const me = session;
    let lastSaved = '', finished = false;

    // Autosave: the puzzle is rebuilt from its seed, so only the player's marks are stored.
    me.persist = (force) => {
      if (!me.inst || !me.inst.save || finished) return;
      let st;
      try { st = me.inst.save(); } catch { return; }
      const sig = JSON.stringify([st, hints]);
      if (sig === lastSaved && !force) return;
      if (sig === lastSaved && force && !getSave(id)) return;
      if (sig === me.initialSig && !resume && !getSave(id)) return; // untouched new puzzle
      lastSaved = sig;
      store.set('save:' + id, { diff, seed, secs: Math.floor(secs), hints, s: st, at: Date.now() });
    };
    const persistSoon = () => setTimeout(() => session === me && me.persist(), 0);

    const toolBtn = (label, icon, title, fn) => el('button', { class: 'btn tool', title, onclick: () => { if (me.inst && !me.modalOpen) { fn(); if (!finished) running = true; persistSoon(); } } },
      el('span', { class: 'tool-icon', html: icon }), el('span', null, label));
    const newPuzzle = (d = diff) => go(`#/play/${id}/${d}/${LG.randomSeed()}`);
    const tools = el('div', { class: 'tools' });
    const hintCount = el('span', { class: 'muted small hint-count' }, hints ? `${hints} pista${hints === 1 ? '' : 's'}` : '');
    const infoSlot = el('div', { hidden: true });
    const diffSeg = el('div', { class: 'seg' }, p.difficulties.map((d) =>
      el('button', { class: 'seg-btn' + (d === diff ? ' on' : ''), onclick: () => newPuzzle(d) }, labelOf(p, d))));
    const helpBtn = el('button', { class: 'btn ghost icon-btn', title: 'Cómo se juega', onclick: () => { me.modalOpen = true; howTo(p, () => (me.modalOpen = false)); } }, '?');

    app.replaceChildren(
      el('header', { class: 'bar' },
        el('a', { class: 'btn ghost back', href: '#/' }, '←', el('span', { class: 'back-label' }, ' Inicio')),
        el('h1', { class: 'bar-title' }, p.name, el('span', { class: 'bar-sub' }, isDaily ? ` · Diario · ${labelOf(p, diff)}` : ` · ${labelOf(p, diff)}`)),
        el('div', { class: 'bar-right' }, timerEl, helpBtn)),
      el('main', { class: 'play play-' + id },
        el('div', { class: 'board-col' }, host, tools, hintCount),
        el('aside', { class: 'side' },
          infoSlot,
          el('details', { class: 'panel rules', open: window.innerWidth > 860 }, el('summary', null, 'Reglas'), el('ul', null, p.rules.map((r) => el('li', null, r)))),
          el('details', { class: 'panel rules' }, el('summary', null, 'Controles'), el('ul', null, p.controls.map((r) => el('li', null, r)))),
          el('div', { class: 'panel' }, el('h2', null, 'Nuevo puzle'), diffSeg,
            el('button', { class: 'btn primary full', onclick: () => newPuzzle() }, `Nuevo (${labelOf(p, diff).toLowerCase()})`)))));

    host.addEventListener('pointerup', persistSoon);
    host.addEventListener('click', persistSoon);

    setTimeout(() => {
      if (session !== me) return;
      host.replaceChildren();
      const ctx = {
        difficulty: diff, seed, rng: LG.makeRng(`${id}:${diff}:${seed}`), onWin, onLose,
        saved: resume ? resume.s : undefined, toast: LG.toast, live: store.get('pref:live', true),
      };
      try {
        me.inst = p.create(host, ctx);
      } catch (e) {
        // A save from an older version may not fit; start the same puzzle clean.
        console.error(e);
        host.replaceChildren();
        ctx.saved = undefined;
        ctx.rng = LG.makeRng(`${id}:${diff}:${seed}`);
        me.inst = p.create(host, ctx);
      }
      const I = me.inst;
      try { me.initialSig = JSON.stringify([I.save ? I.save() : null, 0]); } catch { me.initialSig = ''; }
      if (resume) lastSaved = JSON.stringify([I.save && I.save(), hints]);
      const ic = {
        undo: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10a6 6 0 0 1 0 12h-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
        hint: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
        check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        restart: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      };
      tools.replaceChildren(...[
        I.undo && toolBtn('Deshacer', ic.undo, 'Deshacer (Ctrl+Z)', () => I.undo()),
        I.hint && toolBtn('Pista', ic.hint, 'Una pista', () => {
          if (I.hint()) { hints++; hintCount.textContent = `${hints} pista${hints === 1 ? '' : 's'}`; }
        }),
        I.check && toolBtn('Revisar', ic.check, 'Marcar errores', () => {
          const n = I.check();
          if (typeof n === 'string') LG.toast(n);
          else LG.toast(n ? `${n} error${n === 1 ? '' : 'es'} marcado${n === 1 ? '' : 's'}` : 'Sin errores por ahora 👍');
        }),
        I.restart && toolBtn('Reiniciar', ic.restart, 'Empezar de nuevo', () => I.restart()),
      ].filter(Boolean));
      tools.style.setProperty('--k', tools.children.length);
      const info = I.info;
      if (info && info.items.length) {
        // Collapsed by default: it's a spoiler for anyone who wants to work it out.
        infoSlot.replaceChildren(el('details', { class: 'panel info' },
          el('summary', null, info.label),
          el('ul', null, info.items.map((t) => el('li', null, t)))));
        infoSlot.hidden = false;
      }
      running = true;
      last = performance.now();
      if (!store.get('seen:' + id, false)) {
        store.set('seen:' + id, true);
        me.modalOpen = true;
        howTo(p, () => (me.modalOpen = false));
      }
    }, 40);

    const ticker = setInterval(() => { if (session === me) me.persist(); else clearInterval(ticker); }, 10000);
    const oldStop = me.stopTimer;
    me.stopTimer = () => { oldStop(); clearInterval(ticker); };

    function onWin(extra) {
      if (finished) return;
      running = false;
      finished = true;
      store.set('save:' + id, null);
      const before = progress();
      const time = Math.floor(secs);
      const s = getStats(id, diff), prevBest = s.best;
      s.solved++;
      const newBest = hints === 0 && p.timed !== false && (s.best == null || time < s.best);
      if (newBest) s.best = time;
      store.set(statsKey(id, diff), s);
      let dailyBonus = false;
      if (isDaily) {
        const key = seed.slice(6), dm = store.get('daily', {});
        if (!dm[key] && key === todayKey()) {
          // Keep the map from growing forever: the last 120 days are plenty.
          const next = Object.fromEntries(Object.entries(dm).sort().slice(-119));
          next[key] = true;
          store.set('daily', next);
          dailyBonus = true;
          const st = store.get('streak', { count: 0, last: null });
          const count = st.last === yesterdayKey() ? st.count + 1 : st.last === key ? st.count : 1;
          store.set('streak', { count, last: key });
          if (count > store.get('max:streak', 0)) store.set('max:streak', count);
        }
      }
      const after = progress();
      const fresh = newAchievements();
      LG.buzz([30, 40, 60]);
      setTimeout(() => {
        if (session !== me) return;
        LG.confetti();
        me.modalOpen = true;
        modal((close) => [
          el('p', { class: 'eyebrow' }, `${p.name} · ${labelOf(p, diff)}${isDaily ? ' · Diario' : ''}`),
          el('h2', null, newBest && prevBest != null ? '¡Nuevo récord!' : (extra && extra.title) || '¡Resuelto!'),
          el('div', { class: 'xp-gain' }, `+${after.xp - before.xp} XP`, dailyBonus ? el('span', null, ' (incluye reto diario)') : null),
          after.level > before.level ? el('p', { class: 'level-up' }, `🎉 ¡Subes a nivel ${after.level}! Ahora eres ${after.title}.`) : null,
          el('div', { class: 'result' },
            el('div', null, el('strong', null, LG.fmtTime(time)), el('span', null, 'tiempo')),
            extra && extra.stat ? el('div', null, el('strong', null, extra.stat[0]), el('span', null, extra.stat[1]))
              : el('div', null, el('strong', null, String(hints)), el('span', null, hints === 1 ? 'pista' : 'pistas')),
            el('div', null, el('strong', null, s.best != null ? LG.fmtTime(s.best) : '—'), el('span', null, 'récord'))),
          fresh.length ? el('div', { class: 'ach-new' }, fresh.map((a) => el('div', { class: 'ach got' }, el('span', { class: 'ach-icon' }, a.icon), el('div', null, el('strong', null, 'Logro: ' + a.name), el('span', null, a.desc))))) : null,
          hints ? el('p', { class: 'muted small' }, 'Las partidas con pistas no cuentan para el récord.') : null,
          el('div', { class: 'modal-actions' },
            el('button', { class: 'btn ghost', onclick: close }, 'Ver tablero'),
            el('a', { class: 'btn', href: '#/' }, 'Inicio'),
            el('button', { class: 'btn primary', onclick: () => newPuzzle() }, 'Siguiente'))], { onClose: () => (me.modalOpen = false) });
      }, 450);
    }

    function onLose(title, text) {
      running = false;
      store.set('save:' + id, null);
      LG.buzz(120);
      setTimeout(() => {
        if (session !== me) return;
        me.modalOpen = true;
        modal((close) => [
          el('p', { class: 'eyebrow' }, `${p.name} · ${labelOf(p, diff)}`),
          el('h2', null, title || '¡Oh, no!'),
          text ? el('p', { class: 'muted' }, text) : null,
          el('div', { class: 'modal-actions' },
            el('button', { class: 'btn ghost', onclick: close }, 'Ver tablero'),
            me.inst.undo ? el('button', { class: 'btn', onclick: () => { close(); me.inst.undo(); running = true; last = performance.now(); persistSoon(); } }, 'Deshacer') : null,
            el('button', { class: 'btn', onclick: () => { close(); me.inst.restart(); running = true; last = performance.now(); } }, 'Reintentar'),
            el('button', { class: 'btn primary', onclick: () => newPuzzle() }, 'Nuevo'))], { onClose: () => (me.modalOpen = false) });
      }, 500);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (!session || !session.inst || session.modalOpen) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); session.inst.undo && session.inst.undo(); session.persist(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (session.inst.onKey && session.inst.onKey(e)) { e.preventDefault(); const s = session; setTimeout(() => s.persist && s.persist(), 0); }
  });

  // Drop focus after clicking a button so keys like Space go to the board, not the button.
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (b && session) b.blur();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && session) session.persist(true); });

  // Navigation is kept in memory and mirrored to the URL when the host allows it,
  // so it also works inside embedded frames where the hash can't be used.
  const fromUrl = () => (/^#\//.test(location.hash) ? location.hash : '#/');
  let current = fromUrl();
  function setPath(h, replace) {
    current = h;
    try { history[replace ? 'replaceState' : 'pushState'](null, '', h); } catch { /* sandboxed */ }
  }
  function go(h, replace) { setPath(h, replace); route(); }
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a) return;
    e.preventDefault();
    go(a.getAttribute('href'));
  });
  window.addEventListener('popstate', () => { current = fromUrl(); route(); });
  window.addEventListener('hashchange', () => { if (location.hash !== current) { current = fromUrl(); route(); } });
  route();
})();
