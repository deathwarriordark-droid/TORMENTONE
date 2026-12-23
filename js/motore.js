// Motore: schermate, azioni, flusso dei round. Ogni azione modifica lo stato, lo salva e ridisegna.
import { D, caricaDati, giocabili, filtra, mazzo } from './dati.js';
import { S, salva, imposta } from './stato.js';
import { $, esc, toast, coriandoli, idDaTesto } from './util.js';
import { apriStanza } from './buzzer.js';
import { SCHERMI, AZ_KIT, initKit, apriCarta, scegliModo, playLettore, dopoRender, inviaForm } from './kit.js';
import { modoDaTesto, registraEspansioni } from './modi.js';
import { caricaEspansioni } from './espansioni.js';
import './strumenti.js'; // fine serata, schermo TV, senza game master
import * as audio from './audio.js';
import { suoni } from './suoni.js';
import { avviaTimer, fermaTimer, pausaTimer, riprendiTimer, tick, onScaduto } from './timer.js';
import { apriScanner } from './scanner.js';
import { PRESET, preset, ORDINE_ROUND } from './regolamenti.js';
import { COLORI, chipSquadre, disco, cartaSol, barra, piatto, equalizer } from './ui.js';
import { prima, dopo } from './effetti.js';
import linea from './round/linea.js';
import blind from './round/blind.js';
import quiz from './round/quiz.js';
import mimo from './round/mimo.js';
import parola from './round/parola.js';

const MOD = { linea, blind, quiz, mimo, parola };
const NOMI_SQ = ['I Vinili', 'Le Cassette', 'Gli Stonati', 'Le Ugole d\'Oro', 'I Juke-box', 'Le Radioline'];

let schermo = 'home'; // home | setup | gioco | (kit) lettore | buzzer | timer | punti

const DURATA = 15; // secondi di spezzone se il brano non ne ha uno suo
/** Suona lo spezzone della carta, oppure (seguito) i secondi subito dopo, per sentire come continua. */
function suonaBrano(b, { seguito = false } = {}) {
  const ini = b.inizio || 0;
  const fin = b.fine || ini + DURATA;
  if (seguito) audio.suona(b.youtubeId, fin, fin + DURATA);
  else audio.suona(b.youtubeId, ini, fin);
}
let bozza = null; // impostazioni della nuova partita

// ---------- contesto passato ai round ----------
const ctx = {
  get S() { return S; },
  toast,
  suono: (n) => suoni[n]?.(),
  avviaTimer,
  fermaTimer,
  apriScanner: () => apriScanner(usaCarta),
  punti(i, n) { S.squadre[i].punti += n; },
  filtroPartita: () => mazzo(S.regola.mazzo).filtro,
  /** Pesca un brano non ancora uscito, dal filtro dato (o dal mazzo della partita). */
  pesca(filtro = ctx.filtroPartita()) {
    const liberi = (l) => l.filter((b) => !S.usati.includes(b.id));
    let pool = liberi(filtra(giocabili(), filtro));
    if (!pool.length) pool = liberi(giocabili());
    if (!pool.length) {
      S.usati = [];
      toast('Juke-box finito: si rimescola tutto');
      pool = filtra(giocabili(), filtro);
    }
    const b = pool[Math.floor(Math.random() * pool.length)];
    S.usati.push(b.id);
    return b;
  },
  rimetti(id) { S.usati = S.usati.filter((x) => x !== id); },
  preparaBrano(b, suonaSubito) {
    audio.stop();
    S.inAscolto = b.id;
    if (suonaSubito) suonaBrano(b);
  },
  stopAudio() { audio.stop(); S.inAscolto = null; },
  fineRound(risultato = null) {
    audio.stop();
    fermaTimer();
    S.inAscolto = null;
    S.risultato = risultato;
    S.ri += 1;
    S.R = null;
    if (S.ri >= S.regola.round.length || risultato?.coop) {
      S.fase = 'fine';
      setTimeout(() => { coriandoli(); suoni.fanfara(); }, 300);
    } else {
      S.fase = 'classifica';
    }
  },
};

