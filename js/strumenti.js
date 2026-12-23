// Strumenti del banco, fuori da kit.js:
// - schermo TV: lo stato che il buzzer manda a tv.html (la soluzione SOLO dopo il Rivela);
// - senza game master: chi si prenota sceglie tra 4 risposte sul suo telefono, il punto si assegna da solo;
// - fine serata: riepilogo come immagine PNG da condividere.
import { D } from './dati.js';
import { esc, mescola, toast, coriandoli } from './util.js';
import * as audio from './audio.js';
import { suoni } from './suoni.js';
import { coloreNome } from './ui.js';
import { L, T, restoTimer, modo, branoLettore, SCHERMI, AZ_KIT, TR, diTurno } from './kit.js';
import { B as BZ, onBuzzer, impostaFonteTv, inviaA, giusto, sbagliato, disarma, giocatori, azzeraPunti } from './buzzer.js';
import { esporta as esportaStatistiche } from './statistiche.js';

// ---------- schermo TV ----------
impostaFonteTv(() => {
  const b = L.fase === 'carta' ? branoLettore() : null;
  const m = modo();
  const resto = restoTimer();
  return {
    modo: { icona: m.icona, nome: m.nome, chiede: m.chiede, colore: m.colore || null, senzaCarte: !!m.senzaCarte }, // colore: mazzo espansione
    carta: b ? L.id : null,
    senzaGM: L.senzaGM,
    timer: { durata: T.durata, resto, corre: !!T.fine, visibile: !!T.fine || resto < T.durata * 1000 },
    // la soluzione parte verso lo schermo solo dopo "Rivela" (o dopo la risposta, senza game master)
    soluzione: b && L.rivelato ? { titolo: b.titolo, artista: b.artista, anno: b.anno } : null,
    trivia: m.trivia ? { turno: diTurno(), tiro: TR.tiro, gettoni: TR.gettoni } : null, // turno e gettoni del tabellone "Il Vinile"
  };
});

// ---------- senza game master ----------
const G = { carta: null, tipo: null, opzioni: [], giusta: -1, scartate: new Set() };
const decennio = (a) => Math.floor(a / 10) * 10;
const DOMANDE = { anno: 'In che anno è uscita?', artista: 'Chi la canta?' };

/** La risposta giusta più 3 sbagliate prese dal catalogo, dello stesso decennio se possibile. */
function preparaScelte(b) {
  const tipo = modo().tipo;
  let giusta;
  let altre = [];
  if (tipo === 'anno') {
    giusta = String(b.anno);
    const anni = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map((d) => b.anno + d).filter((a) => a <= new Date().getFullYear());
    altre = mescola(anni).slice(0, 3).map(String);
  } else {
    const testo = tipo === 'artista' ? (x) => x.artista : (x) => `${x.titolo} – ${x.artista}`;
    giusta = testo(b);
    const pool = D.brani.filter((x) => x.id !== b.id && !x.ritirata && x.artista !== b.artista);
    const stesso = mescola(pool.filter((x) => decennio(x.anno) === decennio(b.anno)));
    const vicini = pool.filter((x) => decennio(x.anno) !== decennio(b.anno)).sort((p, q) => Math.abs(p.anno - b.anno) - Math.abs(q.anno - b.anno));
    const visti = new Set([giusta]);
    for (const x of [...stesso, ...vicini]) {
      if (altre.length === 3) break;
      const t = testo(x);
      if (!visti.has(t)) { visti.add(t); altre.push(t); }
    }
  }
  const opzioni = mescola([giusta, ...altre]);
  Object.assign(G, { carta: b.id, tipo, opzioni, giusta: opzioni.indexOf(giusta), scartate: new Set() });
}

/** Manda le risposte a chi si è prenotato (solo a lui: gli altri telefoni e la TV non le ricevono). */
function mandaScelte() {
  const b = branoLettore();
  if (!L.senzaGM || !b || L.fase !== 'carta' || L.rivelato || BZ.stato !== 'preso') return;
  if (G.carta !== b.id || G.tipo !== modo().tipo) preparaScelte(b);
  inviaA(BZ.primo, {
    tipo: 'scelte', domanda: DOMANDE[G.tipo] || 'Qual è la canzone?',
    opzioni: G.opzioni.map((testo, i) => ({ i, testo })).filter((o) => !G.scartate.has(o.i)),
  });
}

