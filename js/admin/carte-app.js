// Carte dell'app: davanti una copertina colorata (3 personaggi × 3 colori), dietro il QR che apre il gioco.
// Non seguono la grafica personalizzata delle altre carte. Misure SVG in decimi di millimetro (630 × 880).
import { qrSvg } from '../util.js';

const INK = '#160b2e';
// fondo, raggi, colore principale del personaggio, secondo colore, scritta (sfumata da t1 a t2)
const COLORI = [
  { bg: '#ff3d8b', ray: '#ff62a3', a: '#ffd23f', b: '#22e4ff', t1: '#fff6c9', t2: '#ffd23f' },
  { bg: '#ffc91f', ray: '#ffd95c', a: '#22c9f0', b: '#ff3d8b', t1: '#ffffff', t2: '#ffe3ef' },
  { bg: '#12bfe6', ray: '#45d3f1', a: '#ff3d8b', b: '#ffd23f', t1: '#fff6c9', t2: '#ffd23f' },
  { bg: '#7a3df0', ray: '#9160f5', a: '#3df59a', b: '#ffd23f', t1: '#ffffff', t2: '#7ff7bd' },
  { bg: '#ff7426', ray: '#ff8f4d', a: '#7a3df0', b: '#ffd23f', t1: '#ffffff', t2: '#ffe48a' },
  { bg: '#14c37e', ray: '#3fd598', a: '#ffd23f', b: '#ff3d8b', t1: '#ffffff', t2: '#fff0a8' },
  { bg: '#2a1158', ray: '#3b1c77', a: '#22e4ff', b: '#ff3d8b', t1: '#ffd23f', t2: '#ff5a9b' },
  { bg: '#f2334c', ray: '#f85b70', a: '#22e4ff', b: '#ffd23f', t1: '#ffffff', t2: '#ffe48a' },
  { bg: '#2f55ff', ray: '#5474ff', a: '#ff8a3d', b: '#3df59a', t1: '#fff6c9', t2: '#ffd23f' },
];

const n1 = (x) => Math.round(x * 10) / 10;

/** Raggi, retino a puntini e cornice: il fondo comune a fronte e retro. */
function fondo(c, cx, cy, id) {
  const spicchi = Array.from({ length: 14 }, (_, i) => {
    const p = (k) => `${n1(cx + 1100 * Math.cos(k))} ${n1(cy + 1100 * Math.sin(k))}`;
    const k = (i / 14) * 2 * Math.PI;
    return `M${cx} ${cy}L${p(k)}L${p(k + Math.PI / 14)}Z`;
  }).join('');
  let punti = '';
  for (let r = 0; r < 12; r++) {
    for (let x = 0; x < 24; x++) {
      const y = 846 - r * 22;
      punti += `<circle cx="${40 + x * 25 + (r % 2) * 12.5}" cy="${y}" r="${n1(9.5 - r * 0.8)}"/>`;
    }
  }
  return `<defs><clipPath id="${id}"><rect x="26" y="26" width="578" height="828" rx="36"/></clipPath></defs>
    <g clip-path="url(#${id})"><rect width="630" height="880" fill="${c.bg}"/><path d="${spicchi}" fill="${c.ray}"/>
    <g fill="${INK}" opacity=".16">${punti}</g></g>`;
}

