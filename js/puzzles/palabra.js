// Palabra: adivina la palabra oculta. Cada intento colorea sus letras:
// verde = en su sitio, amarillo = está en otra posición, gris = no está.
(function (root) {
  const LG = root.LG;
  const SPEC = {
    easy: { len: 5, tries: 7, strict: false },
    medium: { len: 5, tries: 6, strict: false },
    hard: { len: 6, tries: 6, strict: false },
    expert: { len: 6, tries: 6, strict: true },
  };
  const ROWS = ['qwertyuiop', 'asdfghjklñ', '+zxcvbnm-'];
  const sets = {};

  const split = (s, n) => { const a = []; for (let i = 0; i < s.length; i += n) a.push(s.slice(i, i + n)); return a; };
  function words(len) {
    if (!sets[len]) {
      const W = LG.WORDS;
      const answers = split(W['a' + len], len);
      sets[len] = { answers, valid: new Set(answers.concat(split(W['g' + len], len))) };
    }
    return sets[len];
  }
  // Letters typed with accents count as plain vowels; ñ stays ñ.
  function norm(s) {
    return s.toLowerCase().replace(/ñ/g, '\0').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\0/g, 'ñ');
  }

  // 2 = right place, 1 = elsewhere in the word, 0 = absent (repeated letters counted properly).
  function score(word, guess) {
    const res = Array(word.length).fill(0), left = {};
    for (let i = 0; i < word.length; i++) {
      if (guess[i] === word[i]) res[i] = 2;
      else left[word[i]] = (left[word[i]] || 0) + 1;
    }
    for (let i = 0; i < word.length; i++) {
      if (res[i] !== 2 && left[guess[i]]) { res[i] = 1; left[guess[i]]--; }
    }
    return res;
  }

  // Strict mode: every revealed clue must be reused. Returns an error message or null.
  function strictError(guesses, word, guess) {
    for (const g of guesses) {
      const sc = score(word, g);
      for (let i = 0; i < g.length; i++) {
        if (sc[i] === 2 && guess[i] !== g[i]) return `La ${i + 1}.ª letra debe ser ${g[i].toUpperCase()}`;
      }
      const need = {};
      g.split('').forEach((c, i) => { if (sc[i]) need[c] = (need[c] || 0) + 1; });
      for (const c in need) {
        if (guess.split('').filter((x) => x === c).length < need[c]) return `Tiene que contener la ${c.toUpperCase()}`;
      }
    }
    return null;
  }

  function generate(difficulty, rng) {
    const s = SPEC[difficulty];
    const { answers } = words(s.len);
    return { ...s, word: answers[rng.int(answers.length)] };
  }

  function create(host, ctx) {
    const el = LG.el;
    const { len, tries, strict, word } = generate(ctx.difficulty, ctx.rng);
    const { valid } = words(len);
    let guesses = ctx.saved ? ctx.saved.gs.slice() : [];
    let cur = ctx.saved ? ctx.saved.cur : '';
    let known = new Set(ctx.saved ? ctx.saved.k : []);
    let done = guesses.includes(word), lost = !done && guesses.length >= tries;
    let reveal = -1; // index of the row that should play its flip animation

    const secret = el('div', { class: 'w-secret' });
    const grid = el('div', { class: 'w-grid', style: `--len:${len}` });
    const keyEls = {};
    const kb = el('div', { class: 'w-kb' }, ROWS.map((r) => el('div', { class: 'w-kr' }, r.split('').map((ch) => {
      if (ch === '+') return el('button', { class: 'w-key wide', onclick: submit, 'aria-label': 'Enviar' }, 'Enviar');
      if (ch === '-') return el('button', { class: 'w-key wide', onclick: back, 'aria-label': 'Borrar' }, '⌫');
      return (keyEls[ch] = el('button', { class: 'w-key', onclick: () => type(ch) }, ch.toUpperCase()));
    }))));
    host.append(el('div', { class: 'wwrap' },
      secret, grid, kb,
      el('div', { class: 'w-legend' },
        el('span', null, el('i', { style: '--c:var(--w2)' }), 'En su sitio'),
        el('span', null, el('i', { style: '--c:var(--w1)' }), 'Está, en otra posición'),
        el('span', null, el('i', { style: '--c:var(--w0)' }), 'No está')),
      el('p', { class: 'muted small center' }, `${len} letras · ${tries} intentos${strict ? ' · modo estricto: usa todas las pistas' : ''} · sin tildes`)));

    function render() {
      secret.replaceChildren(...(known.size || lost
        ? LG.range(len).map((i) => el('span', { class: 'w-s' + (lost || known.has(i) ? ' on' : '') }, lost || known.has(i) ? word[i].toUpperCase() : ''))
        : []));
      const best = {};
      grid.replaceChildren(...LG.range(tries).map((t) => {
        const g = guesses[t], isCur = t === guesses.length && !done && !lost;
        const sc = g ? score(word, g) : null;
        if (g) g.split('').forEach((c, i) => { best[c] = Math.max(best[c] ?? 0, sc[i]); });
        return el('div', { class: 'w-row' + (isCur ? ' cur' : '') + (done && t === guesses.length - 1 ? ' won' : '') },
          LG.range(len).map((i) => {
            const c = g ? g[i] : isCur ? cur[i] : null;
            const cls = 'w-t' + (g ? ' s' + sc[i] : c ? ' filled' : '') + (t === reveal ? ' flip' : '');
            return el('span', { class: cls, style: `--i:${i}` }, c ? c.toUpperCase() : '');
          }));
      }));
      for (const ch in keyEls) keyEls[ch].className = 'w-key' + (ch in best ? ' s' + best[ch] : '');
      reveal = -1;
    }
    function shake(msg) {
      const row = grid.querySelector('.w-row.cur');
      if (row) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); }
      ctx.toast(msg, 'bad');
      LG.buzz(30);
    }
    function type(ch) {
      if (done || lost || cur.length >= len) return;
      cur += ch;
      LG.buzz(5);
      render();
      const row = grid.querySelector('.w-row.cur');
      if (row) row.children[cur.length - 1].classList.add('pop');
    }
    function back() {
      if (done || lost || !cur.length) return;
      cur = cur.slice(0, -1);
      render();
    }
    function submit() {
      if (done || lost) return;
      if (cur.length < len) return shake('Faltan letras');
      if (!valid.has(cur)) return shake('No está en el diccionario');
      if (guesses.includes(cur)) return shake('Ya la has probado');
      if (strict) { const err = strictError(guesses, word, cur); if (err) return shake(err); }
      guesses.push(cur);
      reveal = guesses.length - 1;
      cur = '';
      if (guesses[guesses.length - 1] === word) {
        done = true;
        render();
        setTimeout(() => ctx.onWin({ title: ['¡Genial!', '¡Magnífico!', '¡Impresionante!', '¡Muy bien!', '¡Bien!', '¡Por los pelos!', '¡Uf, justo!'][Math.min(guesses.length - 1, 6)], stat: [`${guesses.length}/${tries}`, 'intentos'] }), len * 120 + 400);
        return;
      }
      if (guesses.length >= tries) {
        lost = true;
        render();
        setTimeout(() => ctx.onLose('Sin intentos', `La palabra era «${word.toUpperCase()}».`), len * 120 + 400);
        return;
      }
      render();
    }
    render();

    return {
      save: () => ({ gs: guesses.slice(), cur, k: [...known] }),
      undo() { back(); },
      restart() { guesses = []; cur = ''; known = new Set(); done = false; lost = false; render(); },
      hint() {
        if (done || lost) return false;
        // Reveal a position the player hasn't already pinned down with a green tile.
        const green = new Set();
        guesses.forEach((g) => score(word, g).forEach((s, i) => { if (s === 2) green.add(i); }));
        const open = LG.range(len).filter((i) => !known.has(i) && !green.has(i));
        if (open.length <= 1) return false;
        known.add(open[Math.floor(Math.random() * open.length)]);
        render();
        return true;
      },
      onKey(e) {
        if (e.key === 'Enter') { submit(); return true; }
        if (e.key === 'Backspace') { back(); return true; }
        const k = norm(e.key);
        if (k.length === 1 && /[a-zñ]/.test(k)) { type(k); return true; }
        return false;
      },
    };
  }

  LG.register({
    id: 'palabra',
    name: 'Palabra',
    cat: 'palabras',
    tagline: 'Adivina la palabra oculta. Los colores te dicen qué letras están y dónde.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><rect x="2" y="13" width="11" height="14" rx="2.5" fill="#30a46c"/><rect x="14.5" y="13" width="11" height="14" rx="2.5" fill="#e2b714"/><rect x="27" y="13" width="11" height="14" rx="2.5" fill="currentColor" opacity=".25"/><text x="7.5" y="24" font-size="9" font-weight="800" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">S</text><text x="20" y="24" font-size="9" font-weight="800" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">O</text><text x="32.5" y="24" font-size="9" font-weight="800" text-anchor="middle" fill="currentColor" font-family="system-ui,sans-serif">L</text></svg>',
    rules: [
      'Adivina la palabra oculta. Cada intento tiene que ser una palabra válida del diccionario.',
      'Verde: la letra está en su sitio. Amarillo: está en la palabra, pero en otra posición. Gris: no está.',
      'Las tildes no cuentan (escribe CANCION para CANCIÓN). La Ñ es una letra propia.',
      'En Experto (modo estricto) cada intento tiene que usar todas las pistas que ya tienes.',
    ],
    controls: [
      'Escribe con el teclado en pantalla o con el del ordenador. Intro envía y Retroceso borra.',
      'El teclado se colorea para recordarte qué letras has descartado.',
      'Pista revela una letra de la palabra en su posición.',
    ],
    generate,
    create,
  });
  LG.palabra = { score, strictError, words, norm };
})(typeof window !== 'undefined' ? window : globalThis);
