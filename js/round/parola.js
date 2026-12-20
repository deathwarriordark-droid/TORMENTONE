// Round "Parola al Microfono": esce una parola, chi canta per primo un pezzo che la contiene fa punto.
import { D } from '../dati.js';
import { esc, mescola } from '../util.js';
import { barra, chipSquadre, sqVar } from '../ui.js';
import { htmlTimer } from '../timer.js';

const M = {
  id: 'parola',
  nome: 'Parola al Microfono',
  icona: '🎤',
  colore: 'var(--c-parola)',

  regole: (opz) => [
    `Escono ${opz.parole} parole, una alla volta. Tutti giocano insieme.`,
    'Chi si prenota per primo (afferrando il "microfono" al centro del tavolo) canta un pezzo di canzone che contiene la parola.',
    'Ogni canzone valida vale 1 punto alla sua squadra. Le squadre si alternano finché vengono in mente canzoni nuove.',
    `Valgono anche i verbi coniugati. ${opz.sec} secondi per parola, poi si passa.`,
  ],

  init(ctx, opz) {
    const libere = D.parole.filter((p) => !ctx.S.paroleUsate.includes(p));
    const lista = mescola(libere.length >= opz.parole ? libere : D.parole).slice(0, opz.parole);
    ctx.S.paroleUsate.push(...lista);
    return { tipo: 'parola', opz, lista, i: 0, fase: 'pronto', storico: [] };
  },

  vista(ctx, R) {
    const S = ctx.S;
    const chip = chipSquadre(-1);
    const num = `<p class="centro tenue">Parola ${R.i + 1} di ${R.lista.length}</p>`;
    if (R.fase === 'pronto') {
      return `${chip}${num}<h2 class="centro">Pronti a cantare?</h2>
        ${barra(`<button class="btn-pri btn-grande" data-a="mostra">🎤 Mostra la parola</button>`)}`;
    }
    const tasti = S.squadre.map((q, i) =>
      `<button class="btn-grande" style="${sqVar(i)};box-shadow:inset 0 0 0 3px var(--sq)" data-a="punto" data-i="${i}">+1 ${esc(q.nome)}</button>`).join('');
    const ultima = R.i + 1 >= R.lista.length;
    return `${chip}${num}<div class="parola-big">${esc(R.lista[R.i])}</div>${htmlTimer()}
      <div class="colonna">${tasti}</div>
      <div class="riga centro"><button class="btn-piccolo" data-a="annulla" ${R.storico.length ? '' : 'disabled'}>↶ Annulla ultimo punto</button></div>
      ${barra(`<button class="btn-pri btn-grande" data-a="prossima">${ultima ? 'Fine round ▶' : 'Parola successiva ▶'}</button>`)}`;
  },

  azioni: {
    mostra(ctx, R) {
      if (R.fase !== 'pronto') return;
      ctx.avviaTimer(R.opz.sec);
      R.fase = 'via';
    },
    punto(ctx, R, d) {
      if (R.fase !== 'via') return;
      const i = Number(d.i);
      ctx.punti(i, 1);
      R.storico.push(i);
      ctx.suono('giusto');
      ctx.avviaTimer(R.opz.sec); // si riparte per la canzone successiva
    },
    annulla(ctx, R) {
      if (R.fase !== 'via' || !R.storico.length) return;
      ctx.punti(R.storico.pop(), -1);
    },
    prossima(ctx, R) {
      if (R.fase !== 'via') return;
      ctx.fermaTimer();
      R.i += 1;
      R.storico = [];
      if (R.i >= R.lista.length) return ctx.fineRound();
      R.fase = 'pronto';
    },
  },
};
export default M;
