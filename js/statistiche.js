// Statistiche per carta, in localStorage. Contano solo le carte giocate col buzzer
// (è l'unico modo di sapere chi ha indovinato e in quanto tempo).
// I dati sono tenuti per telefono: importare più volte lo stesso file non raddoppia i numeri,
// e unendo i file di più telefoni si sommano.
// Forma: { mio: 'ABCD1234', per: { [telefono]: { [codice]: { u, g, s, ms } } } }
//   u = uscite · g = indovinate · s = risposte sbagliate · ms = somma dei tempi delle risposte giuste
const CHIAVE = 'tormentone.statistiche';

function leggi() {
  try { return JSON.parse(localStorage.getItem(CHIAVE)) || { mio: null, per: {} }; } catch { return { mio: null, per: {} }; }
}
const scrivi = (st) => localStorage.setItem(CHIAVE, JSON.stringify(st));

function miaCarta(codice) {
  const st = leggi();
  st.mio ??= 'T' + Math.random().toString(36).slice(2, 10).toUpperCase();
  const mie = (st.per[st.mio] ??= {});
  return { st, c: (mie[codice] ??= { u: 0, g: 0, s: 0, ms: 0 }) };
}

/** La carta è uscita (buzzer armato su questa carta). */
export function registraUscita(codice) {
  if (!codice) return;
  const { st, c } = miaCarta(codice);
  c.u += 1;
  scrivi(st);
}

/** Una risposta sulla carta: giusta (con il tempo di prenotazione) o sbagliata. */
export function registraEsito(codice, ok, ms = 0) {
  if (!codice) return;
  const { st, c } = miaCarta(codice);
  if (ok) { c.g += 1; c.ms += Math.max(0, Math.round(ms)); } else c.s += 1;
  scrivi(st);
}

/** Totali di tutti i telefoni: { [codice]: { u, g, s, ms } }. */
export function totali() {
  const tot = {};
  for (const carte of Object.values(leggi().per)) {
    for (const [k, c] of Object.entries(carte)) {
      const t = (tot[k] ??= { u: 0, g: 0, s: 0, ms: 0 });
      t.u += c.u; t.g += c.g; t.s += c.s; t.ms += c.ms;
    }
  }
  return tot;
}

/**
 * Difficoltà "reale" 1-3 dalle partite: quota di uscite indovinate, con le risposte sbagliate che pesano.
 * null se la carta è uscita meno di 3 volte (troppo poco per dirlo).
 */
export function difficoltaReale(c) {
  if (!c || c.u < 3) return null;
  const quota = (c.g - 0.25 * c.s) / c.u;
  return quota >= 0.65 ? 1 : quota >= 0.35 ? 2 : 3;
}

export const tempoMedio = (c) => (c?.g ? c.ms / c.g / 1000 : null);

/** File da esportare (tutti i telefoni conosciuti). */
export function esporta() {
  return JSON.stringify({ tipo: 'tormentone-statistiche', v: 1, per: leggi().per });
}

/** Unisce un file esportato: per ogni telefono tiene la versione con più uscite. Restituisce quanti telefoni ha aggiornato. */
export function importa(testo) {
  const f = JSON.parse(testo);
  if (f?.tipo !== 'tormentone-statistiche' || typeof f.per !== 'object') throw new Error('Non è un file di statistiche TORMENTONE');
  const st = leggi();
  const usciteDi = (carte) => Object.values(carte || {}).reduce((n, c) => n + (c.u || 0), 0);
  let n = 0;
  for (const [tel, carte] of Object.entries(f.per)) {
    if (usciteDi(carte) > usciteDi(st.per[tel])) { st.per[tel] = carte; n += 1; }
  }
  scrivi(st);
  return n;
}
