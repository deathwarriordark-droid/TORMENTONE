// Buzzer lato banco: apre una "stanza" PeerJS, i telefoni dei giocatori si collegano
// (buzz.html#CODICE). A ogni carta il buzzer si arma da solo e registra TUTTE le
// prenotazioni in ordine d'arrivo (con i millisecondi). Se chi risponde sbaglia, passa
// automaticamente al successivo in coda. Ogni giro finisce nel registro del game master.
// Nessun account: il server pubblico di PeerJS serve solo a far incontrare i telefoni.
import { ALFA } from './util.js';
import { registraUscita, registraEsito } from './statistiche.js';

const PREFISSO = 'tormentone-buzz-';
let peer = null;
const ascoltatori = [];
let fonteTv = () => ({}); // stato in più per gli schermi TV (lettore, timer, soluzione dopo il Rivela)
const conns = new Map(); // conn.peer -> { conn, nome, schermo }
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

export const B = {
  aperto: false,
  codice: localStorage.getItem('tormentone.stanza') || null,
  stato: 'attesa', // attesa | armato | preso
  primo: null, // chi sta rispondendo
  coda: [], // [{ nome, ms }] tutti quelli che hanno premuto in questo giro, in ordine
  esclusi: new Set(), // chi ha già sbagliato su questa carta
  armatoAlle: 0,
  punti: leggi('tormentone.punti-buzz', {}),
  registro: leggi('tormentone.registro', []), // [{ carta, ora, coda, esiti: [{nome, ok}] }]
  errore: '',
};

export const onBuzzer = (f) => { ascoltatori.push(f); };
const avvisa = (evento, dati) => ascoltatori.forEach((f) => f(evento, dati));
export const impostaFonteTv = (f) => { fonteTv = f; };
export const salvaPunti = () => localStorage.setItem('tormentone.punti-buzz', JSON.stringify(B.punti));
const salvaRegistro = () => localStorage.setItem('tormentone.registro', JSON.stringify(B.registro.slice(0, 300)));

export const giocatori = () => [...new Set([...conns.values()].map((c) => c.nome).filter(Boolean))];
const giroCorrente = () => B.registro[0];

function invia(conn, msg) { try { conn.open && conn.send(msg); } catch { /* telefono uscito */ } }

/** Stato per gli schermi TV: niente soluzione qui, la aggiunge fonteTv solo dopo il Rivela. */
function statoTv() {
  return { tipo: 'tv', codice: B.codice, stato: B.stato, primo: B.primo, coda: B.coda, esclusi: [...B.esclusi],
    punti: B.punti, giocatori: giocatori().length, ...fonteTv() };
}

/** Manda lo stato solo agli schermi TV (dopo ogni ridisegno del banco). */
export function aggiornaSchermi() {
  let msg = null;
  for (const { conn, schermo } of conns.values()) if (schermo) invia(conn, (msg ??= statoTv()));
}

/** Messaggio a un solo giocatore (per nome). */
export function inviaA(nome, msg) {
  for (const g of conns.values()) if (g.nome === nome) invia(g.conn, msg);
}

function trasmetti() {
  aggiornaSchermi();
  for (const { conn, nome, schermo } of conns.values()) {
    if (schermo) continue;
    const pos = B.coda.findIndex((c) => c.nome === nome);
    invia(conn, {
      tipo: 'stato', stato: B.stato, primo: B.primo, tuo: B.primo === nome, escluso: B.esclusi.has(nome),
      posizione: pos >= 0 ? pos + 1 : null, punti: B.punti[nome] || 0,
    });
  }
}

export function apriStanza() {
  if (B.aperto || peer) return;
  if (!window.Peer) { B.errore = 'Libreria buzzer non caricata'; avvisa('errore'); return; }
  B.codice ??= Array.from({ length: 4 }, () => ALFA[Math.floor(Math.random() * ALFA.length)]).join('');
  localStorage.setItem('tormentone.stanza', B.codice);
  peer = new window.Peer(PREFISSO + B.codice);
  peer.on('open', () => { B.aperto = true; B.errore = ''; avvisa('aperto'); });
  peer.on('error', (e) => {
    if (e.type === 'unavailable-id') { // codice già in uso altrove: se ne prende un altro
      peer.destroy(); peer = null; B.codice = null; localStorage.removeItem('tormentone.stanza'); apriStanza(); return;
    }
    B.errore = 'Connessione buzzer: ' + (e.type || 'errore'); avvisa('errore');
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* chiuso */ } });
  peer.on('connection', (conn) => {
    conns.set(conn.peer, { conn, nome: '' });
    conn.on('data', (m) => ricevi(conn, m));
    conn.on('close', () => { conns.delete(conn.peer); avvisa('giocatori'); });
  });
}

