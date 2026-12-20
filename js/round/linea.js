// Round "Linea del Tempo": ascolta il brano e mettilo al punto giusto della tua cronologia.
import { D } from '../dati.js';
import { esc } from '../util.js';
import { disco, cartaSol, lineaHtml, turnoDi, barra, chipSquadre, sqVar } from '../ui.js';

const LIV = {
  facile: { nome: 'Facile', gettoni: 2 },
  tosto: { nome: 'Tosto', gettoni: 5 },
  maestro: { nome: 'Maestro', gettoni: 3 },
};
const MAX_GETTONI = 5;
const PUNTI_CARTA = 2;
const BONUS_OBIETTIVO = 5;

const anno = (id) => D.perId.get(id).anno;

/** Lo spazio k (0 = prima della prima carta) va bene se l'anno sta tra i vicini; anni uguali valgono da entrambi i lati. */
export function slotOk(linea, k, y) {
  const a = linea.map(anno);
  return k != null && (k === 0 || a[k - 1] <= y) && (k === a.length || y <= a[k]);
}

function inserisci(linea, id, k) {
  const y = anno(id);
  if (slotOk(linea, k, y)) { linea.splice(k, 0, id); return; }
  let i = linea.findIndex((x) => anno(x) > y);
  if (i < 0) i = linea.length;
  linea.splice(i, 0, id);
}

function nuovoTurno(R) {
  Object.assign(R, { fase: 'pesca', brano: null, slot: null, annoDetto: '', sfida: null, ta: {}, esito: null });
}

