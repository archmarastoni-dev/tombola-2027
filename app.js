(async function () {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const save = (k, v) => { try { localStorage.setItem('tombola-' + k, v); } catch (e) {} };
  const load = k => { try { return localStorage.getItem('tombola-' + k); } catch (e) { return null; } };

  let uid, code, room, stop, seen = null, ncards = +load('ncards') || 2, tab = 'mine', busy = false, lock, queue = [];

  /* ---------- ingresso ---------- */
  $('name').value = load('name') || '';
  [1, 2, 3].forEach(n => {
    const b = el('button', '', n); b.type = 'button';
    b.onclick = () => { ncards = n; save('ncards', n); [...$('ncards').children].forEach((c, i) => c.setAttribute('aria-pressed', i + 1 === n)); };
    b.setAttribute('aria-pressed', n === ncards);
    $('ncards').append(b);
  });
  const fromLink = new URLSearchParams(location.search).get('s');
  const hostHome = show => ['create', 'or', 'bancoRow'].forEach(id => $(id).hidden = !show);
  $('banco').checked = load('banco') === '1';
  $('banco').onchange = e => save('banco', e.target.checked ? '1' : '');
  if (fromLink) { $('code').value = fromLink.replace(/\D/g, '').slice(0, 4); hostHome(false); }

  const fail = msg => { $('err').textContent = msg; };
  const newCards = k => Array.from({ length: k }, Tombola.cartella);
  const player = (k = ncards) => ({ name: $('name').value.trim(), cards: newCards(k), ts: Date.now() });

  async function enter(action) {
    if (busy) return;
    FX.unlock();
    const name = $('name').value.trim();
    if (!name) { fail('Scrivi prima il tuo nome.'); $('name').focus(); return; }
    busy = true; fail('Un momento…'); save('name', name);
    try {
      uid = uid || await Store.login();
      await action();
      fail('');
    } catch (e) {
      console.error(e);
      fail('Non riesco a collegarmi. Controlla la rete e riprova.');
    }
    busy = false;
  }

  $('create').onclick = () => enter(async () => {
    let c, tries = 0;
    do {
      c = String(1000 + Tombola.rnd(9000));
      try {
        await Store.create(c, { host: uid, created: Date.now(), round: 1, opts: { voice: true, smorfia: true, anim: true }, players: { [uid]: player($('banco').checked ? 0 : ncards) } });
        break;
      } catch (e) { if (++tries > 4) throw e; }
    } while (true);
    open(c);
  });

  $('join').onclick = () => enter(async () => {
    const c = $('code').value.trim();
    if (!/^\d{4}$/.test(c)) throw new Error('codice');
    const r = await Store.get(c);
    if (!r) { setTimeout(() => fail('Stanza ' + c + ' non trovata. Controlla il codice.')); return; }
    if (!(r.players || {})[uid]) await Store.join(c, uid, player());
    open(c);
  });
  $('code').addEventListener('keydown', e => e.key === 'Enter' && $('join').click());

  /* ---------- partita ---------- */
  function open(c) {
    code = c; seen = null; save('room', c);
    history.replaceState(null, '', '?s=' + c);
    $('home').hidden = true; $('game').hidden = false;
    $('roomCode').textContent = $('roomCode2').textContent = c;
    const q = qrcode(0, 'M'); q.addData(inviteUrl()); q.make();
    $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    showTab('mine');
    stop = Store.watch(c, incoming, () => leave('Non riesco a leggere questa stanza.'));
  }
  const inviteUrl = () => location.origin + location.pathname + '?s=' + code;

  function leave(msg) {
    if (stop) stop();
    stop = null; room = null; save('room', ''); queue = [];
    history.replaceState(null, '', location.pathname);
    hostHome(true); endMix();
    $('home').hidden = false; $('game').hidden = true; $('code').value = '';
    fail(msg || '');
    if (lock) { lock.release(); lock = null; }
  }

  /* prima l'animazione, poi il numero compare su cartelle e tabellone */
  let latest = null, mixing = false;
  function endMix() { Mix.stop(); mixing = false; }
  function incoming(r) {
    latest = r;
    if (mixing) {
      if (r && r.round === room.round && (r.players || {})[uid]) return;
      endMix();
    }
    const n = r && (r.drawn || []).length;
    const fresh = room && r && seen !== null && r.round === room.round && n > seen && (r.players || {})[uid];
    if (!fresh || (r.opts || {}).anim === false || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return render(r);
    mixing = true;
    if ($('prize').open) { queue = []; $('prize').close(); }
    const before = new Set(r.drawn.slice(0, -1));
    const left = Array.from({ length: 90 }, (_, i) => i + 1).filter(i => !before.has(i));
    Mix.play(r.drawn[n - 1], left, () => { if (!$('mute').checked) FX.click(); }, () => { mixing = false; render(latest); });
  }

  function render(r) {
    if (!r) return leave('La stanza non c’è più.');
    if (!(r.players || {})[uid]) return leave('');
    const prevRound = room && room.round;
    room = r;
    const host = r.host === uid;
    const drawn = r.drawn || [], prizes = r.prizes || [], opts = r.opts || {};
    const out = new Set(drawn), last = drawn[drawn.length - 1];
    const fresh = seen !== null && r.round === prevRound && drawn.length > seen;
    if (prevRound && r.round !== prevRound) { queue = []; FX.clear(); if ($('prize').open) $('prize').close(); }

    $('num').textContent = last || '–';
    $('smTitle').textContent = last ? 'Estratto n. ' + drawn.length : 'In attesa';
    $('smorfia').textContent = !last ? (host ? 'Premi Estrai per cominciare' : 'Il banco sta per estrarre') : opts.smorfia ? Tombola.SMORFIA[last - 1] : 'È uscito il ' + last;
    const before = drawn.slice(-5, -1).reverse();
    $('prev').textContent = before.length ? 'Prima: ' + before.join(' · ') : '';
    const won = prizes.reduce((m, p) => Math.max(m, p.k), 0);
    const nextPrize = Tombola.PREMI.find(p => p.k > won);
    $('next').textContent = nextPrize ? 'Si gioca per: ' + nextPrize.nome : 'Tombola fatta! Partita finita';

    const mine = r.players[uid].cards || [];
    const bancoOnly = !mine.length;
    document.querySelector('[data-tab=mine]').hidden = bancoOnly;
    document.querySelector('.tabs').classList.toggle('two', bancoOnly);
    if (bancoOnly && tab === 'mine') showTab('board');

    $('cards').replaceChildren(...mine.map((cells, i) => {
      const box = el('div', 'cartella'), grid = el('div', 'grid');
      box.append(el('h2', '', 'Cartella ' + (i + 1)), grid);
      cells.forEach(n => {
        const d = el('div', 'cell');
        if (n) { d.append(el('b', '', n)); if (out.has(n)) d.classList.add('hit'); if (fresh && n === last) d.classList.add('new'); }
        grid.append(d);
      });
      return box;
    }));

    $('board').replaceChildren(...Array.from({ length: 90 }, (_, i) => el('div', i + 1 === last ? 'hit new' : out.has(i + 1) ? 'hit' : '', i + 1)));
    const list = Object.entries(r.players).sort((a, b) => a[1].ts - b[1].ts);
    $('players').replaceChildren(...list.map(([id, p]) => {
      const li = el('li'); li.append(el('b', '', p.name + (id === r.host ? ' (banco)' : '')), el('span', '', !(p.cards || []).length ? 'solo banco' : p.cards.length === 1 ? '1 cartella' : p.cards.length + ' cartelle'));
      return li;
    }));
    const who = p => p.winners.map(w => w.name + ' (cartella ' + w.card + ')').join(', ');
    $('winners').replaceChildren(...prizes.map(p => el('p', '', p.nome + ': ' + who(p))));

    $('dock').hidden = !host;
    $('settings').hidden = !host;
    $('draw').disabled = won === 15 || drawn.length >= 90;
    $('draw').textContent = won === 15 ? 'Partita finita' : 'Estrai';
    $('optVoice').checked = !!opts.voice;
    $('optSmorfia').checked = !!opts.smorfia;
    $('optAnim').checked = opts.anim !== false;
    $('optBanco').checked = bancoOnly;
    $('optBanco').disabled = drawn.length > 0;

    if (fresh) {
      $('num').classList.remove('pop'); void $('num').offsetWidth; $('num').classList.add('pop');
      const newPrizes = prizes.filter(p => p.at > seen);
      if (!$('mute').checked) FX.sound('draw');
      if (host && opts.voice) say(last);
      if (newPrizes.length) {
        queue.push(...newPrizes.map(p => ({ id: p.id, title: p.nome + '!', who: (p.winners.some(w => w.uid === uid) ? 'Hai vinto tu! ' : '') + who(p) })));
        setTimeout(showPrize, 600);
      }
    }
    seen = drawn.length;
    if (host) keepAwake();
  }

  function showPrize() {
    if ($('prize').open || !queue.length) return;
    const p = queue.shift();
    $('prizeName').textContent = p.title;
    $('prizeWho').textContent = p.who;
    $('prize').showModal();
    $('prize').append($('fx'));
    FX.prize(p.id, $('mute').checked);
  }
  $('prizeOk').onclick = () => $('prize').close();
  $('prize').addEventListener('close', () => { document.body.prepend($('fx')); showPrize(); });

  function say(n) {
    if (!window.speechSynthesis || $('mute').checked) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(n + (room.opts.smorfia ? '. ' + Tombola.SMORFIA[n - 1] : ''));
    u.lang = 'it-IT'; u.rate = .9;
    speechSynthesis.speak(u);
  }
  async function keepAwake() {
    if (lock || !navigator.wakeLock || document.hidden) return;
    try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } catch (e) {}
  }

  const change = fn => Store.update(code, r => r.host === uid ? fn(r) : r).catch(e => { console.error(e); alert('Non è andata. Controlla la rete e riprova.'); });

  let drawing = false;
  $('draw').onclick = async () => {
    if (drawing || mixing) return;
    drawing = true; FX.unlock();
    await change(Tombola.estrai);
    setTimeout(() => drawing = false, 900);   // evita il doppio tocco
  };
  $('optVoice').onchange = e => change(r => (r.opts = { ...r.opts, voice: e.target.checked }, r));
  $('optSmorfia').onchange = e => change(r => (r.opts = { ...r.opts, smorfia: e.target.checked }, r));
  $('optAnim').onchange = e => change(r => (r.opts = { ...r.opts, anim: e.target.checked }, r));
  $('optBanco').onchange = e => {
    const only = e.target.checked;
    change(r => { if (!r.drawn) r.players[uid].cards = newCards(only ? 0 : ncards); return r; });
    save('banco', only ? '1' : ''); $('banco').checked = only;
    if (!only) showTab('mine');
  };
  $('again').onclick = () => {
    if (!confirm('Cominciare una nuova partita con cartelle nuove?')) return;
    change(r => {
      r.round = (r.round || 1) + 1; r.drawn = null; r.prizes = null;
      Object.values(r.players).forEach(p => p.cards = (p.cards || []).map(() => Tombola.cartella()));
      return r;
    });
    showTab('mine');
  };

  function showTab(t) {
    tab = t;
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
    ['mine', 'board', 'people'].forEach(n => $('tab-' + n).hidden = n !== t);
  }
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));

  $('share').onclick = async () => {
    const data = { title: 'Tombola', text: 'Vieni a giocare a tombola! Codice ' + code, url: inviteUrl() };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); alert('Link copiato: incollalo su WhatsApp.'); }
    } catch (e) { if (e.name !== 'AbortError') showTab('people'); }
  };
  $('exit').onclick = () => { if (confirm('Uscire dalla partita? Puoi rientrare con il codice.')) leave(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && room && room.host === uid) keepAwake(); });
  document.addEventListener('pointerdown', FX.unlock, { once: true });

  let wasOnline = false;
  Store.connection(on => { $('offline').hidden = on || !wasOnline; wasOnline = wasOnline || on; });

  /* rientro automatico dopo aver chiuso la pagina */
  const saved = load('room');
  if (saved && (!fromLink || fromLink === saved)) {
    try {
      uid = await Store.login();
      const r = await Store.get(saved);
      if (r && (r.players || {})[uid]) open(saved); else save('room', '');
    } catch (e) { console.error(e); }
  }
})();