function rispondi({ nome, i }) {
  if (!L.senzaGM || G.carta !== L.id || nome !== BZ.primo || L.rivelato) return;
  i = Number(i);
  const ok = i === G.giusta;
  inviaA(nome, { tipo: 'esito', ok });
  if (ok) {
    L.rivelato = true; // prima di giusto(): il ridisegno che segue mostra già la soluzione
    giusto();
    suoni.giusto();
    toast(`✔ ${nome} ha indovinato: +1`);
    return;
  }
  G.scartate.add(i);
  suoni.sbagliato();
  toast(`✘ ${nome} ha sbagliato`);
  // nessuno può più rispondere, o resta solo la risposta giusta: si mostra la soluzione
  const finita = giocatori().every((n) => n === nome || BZ.esclusi.has(n)) || G.scartate.size >= G.opzioni.length - 1;
  if (finita) L.rivelato = true;
  sbagliato();
  if (finita) disarma();
  else if (BZ.stato === 'armato') audio.play(); // nessuno in coda: si riascolta
}

onBuzzer((ev, dati) => {
  if (ev === 'preso') mandaScelte();
  if (ev === 'scelta') rispondi(dati);
});

// ---------- fine serata ----------
const INIZIO = 'tormentone.serata';
const inizioSerata = () => Number(localStorage.getItem(INIZIO)) || Date.now() - 12 * 3600e3; // senza "Nuova serata": ultime 12 ore
const pl = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;
const sec = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';
const nomeCarta = (id) => { const b = D.perId.get(id); return b ? `${b.titolo} – ${b.artista} (${b.anno})` : `Carta ${id}`; };

function riepilogo() {
  const giri = BZ.registro.filter((g) => g.ora >= inizioSerata());
  const classifica = Object.entries(BZ.punti).sort((a, b) => b[1] - a[1]);
  const giuste = {};
  const sbagliate = {};
  const veloci = [];
  const carte = new Map(); // carta -> { g, s }
  for (const g of giri) {
    const nascosta = g.carta === L.id && !L.rivelato; // la carta in corso non si svela
    const c = g.carta && !nascosta ? (carte.get(g.carta) ?? carte.set(g.carta, { carta: g.carta, g: 0, s: 0 }).get(g.carta)) : null;
    for (const e of g.esiti) {
      if (e.ok) {
        giuste[e.nome] = (giuste[e.nome] || 0) + 1;
        const ms = g.coda.find((x) => x.nome === e.nome)?.ms;
        if (ms != null) veloci.push({ nome: e.nome, ms, carta: nascosta ? null : g.carta });
      } else sbagliate[e.nome] = (sbagliate[e.nome] || 0) + 1;
      if (c) c[e.ok ? 'g' : 's'] += 1;
    }
  }
  veloci.sort((a, b) => a.ms - b.ms);
  const peso = (c) => (c.g ? 0 : 100) + c.s * 10 - c.g;
  const difficile = [...carte.values()].sort((a, b) => peso(b) - peso(a))[0] || null;
  const re = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0] || null;
  return {
    data: new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }),
    carteGiocate: giri.length, classifica, veloci: veloci.slice(0, 3), difficile,
    premi: { orecchio: re(giuste), fulmine: veloci[0] || null, bocca: re(sbagliate) },
  };
}

function testoAlt(r) {
  const p = r.premi;
  return [`Fine serata ${r.data}`,
    `Classifica: ${r.classifica.map(([n, v]) => `${n} ${v}`).join(', ') || 'nessuno'}`,
    p.orecchio && `Orecchio d'oro: ${p.orecchio[0]} (${pl(p.orecchio[1], 'giusta', 'giuste')})`,
    p.fulmine && `Fulmine: ${p.fulmine.nome} (${sec(p.fulmine.ms)})`,
    p.bocca && `Bocca larga: ${p.bocca[0]} (${pl(p.bocca[1], 'sbagliata', 'sbagliate')})`,
    `Risposte più veloci: ${r.veloci.map((v) => `${v.nome} ${sec(v.ms)}`).join(', ') || 'nessuna'}`,
    r.difficile && `Carta più difficile: ${nomeCarta(r.difficile.carta)}`].filter(Boolean).join('. ');
}

