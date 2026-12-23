// Anteprime ufficiali Deezer (30 secondi, senza pubblicità) per la modalità "Solo canzoni".
// dati/anteprime.json ha solo il numero del brano: il link audio scade, quindi si chiede al momento.
import { D } from './dati.js';

const pronte = new Map(); // id carta -> Promise<url>: la canzone dopo si scarica mentre suona quella prima
const url = new Map(); // id carta -> url già pronto

/** Indirizzo già pronto da suonare subito, dentro il tocco (null = va aspettato con prepara). */
export const pronta = (id) => url.get(id) ?? null;
let n = 0;

/** L'API Deezer non permette fetch da altri siti: si usa la sua risposta JSONP. */
function chiedi(numero) {
  return new Promise((ok, no) => {
    const nome = `deezer_${++n}`;
    const s = document.createElement('script');
    const fine = (f, v) => { clearTimeout(t); s.remove(); window[nome] = () => {}; f(v); };
    const t = setTimeout(() => fine(no, new Error('tempo scaduto')), 8000);
    window[nome] = (r) => (r?.preview ? fine(ok, r.preview) : fine(no, new Error('anteprima assente')));
    s.onerror = () => fine(no, new Error('rete'));
    s.src = `https://api.deezer.com/track/${numero}?output=jsonp&callback=${nome}`;
    document.head.append(s);
  });
}

/** Prepara l'audio di una carta (in memoria, così parte subito). Restituisce l'indirizzo da suonare. */
export function prepara(id) {
  if (!pronte.has(id)) {
    const p = chiedi(D.anteprime[id]).then(async (link) => {
      let u = link; // se lo scarico non riesce si suona dal link
      try { const r = await fetch(link); if (r.ok) u = URL.createObjectURL(await r.blob()); } catch { /* resta il link */ }
      if (pronte.get(id) === p) url.set(id, u);
      return u;
    });
    p.catch(() => pronte.delete(id)); // al prossimo tentativo si richiede
    pronte.set(id, p);
  }
  return pronte.get(id);
}

/** Libera la memoria delle canzoni già passate. */
export function tieniSolo(ids) {
  for (const [id, p] of pronte) {
    if (ids.includes(id)) continue;
    pronte.delete(id);
    url.delete(id);
    p.then((u) => { if (u.startsWith('blob:')) URL.revokeObjectURL(u); }, () => {});
  }
}
