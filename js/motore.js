// Motore: schermate, azioni, flusso dei round. Ogni azione modifica lo stato, lo salva e ridisegna.
import { D, caricaDati, giocabili, filtra, mazzo } from './dati.js';
import { S, salva, imposta } from './stato.js';
import { $, esc, toast, coriandoli, idDaTesto, qrSvg } from './util.js';
import { B as BZ, onBuzzer, apriStanza, chiudiStanza, arma, disarma, giusto, sbagliato, azzeraPunti, urlGiocatore } from './buzzer.js';
import * as audio from './audio.js';
import { suoni } from './suoni.js';
import { avviaTimer, fermaTimer, pausaTimer, riprendiTimer, tick, onScaduto } from './timer.js';
import { apriScanner } from './scanner.js';
import { PRESET, preset, ORDINE_ROUND } from './regolamenti.js';
import { COLORI, chipSquadre, disco, cartaSol, barra } from './ui.js';
import linea from './round/linea.js';
import blind from './round/blind.js';
import quiz from './round/quiz.js';
import mimo from './round/mimo.js';
import parola from './round/parola.js';

const MOD = { linea, blind, quiz, mimo, parola };
const NOMI_SQ = ['I Vinili', 'Le Cassette', 'Gli Stonati', 'Le Ugole d\'Oro', 'I Juke-box', 'Le Radioline'];

let schermo = 'home'; // home | setup | gioco | lettore | buzzer

const DURATA = 15; // secondi di spezzone se il brano non ne ha uno suo
/** Suona lo spezzone della carta, oppure (seguito) i secondi subito dopo, per sentire come continua. */
function suonaBrano(b, { seguito = false } = {}) {
  const ini = b.inizio || 0;
  const fin = b.fine || ini + DURATA;
  if (seguito) audio.suona(b.youtubeId, fin, fin + DURATA);
  else audio.suona(b.youtubeId, ini, fin);
}
let lettore = null; // { id, rivelato }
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
    audio.stop();
    lettore = { id, rivelato: false };
    schermo = 'lettore';
    if (BZ.aperto) arma({ nuovaCarta: true });
  }
  salva();
  render();
}

function leggiHash() {
  if (location.hash === '#buzzer') {
    history.replaceState(null, '', location.pathname + location.search);
    schermo = 'buzzer';
    apriStanza();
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
  lettoreScan() { apriScanner(usaCarta); },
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
    const id = schermo === 'lettore' ? lettore?.id : S?.inAscolto;
    const b = id && D.perId.get(id);
    if (!b) return;
    if (audio.videoCorrente() === b.youtubeId && audio.statoAudio !== 'errore') audio.play();
    else suonaBrano(b);
  },
  audioPausa() { audio.pausa(); },
  audioDaCapo() { audio.daCapo(); },
  lettoreRivela() {
    if (!lettore) return;
    lettore.rivelato = true;
    if (BZ.stato !== 'attesa') disarma();
  },
  lettoreSeguito() { const b = lettore && D.perId.get(lettore.id); if (b) suonaBrano(b, { seguito: true }); },
  apriBuzzer() { schermo = 'buzzer'; apriStanza(); },
  buzzApri() { apriStanza(); },
  buzzChiudi() { if (confirm('Chiudere la stanza? I telefoni verranno scollegati.')) chiudiStanza(); },
  buzzArma() { arma({ nuovaCarta: true }); },
  buzzFerma() { disarma(); },
  buzzGiusto() { giusto(); suoni.giusto(); },
  buzzSbagliato() { sbagliato(); suoni.sbagliato(); if (schermo === 'lettore') audio.play(); },
  buzzAzzera() { if (confirm('Azzerare i punti del buzzer?')) azzeraPunti(); },
  lettoreCambia() { audio.stop(); apriScanner(usaCarta); },
};
// le azioni audio non ridisegnano (lo stato audio è gestito via CSS)
const SENZA_RENDER = new Set(['audioPlay', 'audioPausa', 'audioDaCapo', 'lettoreScan', 'lettoreCambia', 'lettoreSeguito']);

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const a = el.dataset.a;
  const mod = schermo === 'gioco' && S?.R && MOD[S.R.tipo];
  if (mod?.azioni?.[a]) mod.azioni[a](ctx, S.R, el.dataset);
  else if (AZ[a]) AZ[a](el.dataset, el);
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

