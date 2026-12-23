// Kit per il gioco con le carte fisiche: lettore carte, buzzer del game master, timer, segnapunti.
import { D, giocabili, filtra } from './dati.js';
import { esc, qrSvg, idDaTesto, toast } from './util.js';
import * as audio from './audio.js';
import { prepara, pronta, tieniSolo } from './anteprime.js';
import { suoni } from './suoni.js';
import { disco, cartaSol, barra, coloreNome } from './ui.js';
import { accendiCamera, cercaCarta, fermaRicerca, spegniCamera, cameraAccesa } from './scanner.js';
import { MODI, trovaModo, modoDaTesto, pannelloModo, suonaInModo } from './modi.js';
import {
  B as BZ, onBuzzer, apriStanza, chiudiStanza, arma, disarma, giusto, sbagliato,
  azzeraPunti, cambiaPunti, rimuoviGiocatore, svuotaRegistro, salvaPunti, urlGiocatore, aggiornaSchermi,
} from './buzzer.js';

const DURATA = 15;
const LIVELLI = { facile: 'Facile', medio: 'Medio', difficile: 'Difficile' };
const STELLE = { 1: '★', 2: '★★', 3: '★★★' };

let render = () => {};
let vai = () => {};

/** Stato del lettore (in memoria: dopo una ricarica si riparte con "Inizia a giocare"). */
export const L = { attivo: false, fase: 'scan', id: null, rivelato: false, passo: 0, mostra: false, ugualmente: false, livello: localStorage.getItem('tormentone.livello') || 'medio', camera: true,
  modo: localStorage.getItem('tormentone.modo') || 'CLASSICA', // anche ESP-<ID>: le espansioni arrivano dopo (motore.js)
  senzaGM: localStorage.getItem('tormentone.senzagm') === '1' }; // senzaGM: scelta multipla sul telefono (js/strumenti.js)
export const modo = () => trovaModo(L.modo) || MODI.CLASSICA;

// ---------- audio della carta ----------
function spezzone(b, livello = L.livello) {
  const s = b.spezzoni?.[livello];
  if (s) return s;
  const ini = b.inizio || 0;
  return [ini, b.fine || ini + DURATA];
}

function suonaCarta(b, { seguito = false } = {}) {
  if (modo().senzaCarte) { suonaAnteprima(b, seguito); return; }
  const [ini, fin] = spezzone(b);
  const m = modo();
  if (seguito) audio.suona(b.youtubeId, fin, fin + DURATA);
  else if (!suonaInModo(m, b, L)) audio.stop();
  else if (m.lampo && !L.rivelato) { const [i0, f0] = spezzone(b, 'medio'); audio.suona(b.youtubeId, i0, Math.min(i0 + m.lampo[L.passo], f0)); }
  else audio.suona(b.youtubeId, ini, fin);
}

export const branoLettore = () => (L.id ? D.perId.get(L.id) : null);

/** Play del disco nel lettore: riprende lo spezzone o lo ricarica. */
export function playLettore() {
  const b = branoLettore();
  if (!b) return;
  const src = modo().senzaCarte ? pronta(b.id) : b.youtubeId;
  if (src && audio.videoCorrente() === src && audio.statoAudio !== 'errore') audio.play();
  else suonaCarta(b);
}

// ---------- carte ----------
/** Una carta letta (scanner, codice o link): suona subito se il lettore è già sbloccato. */
export function apriCarta(id, { pescata = false } = {}) {
  const b = D.perId.get(id);
  if (!b) { toast('Carta non riconosciuta'); return; }
  if (!b.youtubeId) { toast('Questa carta non ha ancora un brano'); return; }
  if (!pescata) tornaAlleCarte();
  fermaRicerca();
  Object.assign(L, { id, rivelato: false, fase: 'carta', passo: 0, mostra: false, ugualmente: false });
  if (L.attivo) suonaCarta(b);
  else audio.stop();
  const t = modo().timer;
  if (t) Object.assign(T, { durata: t, resto: t * 1000, fine: null, suonato: false });
  if (BZ.aperto && modo().buzzer && suonaInModo(modo(), b, { rivelato: false })) arma({ nuovaCarta: true, carta: id });
  vai('lettore');
  render();
}

