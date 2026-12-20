// Genera i fogli A4 delle carte: solo fronte con QR. La soluzione NON è stampata: si vede solo nell'app.
import { esc, qrSvg } from '../util.js';

const COLORE_DECENNIO = { 1950: '#ffd23f', 1960: '#ffd23f', 1970: '#ff8a3d', 1980: '#ff3d8b', 1990: '#a66bff', 2000: '#22e4ff', 2010: '#3dff9a', 2020: '#3dff9a' };
const PER_FOGLIO = 9;

export const urlCarta = (base, id) => `${base}#c/${id}`;

const fronte = (b, base) => `<div class="carta fronte ${b.tipo === 'continua' ? 'continua' : ''}">
  <div class="marchio">TORMENTONE</div>
  <div class="modo">${b.tipo === 'continua' ? '🎤 CONTINUA IL TESTO' : '🎵 INDOVINA LA CANZONE'}</div>
  <div class="qr">${qrSvg(urlCarta(base, b.id))}</div>
  <div><div class="cod">${b.id}</div><div class="hint">inquadra e ascolta</div></div>
</div>`;

const retro = (b) => `<div class="carta retro" style="--colore-retro:${COLORE_DECENNIO[Math.floor(b.anno / 10) * 10] || '#22e4ff'}">
  <div class="disco"></div>
  <div class="anno">${b.anno}</div>
  <div class="artista">${esc(b.artista)}</div>
  <div class="titolo">${esc(b.titolo)}</div>
  <div class="piede">TORMENTONE · ${b.id}</div>
</div>`;

const vuota = '<div class="carta vuota"></div>';

/** Il retro di ogni riga è specchiato, così stampando fronte-retro (lato lungo) ogni soluzione finisce dietro al suo QR. */
export function htmlFogli(lista, { base, eco = false, conRetro = false }) {
  let h = '';
  for (let i = 0; i < lista.length; i += PER_FOGLIO) {
    const gruppo = lista.slice(i, i + PER_FOGLIO);
    const celle = Array.from({ length: PER_FOGLIO }, (_, k) => gruppo[k]);
    h += `<div class="foglio ${eco ? 'eco' : ''}">${celle.map((b) => (b ? fronte(b, base) : vuota)).join('')}</div>`;
    if (conRetro) {
      const specchiate = [0, 1, 2].flatMap((r) => [2, 1, 0].map((c) => celle[r * 3 + c]));
      h += `<div class="foglio ${eco ? 'eco' : ''}">${specchiate.map((b) => (b ? retro(b) : vuota)).join('')}</div>`;
    }
  }
  return h;
}

export async function stampaCarte(lista, opz) {
  document.getElementById('stampa').innerHTML = htmlFogli(lista, opz);
  await document.fonts.ready;
  window.print();
}