onBuzzer((ev) => {
  if (ev === 'preso') { audio.pausa(); suoni.buzzer(); }
  if (schermo === 'lettore' || schermo === 'buzzer') render();
});

audio.onAudio((s) => {
  if (!S?.timer?.conAudio) return;
  if (s === 'suona') riprendiTimer();
  else if (s === 'pausa') pausaTimer();
});

// ---------- viste ----------
function vHome() {
  const inCorso = S?.fase && S.fase !== 'fine';
  return `<div class="schermo home">
    <div class="equalizer">${'<i></i>'.repeat(9)}</div>
    <div><span class="logo" role="img" aria-label="Tormentone">T<span class="o"></span>RMENT<span class="o"></span>NE</span></div>
    <p class="slogan">Il party game delle canzoni che non ti escono dalla testa</p>
    <div class="menu-home">
      ${inCorso ? `<button class="btn-pri btn-grande" data-a="riprendi">▶ Riprendi la partita</button>` : ''}
      <button class="${inCorso ? '' : 'btn-pri'} btn-grande" data-a="nuova">🎉 Nuova partita</button>
      <button class="btn-grande" data-a="lettoreScan">📷 Gioca con le carte stampate</button>
      <button class="btn-grande" data-a="apriBuzzer">🔔 Buzzer per i telefoni</button>
      <a class="btn" href="admin.html">🗂️ Portale carte e canzoni</a>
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
      return `<div class="gradino" style="--sq:${q.colore}"><div class="nome">${esc(q.nome)}</div>
        <div class="blocco" style="height:${alt[pos]}px">${pos + 1}</div></div>`;
    }).join('')}</div>`;
  }
  return `<div class="schermo">${testa('Fine partita', 'var(--giallo)')}
    <h1 class="centro">${titolo}</h1>${podio}${lista}
    ${barra(`<button data-a="abbandona">Chiudi</button><button class="btn-pri btn-grande" data-a="rivincita">🔁 Rivincita</button>`)}</div>`;
}

/** Pannello buzzer: stato della prenotazione, QR della stanza, giocatori e punti. */
function pannelloBuzzer({ aperto = false } = {}) {
  if (!BZ.aperto) {
    return `<div class="pannello colonna centro"><p class="tenue">${esc(BZ.errore) || 'Collega i telefoni dei giocatori: chi preme per primo risponde.'}</p>
      <button data-a="buzzApri">🔔 Apri il buzzer</button></div>`;
  }
  let stato;
  if (BZ.stato === 'preso') {
    stato = `<div class="buzz-stato preso">🙋 <b>${esc(BZ.primo)}</b> risponde!</div>
      <div class="riga centro"><button class="btn-no btn-grande" data-a="buzzSbagliato">✘ Sbagliato</button><button class="btn-ok btn-grande" data-a="buzzGiusto">✔ Giusto +1</button></div>`;
  } else if (BZ.stato === 'armato') {
    const fuori = [...BZ.esclusi];
    stato = `<div class="buzz-stato armato">🔔 Prenotatevi!</div>${fuori.length ? `<p class="centro tenue">Fuori: ${fuori.map(esc).join(', ')}</p>` : ''}
      <div class="riga centro"><button class="btn-piccolo" data-a="buzzFerma">Ferma buzzer</button></div>`;
  } else {
    stato = `<div class="buzz-stato">Buzzer fermo</div><div class="riga centro"><button class="btn-pri" data-a="buzzArma">🔔 Via alle prenotazioni</button></div>`;
  }
  const nomi = Object.keys(BZ.punti).sort((a, b) => BZ.punti[b] - BZ.punti[a]);
  const classifica = nomi.length ? `<ol class="classifica">${nomi.map((n) => `<li style="--sq:var(--ciano)"><b>${esc(n)}</b><span class="num">${BZ.punti[n]}</span></li>`).join('')}</ol>`
    : '<p class="tenue centro">Nessun telefono collegato</p>';
  return `<div class="pannello colonna">${stato}
    <details ${aperto ? 'open' : ''}><summary>📱 Stanza <b class="codice-stanza">${BZ.codice}</b> · ${nomi.length} giocatori</summary>
      <div class="stanza"><div class="qr-stanza">${qrSvg(urlGiocatore())}</div>
        <p class="centro">Inquadrate il QR oppure aprite<br><b>${esc(urlGiocatore().replace(/#.*/, ''))}</b><br>e scrivete il codice <b>${BZ.codice}</b></p></div>
      ${classifica}
      <div class="riga centro"><button class="btn-piccolo" data-a="buzzAzzera">Azzera punti</button><button class="btn-piccolo" data-a="buzzChiudi">Chiudi stanza</button></div>
    </details></div>`;
}

