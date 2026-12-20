// Carte da stampare: musicali (QR) ed extra (quiz, parole, mimo, imprevisti), con grafica personalizzabile.
// La soluzione delle carte musicali NON è stampata: si vede solo nell'app.
import { esc, qrSvg } from '../util.js';
import { MODI, modoEsp, chiaveEsp } from '../modi.js';

const PER_FOGLIO = 9;

export const TEMI = {
  neon: { nome: 'Neon', font: 'Bungee', sfondo1: '#3b1d6e', sfondo2: '#120a24', angolo: 160, motivo: 'dischi', testo: '#ffffff', titoloGradiente: true, titoloColore: '#ffd23f', accentoIndovina: '#ff3d8b', accentoContinua: '#ff8a3d', accentoExtra: '#22e4ff', qrColore: '#120a24', qrFondo: '#ffffff' },
  vinile: { nome: 'Vinile', font: 'Righteous', sfondo1: '#2a2a2a', sfondo2: '#050505', angolo: 180, motivo: 'solchi', testo: '#f5f0e6', titoloGradiente: false, titoloColore: '#ffd23f', accentoIndovina: '#e63946', accentoContinua: '#f4a261', accentoExtra: '#2ec4b6', qrColore: '#111111', qrFondo: '#f5f0e6' },
  pop: { nome: 'Pop', font: 'Bungee', sfondo1: '#ffd23f', sfondo2: '#ff8a3d', angolo: 135, motivo: 'puntini', testo: '#120a24', titoloGradiente: false, titoloColore: '#120a24', accentoIndovina: '#ff3d8b', accentoContinua: '#6a00f4', accentoExtra: '#0077b6', qrColore: '#120a24', qrFondo: '#ffffff' },
  anni80: { nome: 'Anni \'80', font: 'Monoton', sfondo1: '#ff3d8b', sfondo2: '#1b0b3a', angolo: 180, motivo: 'griglia', testo: '#ffffff', titoloGradiente: true, titoloColore: '#22e4ff', accentoIndovina: '#22e4ff', accentoContinua: '#ffd23f', accentoExtra: '#3dff9a', qrColore: '#1b0b3a', qrFondo: '#ffffff' },
  festival: { nome: 'Festival', font: 'Pacifico', sfondo1: '#0b3d2e', sfondo2: '#04170f', angolo: 160, motivo: 'stelle', testo: '#fff7e0', titoloGradiente: false, titoloColore: '#f6c453', accentoIndovina: '#c1121f', accentoContinua: '#b5838d', accentoExtra: '#e9d8a6', qrColore: '#04170f', qrFondo: '#fff7e0' },
  minimal: { nome: 'Risparmia inchiostro', bordo: false, font: 'Bebas Neue', sfondo1: '#ffffff', sfondo2: '#ffffff', angolo: 180, motivo: 'nessuno', testo: '#111111', titoloGradiente: false, titoloColore: '#111111', accentoIndovina: '#111111', accentoContinua: '#111111', accentoExtra: '#111111', qrColore: '#000000', qrFondo: '#ffffff' },
};

export const GRAFICA_BASE = {
  tema: 'neon', titolo: 'TORMENTONE', sottotitolo: 'inquadra e ascolta', immagine: '', opacitaImmagine: 0.35,
  mostraStelle: true, mostraCodice: true, bordo: true, ...TEMI.neon,
};

export const FONT = ['Bungee', 'Righteous', 'Monoton', 'Pacifico', 'Bebas Neue', 'Press Start 2P', 'Outfit'];

/** Grafica in uso: quella salvata nel browser, altrimenti dati/grafica.json, altrimenti la base. */
export async function caricaGrafica() {
  try {
    const locale = JSON.parse(localStorage.getItem('tormentone.grafica'));
    if (locale) return { ...GRAFICA_BASE, ...locale };
  } catch { /* niente di salvato */ }
  try {
    const r = await fetch('dati/grafica.json', { cache: 'no-cache' });
    if (r.ok) return { ...GRAFICA_BASE, ...(await r.json()) };
  } catch { /* file assente */ }
  return { ...GRAFICA_BASE };
}

export const urlCarta = (base, id) => `${base}#c/${id}`;