// ---------- carte (QR, codice, link) ----------
function usaCarta(id) {
  const b = D.perId.get(id);
  if (!b) return toast('Carta non riconosciuta');
  if (!b.youtubeId) return toast('Questa carta non ha ancora un brano: pescane un\'altra');
  const mod = S?.R && MOD[S.R.tipo];
  if (schermo === 'gioco' && S.fase === 'round' && mod?.attendeCarta?.(S.R)) {
    if (!S.usati.includes(id)) S.usati.push(id);
    mod.carta(ctx, S.R, b, false);
  } else {
    apriCarta(id); // lettore del kit (gioco con le carte fisiche)
    return;
  }
  salva();
  render();
}

function leggiHash() {
  const vai = location.hash.match(/^#(buzzer|timer|punti|lettore)$/);
  if (vai) {
    history.replaceState(null, '', location.pathname + location.search);
    schermo = vai[1];
    if (schermo === 'buzzer') apriStanza();
    render();
    return;
  }
  const k = modoDaTesto(location.hash); // carta modalità inquadrata con la fotocamera del telefono
  if (k) {
    history.replaceState(null, '', location.pathname + location.search);
    schermo = 'lettore';
    scegliModo(k);
    render();
    return;
  }
  const m = location.hash.match(/^#c\/(\w{5})$/i);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  const id = idDaTesto(m[1]);
  if (id) usaCarta(id);
}

// ---------- nuova partita ----------
function nuovaBozza() {
  return { nsq: 2, nomi: [...NOMI_SQ], preset: 'varieta', livello: 'facile', mazzo: 'tutto', scelti: [...ORDINE_ROUND] };
}

function creaPartita() {
  const p = preset(bozza.preset);
  const coop = !!p.coop;
  let round = p.round;
  if (p.misura) round = p.round.filter((r) => bozza.scelti.includes(r.tipo));
  if (!round.length) return toast('Scegli almeno un round');
  const n = coop ? 1 : bozza.nsq;
  imposta({
    v: 1,
    fase: 'intro',
    squadre: Array.from({ length: n }, (_, i) => ({
      nome: coop ? 'Tutti insieme' : (bozza.nomi[i] || NOMI_SQ[i]).trim() || NOMI_SQ[i],
      colore: COLORI[i], punti: 0, gettoni: 0, linea: [],
    })),
    regola: { id: p.id, nome: p.nome, livello: bozza.livello, mazzo: p.mazzo || bozza.mazzo, round },
    ri: 0, R: null, usati: [], quizUsati: [], paroleUsate: [], timer: null, inAscolto: null, risultato: null,
  });
  schermo = 'gioco';
  tieniAcceso();
}

let wake = null;
async function tieniAcceso() {
  try { wake = await navigator.wakeLock?.request('screen'); } catch { /* non supportato */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && schermo === 'gioco' && !wake?.released === false) tieniAcceso(); });

// ---------- azioni globali ----------
const AZ = {
  home() { audio.stop(); pausaTimer(); schermo = 'home'; },
  nuova() { bozza = nuovaBozza(); schermo = 'setup'; },
  riprendi() {
    schermo = S?.fase ? 'gioco' : 'home';
    if (S?.timer && !S.timer.conAudio) riprendiTimer(); // i timer legati alla musica ripartono col play
    tieniAcceso();
  },
  vai(d) { schermo = d.s; if (d.s === 'buzzer') apriStanza(); if (d.s === 'lettore') AZ_KIT.apriLettore(); },
  sqPiu() { bozza.nsq = Math.min(6, bozza.nsq + 1); },
  sqMeno() { bozza.nsq = Math.max(2, bozza.nsq - 1); },
  preset(d) { bozza.preset = d.id; },
  livello(d) { bozza.livello = d.id; },
  roundSi(d) { bozza.scelti = bozza.scelti.includes(d.id) ? bozza.scelti.filter((x) => x !== d.id) : [...bozza.scelti, d.id]; },
  via() { creaPartita(); },
  iniziaRound() {
    if (S.fase !== 'intro') return;
    const r = S.regola.round[S.ri];
    S.R = MOD[r.tipo].init(ctx, r.opz);
    S.fase = 'round';
  },
  prossimoRound() { if (S.fase === 'classifica') S.fase = 'intro'; },
  rivincita() {
    S.squadre.forEach((q) => Object.assign(q, { punti: 0, gettoni: 0, linea: [] }));
    Object.assign(S, { fase: 'intro', ri: 0, R: null, timer: null, inAscolto: null, risultato: null });
  },
  abbandona() {
    if (!confirm('Chiudere la partita? I punteggi andranno persi.')) return;
    audio.stop();
    imposta(null);
    schermo = 'home';
  },
  audioPlay() {
    if (schermo === 'lettore') { playLettore(); return; }
    const id = S?.inAscolto;
    const b = id && D.perId.get(id);
    if (!b) return;
    if (audio.videoCorrente() === b.youtubeId && audio.statoAudio !== 'errore') audio.play();
    else suonaBrano(b);
  },
  audioPausa() { audio.pausa(); },
  audioDaCapo() { audio.daCapo(); },
};
// le azioni audio non ridisegnano (lo stato audio è gestito via CSS)
const SENZA_RENDER = new Set(['audioPlay', 'audioPausa', 'audioDaCapo', 'lettoreSeguito']);

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const a = el.dataset.a;
  const mod = schermo === 'gioco' && S?.R && MOD[S.R.tipo];
  if (mod?.azioni?.[a]) mod.azioni[a](ctx, S.R, el.dataset);
  else if (AZ[a]) AZ[a](el.dataset, el);
  else if (AZ_KIT[a]) AZ_KIT[a](el.dataset, el);
  else return;
  if (SENZA_RENDER.has(a) || a === 'scan') return;
  salva();
  render();
});

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-in]');
  if (!el) return;
  const k = el.dataset.in;
  if (k === 'nomeSq') { bozza.nomi[Number(el.dataset.i)] = el.value; return; }
  if (k === 'mazzo') { bozza.mazzo = el.value; return; }
  const mod = S?.R && MOD[S.R.tipo];
  if (mod?.ingressi?.[k]?.(ctx, S.R, el.value)) {
    salva();
    // riattiva i pulsanti che dipendono dal valore senza perdere il fuoco
    const pos = el.selectionStart;
    render();
    const nuovo = document.querySelector(`[data-in="${k}"]`);
    if (nuovo) { nuovo.focus(); try { nuovo.setSelectionRange(pos, pos); } catch { /* input number */ } }
  }
});