/** Disegna il riepilogo in un canvas 1080×1350 (formato verticale dei social). */
async function disegnaImmagine(r) {
  try { await document.fonts.load('64px Bungee'); } catch { /* font di riserva */ }
  const W = 1080;
  const H = 1350;
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const c = cv.getContext('2d');
  const sf = c.createLinearGradient(0, 0, 0, H);
  sf.addColorStop(0, '#120a24');
  sf.addColorStop(1, '#2a1650');
  c.fillStyle = sf;
  c.fillRect(0, 0, W, H);
  const TITOLO = 'Bungee, Impact, sans-serif';
  const TESTO = 'Outfit, "Segoe UI", system-ui, sans-serif';
  const taglia = (t, max) => { t = String(t); while (c.measureText(t).width > max && t.length > 1) t = t.slice(0, -2) + '…'; return t; };
  const scrivi = (t, x, y, { font = `600 40px ${TESTO}`, colore = '#f6f1ff', allinea = 'left', max = allinea === 'left' ? W - x - 70 : W - 140 } = {}) => {
    c.font = font; c.fillStyle = colore; c.textAlign = allinea; c.fillText(taglia(t, max), x, y);
  };
  // vinile sullo sfondo, mezzo fuori dal foglio
  const cerchio = (raggio, colore) => { c.beginPath(); c.arc(W - 60, 230, raggio, 0, Math.PI * 2); c.fillStyle = colore; c.fill(); };
  cerchio(430, 'rgba(8, 4, 18, .6)');
  c.strokeStyle = 'rgba(255, 255, 255, .05)';
  c.lineWidth = 2;
  for (let raggio = 150; raggio < 430; raggio += 12) { c.beginPath(); c.arc(W - 60, 230, raggio, 0, Math.PI * 2); c.stroke(); }
  cerchio(125, 'rgba(255, 61, 139, .28)');
  cerchio(16, '#120a24');
  scrivi('TORMENTONE', W / 2, 120, { font: `92px ${TITOLO}`, colore: '#ff3d8b', allinea: 'center' });
  scrivi(`Fine serata · ${r.data} · ${r.carteGiocate} carte`, W / 2, 180, { font: `600 36px ${TESTO}`, colore: '#b3a6d6', allinea: 'center' });
  let y = 270;
  const sezione = (t, colore) => { scrivi(t, 70, y, { font: `46px ${TITOLO}`, colore }); y += 64; };

  sezione('Classifica', '#ffd23f');
  const medaglie = ['🥇', '🥈', '🥉'];
  if (!r.classifica.length) { scrivi('Nessun giocatore nel segnapunti', 90, y, { colore: '#b3a6d6' }); y += 56; }
  r.classifica.slice(0, 6).forEach(([nome, p], i) => {
    scrivi(medaglie[i] || `${i + 1}.`, 90, y, { font: `700 ${i ? 42 : 52}px ${TESTO}` });
    scrivi(nome, 170, y, { font: `800 ${i ? 42 : 52}px ${TESTO}`, max: 640 });
    scrivi(`${p} pt`, W - 90, y, { font: `800 ${i ? 42 : 52}px ${TESTO}`, colore: '#22e4ff', allinea: 'right' });
    y += i ? 56 : 68;
  });
  y += 30;

  sezione('Premi', '#3dff9a');
  const p = r.premi;
  const premi = [
    ['👂', 'Orecchio d\'oro', p.orecchio && `${p.orecchio[0]} · ${pl(p.orecchio[1], 'giusta', 'giuste')}`],
    ['⚡', 'Fulmine', p.fulmine && `${p.fulmine.nome} · ${sec(p.fulmine.ms)}`],
    ['🗣️', 'Bocca larga', p.bocca && `${p.bocca[0]} · ${pl(p.bocca[1], 'sbagliata', 'sbagliate')}`],
  ];
  for (const [ico, nome, chi] of premi) {
    scrivi(`${ico} ${nome}`, 90, y, { font: `800 38px ${TESTO}`, max: 420 });
    scrivi(chi || '—', W - 90, y, { font: `600 38px ${TESTO}`, colore: chi ? '#f6f1ff' : '#b3a6d6', allinea: 'right', max: 480 });
    y += 54;
  }
  y += 30;

  sezione('Risposte più veloci', '#22e4ff');
  if (!r.veloci.length) { scrivi('Nessuna risposta giusta col buzzer', 90, y, { colore: '#b3a6d6' }); y += 54; }
  r.veloci.forEach((v, i) => {
    scrivi(`${i + 1}. ${v.nome}`, 90, y, { font: `800 38px ${TESTO}`, max: 400 });
    scrivi(sec(v.ms), 520, y, { font: `800 38px ${TESTO}`, colore: '#ffd23f' });
    if (v.carta) scrivi(D.perId.get(v.carta)?.titolo ?? '', W - 90, y, { font: `400 32px ${TESTO}`, colore: '#b3a6d6', allinea: 'right', max: 330 });
    y += 54;
  });
  y += 30;

  if (r.difficile) {
    sezione('Carta più difficile', '#ff8a3d');
    const b = D.perId.get(r.difficile.carta);
    scrivi(b ? b.titolo : `Carta ${r.difficile.carta}`, 90, y, { font: `800 44px ${TESTO}` });
    y += 52;
    scrivi(b ? `${b.artista} · ${b.anno}` : '', 90, y, { font: `600 36px ${TESTO}`, colore: '#b3a6d6' });
    y += 48;
    const d = r.difficile;
    scrivi(`${d.g ? `indovinata ${pl(d.g, 'volta', 'volte')}` : 'nessuno l\'ha indovinata'} · ${pl(d.s, 'risposta sbagliata', 'risposte sbagliate')}`, 90, y, { font: `600 34px ${TESTO}`, colore: '#ff4d5e' });
  }
  scrivi('TORMENTONE · il party game delle canzoni che non ti escono dalla testa', W / 2, H - 50, { font: `600 28px ${TESTO}`, colore: '#b3a6d6', allinea: 'center' });
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

const IMG = { chiave: null, url: '', file: null, alt: '' };
const nomeFile = () => `tormentone-serata-${new Date().toISOString().slice(0, 10)}`;

/** Prepara l'immagine in anticipo: al tocco su "Condividi" deve essere già pronta (iPhone lo richiede). */
async function preparaImmagine() {
  const r = riepilogo();
  const chiave = JSON.stringify(r);
  if (chiave !== IMG.chiave) {
    IMG.chiave = chiave;
    const blob = await disegnaImmagine(r);
    if (IMG.chiave !== chiave) return;
    if (IMG.url) URL.revokeObjectURL(IMG.url);
    Object.assign(IMG, { url: URL.createObjectURL(blob), file: new File([blob], nomeFile() + '.png', { type: 'image/png' }), alt: testoAlt(r) });
  }
  const el = document.getElementById('fine-img');
  if (el && el.src !== IMG.url) { el.src = IMG.url; el.alt = IMG.alt; }
}

function scarica(url, nome) {
  Object.assign(document.createElement('a'), { href: url, download: nome }).click();
}

/** Condivisione nativa del telefono; dove non c'è, download. */
async function condividi(file, titolo) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: titolo }); } catch { /* annullato */ }
    return;
  }
  const url = URL.createObjectURL(file);
  scarica(url, file.name);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Podio dei primi tre; a pari punti stesso gradino. */
