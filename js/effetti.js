// Effetti grafici del gioco: solo presentazione, nessuna regola e nessun dato delle carte.
// L'app ridisegna tutta la schermata a ogni cambio di stato: prima() fotografa quello che si vede,
// dopo() riattacca le animazioni, così un ridisegno non le fa ripartire da capo né le taglia.
const ridotte = matchMedia('(prefers-reduced-motion: reduce)');
const MOLLA = 'cubic-bezier(.3, 1.3, .5, 1)';
const ENTRATA = 450; // ms: entro questo tempo un secondo ridisegno continua l'entrata della schermata
const SALTO = 350;

let foto = null;
let entrata = { chiave: null, t: 0 };
let ultimoGiro = null; // carta soluzione già festeggiata
const salti = new Map(); // punteggio appena cambiato -> quando

/** Piccolo rimbalzo di un elemento (punteggio che cambia, scritta nuova). */
export function salta(el, gia = 0) {
  if (!el || ridotte.matches) return;
  const a = el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: .35 }, { transform: 'scale(1)' }], { duration: SALTO, easing: 'ease-out' });
  a.currentTime = gia;
}

/** Scoppio di coriandoli dal centro di un elemento. */
export function scoppio(el, n = 36) {
  if (!el || ridotte.matches) return;
  const r = el.getBoundingClientRect();
  const colori = ['#ff3d8b', '#22e4ff', '#ffd23f', '#3dff9a', '#a66bff', '#ff8a3d'];
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:25';
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.style.cssText = `position:absolute;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:9px;height:14px;background:${colori[i % colori.length]}`;
    const a = Math.random() * Math.PI * 2;
    const d = r.width * (.45 + Math.random() * .5);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d * .8 - 60;
    const g = Math.random() * 720;
    c.animate([
      { transform: 'none', opacity: 1, easing: 'cubic-bezier(.1, .8, .3, 1)' },
      { transform: `translate(${x}px, ${y}px) rotate(${g}deg)`, opacity: 1, offset: .45, easing: 'ease-in' },
      { transform: `translate(${x * 1.15}px, ${y + 260}px) rotate(${g * 2}deg)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 500, fill: 'both' });
    box.append(c);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1900);
}

const voci = () => [...document.querySelectorAll('[data-flip]')];
const altezza = (el) => el.getBoundingClientRect().top - el.parentElement.getBoundingClientRect().top;
const punteggio = (el) => el.querySelector('.num')?.textContent;

/** Da chiamare subito prima di ridisegnare. */
export function prima() {
  if (ridotte.matches) return;
  foto = {
    giro: document.querySelector('.vinile')?.getAnimations()[0]?.currentTime,
    voci: new Map(voci().map((el) => [el.dataset.flip, { y: altezza(el), num: punteggio(el) }])),
  };
}

/** Da chiamare subito dopo aver ridisegnato la schermata "schermo". */
export function dopo(schermo) {
  const ora = performance.now();
  const s = document.querySelector('.schermo');
  const chiave = `${schermo}|${s?.querySelector('.round-tag')?.textContent ?? ''}`;
  const nuova = chiave !== entrata.chiave;
  if (nuova) { entrata = { chiave, t: ora }; window.scrollTo(0, 0); }

  // carta appena girata: si porta in vista (sotto c'è la barra fissa) e a metà giro partono i coriandoli
  const sol = document.querySelector('.carta-sol.flip');
  if (sol && sol.dataset.giro !== ultimoGiro) {
    ultimoGiro = sol.dataset.giro;
    setTimeout(() => {
      const c = document.querySelector('.carta-sol');
      c?.scrollIntoView({ block: 'center', behavior: ridotte.matches ? 'auto' : 'smooth' });
    });
    setTimeout(() => scoppio(document.querySelector('.carta-sol')), 480);
  }
  if (ridotte.matches) return;

  if (s && ora - entrata.t < ENTRATA) {
    s.style.setProperty('--gia', `${Math.round(ora - entrata.t)}ms`);
    s.classList.add('entra');
  }
  if (nuova && schermo === 'fine' && document.querySelector('.podio')) setTimeout(() => scoppio(document.querySelector('.podio'), 60), 1300);

  // il disco continua a girare da dove era
  const disco = document.querySelector('.vinile')?.getAnimations()[0];
  if (disco && foto?.giro != null && !nuova) disco.currentTime = foto.giro;

  // classifica e coda: chi cambia posto scivola, chi arriva entra, chi segna rimbalza
  if (!nuova && foto) {
    for (const el of voci()) {
      const k = el.dataset.flip;
      const era = foto.voci.get(k);
      if (!era) { el.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' }); continue; }
      const d = era.y - altezza(el);
      if (Math.abs(d) > 1) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 500, easing: MOLLA });
      if (era.num !== punteggio(el)) salti.set(k, ora);
      const gia = ora - (salti.get(k) ?? -SALTO);
      if (gia < SALTO) salta(el.querySelector('.num'), gia); else salti.delete(k);
    }
  }
}