/** Variabili CSS del foglio a partire dalla grafica. */
function stileFoglio(g) {
  return [
    `--sf1:${g.sfondo1}`, `--sf2:${g.sfondo2}`, `--ang:${g.angolo}deg`, `--testo:${g.testo}`,
    `--tit-col:${g.titoloColore}`, `--acc-ind:${g.accentoIndovina}`, `--acc-con:${g.accentoContinua}`, `--acc-ext:${g.accentoExtra}`,
    `--qr-col:${g.qrColore}`, `--qr-fondo:${g.qrFondo}`, `--font-tit:'${g.font}'`,
    g.immagine ? `--img:url(${g.immagine})` : '', `--img-op:${g.opacitaImmagine}`,
  ].filter(Boolean).join(';');
}

const classiFoglio = (g) => `foglio m-${g.motivo} ${g.titoloGradiente ? 'tit-grad' : ''} ${g.bordo ? 'con-bordo' : ''} ${g.immagine ? 'con-img' : ''}`;
const marchio = (g) => `<div class="marchio">${esc(g.titolo)}</div>`;
const STELLE = { 1: '★', 2: '★★', 3: '★★★' };

/** Retro di una carta: il nome del gioco e la modalità (mai la soluzione). */
const retro = (g, etichetta, classe = '') => `<div class="carta retro ${classe}">
  <div class="disco-retro"></div>${marchio(g)}<div class="modo">${etichetta}</div></div>`;

/** Retro di un mazzo espansione: icona e nome dell'espansione, colore suo (si riconosce e si separa). */
const retroEsp = (g, e, etichetta) => `<div class="carta retro esp" style="--esp:${esc(e.colore || '#7b3fe4')}">
  <div class="esp-icona">${esc(e.icona || '🎶')}</div>${marchio(g)}<div class="modo">${esc(e.nome)}</div><div class="esp-tipo">${etichetta}</div></div>`;

// ---------- carte musicali ----------
export function cartaMusica(b, base, g, esp = null) {
  const continua = b.tipo === 'continua';
  const etichetta = continua ? '🎤 CONTINUA IL TESTO' : '🎵 INDOVINA LA CANZONE';
  const f = `<div class="carta fronte mz-musica ${continua ? 'continua' : ''}">
    <div class="modo">${etichetta}</div>
    <div class="qr">${qrSvg(urlCarta(base, b.id))}</div>
    <div class="piede-carta">
      ${g.mostraCodice ? `<div class="cod">${b.id}</div>` : ''}
      <div class="hint">${esc(g.sottotitolo)}${g.mostraStelle ? ` · <span class="stelle">${STELLE[b.difficolta] || '★★'}</span>` : ''}</div>
    </div>
  </div>`;
  return { f, r: esp ? retroEsp(g, esp, etichetta) : retro(g, etichetta, `mz-musica ${continua ? 'continua' : ''}`) };
}

// ---------- carte extra ----------
const extra = (g, etichetta, corpo, piede = '', mazzo = '') => ({
  f: `<div class="carta fronte extra ${mazzo}"><div class="modo">${etichetta}</div><div class="corpo">${corpo}</div>${piede}</div>`,
  r: retro(g, etichetta, `extra ${mazzo}`),
});

export const cartaQuiz = (q, g) => extra(g, '⚡ BOTTA E RISPOSTA',
  `<div class="domanda">${esc(q.d)}</div>`, `<div class="risposta">Risposta: <b>${esc(q.r)}</b></div>`, 'mz-quiz');

export const cartaParola = (p, g) => extra(g, '🎤 PAROLA AL MICROFONO',
  `<div class="parola">${esc(p)}</div><div class="spiega">Canta un pezzo di canzone che la contiene!</div>`, '', 'mz-parole');

export const cartaMimo = (tre, g) => extra(g, '🎭 MIMA O CANTICCHIA',
  `<ol class="mimo">${tre.map((b) => `<li><b>${esc(b.titolo)}</b><span>${esc(b.artista)}</span></li>`).join('')}</ol>`,
  '<div class="spiega">Scegline una. Niente parole del titolo!</div>', 'mz-mimo');

export const cartaImprevisto = (i, g) => extra(g, '🎲 IMPREVISTO',
  `<div class="imp-titolo">${esc(i.titolo)}</div><div class="spiega">${esc(i.testo)}</div>`, '', 'mz-imp');

