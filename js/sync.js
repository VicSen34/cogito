// Keeps progress in step across devices.
// When the page runs as a Claude artifact, each signed-in person gets two private
// documents (data/users/<id>/profile and .../saves). Every key carries a timestamp
// and both sides merge key by key (LG.store.merge), so playing on the phone and then
// on the computer never loses a solve. Elsewhere the game simply stays local.
(function (root) {
  const LG = root.LG;
  const DOCS = {
    profile: (k) => !k.startsWith('save:') && !k.startsWith('device:'),
    saves: (k) => k.startsWith('save:'),
  };
  const listeners = new Set();
  const S = (LG.sync = {
    state: 'local', // local | connecting | synced | offline | error
    detail: 'El progreso se guarda en este dispositivo.',
    lastSync: null,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  });
  const setState = (state, detail) => {
    S.state = state;
    if (detail != null) S.detail = detail;
    listeners.forEach((fn) => fn(S));
  };

  // Portable backup code: works between any two copies of the game.
  const toB64 = (s) => btoa(unescape(encodeURIComponent(s)));
  const fromB64 = (s) => decodeURIComponent(escape(atob(s.trim())));
  S.exportCode = () => toB64(JSON.stringify({ cogito: 2, kv: LG.store.entries(() => true) }));
  S.importCode = (code) => {
    const data = JSON.parse(fromB64(code));
    if (!data || data.cogito !== 2 || typeof data.kv !== 'object') throw new Error('bad code');
    return LG.store.merge(data.kv).length;
  };

  const sameEntries = (a, b) => {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (JSON.stringify(a[k] && a[k].v) !== JSON.stringify(b[k] && b[k].v)) return false;
    }
    return true;
  };

  async function start(tries = 0) {
    if (!root.claude || typeof root.claude.use !== 'function') {
      // The host may inject `claude` a moment after the page loads.
      if (tries < 10) setTimeout(() => start(tries + 1), 300);
      return;
    }
    setState('connecting', 'Conectando con tu cuenta…');
    let db, user;
    try { [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]); } catch { /* treat as absent */ }
    if (!db || !user) return setState('local', 'Sin sesión de Claude: el progreso se guarda solo en este dispositivo. Para no perderlo, copia de vez en cuando el código de respaldo.');
    let id = null;
    try { id = await user.id(); } catch { /* none */ }
    if (!id) return setState('local', 'Sin sesión de Claude: el progreso se guarda solo en este dispositivo. Para no perderlo, copia de vez en cuando el código de respaldo.');
    // Viewers who may not write (anyone from outside the owner's account opening a shared
    // link) can still play: progress just stays on this device.
    const NO_ACCESS = 'Puedes jugar con normalidad, pero esta cuenta no tiene permiso para guardar en la nube, así que el progreso se guarda solo en este dispositivo. Para no perderlo si cambias de móvil o borras los datos del navegador, copia de vez en cuando el código de respaldo.';
    let may = null;
    try { may = user.can ? await user.can('data.write') : null; } catch { /* unknown */ }
    if (may === false) return setState('local', NO_ACCESS);

    const docs = {};
    let denied = false;
    const refresh = () => {
      const all = Object.values(docs);
      if (denied || all.some((d) => d.failed)) return;
      // Only "synced" once the cloud really holds what this device has.
      if (all.every((d) => d.confirmed && !d.missing && !d.dirty && !d.timer && !d.writing)) {
        S.lastSync = Date.now();
        setState('synced', 'Sincronizado con tu cuenta de Claude: abre esta app en el móvil o en el ordenador y seguirás donde lo dejaste.');
      }
    };
    // A well-formed write is refused only when this viewer may not save here.
    const deny = () => {
      if (denied) return;
      denied = true;
      for (const d of Object.values(docs)) { d.failed = true; clearTimeout(d.timer); clearTimeout(d.loadTimer); d.unsub && d.unsub(); }
      setState('local', NO_ACCESS);
    };
    const fail = (d, e) => {
      if (denied) return;
      d.failed = true;
      const code = e && e.code;
      setState('error', code === 'quota_exceeded'
        ? 'El almacenamiento en la nube está lleno. El progreso sigue guardado en este dispositivo.'
        : 'Se perdió la conexión con la nube. El progreso sigue guardado en este dispositivo; recarga para reintentar.');
    };

    async function push(d) {
      if (!d.confirmed || d.failed) { d.dirty = true; return; }
      if (d.writing) { d.dirty = true; return; }
      clearTimeout(d.timer);
      d.timer = 0;
      const entries = LG.store.entries(d.pick);
      if (!d.missing && d.remote && sameEntries(entries, d.remote)) { refresh(); return; }
      d.writing = true;
      d.dirty = false;
      try {
        await d.ref.set({ v: 2, at: Date.now(), json: JSON.stringify(entries) });
        d.remote = entries;
        d.missing = false;
      } catch (e) {
        const code = e && e.code;
        if (code === 'unavailable' || code === 'resource_exhausted') d.dirty = true;
        else if (code === 'invalid_argument') deny();
        else fail(d, e);
      }
      d.writing = false;
      refresh();
      if (d.dirty) schedule(d, 3000);
    }
    function schedule(d, ms = 1500) {
      if (!d.confirmed) { d.dirty = true; return; }
      clearTimeout(d.timer);
      d.timer = setTimeout(() => push(d), ms);
    }

    for (const [name, pick] of Object.entries(DOCS)) {
      const d = (docs[name] = { name, pick, ref: db.doc(`data/users/${id}/${name}`), confirmed: false, remote: null, dirty: false });
      d.loadTimer = setTimeout(() => {
        if (!d.confirmed && !d.failed) setState('offline', 'No se puede contactar con la nube ahora mismo. Sigues jugando en local y se sincronizará al volver la conexión.');
      }, 10000);
      d.unsub = d.ref.onSnapshot((snap) => {
        if (snap.metadata.hasPendingWrites) return; // our own write echoing back
        let remote = {};
        if (snap.exists) {
          try { remote = JSON.parse((snap.data() || {}).json || '{}'); } catch { remote = {}; }
        }
        LG.store.merge(remote);
        if (!snap.metadata.fromCache) {
          d.confirmed = true;
          d.missing = !snap.exists; // first visit: create it (and learn whether we may save)
          clearTimeout(d.loadTimer);
        }
        d.remote = remote;
        if (d.confirmed && (d.dirty || d.missing || !sameEntries(LG.store.entries(pick), remote))) schedule(d, 400);
        refresh();
      }, (e) => fail(d, e));
    }

    LG.store.onChange((keys, fromRemote) => {
      if (fromRemote) return;
      for (const d of Object.values(docs)) if (keys.some(d.pick)) schedule(d);
    });
    const flush = () => Object.values(docs).forEach((d) => { if (d.timer) push(d); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    root.addEventListener('pagehide', flush);
  }

  // claude.use resolves later than the first script run, so start after load.
  if (typeof document !== 'undefined') setTimeout(start, 0);
})(typeof window !== 'undefined' ? window : globalThis);