document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]');
  if (f) { e.preventDefault(); inviaForm(f); }
});

audio.onAudio((s) => {
  if (!S?.timer?.conAudio) return;
  if (s === 'suona') riprendiTimer();
  else if (s === 'pausa') pausaTimer();
});

// ---------- viste ----------
function vHome() {
  return `<div class="schermo home">
    ${piatto('acceso')}
    <div><span class="logo" role="img" aria-label="Tormentone">T<span class="o"></span>RMENT<span class="o"></span>NE</span></div>
    <p class="slogan">Il party game delle canzoni che non ti escono dalla testa</p>
    ${equalizer(21)}
    <div class="menu-home">
      <button class="btn-pri btn-grande" data-a="vai" data-s="lettore">🃏 Leggi le carte</button>
      <a class="btn tasto-largo" href="#m/CANZONI">🎧 Solo canzoni 2010-2026</a>
      <div class="tasti">
        <button class="tasto" style="--tc:var(--rosa)" data-a="vai" data-s="buzzer"><span class="ico">🔔</span>Buzzer</button>
        <button class="tasto" style="--tc:var(--ciano)" data-a="vai" data-s="timer"><span class="ico">⏱</span>Timer</button>
        <button class="tasto" style="--tc:var(--giallo)" data-a="vai" data-s="punti"><span class="ico">🏆</span>Segnapunti</button></div>
      <a class="btn tasto-largo" href="#m/TRIVIA">💿 Trivia · Il Vinile</a>
      <div class="riga centro"><a class="btn" href="regolamento.html">📖 Regolamento</a>
        <a class="btn" href="admin.html" title="Catalogo e stampa">🗂️ Portale</a></div>
    </div>
    <p class="tenue">${giocabili().length} canzoni nel juke-box</p>
  </div>`;
}

