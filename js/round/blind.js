// Round "Colpo d'Orecchio": tema a scelta, N brani, titolo e artista entro il tempo.
import { D, filtra, giocabili } from '../dati.js';
import { esc, mescola } from '../util.js';
import { disco, cartaSol, turnoDi, barra, chipSquadre, sqVar } from '../ui.js';
import { htmlTimer } from '../timer.js';

function temiPossibili(ctx, R) {
  const liberi = giocabili().filter((b) => !ctx.S.usati.includes(b.id));
  const ok = D.mazzi.filter((m) => m.id !== 'tutto' && !R.temiUsati.includes(m.id) && filtra(liberi, m.filtro).length >= R.opz.brani);
  return mescola(ok).slice(0, 4).map((m) => m.id);
}

function preparaBrano(ctx, R) {
  const b = D.perId.get(R.lista[R.i]);
  Object.assign(R, { fase: 'ascolta', titolo: false, artista: false, rubata: null });
  ctx.preparaBrano(b, true);
  ctx.avviaTimer(R.opz.sec, { attesaAudio: true });
}

const M = {
  id: 'blind',
  nome: "Colpo d'Orecchio",
  icona: '👂',
  colore: 'var(--c-blind)',

  regole: (opz) => [
    'La squadra di turno sceglie un tema tra quattro.',
    `Ascolta ${opz.brani} brani: per ognuno ha ${opz.sec} secondi (partono quando parte la musica) per dire titolo e artista.`,
    '1 punto per il titolo, 1 per l\'artista.',
    'Se la squadra non indovina, gli avversari possono rubare: 1 punto a chi risponde giusto per primo.',
  ],

  init(ctx, opz) {
    const R = { tipo: 'blind', opz, sq: 0, fase: 'tema', temiUsati: [], temi: [], lista: [], i: 0 };
    R.temi = temiPossibili(ctx, R);
    return R;
  },

  vista(ctx, R) {
    const S = ctx.S;
    const chip = chipSquadre(R.sq);
    if (R.fase === 'tema') {
      const temi = R.temi.map((id) => {
        const m = D.mazzi.find((x) => x.id === id);
        return `<button class="scelta" data-a="tema" data-id="${id}"><span class="ico">${m.icona}</span>${esc(m.nome)}</button>`;
      }).join('');
      return `${chip}${turnoDi(R.sq)}<h2 class="centro">Scegliete un tema</h2><div class="griglia">${temi || '<p>Temi esauriti: si usa tutto il juke-box.</p><button data-a="tema" data-id="tutto">Va bene</button>'}</div>`;
    }
    const num = `<p class="centro tenue">Brano ${R.i + 1} di ${R.lista.length} · ${esc(D.mazzi.find((m) => m.id === R.tema)?.nome ?? '')}</p>`;
    if (R.fase === 'ascolta') {
      return `${chip}${turnoDi(R.sq, 'Ascolta')}${num}${htmlTimer()}${disco()}
        ${barra(`<button class="btn-pri btn-grande" data-a="rivela">👀 Rivela</button>`)}`;
    }
    const tg = (k, t) => `<button class="toggle ${R[k] ? 'on' : ''}" data-a="segna" data-k="${k}">${R[k] ? '✔' : '○'} ${t} (+1)</button>`;
    const rub = S.squadre.map((q, i) => i === R.sq ? '' :
      `<button class="toggle ${R.rubata === i ? 'on' : ''}" style="${sqVar(i)}" data-a="ruba" data-i="${i}">${esc(q.nome)}</button>`).join('');
    const ultimo = R.i + 1 >= R.lista.length;
    return `${chip}${num}${cartaSol(R.lista[R.i])}
      <div class="riga centro">${tg('titolo', 'Titolo')}${tg('artista', 'Artista')}</div>
      ${S.squadre.length > 1 ? `<p class="centro tenue">Rubata da (+1):</p><div class="riga centro">${rub}</div>` : ''}
      ${barra(`<button class="btn-pri btn-grande" data-a="avanti">${ultimo ? 'Fine turno ▶' : 'Prossimo brano ▶'}</button>`)}`;
  },

  azioni: {
    tema(ctx, R, d) {
      if (R.fase !== 'tema') return;
      const m = D.mazzi.find((x) => x.id === d.id);
      R.tema = m.id;
      R.temiUsati.push(m.id);
      R.lista = Array.from({ length: R.opz.brani }, () => ctx.pesca(m.filtro).id);
      R.i = 0;
      preparaBrano(ctx, R);
    },
    cambia(ctx, R) {
      if (R.fase !== 'ascolta') return;
      R.lista[R.i] = ctx.pesca(D.mazzi.find((m) => m.id === R.tema)?.filtro).id;
      preparaBrano(ctx, R);
    },
    rivela(ctx, R) { if (R.fase === 'ascolta') { ctx.fermaTimer(); R.fase = 'rivela'; } },
    segna(ctx, R, d) { if (R.fase === 'rivela') R[d.k] = !R[d.k]; },
    ruba(ctx, R, d) { if (R.fase === 'rivela') R.rubata = R.rubata === Number(d.i) ? null : Number(d.i); },
    avanti(ctx, R) {
      if (R.fase !== 'rivela') return;
      const p = (R.titolo ? 1 : 0) + (R.artista ? 1 : 0);
      if (p) ctx.punti(R.sq, p);
      if (R.rubata != null) ctx.punti(R.rubata, 1);
      if (p || R.rubata != null) ctx.suono('giusto');
      R.i += 1;
      if (R.i < R.lista.length) return preparaBrano(ctx, R);
      ctx.stopAudio();
      R.sq += 1;
      if (R.sq >= ctx.S.squadre.length) return ctx.fineRound();
      R.fase = 'tema';
      R.temi = temiPossibili(ctx, R);
    },
  },
};
export default M;