function vBuzzer() {
  return `<div class="schermo" style="--rc:var(--rosa)">
    <div class="testata"><span class="round-tag">🔔 Buzzer</span><span class="icone"><button class="btn-piccolo" data-a="home">⌂</button></span></div>
    <p class="centro tenue">Per i round senza musica dal telefono (mimo, parole, domande sulle carte). Per le carte musicali usa "Gioca con le carte stampate": il buzzer resta collegato.</p>
    ${pannelloBuzzer({ aperto: true })}
    ${barra(`<button class="btn-pri btn-grande" data-a="lettoreScan">📷 Scansiona una carta</button>`)}</div>`;
}

function vLettore() {
  const b = D.perId.get(lettore.id);
  const continua = b.tipo === 'continua';
  const consegna = continua
    ? '<div class="consegna continua">🎤 Continua il testo!<small>Quando la musica si ferma, cantate come prosegue</small></div>'
    : '<div class="consegna">🎵 Indovina titolo e artista</div>';
  const sol = lettore.rivelato
    ? `${cartaSol(lettore.id)}<div class="riga centro"><button data-a="lettoreSeguito">▶ ${continua ? 'Senti come continua' : 'Ascolta ancora un po\''}</button></div>`
    : `<div class="riga centro"><button class="btn-giallo btn-grande" data-a="lettoreRivela">👀 Rivela la soluzione</button></div>`;
  const torna = S?.fase && S.fase !== 'fine' ? `<button class="btn-piccolo" data-a="riprendi">Torna alla partita</button>` : '';
  return `<div class="schermo" style="--rc:${continua ? 'var(--arancio)' : 'var(--rosa)'}">
    <div class="testata"><span class="round-tag">🃏 Carta ${esc(lettore.id)}</span>
      <span class="icone">${torna}<button class="btn-piccolo" data-a="home">⌂</button></span></div>
    ${consegna}
    ${disco({ cambia: 'lettoreCambia' })}
    ${sol}
    ${BZ.aperto ? pannelloBuzzer() : '<div class="riga centro"><button class="btn-piccolo" data-a="buzzApri">🔔 Usa il buzzer sui telefoni</button></div>'}
    ${barra(`<button class="btn-pri btn-grande" data-a="lettoreCambia">📷 Prossima carta</button>`)}</div>`;
}

function render() {
  let html;
  if (schermo === 'setup') html = vSetup();
  else if (schermo === 'lettore' && lettore) html = vLettore();
  else if (schermo === 'buzzer') html = vBuzzer();
  else if (schermo === 'gioco' && S?.fase) html = vGioco();
  else { schermo = 'home'; html = vHome(); }
  $('#app').innerHTML = html;
  tick();
}

// ---------- avvio ----------
async function avvio() {
  audio.initAudio();
  try {
    await caricaDati();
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