/** Una carta modalità (QR "#m/NOME"): cambia modalità finché non se ne inquadra un'altra. */
export function scegliModo(k) {
  const m = trovaModo(k);
  if (!m || k === L.modo) return;
  tornaAlleCarte();
  L.modo = k;
  if (m.senzaCarte) { // non si salva: "Leggi le carte" ritrova la modalità di prima
    audio.stop();
    spegniCamera();
    if (BZ.stato !== 'attesa') disarma();
    Object.assign(L, { attivo: false, fase: 'scan', id: null });
    preparaProssima();
  } else localStorage.setItem('tormentone.modo', k);
  toast(`Modalità: ${m.icona} ${m.nome}`);
  suoni.giusto();
  render();
}

// ---------- solo canzoni (senza carte) ----------
const USCITE = 'tormentone.uscite'; // brani già usciti: non si ripetono nemmeno dopo una ricarica
const ANTEPRIMA = { facile: [0, 20], medio: [0, 12], difficile: [0, 6] }; // secondi dell'anteprima di 30"
const canzoni = () => filtra(giocabili(), modo()).filter((b) => !b.ritirata && D.anteprime[b.id]);
let prossima = null; // la canzone dopo, già scaricata

function leggiUscite() {
  try { return JSON.parse(localStorage.getItem(USCITE)) || []; } catch { return []; }
}

/** Sceglie e scarica in anticipo la prossima canzone, così al tocco parte subito. */
function preparaProssima() {
  if (!prossima) {
    const uscite = leggiUscite();
    let liberi = canzoni().filter((b) => !uscite.includes(b.id));
    if (!liberi.length) liberi = canzoni().filter((b) => b.id !== L.id); // finite: si ricomincia, ma non dalla stessa
    prossima = liberi[Math.floor(Math.random() * liberi.length)];
  }
  prepara(prossima.id).catch(() => {}); // senza rete si riprova al momento di suonarla
}

/** Suona la prossima canzone. Va chiamata dentro un tocco (sblocca l'audio). */
function pescaCanzone() {
  preparaProssima();
  const b = prossima;
  let uscite = leggiUscite();
  if (uscite.includes(b.id)) { toast('Canzoni finite: si rimescola tutto'); uscite = []; }
  localStorage.setItem(USCITE, JSON.stringify([...uscite, b.id]));
  L.attivo = true;
  apriCarta(b.id, { pescata: true });
  prossima = null;
  preparaProssima();
  tieniSolo([b.id, prossima.id]);
}

function suonaAnteprima(b, seguito) {
  const [ini, fin] = seguito ? [ANTEPRIMA[L.livello][1], null] : ANTEPRIMA[L.livello];
  if (pronta(b.id)) { audio.suonaFile(pronta(b.id), ini, fin); return; }
  audio.stop();
  audio.imposta('carica');
  const attesa = () => L.id === b.id && modo().senzaCarte && audio.statoAudio === 'carica'; // nel frattempo si può cambiare o uscire
  prepara(b.id).then((u) => { if (attesa()) audio.suonaFile(u, ini, fin); }, () => { if (attesa()) audio.imposta('errore'); });
}

/** Esce da "Solo canzoni": torna la modalità delle carte di prima e il lettore riparte da "Inizia a giocare" (fotocamera). */
function tornaAlleCarte() {
  if (!modo().senzaCarte) return;
  audio.stop();
  L.modo = localStorage.getItem('tormentone.modo') || 'CLASSICA';
  Object.assign(L, { attivo: false, fase: 'scan', id: null });
}

/** Testo letto dallo scanner: carta musicale o carta modalità. true = continua a cercare. */
function letto(testo) {
  const k = modoDaTesto(testo);
  if (k) { scegliModo(k); return true; }
  apriCarta(idDaTesto(testo));
  return false;
}

