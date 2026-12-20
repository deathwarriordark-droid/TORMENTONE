// Editor della grafica delle carte, con anteprima dal vivo.
import { TEMI, FONT, GRAFICA_BASE, caricaGrafica, fogli, cartaMusica, cartaQuiz, cartaParola, cartaMimo, cartaImprevisto } from './carte.js';
import { toast } from '../util.js';

const $ = (s) => document.querySelector(s);
let g = await caricaGrafica();
const json = (n) => fetch(`dati/${n}.json`).then((r) => r.json());
const [brani, quiz, parole, imprevisti] = await Promise.all(['brani', 'quiz', 'parole', 'imprevisti'].map(json));
const ind = brani.find((b) => b.tipo !== 'continua' && b.youtubeId);
const con = brani.find((b) => b.tipo === 'continua' && b.youtubeId);
const base = new URL('index.html', location.href).href;

$('#tema').innerHTML = Object.entries(TEMI).map(([k, t]) => `<option value="${k}">${t.nome}</option>`).join('') + '<option value="personale">Personale</option>';
document.querySelector('[data-g="font"]').innerHTML = FONT.map((f) => `<option style="font-family:'${f}'">${f}</option>`).join('');

/** Contrasto tra due colori esadecimali (formula WCAG). */
function contrasto(a, b) {
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function disegna() {
  const carte = [cartaMusica(ind, base, g), cartaMusica(con, base, g), cartaQuiz(quiz[0], g), cartaParola(parole[0], g), cartaMimo(brani.slice(10, 13), g), cartaImprevisto(imprevisti[0], g)];
  $('#anteprima').innerHTML = fogli(carte, g);
  const c = contrasto(g.qrColore, g.qrFondo);
  const scuro = contrasto(g.qrColore, '#000000') < contrasto(g.qrFondo, '#000000');
  $('#avviso').textContent = c < 4 ? `⚠ Contrasto QR basso (${c.toFixed(1)}): alcuni telefoni potrebbero non leggerlo.`
    : !scuro ? '⚠ QR chiaro su fondo scuro: molti lettori lo leggono male. Meglio scuro su chiaro.' : '';
}

function riempi() {
  $('#tema').value = g.tema;
  document.querySelectorAll('[data-g]').forEach((el) => {
    const v = g[el.dataset.g];
    if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
  });
  disegna();
}

document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-g]');
  if (!el) return;
  const k = el.dataset.g;
  g[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
  g.tema = 'personale';
  $('#tema').value = 'personale';
  disegna();
});

$('#tema').onchange = (e) => {
  if (TEMI[e.target.value]) { g = { ...g, ...TEMI[e.target.value], tema: e.target.value }; riempi(); }
};

$('#img').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  // ridimensiona a max 900 px per non appesantire stampa e salvataggio
  const img = await createImageBitmap(f);
  const k = Math.min(1, 900 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  g.immagine = c.toDataURL('image/jpeg', 0.82);
  disegna();
};
$('#togli-img').onclick = () => { g.immagine = ''; disegna(); };

$('#salva').onclick = () => {
  try {
    localStorage.setItem('tormentone.grafica', JSON.stringify(g));
    toast('Grafica salvata: la stampa userà questa');
  } catch {
    toast('Immagine troppo grande per il salvataggio: usane una più leggera');
  }
};
$('#esporta').onclick = () => {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(g, null, 1)], { type: 'application/json' })), download: 'grafica.json' });
  a.click();
};
$('#importa').onclick = () => {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json' });
  i.onchange = async () => { g = { ...GRAFICA_BASE, ...JSON.parse(await i.files[0].text()) }; riempi(); };
  i.click();
};

riempi();
