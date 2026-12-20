// Stato unico della partita: un solo oggetto serializzabile, salvato a ogni azione.
// Così una ricarica della pagina riprende dallo stesso punto (e in fase 2 lo stesso
// oggetto potrà essere condiviso tra più telefoni).
const CHIAVE = 'tormentone.v1';

export let S = leggi();

function leggi() {
  try { return JSON.parse(localStorage.getItem(CHIAVE)); } catch { return null; }
}

export function salva() {
  if (S) localStorage.setItem(CHIAVE, JSON.stringify(S));
  else localStorage.removeItem(CHIAVE);
}

export function imposta(nuovo) {
  S = nuovo;
  salva();
}