function vSetup() {
  const p = preset(bozza.preset);
  const coop = !!p.coop;
  const squadre = coop ? '<p class="tenue">Cooperativa: giocate tutti in un\'unica squadra.</p>' :
    `${Array.from({ length: bozza.nsq }, (_, i) => `<div class="sq-riga" style="--sq:${COLORI[i]}"><span class="pallino"></span>
      <input data-in="nomeSq" data-i="${i}" value="${esc(bozza.nomi[i])}" maxlength="18"></div>`).join('')}
     <div class="riga centro"><button class="btn-piccolo" data-a="sqMeno" ${bozza.nsq <= 2 ? 'disabled' : ''}>－ Squadra</button>
     <button class="btn-piccolo" data-a="sqPiu" ${bozza.nsq >= 6 ? 'disabled' : ''}>＋ Squadra</button></div>`;
  const regole = PRESET.map((r) => `<button class="scelta ${r.id === bozza.preset ? 'on' : ''}" data-a="preset" data-id="${r.id}">
      <span class="ico">${r.icona}</span>${esc(r.nome)}<small>${esc(r.desc)} · ${r.durata}</small></button>`).join('');
  const usaLinea = (p.misura ? bozza.scelti : p.round.map((r) => r.tipo)).includes('linea');
  const livelli = usaLinea ? `<h3>Livello Linea del Tempo</h3><div class="riga">${[['facile', 'Facile', 'solo la posizione'], ['tosto', 'Tosto', '+ titolo e artista'], ['maestro', 'Maestro', '+ anno esatto']]
    .map(([id, n, s]) => `<button class="toggle ${bozza.livello === id ? 'on' : ''}" data-a="livello" data-id="${id}">${n} <small>${s}</small></button>`).join('')}</div>` : '';
  const misura = p.misura ? `<h3>Round</h3><div class="riga">${ORDINE_ROUND.map((t) =>
    `<button class="toggle ${bozza.scelti.includes(t) ? 'on' : ''}" data-a="roundSi" data-id="${t}">${MOD[t].icona} ${MOD[t].nome}</button>`).join('')}</div>` : '';
  const mazzoSel = p.mazzo ? '' : `<h3>Mazzo canzoni</h3><select data-in="mazzo">${D.mazzi.map((m) =>
    `<option value="${m.id}" ${m.id === bozza.mazzo ? 'selected' : ''}>${m.icona} ${esc(m.nome)} (${filtra(giocabili(), m.filtro).length})</option>`).join('')}</select>`;
  return `<div class="schermo">
    <div class="testata"><h1>Nuova partita</h1><button class="btn-piccolo" data-a="home">✕</button></div>
    <section class="pannello colonna"><h3>Regolamento</h3><div class="griglia">${regole}</div>${misura}</section>
    <section class="pannello colonna"><h3>Squadre</h3>${squadre}</section>
    <section class="pannello colonna">${livelli}${mazzoSel}</section>
    ${barra(`<button class="btn-pri btn-grande" data-a="via">🎶 Si gioca!</button>`)}
  </div>`;
}

function classificaOrdinata() {
  return S.squadre.map((q, i) => ({ ...q, i })).sort((a, b) => b.punti - a.punti || b.linea.length - a.linea.length);
}