function podio() {
  const nomi = Object.keys(BZ.punti);
  const cl = nomi.map((n) => [n, BZ.punti[n]]).sort((a, b) => b[1] - a[1]);
  if (!(cl[0]?.[1] > 0)) return '';
  const gradino = (q) => {
    const pos = cl.findIndex((x) => x[1] === q[1]);
    return `<div class="gradino" style="--sq:${coloreNome(nomi, q[0])};--pos:${pos}"><div class="nome">${esc(q[0])}<br><small>${q[1]} pt</small></div>
      <div class="blocco" style="height:${[140, 100, 70][pos]}px">${pos + 1}</div></div>`;
  };
  return `<div class="podio">${[cl[1], cl[0], cl[2]].filter(Boolean).map(gradino).join('')}</div>`;
}

function vFine() {
  setTimeout(preparaImmagine);
  return `<div class="schermo"><div class="testata" style="--rc:var(--giallo)"><span class="round-tag">🏁 Fine serata</span>
    <span class="icone"><button class="btn-piccolo" data-a="home" title="Menu">⌂</button></span></div>
    ${podio()}
    <img id="fine-img" src="${IMG.url}" alt="${esc(IMG.alt || 'Preparo il riepilogo…')}"
      style="display:block;width:100%;max-width:520px;margin:0 auto;border-radius:var(--raggio);box-shadow:var(--ombra);aspect-ratio:1080/1350;background:var(--pannello)">
    <div class="riga centro"><button class="btn-pri btn-grande" data-a="fineCondividi">📤 Condividi</button>
      <button data-a="fineScarica">⬇ Scarica PNG</button></div>
    <p class="centro tenue small">Conta i giri del buzzer ${localStorage.getItem(INIZIO) ? 'da quando avete toccato "Nuova serata"' : 'delle ultime 12 ore'}.</p>
    <div class="riga centro"><button class="btn-piccolo" data-a="statEsporta">📊 Esporta statistiche delle carte</button>
      <button class="btn-piccolo" data-a="nuovaSerata">🔁 Nuova serata</button></div></div>`;
}

SCHERMI.fine = vFine;

Object.assign(AZ_KIT, {
  senzaGM() {
    L.senzaGM = !L.senzaGM;
    localStorage.setItem('tormentone.senzagm', L.senzaGM ? '1' : '0');
    toast(L.senzaGM ? `🤖 Senza game master${BZ.aperto ? '' : ': apri il buzzer e collega i telefoni'}` : '🕹️ Torna il game master');
  },
  async fineCondividi() {
    if (!IMG.file) { toast('Un attimo: preparo l\'immagine'); return; }
    coriandoli(60);
    await condividi(IMG.file, 'TORMENTONE – Fine serata');
  },
  fineScarica() { if (IMG.url) scarica(IMG.url, IMG.file.name); },
  async statEsporta() {
    const f = new File([esportaStatistiche()], `tormentone-statistiche-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
    await condividi(f, 'Statistiche carte TORMENTONE');
  },
  nuovaSerata() {
    if (!confirm('Nuova serata? I punti tornano a zero e il riepilogo riparte da adesso.')) return;
    azzeraPunti();
    localStorage.setItem(INIZIO, String(Date.now()));
    IMG.chiave = null;
  },
});
