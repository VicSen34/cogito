// Código: crack a hidden colour code. After each guess you learn how many
// pegs are the right colour in the right place (●) and the right colour in
// the wrong place (○).
(function (root) {
  const LG = root.LG;
  const SPEC = {
    easy: { pegs: 4, colors: 6, repeat: false, tries: 10 },
    medium: { pegs: 4, colors: 6, repeat: true, tries: 10 },
    hard: { pegs: 5, colors: 7, repeat: true, tries: 10 },
    expert: { pegs: 5, colors: 8, repeat: true, tries: 8 },
  };
  const COLORS = ['#e5484d', '#3e63dd', '#30a46c', '#f5d90a', '#f76b15', '#d6409f', '#00a2c7', '#8d8d8d'];

  function score(code, guess) {
    let black = 0, white = 0;
    const a = [], b = [];
    code.forEach((c, i) => { if (guess[i] === c) black++; else { a.push(c); b.push(guess[i]); } });
    for (const g of b) { const j = a.indexOf(g); if (j >= 0) { white++; a.splice(j, 1); } }
    return [black, white];
  }

  function generate(difficulty, rng) {
    const s = SPEC[difficulty];
    const pool = LG.range(s.colors);
    const code = s.repeat ? LG.range(s.pegs).map(() => rng.int(s.colors)) : rng.shuffle(pool).slice(0, s.pegs);
    return { ...s, code };
  }

  function create(host, ctx) {
    const el = LG.el;
    const { pegs, colors, repeat, tries, code } = generate(ctx.difficulty, ctx.rng);
    let guesses = ctx.saved ? ctx.saved.gs.map((x) => x.slice()) : [];
    let cur = ctx.saved ? ctx.saved.cur.slice() : [];
    let known = new Set(ctx.saved ? ctx.saved.k : []);
    let done = false, lost = false;

    const secret = el('div', { class: 'k-row secret' });
    const rows = el('div', { class: 'k-rows' });
    const palette = el('div', { class: 'k-palette' }, LG.range(colors).map((c) =>
      el('button', { class: 'k-color', style: `--c:${COLORS[c]}`, title: `Color ${c + 1}`, onclick: () => add(c) }, String(c + 1))));
    const sendBtn = el('button', { class: 'btn primary', onclick: submit }, 'Probar');
    const delBtn = el('button', { class: 'btn', onclick: () => { cur.pop(); render(); } }, '⌫');
    host.append(el('div', { class: 'kwrap' },
      el('div', { class: 'k-head' }, el('span', { class: 'muted small' }, 'Código secreto'), secret),
      rows,
      palette,
      el('div', { class: 'k-actions' }, delBtn, sendBtn),
      el('p', { class: 'muted small center' }, `${pegs} posiciones · ${colors} colores · ${repeat ? 'puede repetir colores' : 'sin colores repetidos'}`)));

    const peg = (c, extra = '') => el('span', { class: 'k-peg' + extra, style: c != null ? `--c:${COLORS[c]}` : null }, c != null ? String(c + 1) : '');
    function render() {
      secret.replaceChildren(...code.map((c, i) => (done || lost || known.has(i) ? peg(c, ' shown') : el('span', { class: 'k-peg hidden' }, '?'))));
      rows.replaceChildren(...LG.range(tries).map((t) => {
        const g = guesses[t], isCur = t === guesses.length && !done && !lost;
        const slots = LG.range(pegs).map((i) => {
          const c = g ? g[i] : isCur ? cur[i] : null;
          const p = peg(c, c == null ? ' empty' : '');
          if (isCur && c != null) p.addEventListener('click', () => { cur.splice(i, 1); render(); });
          return p;
        });
        let fb = null;
        if (g) {
          const [b, w] = score(code, g);
          fb = el('div', { class: 'k-fb', title: `${b} en su sitio, ${w} de color correcto` },
            LG.range(pegs).map((i) => el('i', { class: i < b ? 'b' : i < b + w ? 'w' : '' })));
        } else fb = el('div', { class: 'k-fb' });
        return el('div', { class: 'k-row' + (isCur ? ' cur' : '') + (g ? ' past' : '') }, el('span', { class: 'k-n' }, t + 1), el('div', { class: 'k-slots' }, slots), fb);
      }));
      sendBtn.disabled = cur.length !== pegs || done || lost;
      delBtn.disabled = !cur.length || done || lost;
    }
    function add(c) {
      if (done || lost || cur.length >= pegs) return;
      if (!repeat && cur.includes(c)) { ctx.toast('En este nivel no se repiten colores'); return; }
      cur.push(c);
      LG.buzz(6);
      render();
    }
    function submit() {
      if (cur.length !== pegs || done || lost) return;
      guesses.push(cur);
      cur = [];
      const [b] = score(code, guesses[guesses.length - 1]);
      if (b === pegs) { done = true; render(); ctx.onWin({ title: '¡Código descifrado!', stat: [`${guesses.length}/${tries}`, 'intentos'] }); return; }
      if (guesses.length >= tries) { lost = true; render(); ctx.onLose('Sin intentos', 'El código secreto aparece arriba. ¡A por el siguiente!'); return; }
      render();
    }
    render();

    return {
      save: () => ({ gs: guesses.map((g) => g.slice()), cur: cur.slice(), k: [...known] }),
      undo() { if (done || lost || !cur.length) return; cur.pop(); render(); },
      restart() { guesses = []; cur = []; known = new Set(); done = false; lost = false; render(); },
      hint() {
        if (done || lost) return false;
        const hidden = LG.range(pegs).filter((i) => !known.has(i));
        if (hidden.length <= 1) return false;
        known.add(hidden[Math.floor(Math.random() * hidden.length)]);
        render();
        return true;
      },
      onKey(e) {
        if (/^[1-8]$/.test(e.key) && +e.key <= colors) { add(+e.key - 1); return true; }
        if (e.key === 'Backspace') { cur.pop(); render(); return true; }
        if (e.key === 'Enter') { submit(); return true; }
        return false;
      },
    };
  }

  LG.register({
    id: 'codigo',
    name: 'Código',
    cat: 'rapidos',
    tagline: 'Descifra la combinación secreta de colores con el menor número de intentos.',
    difficulties: ['easy', 'medium', 'hard', 'expert'],
    icon: '<svg viewBox="0 0 40 40"><rect x="3" y="7" width="34" height="11" rx="5.5" fill="currentColor" opacity=".1"/><circle cx="9.5" cy="12.5" r="3.4" fill="#e5484d"/><circle cx="17.5" cy="12.5" r="3.4" fill="#3e63dd"/><circle cx="25.5" cy="12.5" r="3.4" fill="#30a46c"/><circle cx="33" cy="12.5" r="3.4" fill="#f5d90a"/><rect x="3" y="22" width="34" height="11" rx="5.5" fill="currentColor" opacity=".1"/><circle cx="9.5" cy="27.5" r="3.4" fill="#3e63dd"/><circle cx="17.5" cy="27.5" r="3.4" fill="#e5484d"/><circle cx="25.5" cy="27.5" r="1.6" fill="currentColor"/><circle cx="30.5" cy="27.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
    rules: [
      'Hay un código secreto de colores. Adivínalo antes de agotar los intentos.',
      'Tras cada intento verás ● por cada color en su posición exacta y ○ por cada color correcto en otra posición.',
      'Las pistas no dicen qué posiciones son: esa es la deducción.',
    ],
    controls: [
      'Toca los colores para rellenar la fila (o pulsa 1–8). Toca una ficha de la fila para quitarla.',
      'Pulsa «Probar» (o Intro) cuando la fila esté completa.',
      'Pista revela una posición del código.',
    ],
    generate,
    create,
  });
  LG.codigo = { score, generate };
})(typeof window !== 'undefined' ? window : globalThis);