export function chiudiStanza() {
  peer?.destroy();
  peer = null;
  conns.clear();
  B.aperto = false;
  avvisa('chiuso');
}

function ricevi(conn, m) {
  const g = conns.get(conn.peer);
  if (!g || !m) return;
  if (m.tipo === 'ciao' && m.ruolo === 'schermo') {
    g.schermo = true;
    aggiornaSchermi();
    return;
  }
  if (m.tipo === 'scelta') { // risposta a scelta multipla (modalità senza game master)
    if (g.nome && g.nome === B.primo && B.stato === 'preso') avvisa('scelta', { nome: g.nome, i: m.i });
    return;
  }
  if (m.tipo === 'ciao') {
    g.nome = String(m.nome || 'Giocatore').slice(0, 16);
    B.punti[g.nome] ??= 0;
    salvaPunti();
    avvisa('giocatori');
    trasmetti();
    return;
  }
  if (m.tipo !== 'buzz' || !g.nome || B.stato === 'attesa' || B.esclusi.has(g.nome)) return;
  if (B.coda.some((c) => c.nome === g.nome)) return;
  B.coda.push({ nome: g.nome, ms: Date.now() - B.armatoAlle });
  if (giroCorrente()) giroCorrente().coda = B.coda.slice();
  salvaRegistro();
  if (B.stato === 'armato') {
    B.stato = 'preso';
    B.primo = g.nome;
    trasmetti();
    avvisa('preso');
  } else {
    trasmetti();
    avvisa('coda');
  }
}

/** Nuovo giro: si azzera la coda. Con nuovaCarta si apre una nuova riga nel registro. */
export function arma({ nuovaCarta = false, carta = null } = {}) {
  if (nuovaCarta) {
    B.esclusi.clear();
    B.coda = [];
    B.registro.unshift({ carta, ora: Date.now(), coda: [], esiti: [] });
    salvaRegistro();
    registraUscita(carta);
  }
  B.stato = 'armato';
  B.primo = null;
  B.armatoAlle = Date.now();
  trasmetti();
  avvisa('armato');
}

export function disarma() {
  B.stato = 'attesa';
  B.primo = null;
  trasmetti();
  avvisa('attesa');
}

function esito(ok) {
  const giro = giroCorrente();
  giro?.esiti.push({ nome: B.primo, ok });
  salvaRegistro();
  registraEsito(giro?.carta, ok, B.coda.find((c) => c.nome === B.primo)?.ms);
}

/** Risposta giusta: punto e buzzer fermo fino alla prossima carta. */
export function giusto() {
  if (B.stato !== 'preso') return;
  B.punti[B.primo] = (B.punti[B.primo] || 0) + 1;
  salvaPunti();
  esito(true);
  disarma();
}

/** Risposta sbagliata: chi ha risposto esce; risponde il prossimo in coda, se c'è, altrimenti si riapre. */
export function sbagliato() {
  if (B.stato !== 'preso') return;
  esito(false);
  B.esclusi.add(B.primo);
  B.coda = B.coda.filter((c) => !B.esclusi.has(c.nome));
  if (B.coda.length) {
    B.primo = B.coda[0].nome;
    trasmetti();
    avvisa('preso');
  } else {
    B.stato = 'armato';
    B.primo = null;
    trasmetti();
    avvisa('armato');
  }
}

export function azzeraPunti() {
  B.punti = Object.fromEntries(Object.keys(B.punti).map((n) => [n, 0]));
  salvaPunti();
  trasmetti();
  avvisa('giocatori');
}

export function cambiaPunti(nome, delta) {
  B.punti[nome] = (B.punti[nome] || 0) + delta;
  salvaPunti();
  trasmetti();
}

export function rimuoviGiocatore(nome) { delete B.punti[nome]; salvaPunti(); }

export function svuotaRegistro() { B.registro = []; salvaRegistro(); }

export const urlGiocatore = () => new URL(`buzz.html#${B.codice}`, location.href).href;