/** Carte Malus: dati/malus.json, ogni voce stampata "copie" volte. */
export const carteMalus = (lista, g) => lista.flatMap((m) => Array.from({ length: m.copie || 1 }, () => ({ r: retro(g, '⚠️ MALUS', 'extra malus mz-malus'), f:
  `<div class="carta fronte extra malus mz-malus"><div class="modo">⚠️ MALUS</div>
    <div class="corpo"><div class="imp-titolo">${esc(m.titolo)}</div><div class="spiega">${esc(m.chiede)}</div>
      <div class="esiti"><div>✔ Tutto giusto<b>${esc(m.giusto)}</b></div><div>✘ Sbagli anche una cosa<b>${esc(m.sbagliato)}</b></div></div></div>
    <div class="hint">Tienila davanti a te finché non rispondi</div></div>` })));

/** Carte modalità: sfondo bianco, un colore per carta, QR "#m/NOME" letto dal lettore. */
const COLORI_MODO = ['var(--acc-ind)', 'var(--acc-con)', 'var(--acc-ext)'];
const fronteModo = (k, m, acc, base, g) => `<div class="carta fronte modo-carta" style="--acc:${acc}"><div class="modo">🧭 MODALITÀ</div>
    <div class="mc-nome">${m.icona} ${esc(m.nome)}</div>
    <div class="qr">${qrSvg(`${base}#m/${k}`)}</div>
    <div class="mc-chiede">${esc(m.chiede)}</div>
    <div class="mc-punti">${esc(m.punti)}</div>
    ${g.mostraCodice ? `<div class="cod">M/${k}</div>` : ''}</div>`;
export const carteModi = (base, g) => Object.entries(MODI).map(([k, m], i) => ({ r: retro(g, '🧭 MODALITÀ', 'extra'), f: fronteModo(k, m, COLORI_MODO[i % 3], base, g) }));

/** Carta modalità di un mazzo espansione (QR "#m/ESP-<ID>"): si stampa in testa al mazzo, con il suo retro. */
export function cartaModoEsp(e, base, g) {
  const m = { ...modoEsp(e), chiede: modoEsp(e).chiede ?? `Solo carte ${e.icona || ''} ${e.nome}: segue la carta, 🎵 indovina o 🎤 continua` };
  return { r: retroEsp(g, e, '🧭 MODALITÀ'), f: fronteModo(chiaveEsp(e), m, esc(e.colore || '#7b3fe4'), base, g) };
}

/**
 * Impagina le carte in fogli A4 da 9. Ogni carta è { f: fronte, r: retro } (o solo HTML del fronte).
 * Dopo ogni foglio di fronti viene il foglio dei retri, specchiato riga per riga:
 * stampando fronte-retro sul lato lungo ogni retro finisce dietro la sua carta.
 */
export function fogli(carte, g, { conRetro = true, nota = '' } = {}) {
  const vuota = '<div class="carta vuota"></div>';
  const apri = (extraClasse = '') => `<div class="${classiFoglio(g)} ${extraClasse}" style="${stileFoglio(g)}">${nota ? `<div class="nota-foglio">🖨️ ${esc(nota)}</div>` : ''}`;
  let h = '';
  for (let i = 0; i < carte.length; i += PER_FOGLIO) {
    const celle = Array.from({ length: PER_FOGLIO }, (_, k) => carte[i + k]);
    h += `${apri()}${celle.map((c) => (c ? c.f ?? c : vuota)).join('')}</div>`;
    if (conRetro && celle.some((c) => c?.r)) {
      const specchiate = [0, 1, 2].flatMap((riga) => [2, 1, 0].map((col) => celle[riga * 3 + col]));
      h += `${apri('retri')}${specchiate.map((c) => c?.r ?? vuota).join('')}</div>`;
    }
  }
  return h;
}

/** Fogli di carte musicali. */
export function htmlFogli(lista, { base, grafica = GRAFICA_BASE, eco = false }) {
  const g = eco ? { ...grafica, ...TEMI.minimal } : grafica;
  return fogli(lista.map((b) => cartaMusica(b, base, g)), g);
}

/** Gruppi di tre canzoni note per le carte mimo. */
export function terneMimo(brani, quante = 45) {
  const note = brani.filter((b) => (b.difficolta || 2) <= 2).sort((a, b) => a.id.localeCompare(b.id));
  const out = [];
  for (let i = 0; i + 2 < note.length && out.length < quante; i += 3) out.push(note.slice(i, i + 3));
  return out;
}

// ---------- tabellone segnapunti: percorso 0–50 con caselle Malus (le pedine le fa Nicolas in 3D) ----------
const COLORI_PEDINE = ['#e6006e', '#d98a00', '#0098c7', '#13a35a', '#7b3fe4', '#e85d00'];
const logoColori = () => '<div class="logo-stampa">T<span class="o"></span>RMENT<span class="o"></span>NE</div>';

const MALUS_SU = [7, 13, 18, 24, 29, 34, 38, 43, 47]; // caselle Malus del percorso
const IMPREVISTI_SU = [4, 9, 15, 21, 27, 32, 41, 45]; // caselle Imprevisto: si pesca una carta Imprevisto

/** Foglio A4 del percorso dei punti (serpentina 0–50) per pedine proprie. Poco inchiostro: fondo bianco, colori solo sui bordi. */
export function fogliPunteggio(base, espansioni = []) {
  // QR delle modalità in 2 righe; quelle dei mazzi espansione solo se stanno in 8 colonne (le caselle non si stringono)
  const tutti = [...Object.entries(MODI), ...espansioni.map((e) => [chiaveEsp(e), modoEsp(e)])];
  const modi = tutti.length <= 16 ? tutti : Object.entries(MODI);
  const COL = 6;
  const MAX = 50;
  const caselle = Array.from({ length: MAX + 1 }, (_, n) => {
    const r = Math.floor(n / COL);
    const c = n % COL;
    const col = r % 2 === 0 ? c + 1 : COL - c; // serpentina
    const malus = MALUS_SU.includes(n);
    const imprevisto = IMPREVISTI_SU.includes(n);
    const cls = n === 0 ? 'via' : n === MAX ? 'arrivo' : malus ? 'malus' : imprevisto ? 'imprevisto' : n % 10 === 0 ? 'dieci' : '';
    const testo = n === 0 ? 'VIA' : n === MAX ? '🏆 50' : malus ? `${n}<small>⚠️ MALUS</small>` : imprevisto ? `${n}<small>🎲 IMPREVISTO</small>` : n;
    return `<div class="pt-cas ${cls}" style="grid-row:${r + 1};grid-column:${col};--c:${COLORI_PEDINE[n % 6]}">${testo}</div>`;
  }).join('');
  return `<div class="foglio punteggio">
    <div class="pt-testa">${logoColori()}<div class="pt-sotto">Segnapunti · ogni punto la pedina avanza di una casella ·
      su <b>⚠️ MALUS</b> si pesca una carta Malus e si gioca alla prossima carta musicale ·
      su <b>🎲 IMPREVISTO</b> si pesca un imprevisto e si applica subito</div></div>
    <div class="pt-griglia">${caselle}</div>
    <div class="pt-modi-tit">🧭 Modalità: il game master inquadra un QR con il lettore per cambiare modo di giocare</div>
    <div class="pt-modi" style="grid-template-columns:repeat(${Math.max(6, Math.ceil(modi.length / 2))}, 1fr)">${modi.map(([k, m]) => `<div class="pt-modo">
      <div class="qr">${qrSvg(`${base}#m/${k}`)}</div><div class="pt-modo-nome">${m.icona} ${esc(m.nome)}</div></div>`).join('')}</div></div>`;
}

// ---------- tabellone Trivia "Il Vinile": anello di 36 caselle, 4 raggi verso il Palco, su 2 A4 da affiancare ----------
const TV_CAT = { // le 4 categorie dei gettoni, nell'ordine dei Dischi d'oro
  ind: { icona: '🎵', nome: 'Indovina la canzone', r: ['INDOVINA', 'LA CANZONE'], c: '#120a24' }, // carte musicali bianche: bordo nero
  con: { icona: '🎤', nome: 'Continua il testo', r: ['CONTINUA', 'IL TESTO'], c: '#120a24', tratteggio: true },
  bot: { icona: '⚡', nome: 'Botta e risposta', r: ['BOTTA E', 'RISPOSTA'], c: '#2f9e44' },  // carte verdi
  mim: { icona: '🎭', nome: 'Mima o canticchia', r: ['MIMA O', 'CANTICCHIA'], c: '#1c7ed6' }, // carte azzurre
};
const TV_SPEC = {
  sfida: { icona: '⚔️', nome: 'Sfida per tutti', r: ['SFIDA', 'PER TUTTI'], c: '#7b3fe4' },
  malus: { icona: '⚠️', nome: 'Malus', r: ['MALUS'], c: '#d9480f', fondo: 'url(#tv-righe)' },     // carte arancione scuro
  imp: { icona: '🎲', nome: 'Imprevisto', r: ['IMPREVISTO'], c: '#ff922b', t: '#120a24', fondo: 'url(#tv-punti)' }, // arancione chiaro
};

/** Tabellone Trivia: disco su 400 × 297 mm diviso su 2 A4 (ogni foglio mostra la sua parte con il viewBox) (il foglio 2 si taglia sulla linea e si sovrappone al foglio 1). Fondo bianco, colori sui bordi. */
export function fogliTrivia(base) {
  const CX = 200, CY = 148.5, RE = 140, RI = 116, RP = 30, CAT = Object.keys(TV_CAT);
  const p = (r, a) => `${(CX + r * Math.sin(a * Math.PI / 180)).toFixed(2)} ${(CY - r * Math.cos(a * Math.PI / 180)).toFixed(2)}`;
  const settore = (r1, r2, a1, a2) => `M${p(r2, a1)}A${r2} ${r2} 0 0 1 ${p(r2, a2)}L${p(r1, a2)}A${r1} ${r1} 0 0 0 ${p(r1, a1)}Z`;
  const tipo = (t) => TV_CAT[t] || TV_SPEC[t];
  const stile = (t, disco) => { const d = tipo(t); return `fill="${d.fondo || (disco ? d.c + '24' : '#fff')}" stroke="${d.c}" stroke-width="${disco ? 1.8 : 1.1}" stroke-linejoin="round"${d.tratteggio ? ' stroke-dasharray="2.2 1.4"' : ''}`; };
  // scritte girate per leggerle da fuori: chi siede su quel lato le vede dritte
  const scritta = (t, a, r, disco) => { const d = tipo(t); return `<g transform="rotate(${a} ${CX} ${CY}) translate(${CX} ${CY - r}) rotate(180)" fill="${d.t || d.c}">
    ${disco ? '<text y="-8" font-size="2.2" font-weight="800">💿 DISCO D\'ORO</text>' : ''}
    <text y="${disco ? -2.4 : -3}" font-size="${disco ? 7 : 7.5}">${d.icona}</text>
    ${d.r.map((s, i) => `<text y="${(disco ? 4 : 3.6) + i * 2.6}" font-size="2.2" font-weight="800">${s}</text>`).join('')}</g>`; };

  // anello: casella 0 a destra della cima, un Disco d'oro ogni 9 (caselle 4, 13, 22, 31); tra due Dischi: le 4 categorie, 2 sfide, Malus e Imprevisto
  const anello = (i) => { const j = (i + 32) % 36, k = Math.floor(j / 9), q = j % 9, c = (n) => CAT[(k + n) % 4];
    if (!q) return [c(0), true];
    const [x, y] = k % 2 ? ['imp', 'malus'] : ['malus', 'imp'];
    return [[c(1), 'sfida', c(2), x, c(3), 'sfida', c(0), y][q - 1], false]; };
  let caselle = '';
  for (let i = 0; i < 36; i++) {
    const [t, disco] = anello(i);
    caselle += `<path d="${settore(RI + .6, RE - .6, i * 10 + .3, i * 10 + 9.7)}" ${stile(t, disco)}/>${scritta(t, i * 10 + 5, (RI + RE) / 2, disco)}`;
  }
  // raggi: dai Dischi d'oro (in diagonale, così la piega tra i fogli non taglia nessuna casella) al Palco, 4 caselle
  const L = (RI - RP) / 4;
  for (let k = 0; k < 4; k++) {
    const a = 45 + 90 * k, c = (n) => CAT[(k + n) % 4];
    [c(1), c(2), 'sfida', c(3)].forEach((t, j) => {
      const ro = RI - j * L;
      caselle += `<rect x="${CX - 10.4}" y="${(CY - ro + .6).toFixed(2)}" width="20.8" height="${(L - 1.2).toFixed(2)}" rx="1.5" transform="rotate(${a} ${CX} ${CY})" ${stile(t)}/>${scritta(t, a, ro - L / 2)}`;
    });
  }
  const solchi = Array.from({ length: 27 }, (_, n) => `<circle cx="${CX}" cy="${CY}" r="${33 + n * 3}" fill="none" stroke="#e6e6e6" stroke-width=".25"/>`).join('');
  const svg = (x0) => `<svg viewBox="${x0} 0 210 297" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="tv-righe" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#fff"/><rect width="2" height="4" fill="#fff0e6"/></pattern>
      <pattern id="tv-punti" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#fff"/><circle cx="1.5" cy="1.5" r=".7" fill="#ffe8cc"/></pattern></defs>
    <circle cx="${CX}" cy="${CY}" r="${RE + 1.5}" fill="#fff" stroke="#120a24" stroke-width=".5"/>${solchi}${caselle}
    <circle cx="${CX}" cy="${CY}" r="${RP}" fill="#fff" stroke="#120a24" stroke-width="1.3"/>
    <circle cx="${CX}" cy="${CY}" r="${RP - 2.2}" fill="none" stroke="#ff3d8b" stroke-width=".5"/>
    <text x="${CX}" y="${CY - 12}" font-size="8">🏆</text>
    <text x="${CX}" y="${CY - 1}" font-size="7" style="font-family:Bungee" fill="#120a24">PALCO</text>
    <text x="${CX}" y="${CY + 6.5}" font-size="2.6" font-weight="800" fill="#120a24">PARTENZA · FINALE</text>
    ${[8, 289].map((y) => `<path d="M${CX - 3} ${y}h6M${CX} ${y - 3}v6" stroke="#120a24" stroke-width=".3"/>`).join('')}</svg>`;

  const voce = (t, spiega, disco) => { const d = tipo(t); return `<div class="tv-voce"><span class="tv-cas" style="--c:${disco ? '#d4a017' : d.c};${disco ? 'background:#d4a01724;border-width:.6mm' : ''}${d.tratteggio ? 'border-style:dashed' : ''}">${disco ? '💿' : d.icona}</span><div><b>${disco ? 'Disco d\'oro' : d.nome}</b>${spiega}</div></div>`; };
  const sinistra = `
    <div class="tv-blocco" style="left:8mm;top:8mm;width:98mm">${logoColori()}<div class="tv-tit">💿 TRIVIA · Il Vinile</div></div>
    <div class="tv-blocco tv-legenda" style="left:8mm;top:46mm;width:49mm">
      <div class="tv-h">Le caselle</div>
      <div class="tv-nota">Solo la tua squadra · giusto = tiri ancora (max 3 tiri)</div>
      ${voce('ind', 'Pila 🎵: titolo e artista')}${voce('con', 'Pila 🎤: canta come prosegue')}
      ${voce('bot', 'Un avversario legge una domanda: 10"')}${voce('mim', '45": la tua squadra indovina')}
      ${voce('ind', 'Come la sua categoria: giusto = gettone', true)}
      <div class="tv-nota">Per tutti</div>
      ${voce('sfida', 'Carta musicale col buzzer: chi indovina avanza di 2')}
      ${voce('malus', 'Peschi un Malus: vale alla tua prossima carta musicale')}${voce('imp', 'Peschi un imprevisto e lo applichi')}
    </div>
    <div class="tv-blocco tv-testo" style="left:8mm;top:256mm;width:96mm"><b>Turno:</b> tira il dado e muovi di quel numero nella direzione che vuoi; agli incroci scegli la strada. Si parte tutti dal 🏆 Palco.
      <span class="tv-nota">Foglio 1 di 2: taglia il foglio 2 sulla linea e appoggialo qui a destra facendo combaciare il disco.</span></div>`;
  const destra = `
    <div class="tv-blocco tv-testo" style="left:102mm;top:8mm;width:100mm"><b>Come si vince:</b> conquista i 4 gettoni sui 💿 Dischi d'oro, torna al 🏆 Palco e supera la finale:
      3 carte con le categorie scelte dagli avversari, ne bastano 2 giuste.</div>
    <div class="tv-blocco tv-lettore" style="left:108mm;top:256mm;width:94mm"><div class="qr">${qrSvg(`${base}#m/TRIVIA`)}</div>
      <div><b>Lettore carte</b> in modalità 💿 Trivia: inquadra prima di iniziare, tiene turno, tiri e gettoni. Pile separate: carte 🎵 e carte 🎤.</div></div>`;
  return `<div class="foglio trivia">${svg(0)}${sinistra}</div>
    <div class="foglio trivia">${svg(190)}${destra}<div class="tv-taglio"><span>✂ taglia qui · foglio 2 di 2</span></div></div>`;
}
