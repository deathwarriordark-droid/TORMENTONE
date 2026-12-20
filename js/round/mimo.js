// Round "Mima o Canticchia": chi recita vede 3 brani, ne sceglie uno, la squadra indovina.
import { D } from '../dati.js';
import { esc } from '../util.js';
import { disco, cartaSol, turnoDi, barra, chipSquadre, sqVar } from '../ui.js';
import { htmlTimer } from '../timer.js';

const PUNTI = 2;

const M = {
  id: 'mimo',
  nome: 'Mima o Canticchia',
  icona: '🎭',
  colore: 'var(--c-mimo)',

  regole: (opz) => [
    'Un giocatore prende il telefono e, senza farsi vedere, sceglie una canzone tra tre.',
    `La mima o la canticchia (senza parole!) per ${opz.sec} secondi: la sua squadra deve dire titolo e artista.`,
    `Se non ci riescono, gli avversari hanno ${opz.rub} secondi per prenotarsi e rubare.`,
    `Titolo e artista giusti: ${PUNTI} punti a chi indovina. ${opz.turni} turni per squadra.`,
  ],

  init: (ctx, opz) => ({ tipo: 'mimo', opz, sq: 0, giro: 0, fase: 'passa', scelte: [], brano: null, chi: null }),

  vista(ctx, R) {
    const S = ctx.S;
    const chip = chipSquadre(R.sq);
    if (R.fase === 'passa') {
      return `${chip}${turnoDi(R.sq, 'Recita')}
        <p class="centro">📱 Passate il telefono a chi recita. <b>Gli altri non guardano!</b></p>
        ${barra(`<button class="btn-pri btn-grande" data-a="mostra">🙈 Sono io: mostrami le canzoni</button>`)}`;
    }
    if (R.fase === 'scegli') {
      const c = R.scelte.map((id) => {
        const b = D.perId.get(id);
        return `<button class="scelta" data-a="scegli" data-id="${id}"><b>${esc(b.titolo)}</b><small>${esc(b.artista)} · ${b.anno}</small></button>`;
      }).join('');
      return `<h2 class="centro">Scegli la tua canzone</h2><p class="centro tenue">Tocca quella che vuoi mimare o canticchiare: il timer parte subito.</p>
        <div class="colonna">${c}</div>`;
    }
    if (R.fase === 'via') {
      return `${chip}${turnoDi(R.sq, 'Indovina')}${htmlTimer()}
        <p class="centro">🎭 Mima o 🎵 canticchia. Vietato dire parole del titolo!</p>
        ${barra(`<button data-a="passaAvversari">⏱ Passa agli avversari</button><button class="btn-ok btn-grande" data-a="indovinata">✔ Indovinata! (+${PUNTI})</button>`)}`;
    }
    if (R.fase === 'rubata') {
      const b = S.squadre.map((q, i) => i === R.sq ? '' :
        `<button class="btn-grande" style="${sqVar(i)};box-shadow:inset 0 0 0 3px var(--sq)" data-a="rubata" data-i="${i}">${esc(q.nome)} (+${PUNTI})</button>`).join('');
      return `${chip}<h2 class="centro">Avversari: prenotatevi!</h2>${htmlTimer()}
        <div class="colonna">${b}</div>${barra(`<button class="btn-no" data-a="rubata" data-i="-1">Nessuno</button>`)}`;
    }
    const esito = R.chi == null ? 'Nessuno l\'ha indovinata' : `Punti a ${S.squadre[R.chi].nome}!`;
    return `${chip}<div class="esito ${R.chi == null ? 'no' : 'si'}">${esc(esito)}</div>${cartaSol(R.brano)}
      ${disco({ cambia: 'nulla' })}
      ${barra(`<button class="btn-pri btn-grande" data-a="avanti">Avanti ▶</button>`)}`;
  },

  azioni: {
    mostra(ctx, R) {
      if (R.fase !== 'passa') return;
      R.scelte = [ctx.pesca(), ctx.pesca(), ctx.pesca()].map((b) => b.id);
      R.fase = 'scegli';
    },
    scegli(ctx, R, d) {
      if (R.fase !== 'scegli') return;
      R.brano = d.id;
      R.scelte.filter((id) => id !== d.id).forEach(ctx.rimetti);
      ctx.avviaTimer(R.opz.sec);
      R.fase = 'via';
    },
    indovinata(ctx, R) {
      if (R.fase !== 'via') return;
      ctx.punti(R.sq, PUNTI);
      ctx.suono('giusto');
      ctx.fermaTimer();
      R.chi = R.sq;
      M.azioni.rivela(ctx, R);
    },
    passaAvversari(ctx, R) {
      if (R.fase !== 'via') return;
      if (ctx.S.squadre.length < 2) { R.chi = null; return M.azioni.rivela(ctx, R); }
      ctx.avviaTimer(R.opz.rub);
      R.fase = 'rubata';
    },
    rubata(ctx, R, d) {
      if (R.fase !== 'rubata') return;
      const i = Number(d.i);
      R.chi = i >= 0 ? i : null;
      if (i >= 0) { ctx.punti(i, PUNTI); ctx.suono('giusto'); }
      ctx.fermaTimer();
      M.azioni.rivela(ctx, R);
    },
    rivela(ctx, R) {
      R.fase = 'rivela';
      ctx.preparaBrano(D.perId.get(R.brano), false); // pronto per "ascolta l'originale"
    },
    nulla() {},
    avanti(ctx, R) {
      if (R.fase !== 'rivela') return;
      ctx.stopAudio();
      R.sq += 1;
      if (R.sq >= ctx.S.squadre.length) { R.sq = 0; R.giro += 1; }
      if (R.giro >= R.opz.turni) return ctx.fineRound();
      Object.assign(R, { fase: 'passa', scelte: [], brano: null, chi: null });
    },
  },
};
export default M;
