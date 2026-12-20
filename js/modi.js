// Modalità del lettore carte, scelte scansionando le carte modalità (QR "#m/NOME").
// I nomi nei QR sono stampati: non cambiarli mai (come i codici delle carte).
// tipo: forza la consegna (null = segue la carta) · buzzer: si arma a ogni carta · timer: secondi per rispondere.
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
};

/** Estrae il nome della modalità da un QR di una carta modalità ("…#m/ANNO"). */
export function modoDaTesto(t) {
  const m = String(t).trim().toUpperCase().match(/#M\/([A-Z]+)$/);
  return m && MODI[m[1]] ? m[1] : null;
}
