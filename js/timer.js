// Timer salvato nello stato: { durata, fine (timestamp) | null, resto (ms), attesaAudio, suonato }
import { S, salva } from './stato.js';
import { suoni } from './suoni.js';

export function avviaTimer(sec, { attesaAudio = false } = {}) {
  S.timer = { durata: sec, resto: sec * 1000, fine: attesaAudio ? null : Date.now() + sec * 1000, attesaAudio, conAudio: attesaAudio, suonato: false };
  salva();
}

export function fermaTimer() { S.timer = null; salva(); }

export function pausaTimer() {
  const t = S?.timer;
  if (t?.fine) { t.resto = Math.max(0, t.fine - Date.now()); t.fine = null; salva(); }
}

/** Parte (o riparte) quando l'audio suona davvero. */
export function riprendiTimer() {
  const t = S?.timer;
  if (t && !t.fine && t.resto > 0) { t.fine = Date.now() + t.resto; t.attesaAudio = false; salva(); }
}

export function rimanente() {
  const t = S?.timer;
  if (!t) return null;
  return t.fine ? Math.max(0, t.fine - Date.now()) : t.resto;
}

export const scaduto = () => rimanente() === 0;

export function htmlTimer() {
  if (!S?.timer) return '';
  return `<div class="timer" data-timer></div>`;
}

let ultimoSec = null;
let alloScadere = () => {};
export const onScaduto = (f) => { alloScadere = f; };
export function tick() {
  const el = document.querySelector('[data-timer]');
  const ms = rimanente();
  if (!el || ms === null) return;
  const sec = Math.ceil(ms / 1000);
  el.style.setProperty('--p', ms / (S.timer.durata * 1000));
  el.textContent = sec > 0 ? sec : 'TEMPO!';
  el.classList.toggle('urgente', sec > 0 && sec <= 5);
  el.classList.toggle('zero', sec === 0);
  if (S.timer.fine && sec !== ultimoSec && sec > 0 && sec <= 5) suoni.tick();
  if (sec === 0 && !S.timer.suonato) { S.timer.suonato = true; salva(); suoni.buzzer(); alloScadere(); }
  ultimoSec = sec;
}