const rigaModo = () => `<div class="riga centro modo-attivo">Modalità: <b ${modo().colore ? `style="color:${esc(modo().colore)}"` : ''}>${modo().icona} ${esc(modo().nome)}</b>
  ${L.modo === 'CLASSICA' || modo().senzaCarte ? '' : '<button class="btn-piccolo" data-a="modoClassica">↺ Classica</button>'}
  <button class="btn-piccolo toggle ${L.senzaGM ? 'on' : ''}" data-a="senzaGM" title="Chi si prenota sceglie tra 4 risposte sul suo telefono">🤖 Senza game master</button></div>`;

// ---------- Trivia "Il Vinile": turno, tiri e gettoni (le squadre sono i nomi del segnapunti) ----------
export const CAT_TRIVIA = [['ind', '🎵', 'Indovina'], ['con', '🎤', 'Continua'], ['bot', '⚡', 'Botta e risposta'], ['mim', '🎭', 'Mima']];
export const TR = { turno: 0, tiro: 1, gettoni: {} }; // gettoni: { squadra: ['ind', …] }
try { Object.assign(TR, JSON.parse(localStorage.getItem('tormentone.trivia')) || {}); } catch { /* stato rovinato: si riparte */ }
const salvaTrivia = () => localStorage.setItem('tormentone.trivia', JSON.stringify(TR));
const squadre = () => Object.keys(BZ.punti);
export const diTurno = () => { const s = squadre(); return s.length ? s[TR.turno % s.length] : null; };
function passaTurno() { TR.turno = (TR.turno + 1) % Math.max(1, squadre().length); TR.tiro = 1; salvaTrivia(); }

