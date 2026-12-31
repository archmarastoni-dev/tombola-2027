/* Regole della tombola: funzioni pure, senza rete né pagina. */
(function (g) {
  const PREMI = [
    { k: 2, id: 'ambo', nome: 'Ambo' },
    { k: 3, id: 'terno', nome: 'Terno' },
    { k: 4, id: 'quaterna', nome: 'Quaterna' },
    { k: 5, id: 'cinquina', nome: 'Cinquina' },
    { k: 15, id: 'tombola', nome: 'Tombola' }
  ];
  const SMORFIA = ['L’Italia','La bambina','La gatta','Il maiale','La mano','Quella che guarda per terra','Il vaso','La Madonna','La figliata','I fagioli',
    'I topolini','Il soldato','Sant’Antonio','L’ubriaco','Il ragazzo','Il sedere','La disgrazia','Il sangue','La risata','La festa',
    'La donna elegante','Il pazzo','Lo scemo','Le guardie','Natale','Nanninella','Il pitale','Il seno','Il papà dei bambini','Le palle del tenente',
    'Il padrone di casa','Il capitone','Gli anni di Cristo','La testa','L’uccellino','Le nacchere','Il monaco','Le botte','La corda al collo','La noia',
    'Il coltello','Il caffè','La donna al balcone','Le carceri','Il vino buono','Il denaro','Il morto','Il morto che parla','La carne','Il pane',
    'Il giardino','La mamma','Il vecchio','Il cappello','La musica','La caduta','Il gobbo','Il pacco','I peli','Si lamenta',
    'Il cacciatore','Il morto ammazzato','La sposa','La marsina','Il pianto','Le due zitelle','Il totano nella chitarra','La zuppa cotta','Sottosopra','Il palazzo',
    'L’uomo da poco','La meraviglia','L’ospedale','La grotta','Pulcinella','La fontana','I diavoletti','La bella figliola','Il ladro','La bocca',
    'I fiori','La tavola imbandita','Il maltempo','La chiesa','Le anime del purgatorio','La bottega','I pidocchi','I caciocavalli','La vecchia','La paura'];

  const rnd = n => {
    const c = g.crypto, a = new Uint32Array(1), lim = 4294967296 - (4294967296 % n);
    do c.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const colRange = c => {
    const lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9;
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  };

  /* Cartella italiana: 27 caselle (0 = vuota), 5 numeri per riga, nessuna colonna vuota. */
  function cartella() {
    let mask;
    do {
      mask = [0, 1, 2].map(() => shuffle([0,1,2,3,4,5,6,7,8]).slice(0, 5));
    } while (new Set(mask.flat()).size < 9);
    const cells = Array(27).fill(0);
    for (let c = 0; c < 9; c++) {
      const rows = [0, 1, 2].filter(r => mask[r].includes(c));
      const nums = shuffle(colRange(c)).slice(0, rows.length).sort((a, b) => a - b);
      rows.forEach((r, i) => cells[r * 9 + c] = nums[i]);
    }
    return cells;
  }

  /* Quanti numeri usciti ha il miglior risultato di una cartella per il premio k. */
  function punteggio(cells, out, k) {
    const hits = [0, 1, 2].map(r => cells.slice(r * 9, r * 9 + 9).filter(n => n && out.has(n)).length);
    return k === 15 ? hits[0] + hits[1] + hits[2] : Math.max(...hits);
  }

  /* Estrae un numero e assegna i premi. Modifica e restituisce la stanza. */
  function estrai(room) {
    const drawn = room.drawn || [];
    const prizes = room.prizes || [];
    if (drawn.length >= 90 || prizes.some(p => p.id === 'tombola')) return room;
    const left = [];
    const used = new Set(drawn);
    for (let n = 1; n <= 90; n++) if (!used.has(n)) left.push(n);
    drawn.push(left[rnd(left.length)]);
    used.add(drawn[drawn.length - 1]);
    let top = prizes.reduce((m, p) => Math.max(m, p.k), 0);
    for (const premio of PREMI) {
      if (premio.k <= top) continue;
      const winners = [];
      for (const [uid, pl] of Object.entries(room.players || {})) {
        (pl.cards || []).forEach((cells, i) => {
          if (punteggio(cells, used, premio.k) >= premio.k) winners.push({ uid, name: pl.name, card: i + 1 });
        });
      }
      if (winners.length) { prizes.push({ id: premio.id, k: premio.k, nome: premio.nome, at: drawn.length, winners }); top = premio.k; }
    }
    room.drawn = drawn;
    room.prizes = prizes;
    return room;
  }

  g.Tombola = { PREMI, SMORFIA, cartella, punteggio, estrai, rnd };
  if (typeof module !== 'undefined') module.exports = g.Tombola;
})(typeof window !== 'undefined' ? window : globalThis);
