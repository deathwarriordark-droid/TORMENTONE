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

/** Giradischi: disco, puntina e alone seguono body[data-audio]; "acceso" = gira sempre (home). */
export const piatto = (cls = '') => `<div class="piatto ${cls}"><div class="alone"></div><div class="vinile"></div>
    <svg class="braccio" viewBox="0 0 60 170" aria-hidden="true"><circle cx="44" cy="14" r="13" fill="#4a3680" stroke="#b3a6d6" stroke-width="2"/><circle cx="44" cy="14" r="4" fill="#f6f1ff"/><path d="M44 14V118L29 148" stroke="#d9d0f0" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="144" width="17" height="22" rx="3" transform="rotate(27 27 153)"/></svg></div>`;
export const equalizer = (n) => `<div class="equalizer" aria-hidden="true">${'<i></i>'.repeat(n)}</div>`;

/** Colore fisso di un nome del segnapunti (non cambia quando cambia posto). */
export const coloreNome = (nomi, n) => COLORI[nomi.indexOf(n) % COLORI.length];

/** Il disco che "nasconde" il brano: solo comandi, nessuna informazione. */
export function disco({ cambia = 'cambia' } = {}) {
  return `<div class="disco-box">
    ${piatto()}
    ${equalizer(15)}
    <div class="riga centro ctrl-audio">
      <button data-a="audioDaCapo" title="Da capo">↺</button>
      <button class="play" data-a="audioPlay" title="Play">▶</button>
      <button data-a="audioPausa" title="Pausa">⏸</button>
    </div>
    <p class="audio-msg"></p>
    <button class="btn-piccolo btn-giallo solo-errore" data-a="${cambia}">🔄 Cambia brano (gratis)</button>
  </div>`;
}

const GIRO = 900; // ms, come gira-carta in effetti.css
let girata = { id: null, t: 0 };
/** Carta soluzione: anima la girata solo la prima volta che compare. */
export function cartaSol(id, extra = '') {
  const b = D.perId.get(id);
  if (girata.id !== id || !document.querySelector('.carta-sol')) girata = { id, t: Date.now() };
  const fatto = Date.now() - girata.t; // un ridisegno a metà giro continua, non ricomincia
  return `<div class="carta-sol ${fatto < GIRO ? 'flip' : ''}" data-giro="${girata.t}" style="animation-delay:-${fatto}ms">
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
