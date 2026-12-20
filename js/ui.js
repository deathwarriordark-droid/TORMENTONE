// Pezzi di interfaccia riusati dai round.
import { D } from './dati.js';
import { S } from './stato.js';
import { esc } from './util.js';

export const COLORI = ['#22e4ff', '#ff3d8b', '#ffd23f', '#3dff9a', '#a66bff', '#ff8a3d'];

export const sqVar = (i) => `--sq:${S.squadre[i].colore}`;

export function turnoDi(i, frase = 'Tocca a') {
  return `<div class="turno-di" style="${sqVar(i)}">${frase}<b>${esc(S.squadre[i].nome)}</b></div>`;
}

export function chipSquadre(attiva, { gettoni = false, carte = false, vite = false } = {}) {
  return `<div class="punteggi">${S.squadre.map((q, i) => `
    <div class="chip-sq ${i === attiva ? 'attiva' : ''}" style="${sqVar(i)}">
      <b>${esc(q.nome)}</b>
      ${vite ? '' : `<span class="num">${q.punti}</span> pt`}
      ${carte ? `${vite ? "" : " · "}🃏${q.linea.length}` : ''}
      ${gettoni ? `<div class="gettoni">${(vite ? '❤️' : '🪙').repeat(q.gettoni) || (vite ? '💀' : '–')}</div>` : ''}
    </div>`).join('')}</div>`;
}

/** Il disco che "nasconde" il brano: solo comandi, nessuna informazione. */
export function disco({ cambia = 'cambia' } = {}) {
  return `<div class="disco-box">
    <div class="vinile"></div>
    <div class="riga centro ctrl-audio">
      <button data-a="audioDaCapo" title="Da capo">↺</button>
      <button class="play" data-a="audioPlay" title="Play">▶</button>
      <button data-a="audioPausa" title="Pausa">⏸</button>
    </div>
    <p class="audio-msg"></p>
    <button class="btn-piccolo btn-giallo solo-errore" data-a="${cambia}">🔄 Cambia brano (gratis)</button>
  </div>`;
}

let ultimaGirata = null;
/** Carta soluzione: anima la girata solo la prima volta che compare. */
export function cartaSol(id, extra = '') {
  const b = D.perId.get(id);
  const flip = ultimaGirata !== id;
  ultimaGirata = id;
  return `<div class="carta-sol ${flip ? 'flip' : ''}">
    <div class="sol-etichetta">🎵 Titolo</div><div class="titolo">${esc(b.titolo)}</div>
    <div class="sol-etichetta">🎤 Cantante</div><div class="artista">${esc(b.artista)}</div>
    <div class="anno">📅 ${b.anno}</div>${extra}
  </div>`;
}

/**
 * Linea del tempo di una squadra.
 * opz.slots: mostra gli spazi cliccabili (azione data-a=opz.azione)
 * opz.scelto / opz.sfida: spazi evidenziati; opz.giusti: indici degli spazi corretti; opz.nuova: id carta appena aggiunta
 */
export function lineaHtml(i, opz = {}) {
  const linea = S.squadre[i].linea;
  const slot = (k) => {
    if (!opz.slots) return '';
    const cls = [k === opz.scelto ? 'scelto' : '', k === opz.sfida ? 'sfida' : '', opz.giusti?.includes(k) ? 'giusto' : ''].join(' ');
    return `<button class="slot ${cls}" data-a="${opz.azione || 'slot'}" data-i="${k}">${k === opz.scelto || k === opz.sfida ? '★' : '+'}</button>`;
  };
  let h = slot(0);
  linea.forEach((id, k) => {
    const b = D.perId.get(id);
    h += `<div class="c ${id === opz.nuova ? 'nuova' : ''}"><b>${b.anno}</b>${esc(b.artista)}</div>${slot(k + 1)}`;
  });
  return `<div style="${sqVar(i)}"><div class="linea-titolo">Linea di ${esc(S.squadre[i].nome)}</div><div class="linea">${h}</div></div>`;
}

export const barra = (html) => `<div class="barra">${html}</div>`;
