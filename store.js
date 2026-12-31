/* Collegamento tra i telefoni. Con config.js compilato usa Firebase;
   senza, usa una memoria locale (solo per le prove sullo stesso computer). */
(function () {
  const cfg = window.FIREBASE_CONFIG;

  function firebaseStore() {
    firebase.initializeApp(cfg);
    const db = firebase.database();
    const ref = code => db.ref('rooms/' + code);
    return {
      async login() {
        const auth = firebase.auth();
        const user = await new Promise(res => { const off = auth.onAuthStateChanged(u => { off(); res(u); }); });
        return (user || (await auth.signInAnonymously()).user).uid;
      },
      async get(code) { return (await ref(code).get()).val(); },
      async create(code, room) { await ref(code).set(room); },
      async join(code, uid, player) { await ref(code).child('players/' + uid).set(player); },
      watch(code, cb, err) {
        const r = ref(code), f = s => cb(s.val());
        r.on('value', f, err);
        return () => r.off('value', f);
      },
      async update(code, fn) {
        await ref(code).transaction(room => room === null ? room : fn(room), undefined, false);
      },
      connection(cb) { db.ref('.info/connected').on('value', s => cb(!!s.val())); }
    };
  }

  function localStore() {
    const key = c => 'locale-room-' + c;
    const read = c => JSON.parse(localStorage.getItem(key(c)) || 'null');
    const subs = new Map();
    const emit = c => subs.has(c) && subs.get(c)(read(c));
    const write = (c, v) => { localStorage.setItem(key(c), JSON.stringify(v)); setTimeout(() => emit(c)); };
    addEventListener('storage', e => { for (const c of subs.keys()) if (e.key === key(c)) emit(c); });
    return {
      async login() {
        let id = sessionStorage.getItem('uid');
        if (!id) sessionStorage.setItem('uid', id = 'u' + Math.random().toString(36).slice(2, 10));
        return id;
      },
      async get(c) { return read(c); },
      async create(c, room) { write(c, room); },
      async join(c, uid, p) { const r = read(c); r.players = r.players || {}; r.players[uid] = p; write(c, r); },
      watch(c, cb) { subs.set(c, cb); setTimeout(() => emit(c)); return () => subs.delete(c); },
      async update(c, fn) { const r = read(c); if (r) write(c, fn(r)); },
      connection(cb) { cb(true); }
    };
  }

  window.Store = cfg ? firebaseStore() : localStore();
})();
