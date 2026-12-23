// Modalità del lettore carte, scelte scansionando le carte modalità (QR "#m/NOME").
// I nomi nei QR sono stampati: non cambiarli mai (come i codici delle carte).
// tipo: forza la consegna (null = segue la carta) · buzzer: si arma a ogni carta · timer: secondi per rispondere.
import { esc } from './util.js';
import { inEspansione } from './espansioni.js';

export const MODI = {
  CLASSICA: { icona: '🃏', nome: 'Classica', tipo: null, buzzer: true, timer: null,
    chiede: 'Segue la carta: 🎵 indovina o 🎤 continua',
    punti: 'Titolo + artista 2 pt (1 se solo uno) · Continua: 2 pt, +1 con titolo e artista' },
  INDOVINA: { icona: '🎵', nome: 'Indovina', tipo: 'indovina', buzzer: true, timer: null,
    chiede: 'Indovina titolo e artista',
    punti: 'Titolo + artista 2 pt · solo uno dei due 1 pt' },
  CONTINUA: { icona: '🎤', nome: 'Continua il testo', tipo: 'continua', buzzer: true, timer: null,
    chiede: 'Quando la musica si ferma, canta come prosegue',
    punti: '4-5 parole giuste 2 pt · +1 con titolo e artista' },
  ANNO: { icona: '📅', nome: 'Indovina l\'anno', tipo: 'anno', buzzer: true, timer: null,
    chiede: 'In che anno è uscita?',
    punti: 'Anno esatto 3 pt · entro 2 anni 1 pt' },
  ARTISTA: { icona: '🎙️', nome: 'Solo artista', tipo: 'artista', buzzer: true, timer: null,
    chiede: 'Chi la canta? Basta l\'artista',
    punti: 'Artista giusto 1 pt' },
  LINEA: { icona: '⏳', nome: 'Linea del tempo', tipo: 'linea', buzzer: false, timer: null,
    chiede: 'Mettila nella tua fila: prima, dopo o in mezzo?',
    punti: 'Anno al posto giusto: tieni la carta · 10 carte vince' },
  SQUADRE: { icona: '🤝', nome: 'Sfida a squadre', tipo: 'indovina', buzzer: false, timer: 20,
    chiede: 'Ogni squadra scrive titolo e artista: 20 secondi',
    punti: '2 pt a ogni squadra che indovina tutto · 1 pt se solo uno' },
  MALUS: { icona: '⚠️', nome: 'Malus', tipo: 'malus', buzzer: true, timer: null,
    chiede: 'Titolo, artista e anno esatto',
    punti: 'Tutto giusto: 3 pt · sbagli anche una cosa: −2' },
  // lampo: secondi dall'inizio dello spezzone, uno per ogni "Ancora" · solo: vale solo per quel tipo di carta · muto: niente audio prima del Rivela
  LAMPO: { icona: '⚡', nome: 'Intro lampo', tipo: 'indovina', buzzer: true, timer: null, lampo: [2, 5, 10],
    chiede: 'Bastano 2 secondi? Poi 5, poi 10: indovina titolo e artista',
    punti: 'Con 2" 3 pt · con 5" 2 pt · con 10" 1 pt' },
  SCOMMESSA: { icona: '🎲', nome: 'Anno a scommessa', tipo: 'anno', buzzer: false, timer: 20,
    chiede: 'Tutti scrivono l\'anno su un foglietto: dopo il Rivela vince chi è più vicino',
    punti: 'Anno esatto 3 pt · entro 2 anni 2 pt · entro 5 anni 1 pt' },
  STAFFETTA: { icona: '🏃', nome: 'Staffetta', tipo: 'continua', buzzer: false, timer: null, solo: 'continua',
    chiede: 'Solo carte 🎤: la squadra continua il testo, una parola a testa a turno',
    punti: '1 pt per ogni parola giusta di fila: al primo errore ci si ferma' },
  MUTO: { icona: '🤫', nome: 'Muto (labiale)', tipo: 'muto', buzzer: true, timer: null, muto: true,
    chiede: 'Niente audio: il game master canta lo spezzone senza voce, indovinate dal labiale',
    punti: 'Titolo + artista 2 pt · solo uno 1 pt · poi Rivela e ascolto' },
  // trivia: il lettore tiene turno, tiri e gettoni del tabellone "Il Vinile" (kit.js); ⚔️ Sfida per tutti: il GM riapre il buzzer
  TRIVIA: { icona: '💿', nome: 'Trivia · Il Vinile', tipo: null, buzzer: false, timer: null, trivia: true,
    chiede: 'Segue la carta: 🎵 indovina o 🎤 continua · risponde solo la squadra di turno',
    punti: 'Giusto: tiri ancora (max 3 tiri) · sul 💿 Disco d\'oro vale il gettone' },
};

