export const $ = (s, r = document) => r.querySelector(s);

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mescola(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Alfabeto dei codici carta: niente 0/O, 1/I/L per non confondersi leggendo
export const ALFA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Estrae il codice carta da un URL ("…#c/7KQ2M") o da un codice scritto a mano. */
export function idDaTesto(t) {
  const m = String(t).trim().toUpperCase().match(/(?:#C\/|^)([2-9ABCDEFGHJKMNPQRSTUVWXYZ]{5})$/);
  return m ? m[1] : null;
}

export function nuovoId(esistenti) {
  let id;
  do id = Array.from({ length: 5 }, () => ALFA[Math.floor(Math.random() * ALFA.length)]).join('');
  while (esistenti.has(id));
  return id;
}

let toastEl;
export function toast(msg, ms = 2600) {
  toastEl ??= document.getElementById('toast');
  const d = document.createElement('div');
  d.textContent = msg;
  toastEl.append(d);
  setTimeout(() => d.remove(), ms);
}

export function coriandoli(n = 120) {
  const colori = ['#ff3d8b', '#22e4ff', '#ffd23f', '#3dff9a', '#a66bff', '#ff8a3d'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'coriandolo';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colori[i % colori.length];
    c.style.animationDuration = 2 + Math.random() * 2.5 + 's';
    c.style.animationDelay = Math.random() * .8 + 's';
    document.body.append(c);
    setTimeout(() => c.remove(), 5500);
  }
}

/** QR in SVG scalabile (richiede vendor/qrcode.js caricato come script classico). */
export function qrSvg(testo) {
  const qr = window.qrcode(0, 'M');
  qr.addData(testo);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}