function pannelloTrivia() {
  if (!squadre().length) {
    return `<div class="pannello colonna centro"><p><b>💿 Trivia</b>: aggiungete le squadre nel segnapunti, o collegatele col buzzer.</p>
      <button class="btn-piccolo" data-a="vai" data-s="punti">🏆 Segnapunti</button></div>`;
  }
  const chi = diTurno();
  const manca = CAT_TRIVIA.filter(([c]) => !(TR.gettoni[chi] || []).includes(c)).map(([, i]) => i).join(' ');
  const righe = squadre().map((n) => `<li class="${n === chi ? 'di-turno' : ''}"><b>${esc(n)}</b><span class="spazio"></span>
    ${CAT_TRIVIA.map(([c, i, nome]) => `<button class="gettone ${(TR.gettoni[n] || []).includes(c) ? 'on' : ''}" data-a="triviaGettone" data-n="${esc(n)}" data-id="${c}" title="Gettone ${nome}">${i}</button>`).join('')}</li>`).join('');
  return `<div class="pannello colonna trivia">
    <div class="gm-titolo">💿 Turno di ${esc(chi)} · tiro ${TR.tiro} di 3</div>
    <div class="riga centro"><button class="btn-no" data-a="triviaSbagliato">✘ Sbagliato: passa</button>
      <button class="btn-ok" data-a="triviaGiusto">✔ Giusto: ${TR.tiro < 3 ? 'tira ancora' : 'fine turno'}</button></div>
    <p class="centro small">${manca
      ? `💿 Sul Disco d'oro la risposta giusta vale il gettone di quella categoria: toccatelo qui sotto. A ${esc(chi)} mancano ${manca}`
      : `🏆 ${esc(chi)} ha tutti i gettoni: torna al Palco per la finale, 3 carte con le categorie scelte dagli avversari, ne bastano 2`}</p>
    <ol class="classifica punti">${righe}</ol>
    <div class="riga centro"><button class="btn-piccolo" data-a="triviaNuova">↺ Nuova partita Trivia</button></div></div>`;
}

// ---------- buzzer: eventi ----------
onBuzzer((ev) => {
  if (ev === 'preso') { audio.pausa(); suoni.buzzer(); }
  render();
});

// ---------- viste ----------
function pannelloBuzzer({ apri = false } = {}) {
  if (!BZ.aperto) {
    return `<div class="pannello colonna centro"><p class="tenue">${esc(BZ.errore) || 'Collega i telefoni: chi si prenota per primo risponde, il buzzer fa tutto da solo.'}</p>
      <button data-a="buzzApri">🔔 Apri il buzzer</button></div>`;
  }
  const coda = BZ.coda.map((c, i) => `<li data-flip="${esc(c.nome)}" class="${c.nome === BZ.primo ? 'risponde' : ''} ${BZ.esclusi.has(c.nome) ? 'fuori' : ''}">
      <span class="pos">${i + 1}°</span><b>${esc(c.nome)}</b><span class="ms">${i === 0 ? (c.ms / 1000).toFixed(2) + ' s' : '+' + ((c.ms - BZ.coda[0].ms) / 1000).toFixed(2) + ' s'}</span>
      ${c.nome === BZ.primo ? '<span class="tag-risp">risponde</span>' : ''}</li>`).join('');
  let stato;
  if (BZ.stato === 'preso') {
    stato = `<div class="buzz-stato preso">🙋 <b>${esc(BZ.primo)}</b> ${L.senzaGM ? 'sceglie sul suo telefono…' : 'risponde!'}</div>
      <div class="riga centro"><button class="btn-no btn-grande" data-a="buzzSbagliato">✘ Sbagliato</button><button class="btn-ok btn-grande" data-a="buzzGiusto">✔ Giusto +1</button></div>`;
  } else if (BZ.stato === 'armato') {
    stato = `<div class="buzz-stato armato">🔔 Prenotatevi!</div>`;
  } else {
    stato = `<div class="buzz-stato">Buzzer fermo</div><div class="riga centro"><button class="btn-piccolo" data-a="buzzRiapri">🔔 Riapri le prenotazioni</button></div>`;
  }
  const nomi = Object.keys(BZ.punti);
  return `<div class="pannello colonna gm">
    <div class="gm-titolo">🕹️ Game master</div>${stato}
    ${coda ? `<ol class="coda">${coda}</ol>` : ''}
    <details ${apri ? 'open' : ''}><summary>📱 Stanza <b class="codice-stanza">${BZ.codice}</b> · ${nomi.length} giocatori</summary>
      <div class="stanza"><div class="qr-stanza">${qrSvg(urlGiocatore())}</div>
        <p class="centro">Inquadrate il QR oppure aprite<br><b>${esc(urlGiocatore().replace(/#.*/, ''))}</b><br>e scrivete il codice <b>${BZ.codice}</b></p>
        <p class="centro small">📺 Schermo TV: sulla TV o sul PC aprite <b>${esc(urlGiocatore().replace(/buzz\.html#.*/, 'tv.html'))}</b> con lo stesso codice</p>
        <button class="btn-piccolo" data-a="buzzChiudi">Chiudi stanza</button></div>
    </details>
    ${registroHtml()}
  </div>`;
}

function registroHtml() {
  if (!BZ.registro.length) return '';
  const righe = BZ.registro.slice(0, 20).map((g, k) => {
    const b = g.carta && D.perId.get(g.carta);
    const nascosto = k === 0 && g.carta === L.id && !L.rivelato; // la carta in corso non si svela
    const nome = !g.carta ? 'Sfida senza carta' : nascosto ? `Carta ${g.carta}` : `${b?.titolo ?? g.carta} – ${b?.artista ?? ''}`;
    const ordine = g.coda.map((c, i) => {
      const e = g.esiti.find((x) => x.nome === c.nome);
      return `${i + 1}° ${esc(c.nome)} <small>${(c.ms / 1000).toFixed(2)}s</small>${e ? (e.ok ? ' ✔' : ' ✘') : ''}`;
    }).join(' · ') || '<span class="tenue">nessuna prenotazione</span>';
    const ora = new Date(g.ora).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    return `<li><div><b>${esc(nome)}</b> <small class="tenue">${ora}</small></div><div>${ordine}</div></li>`;
  }).join('');
  return `<details><summary>📋 Registro prenotazioni (${BZ.registro.length})</summary><ol class="registro">${righe}</ol>
    <div class="riga centro"><button class="btn-piccolo" data-a="buzzSvuota">Svuota registro</button></div></details>`;
}

function sceltaLivello() {
  return `<div class="riga centro livelli">${Object.entries(LIVELLI).map(([k, n]) =>
    `<button class="toggle ${L.livello === k ? 'on' : ''}" data-a="livelloSpezzone" data-id="${k}">${n}</button>`).join('')}</div>`;
}

const testata = (tag, colore = 'var(--rosa)') => `<div class="testata" style="--rc:${colore}"><span class="round-tag">${tag}</span>
  <span class="icone"><button class="btn-piccolo" data-a="home" title="Menu">⌂</button></span></div>`;

function vLettore() {
  const b = branoLettore();
  if (modo().senzaCarte && !b) {
    return `<div class="schermo">${testata('🎧 Solo canzoni')}
      <h1 class="centro">Pronti?</h1>
      <p class="centro tenue">Niente carte e niente pubblicità: l'app pesca a caso fra ${canzoni().length} canzoni dal ${modo().da} al ${modo().a}, senza ripeterle.</p>
      <h3 class="centro">Difficoltà dello spezzone</h3>${sceltaLivello()}
      <p class="centro tenue small">${Object.entries(ANTEPRIMA).map(([k, [, f]]) => `${LIVELLI[k]}: ${f} secondi`).join(' · ')}</p>
      ${rigaModo()}
      ${BZ.aperto ? pannelloBuzzer() : '<div class="riga centro"><button class="btn-piccolo" data-a="buzzApri">🔔 Collega i telefoni (buzzer)</button></div>'}
      ${barra('<button class="btn-pri btn-grande" data-a="lettoreProssima">▶ Inizia a giocare</button>')}</div>`;
  }
  if (!L.attivo && !b) {
    return `<div class="schermo">${testata('🃏 Lettore carte')}
      <h1 class="centro">Pronti?</h1>
      <p class="centro tenue">Un tocco qui sotto accende la fotocamera e sblocca l'audio: da quel momento ogni carta inquadrata suona subito.</p>
      <h3 class="centro">Difficoltà dello spezzone</h3>${sceltaLivello()}
      <p class="centro tenue small">Facile: il ritornello · Medio: lo spezzone scelto · Difficile: 6 secondi</p>
      ${rigaModo()}
      ${modo().trivia ? pannelloTrivia() : ''}
      ${BZ.aperto ? pannelloBuzzer() : '<div class="riga centro"><button class="btn-piccolo" data-a="buzzApri">🔔 Collega i telefoni (buzzer)</button></div>'}
      ${barra('<button class="btn-pri btn-grande" data-a="iniziaLettore">▶ Inizia a giocare</button>')}</div>`;
  }
  if (L.fase === 'scan' || !b) {
    const cam = L.camera
      ? '<div class="mirino"><video id="cam" class="scanner-video" playsinline muted></video></div><p class="centro tenue">Inquadra la prossima carta (o una carta modalità)</p>'
      : '<p class="centro tenue">Fotocamera non disponibile: scrivi il codice sotto il QR.</p>';
    return `<div class="schermo">${testata('📷 Scansiona')}
      ${cam}
      <form class="riga centro" data-form="codice"><input class="codice-input" maxlength="30" placeholder="CODICE" autocomplete="off" autocapitalize="characters"><button class="btn-pri">OK</button></form>
      ${sceltaLivello()}${rigaModo()}
      ${modo().trivia ? pannelloTrivia() : ''}
      ${BZ.aperto ? pannelloBuzzer() : ''}</div>`;
  }
  const m = modo();
  const continua = (m.tipo ?? b.tipo) === 'continua';
  const etichetta = m.senzaCarte ? '🎧 Solo canzoni' : `🃏 Carta ${esc(L.id)}`;
  const chiede = (m.trivia ? null : m.chiede) ?? (continua ? 'Continua il testo: quando la musica si ferma, cantate come prosegue' : 'Indovina titolo e artista'); // mazzo espansione e Trivia: segue la carta
  const consegna = L.modo !== 'CLASSICA'
    ? `<div class="consegna ${continua ? 'continua' : ''}" ${m.colore ? `style="--rc:${esc(m.colore)}"` : ''}>${m.icona} ${esc(m.nome)}<small>${esc(chiede)}</small></div>
       <p class="centro small">${esc(m.punti)}</p>`
    : continua
      ? '<div class="consegna continua">🎤 Continua il testo!<small>Quando la musica si ferma, cantate come prosegue</small></div>'
      : '<div class="consegna">🎵 Indovina titolo e artista</div>';
  const timer = m.timer && !L.rivelato
    ? `<div class="timer" id="timer-kit" style="--rc:var(--ciano)"></div>
       <div class="riga centro"><button data-a="timerVia">${T.fine ? '⏸ Pausa' : `⏱ Via ${m.timer}"`}</button></div>`
    : '';
  const info = `<p class="centro tenue">Spezzone ${LIVELLI[L.livello].toLowerCase()} · canzone ${STELLE[b.difficolta] || '★★'}</p>`;
  const sol = L.rivelato
    ? `${cartaSol(L.id)}<div class="riga centro"><button data-a="lettoreSeguito">▶ ${continua ? 'Senti come continua' : 'Ascolta ancora un po\''}</button></div>`
    : `<div class="carta-dorso"><span class="nome-gioco">TORMENTONE</span><button class="btn-giallo btn-grande" data-a="lettoreRivela">👀 Rivela la soluzione</button></div>`;
  const avvia = L.attivo ? '' : '<p class="centro tenue">Tocca ▶ per ascoltare. Per le prossime carte usa "Scansiona": partiranno da sole.</p>';
  return `<div class="schermo" style="--rc:${continua ? 'var(--arancio)' : 'var(--rosa)'}">${testata(etichetta, continua ? 'var(--arancio)' : 'var(--rosa)')}
    ${consegna}${info}${pannelloModo(m, b, L)}${suonaInModo(m, b, L) ? disco({ cambia: 'lettoreProssima' }) + avvia : ''}${timer}${sol}
    ${m.senzaCarte && !L.rivelato ? sceltaLivello() : ''}
    ${m.trivia ? pannelloTrivia() : ''}
    ${BZ.aperto ? pannelloBuzzer() : '<div class="riga centro"><button class="btn-piccolo" data-a="buzzApri">🔔 Collega i telefoni (buzzer)</button></div>'}
    ${barra('<button class="btn-pri btn-grande" data-a="lettoreProssima">' + (m.senzaCarte ? '⏭ Prossima canzone' : '📷 Prossima carta') + '</button>')}</div>`;
}

function vBuzzer() {
  return `<div class="schermo">${testata('🔔 Buzzer')}
    <p class="centro tenue">Per le sfide senza musica (mimo, parole, domande). Con le carte musicali il buzzer si arma da solo nel lettore.</p>
    ${pannelloBuzzer({ apri: true })}
    ${barra('<button class="btn-pri btn-grande" data-a="buzzNuovoGiro">🔔 Nuovo giro</button>')}</div>`;
}

// ---------- timer ----------
export const T = { durata: 30, fine: null, resto: 30000, suonato: false };
export const restoTimer = () => (T.fine ? Math.max(0, T.fine - Date.now()) : T.resto);

function vTimer() {
  const preset = [10, 15, 30, 45, 60, 90, 120].map((s) =>
    `<button class="toggle ${T.durata === s ? 'on' : ''}" data-a="timerDurata" data-s="${s}">${s < 60 ? s + '"' : s / 60 + "'"}</button>`).join('');
  return `<div class="schermo centro">${testata('⏱ Timer', 'var(--ciano)')}
    <div class="timer timer-grande" id="timer-kit" style="--rc:var(--ciano)"></div>
    <div class="riga centro">${preset}</div>
    ${barra(`<button data-a="timerReset">↺ Azzera</button>
      <button class="btn-pri btn-grande" data-a="timerVia">${T.fine ? '⏸ Pausa' : restoTimer() < T.durata * 1000 && restoTimer() > 0 ? '▶ Riprendi' : '▶ Via'}</button>`)}</div>`;
}

let ultimoSec = null;
function tickTimer() {
  const el = document.getElementById('timer-kit');
  if (!el) return;
  const ms = restoTimer();
  const sec = Math.ceil(ms / 1000);
  el.style.setProperty('--p', ms / (T.durata * 1000));
  el.textContent = sec > 0 ? sec : 'TEMPO!';
  el.classList.toggle('urgente', sec > 0 && sec <= 5 && !!T.fine);
  el.classList.toggle('zero', sec === 0);
  if (T.fine && sec !== ultimoSec && sec > 0 && sec <= 5) suoni.tick();
  if (sec === 0 && T.fine && !T.suonato) { T.suonato = true; T.fine = null; T.resto = 0; suoni.buzzer(); render(); }
  ultimoSec = sec;
}
setInterval(tickTimer, 200);

// ---------- segnapunti ----------
function vPunti() {
  const nomi = Object.keys(BZ.punti).sort((a, b) => BZ.punti[b] - BZ.punti[a]);
  const max = BZ.punti[nomi[0]] || 0;
  const righe = nomi.map((n) => `<li data-flip="${esc(n)}" class="${max > 0 && BZ.punti[n] === max ? 'primo' : ''}" style="--sq:${coloreNome(Object.keys(BZ.punti), n)}"><button class="btn-piccolo" data-a="puntiTogli" data-n="${esc(n)}" title="Rimuovi">✕</button>
    <b>${max > 0 && BZ.punti[n] === max ? '👑 ' : ''}${esc(n)}</b><span class="spazio"></span>
    <button class="btn-piccolo" data-a="puntiMeno" data-n="${esc(n)}">−</button><span class="num">${BZ.punti[n]}</span>
    <button class="btn-piccolo btn-ok" data-a="puntiPiu" data-n="${esc(n)}">+</button></li>`).join('');
  return `<div class="schermo">${testata('🏆 Segnapunti', 'var(--giallo)')}
    <p class="centro tenue">Giocatori o squadre. Chi si collega al buzzer compare da solo; ✔ nel buzzer aggiunge 1 punto.</p>
    <ol class="classifica punti">${righe || '<p class="centro tenue">Nessuno ancora: aggiungi un nome.</p>'}</ol>
    <form class="riga centro" data-form="nuovoNome"><input maxlength="16" placeholder="Nome giocatore o squadra"><button class="btn-pri">Aggiungi</button></form>
    <div class="riga centro"><button class="btn-piccolo" data-a="puntiAzzera">Azzera tutti i punti</button>
      <button class="btn-giallo" data-a="vai" data-s="fine">🏁 Fine serata</button></div></div>`;
}

export const SCHERMI = { lettore: vLettore, buzzer: vBuzzer, timer: vTimer, punti: vPunti };

/** Dopo ogni disegno: ricollega la fotocamera allo scanner e aggiorna il timer. */
export function dopoRender(schermo) {
  if (schermo === 'lettore' && L.attivo && L.fase === 'scan') {
    const v = document.getElementById('cam');
    if (v) cercaCarta(v, letto);
  } else {
    fermaRicerca();
  }
  tickTimer();
  aggiornaSchermi();
}

// ---------- azioni ----------
export const AZ_KIT = {
  async iniziaLettore() {
    const prova = D.brani.find((b) => b.youtubeId);
    audio.sblocca(prova.youtubeId); // dentro il tocco: sblocca l'audio per le carte successive
    L.camera = await accendiCamera();
    L.attivo = true;
    L.fase = 'scan';
    render();
  },
  apriLettore() {
    tornaAlleCarte();
    L.fase = L.attivo ? 'scan' : L.fase;
    if (!L.attivo) L.id = null;
  },
  livelloSpezzone(d) {
    L.livello = d.id;
    localStorage.setItem('tormentone.livello', d.id);
    const b = branoLettore();
    if (b && L.fase === 'carta' && !L.rivelato) suonaCarta(b);
  },
  lettoreRivela() {
    L.rivelato = true;
    if (BZ.stato !== 'attesa') disarma();
    if (modo().muto && branoLettore()) suonaCarta(branoLettore()); // Muto: dopo il Rivela si ascolta
  },
  lettoreSeguito() { const b = branoLettore(); if (b) suonaCarta(b, { seguito: true }); },
  async lettoreProssima() {
    audio.stop();
    if (BZ.stato !== 'attesa') disarma();
    if (modo().senzaCarte) { pescaCanzone(); return; }
    if (!L.attivo) { await AZ_KIT.iniziaLettore(); return; }
    L.fase = 'scan';
  },
  modoClassica() { scegliModo('CLASSICA'); },
  lampoAncora() { const b = branoLettore(); if (b) { L.passo = Math.min(L.passo + 1, modo().lampo.length - 1); suonaCarta(b); } },
  mutoMostra() { L.mostra = !L.mostra; },
  triviaGiusto() { if (TR.tiro < 3) { TR.tiro++; salvaTrivia(); } else passaTurno(); suoni.giusto(); },
  triviaSbagliato() { passaTurno(); suoni.sbagliato(); },
  triviaGettone(d) {
    const g = (TR.gettoni[d.n] ??= []);
    if (g.includes(d.id)) g.splice(g.indexOf(d.id), 1); else { g.push(d.id); suoni.giusto(); }
    salvaTrivia();
  },
  triviaNuova() { if (confirm('Nuova partita Trivia? Turno e gettoni ripartono da zero.')) { Object.assign(TR, { turno: 0, tiro: 1, gettoni: {} }); salvaTrivia(); } },
  suonaUgualmente() { // carta fuori dal mazzo espansione: il GM la gioca lo stesso
    const b = branoLettore();
    if (!b) return;
    L.ugualmente = true;
    suonaCarta(b);
    if (BZ.aperto && modo().buzzer) arma({ nuovaCarta: true, carta: b.id });
  },
  buzzApri() { apriStanza(); },
  buzzChiudi() { if (confirm('Chiudere la stanza? I telefoni verranno scollegati.')) chiudiStanza(); },
  buzzRiapri() { arma(); },
  buzzNuovoGiro() { arma({ nuovaCarta: true }); },
  buzzGiusto() { giusto(); suoni.giusto(); },
  buzzSbagliato() {
    sbagliato();
    suoni.sbagliato();
    if (BZ.stato === 'armato' && L.fase === 'carta') audio.play(); // nessuno in coda: si riascolta
  },
  buzzSvuota() { if (confirm('Svuotare il registro delle prenotazioni?')) svuotaRegistro(); },
  timerDurata(d) { Object.assign(T, { durata: Number(d.s), resto: Number(d.s) * 1000, fine: null, suonato: false }); },
  timerVia() {
    if (T.fine) { T.resto = restoTimer(); T.fine = null; return; }
    if (T.resto <= 0) T.resto = T.durata * 1000;
    T.suonato = false;
    T.fine = Date.now() + T.resto;
  },
  timerReset() { Object.assign(T, { resto: T.durata * 1000, fine: null, suonato: false }); },
  puntiPiu(d) { cambiaPunti(d.n, 1); },
  puntiMeno(d) { cambiaPunti(d.n, -1); },
  puntiTogli(d) { if (confirm(`Togliere ${d.n} dal segnapunti?`)) rimuoviGiocatore(d.n); },
  puntiAzzera() { if (confirm('Azzerare tutti i punti?')) azzeraPunti(); },
};

/** Moduli del kit (codice carta, nuovo nome). Restituisce true se gestito. */
export function inviaForm(form) {
  const v = form.querySelector('input').value.trim();
  if (form.dataset.form === 'codice') {
    const k = modoDaTesto('#' + v);
    const id = idDaTesto(v);
    if (k) scegliModo(k); else if (id) apriCarta(id); else toast('Il codice ha 5 caratteri');
    return true;
  }
  if (form.dataset.form === 'nuovoNome' && v) {
    BZ.punti[v.slice(0, 16)] ??= 0;
    salvaPunti();
    render();
    return true;
  }
  return false;
}

export function initKit(r, v) { render = r; vai = v; }
export const lettoreAttivo = () => L.attivo;