const M = {
  id: 'linea',
  nome: 'Linea del Tempo',
  icona: '⏳',
  colore: 'var(--c-linea)',

  regole(opz, S) {
    const liv = S.regola.livello;
    const r = [
      'Parte un brano misterioso: la squadra di turno decide dove metterlo nella propria linea del tempo (prima, dopo o tra le carte).',
      'Si gira la carta: se l\'anno è al posto giusto la carta resta e vale ' + PUNTI_CARTA + ' punti. Anni uguali vanno bene da entrambi i lati.',
    ];
    if (liv === 'tosto') r.push('Livello Tosto: per tenere la carta bisogna dire anche titolo e artista.');
    if (liv === 'maestro') r.push('Livello Maestro: servono titolo, artista e anno esatto.');
    if (opz.coop) {
      r.push('Cooperativa: giocate tutti insieme con 5 vite. Ogni errore costa una vita. Arrivate a ' + opz.obiettivo + ' carte per vincere!');
    } else {
      r.push(`Gettoni 🪙: 1 per cambiare brano o per contestare la scelta di un'altra squadra (se ha sbagliato e voi avete ragione, la carta è vostra); 3 per comprare una carta già girata.`);
      if (liv === 'facile') r.push('Bonus: chi dice titolo e artista guadagna 1 gettone (massimo ' + MAX_GETTONI + ').');
    }
    r.push(opz.obiettivo ? `Vince chi arriva per primo a ${opz.obiettivo} carte (+${BONUS_OBIETTIVO} punti).` : `${opz.turni} turni per squadra.`);
    return r;
  },

  init(ctx, opz) {
    const liv = ctx.S.regola.livello || 'facile';
    ctx.S.squadre.forEach((sq) => {
      if (!sq.linea.length) sq.linea.push(ctx.pesca().id); // carta di partenza, già girata
      sq.gettoni = opz.coop ? 5 : LIV[liv].gettoni;
    });
    const R = { tipo: 'linea', opz, liv, sq: 0, turniFatti: 0, comprato: {} };
    nuovoTurno(R);
    return R;
  },

  attendeCarta: (R) => R.fase === 'pesca',

  carta(ctx, R, b, suonaSubito = false) {
    Object.assign(R, { brano: b.id, slot: null, annoDetto: '', fase: 'ascolta' });
    ctx.preparaBrano(b, suonaSubito);
  },

  vista(ctx, R) {
    const S = ctx.S;
    const sq = S.squadre[R.sq];
    const coop = !!R.opz.coop;
    const chip = chipSquadre(R.sq, { gettoni: true, carte: true, vite: coop });
    const obiettivo = R.opz.obiettivo ? `<p class="centro tenue">Obiettivo: ${R.opz.obiettivo} carte · Livello ${LIV[R.liv].nome}</p>` : '';

    if (R.fase === 'pesca') {
      const compra = !coop && sq.gettoni >= 3 && !R.comprato[R.sq]
        ? `<button class="btn-piccolo" data-a="compra">🛒 Compra una carta (3🪙)</button>` : '';
      return `${chip}${turnoDi(R.sq, coop ? 'Giocate' : 'Tocca a')}${obiettivo}
        ${lineaHtml(R.sq)}
        <div class="riga centro">${compra}</div>
        ${barra(`<button class="btn-pri btn-grande" data-a="scan">📷 Scansiona carta</button>
                 <button class="btn-grande" data-a="pesca">🎲 Pesca</button>`)}`;
    }

    if (R.fase === 'ascolta') {
      const maestro = R.liv === 'maestro'
        ? `<div class="riga centro"><label>Anno esatto: <input type="number" inputmode="numeric" min="1900" max="2100" style="width:6em" data-in="annoDetto" value="${esc(R.annoDetto)}"></label></div>` : '';
      const salta = !coop && sq.gettoni >= 1 ? `<button data-a="salta">⏭ Cambia (1🪙)</button>` : '';
      const pronto = R.slot != null && (R.liv !== 'maestro' || R.annoDetto);
      return `${chip}${turnoDi(R.sq)}${disco()}
        <p class="centro"><b>Dove la mettete?</b> Toccate uno spazio ＋</p>
        ${lineaHtml(R.sq, { slots: true, scelto: R.slot })}${maestro}
        ${barra(`${salta}<button class="btn-pri" data-a="conferma" ${pronto ? '' : 'disabled'}>✔ Conferma</button>`)}`;
    }

    if (R.fase === 'contesta') {
      const possibili = S.squadre.map((q, i) => ({ q, i })).filter(({ q, i }) => i !== R.sq && q.gettoni >= 1);
      const scelte = possibili.map(({ q, i }) =>
        `<button class="toggle ${R.sfida?.sq === i ? 'on' : ''}" style="${sqVar(i)}" data-a="sfidante" data-i="${i}">${esc(q.nome)}</button>`).join('');
      const slots = R.sfida ? `<p class="centro">${esc(S.squadre[R.sfida.sq].nome)}: dove va secondo voi?</p>
        ${lineaHtml(R.sq, { slots: true, scelto: R.slot, sfida: R.sfida.slot, azione: 'slotSfida' })}` : lineaHtml(R.sq, { slots: true, scelto: R.slot, azione: 'nulla' });
      const ok = R.sfida && R.sfida.slot != null;
      return `${chip}${disco()}
        <h2 class="centro">Qualcuno contesta?</h2>
        <p class="centro tenue">Costa 1🪙. Se ${esc(sq.nome)} sbaglia e voi indovinate lo spazio, la carta è vostra.</p>
        <div class="riga centro">${scelte}</div>${slots}
        ${barra(`<button data-a="rivela">Nessuno: gira!</button>
                 <button class="btn-pri" data-a="confermaSfida" ${ok ? '' : 'disabled'}>⚔️ Contesta</button>`)}`;
    }

    const b = D.perId.get(R.brano);
    const giusti = sq.linea.map((_, k) => k).concat(sq.linea.length).filter((k) => slotOk(sq.linea, k, b.anno));

    if (R.fase === 'rivela') {
      const t = (i, testo) => `<button class="toggle ${R.ta[i] ? 'on' : ''}" data-a="ta" data-i="${i}">${R.ta[i] ? '✔' : '○'} ${testo}</button>`;
      let domande = '';
      if (R.liv === 'facile' && !coop) domande = t(R.sq, `${esc(sq.nome)} ha detto titolo e artista (+1🪙)`);
      if (R.liv !== 'facile') {
        domande = t(R.sq, `${esc(sq.nome)}: titolo e artista giusti`);
        if (R.sfida) domande += t(R.sfida.sq, `${esc(S.squadre[R.sfida.sq].nome)}: titolo e artista giusti`);
      }
      const annoDetto = R.liv === 'maestro' ? `<p class="centro">Anno detto: <b>${esc(R.annoDetto)}</b> ${Number(R.annoDetto) === b.anno ? '✔' : '✘'}</p>` : '';
      return `${chip}${cartaSol(R.brano)}${annoDetto}
        ${lineaHtml(R.sq, { slots: true, scelto: R.slot, sfida: R.sfida?.slot, giusti, azione: 'nulla' })}
        <div class="colonna">${domande}</div>
        ${barra(`<button class="btn-pri btn-grande" data-a="applica">Continua ▶</button>`)}`;
    }

    // esito
    const e = R.esito;
    return `${chip}<div class="esito ${e.ok ? 'si' : 'no'}">${esc(e.testo)}</div>
      ${S.squadre.map((_, i) => lineaHtml(i, { nuova: R.brano })).join('')}
      ${barra(`<button class="btn-pri btn-grande" data-a="avanti">Avanti ▶</button>`)}`;
  },

  ingressi: {
    annoDetto: (ctx, R, v) => { R.annoDetto = v.slice(0, 4); return true; },
  },

  azioni: {
    pesca(ctx, R) { if (R.fase === 'pesca') M.carta(ctx, R, ctx.pesca(), true); },
    scan(ctx) { ctx.apriScanner(); },
    compra(ctx, R) {
      const sq = ctx.S.squadre[R.sq];
      if (R.fase !== 'pesca' || sq.gettoni < 3 || R.comprato[R.sq]) return;
      const b = ctx.pesca();
      sq.gettoni -= 3;
      R.comprato[R.sq] = true;
      inserisci(sq.linea, b.id, null);
      ctx.toast(`Carta comprata: ${b.anno} – ${b.artista}`);
    },
    slot(ctx, R, d) { if (R.fase === 'ascolta') R.slot = Number(d.i); },
    nulla() {},
    salta(ctx, R) {
      const sq = ctx.S.squadre[R.sq];
      if (R.fase !== 'ascolta' || sq.gettoni < 1) return;
      sq.gettoni -= 1;
      ctx.stopAudio();
      R.fase = 'pesca';
    },
    cambia(ctx, R) { if (R.fase === 'ascolta') { ctx.stopAudio(); R.fase = 'pesca'; } },
    conferma(ctx, R) {
      if (R.fase !== 'ascolta' || R.slot == null) return;
      const altri = ctx.S.squadre.some((q, i) => i !== R.sq && q.gettoni >= 1);
      R.fase = !R.opz.coop && altri ? 'contesta' : 'rivela';
    },
    sfidante(ctx, R, d) { if (R.fase === 'contesta') R.sfida = { sq: Number(d.i), slot: null }; },
    slotSfida(ctx, R, d) { if (R.fase === 'contesta' && R.sfida && Number(d.i) !== R.slot) R.sfida.slot = Number(d.i); },
    confermaSfida(ctx, R) {
      if (R.fase !== 'contesta' || R.sfida?.slot == null) return;
      ctx.S.squadre[R.sfida.sq].gettoni -= 1;
      R.fase = 'rivela';
    },
    rivela(ctx, R) { if (R.fase === 'contesta') { R.sfida = null; R.fase = 'rivela'; } },
    ta(ctx, R, d) { if (R.fase === 'rivela') R.ta[d.i] = !R.ta[d.i]; },

    applica(ctx, R) {
      if (R.fase !== 'rivela') return; // protegge dal doppio tocco
      const S = ctx.S;
      const b = D.perId.get(R.brano);
      const sqA = S.squadre[R.sq];
      const req = (i, principale) => R.liv === 'facile' || (!!R.ta[i] && (R.liv !== 'maestro' || !principale || Number(R.annoDetto) === b.anno));
      const posOk = slotOk(sqA.linea, R.slot, b.anno);
      const vinceA = posOk && req(R.sq, true);
      const sfidaOk = !vinceA && R.sfida && slotOk(sqA.linea, R.sfida.slot, b.anno) && req(R.sfida.sq, false);

      if (vinceA) {
        inserisci(sqA.linea, b.id, R.slot);
        ctx.punti(R.sq, PUNTI_CARTA);
        R.esito = { ok: true, testo: R.opz.coop ? 'Giusto! La carta entra nella linea 🎉' : `${sqA.nome} conquista la carta! +${PUNTI_CARTA}` };
      } else if (sfidaOk) {
        inserisci(S.squadre[R.sfida.sq].linea, b.id, null);
        ctx.punti(R.sfida.sq, PUNTI_CARTA);
        R.esito = { ok: true, testo: `Contestazione vinta: la carta va a ${S.squadre[R.sfida.sq].nome}! +${PUNTI_CARTA}` };
      } else {
        R.esito = { ok: false, testo: posOk ? 'Posto giusto, ma titolo/artista/anno non bastano: carta scartata' : 'Posto sbagliato: carta scartata' };
      }
      if (R.opz.coop && !vinceA) { sqA.gettoni -= 1; R.esito.testo += ' · -1 ❤️'; }
      if (!R.opz.coop && R.liv === 'facile' && R.ta[R.sq]) sqA.gettoni = Math.min(MAX_GETTONI, sqA.gettoni + 1);
      ctx.suono(R.esito.ok ? 'giusto' : 'sbagliato');
      R.fase = 'esito';
    },

    avanti(ctx, R) {
      if (R.fase !== 'esito') return;
      const S = ctx.S;
      ctx.stopAudio();
      R.turniFatti += 1;
      const n = S.squadre.length;
      const arrivato = R.opz.obiettivo ? S.squadre.findIndex((q) => q.linea.length >= R.opz.obiettivo) : -1;
      if (R.opz.coop) {
        const sq = S.squadre[0];
        if (arrivato === 0) return ctx.fineRound({ coop: true, vinto: true });
        if (sq.gettoni <= 0) return ctx.fineRound({ coop: true, vinto: false });
      } else if (arrivato >= 0) {
        ctx.punti(arrivato, BONUS_OBIETTIVO);
        return ctx.fineRound();
      }
      if (R.opz.turni && R.turniFatti >= R.opz.turni * n) return ctx.fineRound();
      R.sq = (R.sq + 1) % n;
      nuovoTurno(R);
    },
  },
};
export default M;
