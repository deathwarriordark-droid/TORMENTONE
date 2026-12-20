// Round "Botta e Risposta": raffica di domande a tempo, lette da un avversario.
import { D } from '../dati.js';
import { esc } from '../util.js';
import { turnoDi, barra, chipSquadre } from '../ui.js';
import { htmlTimer, scaduto } from '../timer.js';

function prossima(ctx, R) {
  if (ctx.S.quizUsati.length >= D.quiz.length) ctx.S.quizUsati = [];
  const libere = D.quiz.map((_, i) => i).filter((i) => !ctx.S.quizUsati.includes(i));
  R.q = libere[Math.floor(Math.random() * libere.length)];
  ctx.S.quizUsati.push(R.q);
}

function fineTurno(ctx, R) {
  ctx.fermaTimer();
  R.fase = 'fine';
}

const M = {
  id: 'quiz',
  nome: 'Botta e Risposta',
  icona: '⚡',
  colore: 'var(--c-quiz)',

  regole: (opz) => [
    `Ogni squadra ha ${opz.sec} secondi per rispondere al maggior numero di domande.`,
    'Il telefono lo tiene un giocatore avversario: legge la domanda ad alta voce e vede la risposta in piccolo.',
    'Risposta giusta: 1 punto. Si può passare senza penalità.',
  ],

  init: (ctx, opz) => ({ tipo: 'quiz', opz, sq: 0, giro: 0, fase: 'pronto', q: null, giuste: 0 }),

  vista(ctx, R) {
    const chip = chipSquadre(R.sq);
    if (R.fase === 'pronto') {
      return `${chip}${turnoDi(R.sq, 'Rispondono')}
        <p class="centro">📱 Passate il telefono a un giocatore di <b>un'altra squadra</b>: leggerà le domande.</p>
        ${barra(`<button class="btn-pri btn-grande" data-a="via">⏱ Via! (${R.opz.sec}")</button>`)}`;
    }
    if (R.fase === 'via') {
      const d = D.quiz[R.q];
      const fine = scaduto() ? `<button class="btn-giallo" data-a="fine">Tempo! Fine turno</button>` : '';
      return `${chip}${htmlTimer()}
        <div class="pannello"><div class="voce-quiz">${esc(d.d)}</div><div class="risposta-quiz">💡 ${esc(d.r)}</div></div>
        <p class="centro tenue">Giuste finora: <b>${R.giuste}</b></p><div class="riga centro">${fine}</div>
        ${barra(`<button class="btn-no btn-grande" data-a="no">✘ Passo</button><button class="btn-ok btn-grande" data-a="si">✔ Giusta</button>`)}`;
    }
    const ultimo = R.sq + 1 >= ctx.S.squadre.length && R.giro + 1 >= R.opz.giri;
    return `${chip}${turnoDi(R.sq, 'Risultato di')}
      <div class="carta-sol flip"><div class="anno">${R.giuste}</div><div class="artista">risposte giuste</div></div>
      ${barra(`<button class="btn-pri btn-grande" data-a="avanti">${ultimo ? 'Fine round ▶' : 'Prossima squadra ▶'}</button>`)}`;
  },

  azioni: {
    via(ctx, R) {
      if (R.fase !== 'pronto') return;
      R.giuste = 0;
      ctx.avviaTimer(R.opz.sec);
      prossima(ctx, R);
      R.fase = 'via';
    },
    si(ctx, R) {
      if (R.fase !== 'via') return;
      R.giuste += 1;
      ctx.punti(R.sq, 1);
      ctx.suono('giusto');
      if (scaduto()) fineTurno(ctx, R); else prossima(ctx, R);
    },
    no(ctx, R) {
      if (R.fase !== 'via') return;
      if (scaduto()) fineTurno(ctx, R); else prossima(ctx, R);
    },
    fine(ctx, R) { if (R.fase === 'via') fineTurno(ctx, R); },
    avanti(ctx, R) {
      if (R.fase !== 'fine') return;
      R.sq += 1;
      if (R.sq >= ctx.S.squadre.length) { R.sq = 0; R.giro += 1; }
      if (R.giro >= R.opz.giri) return ctx.fineRound();
      R.fase = 'pronto';
    },
  },
};
export default M;