function vGioco() {
  const testa = (tag, colore) => `<div class="testata" style="--rc:${colore}">
    <span class="round-tag">${tag}</span>
    <span class="icone"><button class="btn-piccolo" data-a="home" title="Menu">⌂</button></span></div>`;

  if (S.fase === 'intro') {
    const r = S.regola.round[S.ri];
    const m = MOD[r.tipo];
    return `<div class="schermo intro-round" style="--rc:${m.colore}">
      ${testa(`Round ${S.ri + 1} di ${S.regola.round.length}`, m.colore)}
      <div class="icona-big">${m.icona}</div><h1>${m.nome}</h1>
      <ul>${m.regole(r.opz, S).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${barra(`<button class="btn-pri btn-grande" data-a="iniziaRound">Inizia il round ▶</button>`)}</div>`;
  }

  if (S.fase === 'round') {
    const m = MOD[S.R.tipo];
    return `<div class="schermo" style="--rc:${m.colore}">${testa(`${m.icona} ${m.nome}`, m.colore)}${m.vista(ctx, S.R)}</div>`;
  }

  const ord = classificaOrdinata();
  const conCarte = S.regola.round.some((r) => r.tipo === 'linea');
  const lista = `<ol class="classifica">${ord.map((q) => `<li style="--sq:${q.colore}"><b>${esc(q.nome)}</b>
    <span><span class="num">${q.punti}</span> pt${conCarte ? ` · 🃏${q.linea.length}` : ''}</span></li>`).join('')}</ol>`;

  if (S.fase === 'classifica') {
    const r = S.regola.round[S.ri];
    return `<div class="schermo">${testa('Classifica', 'var(--viola)')}
      <h1 class="centro">Com'è andata?</h1>${lista}
      ${barra(`<button class="btn-pri btn-grande" data-a="prossimoRound">Prossimo: ${MOD[r.tipo].icona} ${MOD[r.tipo].nome} ▶</button>`)}</div>`;
  }

  // fine
  let titolo;
  let podio = '';
  if (S.risultato?.coop) {
    titolo = S.risultato.vinto ? '🎉 Avete vinto tutti insieme!' : '💀 Vite finite… rivincita?';
  } else {
    titolo = `🏆 Vince ${esc(ord[0].nome)}!`;
    const g = [ord[1], ord[0], ord[2]].filter(Boolean);
    const alt = { 0: 150, 1: 110, 2: 80 };
    podio = `<div class="podio">${g.map((q) => {
      const pos = ord.indexOf(q);
      return `<div class="gradino" style="--sq:${q.colore};--pos:${pos}"><div class="nome">${esc(q.nome)}</div>
        <div class="blocco" style="height:${alt[pos]}px">${pos + 1}</div></div>`;
    }).join('')}</div>`;
  }
  return `<div class="schermo">${testa('Fine partita', 'var(--giallo)')}
    <h1 class="centro">${titolo}</h1>${podio}${lista}
    ${barra(`<button data-a="abbandona">Chiudi</button><button class="btn-pri btn-grande" data-a="rivincita">🔁 Rivincita</button>`)}</div>`;
}

function render() {
  let html;
  if (schermo === 'setup') html = vSetup();
  else if (SCHERMI[schermo]) html = SCHERMI[schermo]();
  else if (schermo === 'gioco' && S?.fase) html = vGioco();
  else { schermo = 'home'; html = vHome(); }
  prima();
  $('#app').innerHTML = html;
  tick();
  dopoRender(schermo);
  dopo(schermo);
}

// ---------- avvio ----------
async function avvio() {
  audio.initAudio();
  initKit(() => render(), (s) => { schermo = s; });
  try {
    await caricaDati();
    registraEspansioni(await caricaEspansioni()); // modalità mazzo: QR "#m/ESP-<ID>"
  } catch {
    $('#app').innerHTML = '<div class="schermo home"><h2>Non riesco a caricare le canzoni</h2><p class="tenue">Il gioco va aperto da un server (es. GitHub Pages o <code>python -m http.server</code>), non con doppio clic sul file.</p></div>';
    return;
  }
  // dopo una ricarica il timer riparte in pausa e la musica va rilanciata a mano
  pausaTimer();
  render();
  leggiHash();
  window.addEventListener('hashchange', leggiHash);
  onScaduto(render);
  setInterval(tick, 200);
}
avvio();
