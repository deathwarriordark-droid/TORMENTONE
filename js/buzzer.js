// Buzzer lato banco: apre una "stanza" PeerJS, i telefoni dei giocatori si collegano
// (buzz.html#CODICE) e il primo che preme quando il buzzer è armato risponde.
// L'ordine è quello di arrivo al banco. Nessun account: si usa il server pubblico di PeerJS
// solo per far incontrare i telefoni, poi i dati viaggiano diretti.
import { ALFA } from './util.js';

const PREFISSO = 'tormentone-buzz-';
let peer = null;
let ascoltatore = () => {};
const conns = new Map(); // conn.peer -> { conn, nome }

export const B = {
  aperto: false,
  codice: localStorage.getItem('tormentone.stanza') || null,
  stato: 'attesa', // attesa | armato | preso
  primo: null, // nome di chi ha premuto
  esclusi: new Set(), // chi ha già sbagliato su questa carta
  punti: JSON.parse(localStorage.getItem('tormentone.punti-buzz') || '{}'),
  errore: '',
};

export const onBuzzer = (f) => { ascoltatore = f; };
const avvisa = (evento) => ascoltatore(evento);
const salvaPunti = () => localStorage.setItem('tormentone.punti-buzz', JSON.stringify(B.punti));

export const giocatori = () => [...new Set([...conns.values()].map((c) => c.nome).filter(Boolean))];

function invia(conn, msg) { try { conn.open && conn.send(msg); } catch { /* telefono uscito */ } }

function trasmetti() {
  for (const { conn, nome } of conns.values()) {
    invia(conn, { tipo: 'stato', stato: B.stato, primo: B.primo, tuo: B.primo === nome, escluso: B.esclusi.has(nome), punti: B.punti[nome] || 0 });
  }
}

export function apriStanza() {
  if (B.aperto) return;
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
  if (m.tipo === 'ciao') {
    g.nome = String(m.nome || 'Giocatore').slice(0, 16);
    B.punti[g.nome] ??= 0;
    salvaPunti();
    avvisa('giocatori');
    trasmetti();
  } else if (m.tipo === 'buzz' && B.stato === 'armato' && g.nome && !B.esclusi.has(g.nome)) {
    B.stato = 'preso';
    B.primo = g.nome;
    trasmetti();
    avvisa('preso');
  }
}

/** Pronti: il primo che preme risponde. */
export function arma({ nuovaCarta = false } = {}) {
  if (nuovaCarta) B.esclusi.clear();
  B.stato = 'armato';
  B.primo = null;
  trasmetti();
  avvisa('armato');
}

export function disarma() {
  B.stato = 'attesa';
  B.primo = null;
  B.esclusi.clear();
  trasmetti();
  avvisa('attesa');
}

/** Risposta giusta: punto e buzzer fermo fino alla prossima carta. */
export function giusto() {
  if (B.stato !== 'preso') return;
  B.punti[B.primo] = (B.punti[B.primo] || 0) + 1;
  salvaPunti();
  disarma();
}

/** Risposta sbagliata: chi ha risposto resta fuori, gli altri possono prenotarsi. */
export function sbagliato() {
  if (B.stato !== 'preso') return;
  B.esclusi.add(B.primo);
  arma();
}

export function azzeraPunti() {
  B.punti = Object.fromEntries(giocatori().map((n) => [n, 0]));
  salvaPunti();
  trasmetti();
  avvisa('giocatori');
}

export const urlGiocatore = () => new URL(`buzz.html#${B.codice}`, location.href).href;