const tratto = `stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;

/** Faccia: occhi e bocca. tipo 0 = urla di gioia, 1 = occhiolino, 2 = canta a occhi chiusi. */
function faccia(x, y, s, tipo) {
  const occhio = (dx) => `<ellipse cx="${dx}" cy="0" rx="25" ry="33" fill="#fff" ${tratto}/><ellipse cx="${dx + 6}" cy="5" rx="12" ry="17" fill="${INK}"/><circle cx="${dx + 11}" cy="-3" r="5" fill="#fff"/>`;
  const chiuso = (dx) => `<path d="M${dx - 24} 6Q${dx} -26 ${dx + 24} 6" fill="none" ${tratto}/>`;
  const occhi = tipo === 0 ? occhio(-42) + occhio(42) : tipo === 1 ? occhio(-42) + chiuso(42) : chiuso(-42) + chiuso(42);
  const bocca = tipo === 2
    ? `<ellipse cx="0" cy="68" rx="25" ry="29" fill="${INK}"/><path d="M-17 82Q0 66 17 82Q0 104 -17 82Z" fill="#ff5a7d"/>`
    : `<path d="M-46 46Q0 60 46 46Q42 104 0 104Q-42 104 -46 46Z" fill="${INK}" ${tratto}/><path d="M-26 88Q0 66 26 88Q0 108 -26 88Z" fill="#ff5a7d"/><path d="M-36 53Q0 63 36 53L34 64Q0 73 -34 64Z" fill="#fff"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})"><g fill="#ff7aa8" opacity=".75"><ellipse cx="-80" cy="44" rx="17" ry="11"/><ellipse cx="80" cy="44" rx="17" ry="11"/></g>${occhi}${bocca}</g>`;
}

/** Braccio o gamba "di gomma": contorno scuro e anima chiara. */
const tubo = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="30" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/>`;
/** Guanto: 0 = mano aperta, 1 = corna rock. */
const mano = (x, y, rot, tipo = 0, sx = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${sx} 1)" fill="#fff" ${tratto}>${tipo
  ? '<rect x="-31" y="-66" width="19" height="58" rx="9.5"/><rect x="13" y="-60" width="19" height="52" rx="9.5"/><rect x="-32" y="-26" width="64" height="52" rx="22"/><path d="M-10 -24V-6M10 -24V-6M-30 8Q-4 -4 8 10" fill="none"/>'
  : '<rect x="-35" y="-54" width="20" height="50" rx="10" transform="rotate(-16 -25 -10)"/><rect x="-10" y="-64" width="20" height="56" rx="10"/><rect x="15" y="-54" width="20" height="50" rx="10" transform="rotate(16 25 -10)"/><rect x="28" y="-18" width="42" height="20" rx="10" transform="rotate(-24 30 -8)"/><rect x="-32" y="-26" width="64" height="54" rx="24"/>'}</g>`;
const scarpa = (x, y, col, sx = 1) => `<g transform="translate(${x} ${y}) scale(${sx} 1)" ${tratto}><path d="M-24 -26H16Q22 -6 50 -2Q68 4 66 22H-24Z" fill="${col}"/><path d="M-28 20H68V34H-28Z" fill="#fff"/><path d="M4 -12L20 -18M12 0L28 -8" fill="none" stroke="#fff" stroke-width="6"/></g>`;

const CUFFIE = (c, r) => `<path d="M${-r - 6} -10A${r + 6} ${r + 6} 0 0 1 ${r + 6} -10" fill="none" stroke="${INK}" stroke-width="40" stroke-linecap="round"/><path d="M${-r - 6} -10A${r + 6} ${r + 6} 0 0 1 ${r + 6} -10" fill="none" stroke="${c.b}" stroke-width="22" stroke-linecap="round"/>
  ${[-1, 1].map((v) => `<rect x="${v * (r + 8) - 27}" y="-52" width="54" height="108" rx="25" fill="${c.b}" ${tratto}/><path d="M${v * (r + 8) + v * 8} -24V28" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".8"/>`).join('')}`;