// Modalità senza carte: l'app pesca da sola un brano a caso fra gli anni da–a. Fuori da MODI: non ha una carta da stampare.
export const MODI_APP = {
  CANZONI: { icona: '🎧', nome: 'Solo canzoni 2010-2026', tipo: 'indovina', buzzer: true, timer: null, senzaCarte: true, da: 2010, a: 2026,
    chiede: 'Indovina titolo e artista',
    punti: 'Titolo + artista 2 pt · solo uno dei due 1 pt' },
};

// Modalità mazzo: una per ogni espansione (dati/espansioni.json), QR "#m/ESP-<ID>" (id in maiuscolo).
// Si gioca solo con le carte di quel mazzo; regole proprie facoltative: { consegna, punti, bonus }.
export const MODI_ESP = {};
export const chiaveEsp = (e) => `ESP-${String(e.id).toUpperCase()}`;

export function registraEspansioni(lista) {
  for (const k of Object.keys(MODI_ESP)) delete MODI_ESP[k];
  for (const e of lista) MODI_ESP[chiaveEsp(e)] = modoEsp(e);
}

export function modoEsp(e) {
  const r = e.regole || {};
  return { icona: e.icona || '🎶', nome: e.nome, colore: e.colore, esp: e, tipo: null, buzzer: true, timer: null,
    chiede: r.consegna || null, // null: segue la carta (indovina o continua)
    punti: [r.punti || MODI.CLASSICA.punti, r.bonus && `Bonus: ${r.bonus}`].filter(Boolean).join(' · ') };
}

/** Modalità dal nome (normale, senza carte o mazzo espansione). */
export const trovaModo = (k) => MODI[k] || MODI_APP[k] || MODI_ESP[k] || null;

/** Carta fuori dalla modalità: tipo sbagliato (Staffetta) o non del mazzo espansione, finché il GM non tocca "Suona lo stesso". */
const fuori = (m, b, s) => (m.solo && b.tipo !== m.solo) || (m.esp && !inEspansione(b, m.esp) && !s.ugualmente);

/**
 * Pezzi del lettore che cambiano con la modalità (le regole stanno qui, il lettore le disegna).
 * s: { rivelato, passo (Intro lampo), mostra (Muto: titolo visibile al game master) }
 */
export function pannelloModo(m, b, s) {
  if (m.solo && b.tipo !== m.solo) {
    return `<div class="pannello colonna centro"><p><b>Questa carta non vale in ${esc(m.nome)}</b></p>
      <p class="tenue">Si gioca solo con le carte 🎤 Continua il testo: pescane un'altra.</p></div>`;
  }
  if (fuori(m, b, s)) {
    return `<div class="pannello colonna centro"><p><b>Questa carta non è del mazzo ${esc(m.icona)} ${esc(m.nome)}</b></p>
      <p class="tenue">Pescane un'altra dal mazzo, oppure:</p>
      <div class="riga centro"><button class="btn-piccolo" data-a="suonaUgualmente">▶ Suona lo stesso</button></div></div>`;
  }
  if (m.lampo && !s.rivelato) {
    const sec = m.lampo[s.passo];
    const prossimo = m.lampo[s.passo + 1];
    return `<div class="riga centro"><span class="consegna">${sec}" · vale ${m.lampo.length - s.passo} pt</span>
      ${prossimo ? `<button class="btn-giallo" data-a="lampoAncora">⏩ Ancora: ${prossimo}"</button>` : ''}</div>`;
  }
  if (m.muto && !s.rivelato) {
    return s.mostra
      ? `<div class="pannello colonna centro"><p class="tenue small">Solo per chi mima</p>
          <div class="artista">${esc(b.artista)}</div><div class="titolo"><b>${esc(b.titolo)}</b></div>
          <button class="btn-piccolo" data-a="mutoMostra">🙈 Nascondi</button></div>`
      : `<div class="riga centro"><button class="btn-grande" data-a="mutoMostra">🤫 Mostra a chi mima</button></div>`;
  }
  return '';
}

/** Il lettore deve suonare lo spezzone di questa carta adesso? (Muto: solo dopo il Rivela; carte fuori modalità: mai) */
export const suonaInModo = (m, b, s) => !fuori(m, b, s) && !(m.muto && !s.rivelato);

/** Estrae il nome della modalità da un QR di una carta modalità ("…#m/ANNO"). */
export function modoDaTesto(t) {
  const m = String(t).trim().toUpperCase().match(/#M\/([A-Z0-9-]+)$/);
  return m && trovaModo(m[1]) ? m[1] : null;
}
