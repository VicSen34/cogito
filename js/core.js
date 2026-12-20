// Core: seeded RNG, puzzle registry, DOM + storage helpers.
// Written as a classic script (no modules) so index.html works from file://
// and the generators can be loaded in Node for testing.
(function (root) {
  const LG = (root.LG = root.LG || {});

  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  LG.makeRng = function (seed) {
    const next = mulberry32(xmur3(String(seed))());
    return {
      next,
      int: (n) => Math.floor(next() * n),
      pick: (a) => a[Math.floor(next() * a.length)],
      shuffle(a) {
        for (let i = a.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
      },
    };
  };

  LG.randomSeed = () => Math.random().toString(36).slice(2, 10);
  LG.range = (n) => Array.from({ length: n }, (_, i) => i);
  LG.popcount = (m) => {
    let c = 0;
    while (m) { m &= m - 1; c++; }
    return c;
  };
  // Orthogonal neighbours of cell i in a w×h grid.
  LG.nbrs = (i, w, h = w) => {
    const r = (i / w) | 0, c = i % w, o = [];
    if (r > 0) o.push(i - w);
    if (r < h - 1) o.push(i + w);
    if (c > 0) o.push(i - 1);
    if (c < w - 1) o.push(i + 1);
    return o;
  };

  LG.puzzles = [];
  LG.register = (p) => LG.puzzles.push(p);

  LG.el = function (tag, attrs, ...children) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === false || v == null) continue;
        if (k === 'class') e.className = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      e.append(c.nodeType ? c : String(c));
    }
    return e;
  };

  // ---------- Storage ----------
  // Every key carries the time it was last written, so two devices can merge
  // their progress key by key (see sync.js). A value of null is a deletion.
  const KV = 'cogito:__kv';
  const mem = {};
  const listeners = new Set();
  let ls = null;
  try { ls = root.localStorage; ls.getItem(KV); } catch { ls = null; }
  if (ls) {
    try {
      const saved = JSON.parse(ls.getItem(KV) || 'null');
      if (saved) Object.assign(mem, saved);
      else {
        // First run of this version: adopt values written by the old one.
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (!k || !k.startsWith('cogito:') || k === KV) continue;
          try { mem[k.slice(7)] = { v: JSON.parse(ls.getItem(k)), t: 1 }; } catch { /* skip */ }
        }
        // Old per-day flags become one map.
        const daily = {};
        for (const k of Object.keys(mem)) if (/^daily:\d/.test(k)) { if (mem[k].v) daily[k.slice(6)] = true; delete mem[k]; }
        if (Object.keys(daily).length) mem.daily = { v: daily, t: 1 };
      }
    } catch { /* corrupt: start fresh */ }
  }
  let persistTimer = 0;
  const persist = () => {
    if (!ls || persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = 0;
      try { ls.setItem(KV, JSON.stringify(mem)); } catch { /* full or unavailable */ }
    }, 250);
  };
  const emit = (keys, remote) => listeners.forEach((fn) => fn(keys, remote));

  // Merge rules for keys where "newest wins" would lose progress made on another device.
  const unionObj = (a, b) => Object.assign({}, a || {}, b || {});
  function mergeValue(k, a, b) {
    if (a == null || b == null) return undefined;
    if (k.startsWith('stats:')) {
      const best = [a.best, b.best].filter((x) => x != null);
      return { solved: Math.max(a.solved || 0, b.solved || 0), best: best.length ? Math.min(...best) : null };
    }
    if (k === 'riddles:solved') return [...new Set([...a, ...b])];
    if (k === 'daily' || k === 'ach:seen') return unionObj(a, b);
    if (k.startsWith('max:')) return Math.max(a, b);
    return undefined;
  }

  LG.store = {
    get(k, d) {
      const e = mem[k];
      return e && e.v != null ? e.v : d;
    },
    set(k, v) {
      mem[k] = { v: v === undefined ? null : v, t: Date.now() };
      persist();
      emit([k], false);
    },
    del(k) { if (mem[k] && mem[k].v != null) LG.store.set(k, null); },
    keys(prefix = '') { return Object.keys(mem).filter((k) => k.startsWith(prefix) && mem[k].v != null); },
    // Raw entries, for sync. `pick(k)` chooses which keys belong to a document.
    entries(pick) {
      const out = {};
      for (const k of Object.keys(mem)) if (pick(k)) out[k] = mem[k];
      return out;
    },
    // Fold entries from another device into ours. Returns the keys that changed.
    merge(remote) {
      const changed = [];
      for (const [k, r] of Object.entries(remote || {})) {
        if (!r || typeof r.t !== 'number') continue;
        const l = mem[k];
        let next = r;
        if (l) {
          const m = mergeValue(k, l.v, r.v);
          if (m !== undefined) next = { v: m, t: Math.max(l.t, r.t) };
          else if (l.t >= r.t) continue;
        }
        if (!l || JSON.stringify(l.v) !== JSON.stringify(next.v)) changed.push(k);
        mem[k] = next;
      }
      if (changed.length) { persist(); emit(changed, true); }
      return changed;
    },
    replaceAll(entries) {
      for (const k of Object.keys(mem)) delete mem[k];
      Object.assign(mem, entries);
      persist();
      emit(Object.keys(entries), true);
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };

  // ---------- Small UI helpers ----------
  LG.fmtTime = (s) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    const mm = h ? String(m).padStart(2, '0') : m;
    return (h ? h + ':' : '') + mm + ':' + String(ss).padStart(2, '0');
  };

  // Flash a CSS class on elements (restarting the animation if already present).
  LG.flash = (els, cls, ms = 1600) => {
    for (const e of els) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
    setTimeout(() => els.forEach((e) => e.classList.remove(cls)), ms);
  };

  LG.toast = function (msg, kind) {
    const t = LG.el('div', { class: 'toast' + (kind ? ' ' + kind : '') }, msg);
    document.body.append(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 2400);
  };

  LG.buzz = (ms) => {
    if (LG.store.get('pref:vibrate', true) && root.navigator && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch { /* not allowed */ }
    }
  };

  // A short burst of confetti from the top of the screen.
  LG.confetti = function () {
    if (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = LG.el('canvas', { class: 'confetti' });
    document.body.append(cv);
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const W = (cv.width = innerWidth * dpr), H = (cv.height = innerHeight * dpr);
    const ctx = cv.getContext('2d');
    const cs = getComputedStyle(document.documentElement);
    const colors = ['--accent', '--disc-a', '--disc-b', '--ok', '--bad'].map((v) => cs.getPropertyValue(v).trim() || '#5a49d6');
    const parts = LG.range(140).map(() => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.5, y: H * 0.25,
      vx: (Math.random() - 0.5) * 18 * dpr, vy: (-Math.random() * 14 - 4) * dpr,
      s: (4 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colors[(Math.random() * colors.length) | 0],
    }));
    let frame = 0;
    (function tick() {
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.45 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (++frame < 150) requestAnimationFrame(tick); else cv.remove();
    })();
  };

  // Pointer-drag helper for path puzzles: calls back with the cell index under the pointer.
  // With `w` (grid width), a jump over several cells is replayed one cell at a time.
  LG.dragCells = function (board, selector, { down, move, up, w }) {
    let active = false, last = -1;
    const idxAt = (x, y) => {
      const t = document.elementFromPoint(x, y);
      const c = t && t.closest && t.closest(selector);
      return c && board.contains(c) ? +c.dataset.i : -1;
    };
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    board.addEventListener('pointerdown', (e) => {
      const i = idxAt(e.clientX, e.clientY);
      if (i < 0) return;
      e.preventDefault();
      try { board.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      active = down(i, e) !== false;
      last = i;
    });
    board.addEventListener('pointermove', (e) => {
      if (!active) return;
      const i = idxAt(e.clientX, e.clientY);
      if (i < 0 || i === last) return;
      if (w && last >= 0) {
        let r = (last / w) | 0, c = last % w;
        const tr = (i / w) | 0, tc = i % w;
        while (r !== tr || c !== tc) {
          if (Math.abs(tr - r) >= Math.abs(tc - c)) r += Math.sign(tr - r); else c += Math.sign(tc - c);
          move(r * w + c, e);
        }
        last = i;
        return;
      }
      last = i;
      move(i, e);
    });
    const end = () => { if (active) { active = false; up && up(); } };
    board.addEventListener('pointerup', end);
    board.addEventListener('pointercancel', end);
  };
})(typeof window !== 'undefined' ? window : globalThis);