// Ogni personaggio è disegnato attorno a (0,0). Senza braccia e gambe: quelle le aggiunge scena(); sul retro sbuca da dietro il QR.
const PERSONAGGI = [
  function vinile(c, f) {
    const solchi = [150, 138, 126, 114].map((r) => `<circle r="${r}" fill="none" stroke="#4a3a78" stroke-width="3"/>`).join('');
    return { corpo: `<circle r="164" fill="#241545" ${tratto}/>${solchi}
      <path d="M-62 -140A153 153 0 0 1 -8 -153L-5 -108A108 108 0 0 0 -44 -99Z M62 140A153 153 0 0 1 8 153L5 108A108 108 0 0 0 44 99Z" fill="#fff" opacity=".28"/>
      <circle r="102" fill="${c.a}" ${tratto}/>${faccia(0, -24, 0.86, f)}${CUFFIE(c, 164)}` };
  },
  function cassetta(c, f) {
    const bobina = (x) => `<g transform="translate(${x} -74)"><circle r="29" fill="#fff" ${tratto}/>${[0, 60, 120].map((k) => `<path d="M0 -25V-15M0 25V15" transform="rotate(${k})" fill="none" stroke="${INK}" stroke-width="7"/>`).join('')}<circle r="9" fill="${INK}"/></g>`;
    return { corpo: `<rect x="-190" y="-134" width="380" height="262" rx="30" fill="${c.a}" ${tratto}/>
      <rect x="-164" y="-110" width="328" height="190" rx="18" fill="#fff" ${tratto}/><path d="M-160 -34H160V62Q160 76 146 76H-146Q-160 76 -160 62Z" fill="${c.b}"/>
      <rect x="-92" y="-108" width="184" height="68" rx="30" fill="${INK}"/>${bobina(-62)}${bobina(62)}<path d="M-30 -52Q0 -44 30 -52" fill="none" stroke="#7a5b3a" stroke-width="9"/>
      <path d="M-112 126L-92 90H92L112 126Z" fill="#fff" ${tratto}/><circle cx="-66" cy="110" r="7" fill="${INK}"/><circle cx="66" cy="110" r="7" fill="${INK}"/>
      ${[[-172, -116], [172, -116], [-172, 110], [172, 110]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="${INK}"/>`).join('')}
      ${faccia(0, 0, 0.72, f)}` };
  },
  function microfono(c, f) {
    let rete = '';
    for (let k = -3; k <= 3; k++) rete += `<path d="M${k * 44 - 150} -190L${k * 44 + 150} 110M${k * 44 + 150} -190L${k * 44 - 150} 110"/>`;
    return { corpo: `<path d="M-74 92L-40 262Q0 280 40 262L74 92Z" fill="${c.a}" ${tratto}/><rect x="-17" y="142" width="34" height="46" rx="15" fill="#fff" ${tratto}/>
      <clipPath id="CLIP"><circle cy="-40" r="146"/></clipPath><circle cy="-40" r="150" fill="#eee9ff" ${tratto}/>
      <g clip-path="url(#CLIP)" fill="none" stroke="#b9a9ea" stroke-width="6">${rete}</g><path d="M-108 -108A128 128 0 0 1 -34 -162" fill="none" stroke="#fff" stroke-width="17" stroke-linecap="round"/>
      <rect x="-122" y="72" width="244" height="44" rx="22" fill="${c.b}" ${tratto}/>${faccia(0, -58, 1.02, f)}` };
  },
];

const nota = (x, y, s, rot, col, doppia) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" stroke="${INK}" stroke-width="16" stroke-linejoin="round" paint-order="stroke" fill="${col}">${doppia
  ? '<path d="M-22 34V-44L44 -58V20A20 16 0 1 1 30 5V-26L-8 -18V34A20 16 0 1 1 -22 19Z"/>'
  : '<path d="M0 34V-58Q10 -30 38 -22Q44 0 32 16Q32 -6 14 -10V34A21 17 0 1 1 0 18Z"/>'}</g>`;
const stella = (x, y, s, col) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -30Q4 -4 30 0Q4 4 0 30Q-4 4 -30 0Q-4 -4 0 -30Z" fill="${col}" stroke="${INK}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>`;

/** Personaggio intero, in posa, con note e stelle attorno. */
function scena(c, chi, f, id) {
  const p = PERSONAGGI[chi](c, f).corpo.replaceAll('CLIP', id);
  const posa = [
    { n1: [84, 420], n2: [470, 356], s: [566, 690], s2: [556, 372], t: 'translate(315 560) rotate(-5)', arti: tubo('M-140 74Q-226 96 -222 10') + tubo('M140 74Q232 70 214 -30') + tubo('M-56 150Q-70 190 -62 218') + tubo('M56 150Q82 186 72 214') + mano(-222, -4, -14, 0) + mano(212, -46, 12, 1) + scarpa(-68, 226, c.b, -1) + scarpa(78, 222, c.b) },
    { n1: [182, 372], n2: [552, 418], s: [566, 716], s2: [470, 366], t: 'translate(315 566) rotate(5)', arti: tubo('M-184 30Q-240 14 -222 -66') + tubo('M184 40Q240 84 226 6') + tubo('M-74 122Q-92 176 -78 206') + tubo('M74 122Q66 176 84 206') + mano(-220, -84, -8, 1) + mano(224, -14, 16, 0, -1) + scarpa(-86, 214, c.b, -1) + scarpa(90, 214, c.b) },
    { n1: [86, 440], n2: [552, 396], s: [540, 726], s2: [494, 352], t: 'translate(315 540) rotate(-9) scale(.94)', arti: tubo('M-64 134Q-190 176 -206 66') + tubo('M64 134Q196 150 210 30') + mano(-206, 48, -10, 0) + mano(212, 12, 14, 1) },
  ][chi];
  return `<ellipse cx="315" cy="806" rx="${chi === 2 ? 90 : 165}" ry="15" fill="${INK}" opacity=".3"/><g transform="${posa.t}">${posa.arti}${p}</g>
    ${nota(...posa.n1, 0.62, -14, c.a, true)}${nota(...posa.n2, 0.66, 12, c.b, false)}${stella(74, 720, 0.8, '#fff')}${stella(...posa.s, 0.95, c.a)}${stella(...posa.s2, 0.55, '#fff')}`;
}

/** La O del marchio: un vinile (vettoriale, resta nitido in stampa). */
const O = (c) => `<svg class="o" viewBox="0 0 100 100"><circle cx="61" cy="65" r="56" fill="${INK}"/><circle cx="50" cy="50" r="56" fill="${INK}"/>${[44, 37, 30].map((r) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="#54418a" stroke-width="2.4"/>`).join('')}<circle cx="50" cy="50" r="22" fill="${c.a}"/><circle cx="50" cy="50" r="5" fill="#fff"/></svg>`;
const logo = (c) => `<div class="ap-logo"><div class="l1">T${O(c)}RMEN</div><div class="l2">T${O(c)}NE</div></div>`;

export function carteApp(base) {
  const qr = qrSvg(base);
  return COLORI.map((c, i) => {
    const chi = i % 3;
    const f = (i + Math.floor(i / 3)) % 3;
    const stile = `style="--bg:${c.bg};--a:${c.a};--b:${c.b};--t1:${c.t1};--t2:${c.t2}"`;
    const busto = PERSONAGGI[chi](c, f).corpo.replaceAll('CLIP', `mr${i}`);
    return {
      f: `<div class="carta ap" ${stile}><svg viewBox="0 0 630 880">${fondo(c, 315, 560, `cf${i}`)}${scena(c, chi, f, `mf${i}`)}</svg>
        ${logo(c)}</div>`,
      r: `<div class="carta retro ap" ${stile}><svg viewBox="0 0 630 880">${fondo(c, 315, 470, `cr${i}`)}
          <g transform="translate(315 ${[241, 230, 248][chi]}) scale(${[0.62, 0.7, 0.66][chi]})">${busto}</g>${nota(96, 236, 0.6, -14, c.a, true)}${nota(540, 232, 0.62, 12, c.b, false)}
          <g fill="${INK}"><rect x="121" y="299" width="400" height="400" rx="34"/></g><rect x="115" y="290" width="400" height="400" rx="34" fill="#fff" ${tratto}/></svg>
        <div class="ap-qr">${qr}</div>
        <div class="ap-testa">Inquadra e gioca!</div>
        <div class="ap-piede"><b>TORMENTONE</b><span>Il party game delle canzoni · niente da installare</span></div></div>`,
    };
  });
}
