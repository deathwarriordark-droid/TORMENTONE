// Portale: catalogo canzoni (filtri, modifica, verifica video e anno) + stampa carte.
import { esc, nuovoId, toast } from '../util.js';
import { inEspansione, caricaEspansioni } from '../espansioni.js';
import { chiaveEsp } from '../modi.js';
import { totali, difficoltaReale, tempoMedio, esporta, importa } from '../statistiche.js';

let brani = [];
let espansioni = []; // dati/espansioni.json: mazzi espansione (filtro sul catalogo o elenco di codici)
let espSel = '';
let espHandle = null;
let espModificate = false;
let selId = null;
let fileHandle = null;
let modificato = false;
let stat = totali(); // statistiche delle partite per codice carta
const STELLE = (n) => '★'.repeat(n || 0);
const diversa = (b) => { const r = difficoltaReale(stat[b.id]); return r != null && r !== (b.difficolta || 2); };

const $ = (s) => document.querySelector(s);
const decennio = (a) => Math.floor(a / 10) * 10;
const chiave = (b) => `${b.artista}|${b.titolo}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9|]/g, '');
const idYoutube = (t) => (String(t).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/) || String(t).trim().match(/^([\w-]{11})$/) || [])[1] || '';

function segnaModificato(v = true) {
  modificato = v;
  $('#stato-file').innerHTML = v ? '<span class="avviso">● modifiche non salvate</span>' : (fileHandle ? `📄 ${esc(fileHandle.name)}` : 'dati/brani.json');
}
window.addEventListener('beforeunload', (e) => { if (modificato || espModificate) e.preventDefault(); });

// ---------- espansioni ----------
const espScelta = () => espansioni.find((e) => e.id === espSel);
const membri = (e) => brani.filter((b) => inEspansione(b, e));

function riempiEsp() {
  $('#f-esp').innerHTML = '<option value="">🧩 Nessuna espansione</option>' + espansioni.map((e) =>
    `<option value="${esc(e.id)}" ${e.id === espSel ? 'selected' : ''}>${esc(e.icona)} ${esc(e.nome)} (${membri(e).length})</option>`).join('') +
    '<option value="+">➕ Nuova espansione…</option>';
  $('#b-salva-esp').innerHTML = espModificate ? '💾 Salva espansioni <span class="avviso">●</span>' : '💾 Salva espansioni';
}

function espCambiata() {
  espModificate = true;
  riempiEsp();
  disegnaTabella();
}

/** Sigla dell'espansione (va nell'indirizzo della stampa): dal nome, senza doppioni. */
function siglaLibera(nome, e) {
  const s = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'espansione';
  let id = s;
  for (let n = 2; espansioni.some((x) => x !== e && x.id === id); n++) id = s + n;
  return id;
}

// ---------- filtri ----------
function riempiFiltri() {
  const dec = [...new Set(brani.map((b) => decennio(b.anno)))].sort();
  $('#f-decennio').innerHTML = '<option value="">Tutti i decenni</option>' + dec.map((d) => `<option value="${d}">Anni ${d}</option>`).join('');
  const tag = [...new Set(brani.flatMap((b) => b.tag))].sort();
  $('#f-tag').innerHTML = '<option value="">Tutti i tag</option>' + tag.map((t) => `<option>${esc(t)}</option>`).join('');
}

function doppioni() {
  const conta = new Map();
  brani.forEach((b) => conta.set(chiave(b), (conta.get(chiave(b)) || 0) + 1));
  return conta;
}

function filtrati() {
  const t = $('#f-testo').value.trim().toLowerCase();
  const dec = $('#f-decennio').value;
  const tag = $('#f-tag').value;
  const lin = $('#f-lingua').value;
  const st = $('#f-stato').value;
  const dop = doppioni();
  return brani.filter((b) =>
    (!t || `${b.titolo} ${b.artista} ${b.id} ${b.anno}`.toLowerCase().includes(t)) &&
    (!dec || decennio(b.anno) === Number(dec)) &&
    (!tag || b.tag.includes(tag)) &&
    (!lin || (lin === 'it' ? b.lingua === 'it' : b.lingua !== 'it')) &&
    (st !== 'verificare' || b.daVerificare) &&
    (st !== 'senza' || !b.youtubeId) &&
    (st !== 'doppi' || dop.get(chiave(b)) > 1) &&
    (st !== 'esp' || (espScelta() && inEspansione(b, espScelta()))) &&
    (st !== 'uscite' || stat[b.id]?.u > 0) &&
    (st !== 'diverse' || diversa(b)))
    .sort((a, b) => a.anno - b.anno || a.artista.localeCompare(b.artista));
}

// ---------- tabella ----------
function disegnaTabella() {
  const lista = filtrati();
  const dop = doppioni();
  const e = espScelta();
  // con un'espansione scelta: colonna 🧩 per mettere o togliere le carte (solo se è un elenco)
  const cella = (b) => (!e ? '' : `<td><input type="checkbox" data-membro="${b.id}" ${inEspansione(b, e) ? 'checked' : ''} ${e.regola.codici ? '' : 'disabled title="Espansione a filtro: in 🧩 Espansione passa a Elenco per scegliere le carte una a una"'}></td>`);
  $('#conteggio').textContent = `${lista.length} di ${brani.length} · ${brani.filter((b) => b.daVerificare).length} da verificare${e ? ` · ${e.icona} ${membri(e).length} nell'espansione` : ''}`;
  $('#tabella').innerHTML = `<thead><tr>${e ? `<th title="${esc(e.nome)}">${esc(e.icona)}</th>` : ''}<th>Codice</th><th>Anno</th><th>Artista</th><th>Titolo</th><th>Tag</th><th>Spezzone</th><th title="Partite col buzzer: uscite · indovinate · risposte sbagliate · tempo medio delle risposte giuste">Partite</th><th title="Stelle (da YouTube) → difficoltà reale dalle partite, con almeno 3 uscite">Difficoltà</th><th>Video</th></tr></thead><tbody>${
    lista.map((b) => `<tr data-id="${b.id}" class="${b.id === selId ? 'sel' : ''}">${cella(b)}
      <td class="codice">${b.id}</td><td>${b.anno}</td><td>${esc(b.artista)}</td><td class="lungo">${esc(b.titolo)}${dop.get(chiave(b)) > 1 ? ' <span class="avviso" title="Possibile doppione">⚠</span>' : ''}</td>
      <td>${b.tag.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</td>
      <td>${b.tipo === 'continua' ? '🎤' : '🎵'} ${b.inizio || 0}–${b.fine || (b.inizio || 0) + 15}"</td>
      <td>${cellaPartite(stat[b.id])}</td><td>${cellaDifficolta(b)}</td>
      <td>${!b.youtubeId ? '<span class="errore">manca</span>' : b.daVerificare ? '<span class="avviso">da verificare</span>' : '✔'}</td></tr>`).join('')}</tbody>`;
}

function cellaPartite(c) {
  if (!c?.u) return '<span class="tenue">–</span>';
  const t = tempoMedio(c);
  return `${c.u}× · ✔${c.g} ✘${c.s}${t != null ? ` · ${t.toFixed(1)}s` : ''}`;
}

function cellaDifficolta(b) {
  const r = difficoltaReale(stat[b.id]);
  const stelle = STELLE(b.difficolta || 2);
  if (r == null) return `${stelle}`;
  return `${stelle} → <b class="${diversa(b) ? 'avviso' : ''}" title="Difficoltà reale dalle partite">${STELLE(r)}</b>`;
}

// ---------- editor ----------
function disegnaEditor() {
  const b = brani.find((x) => x.id === selId);
  if (!b) {
    $('#editor').innerHTML = `<h3>Nessuna canzone selezionata</h3>
      <p class="tenue">Clicca una riga per modificarla. Le canzoni trovate in automatico sono "da verificare": ascolta l'anteprima, controlla che sia la versione giusta e premi ✔ Verificato.</p>
      <p class="tenue">Ricorda di <b>salvare</b> sopra <code>dati/brani.json</code> quando hai finito.</p>`;
    return;
  }
  const lingue = ['it', 'en', 'es', 'fr', 'pt', 'de', 'altro'];
  $('#editor').innerHTML = `
    <div class="riga"><span class="codice" style="font-size:1.4em">${b.id}</span><span class="spazio"></span>
      ${b.daVerificare ? '<span class="avviso">da verificare</span>' : b.youtubeId ? '<span style="color:var(--verde)">verificato</span>' : ''}</div>
    <label>Titolo<input data-campo="titolo" value="${esc(b.titolo)}"></label>
    <label>Artista<input data-campo="artista" value="${esc(b.artista)}"></label>
    <div class="due">
      <label>Anno<input type="number" data-campo="anno" value="${b.anno}"></label>
      <label>Lingua<select data-campo="lingua">${lingue.map((l) => `<option ${l === b.lingua ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <div class="riga"><button class="btn-piccolo" data-a="musicbrainz">📅 Controlla anno (MusicBrainz)</button><span id="mb" class="tenue"></span></div>
    <label>Tag (separati da virgola)<input data-campo="tag" value="${esc(b.tag.join(', '))}" placeholder="sanremo, estate, amore, rock…"></label>
    <label>Video YouTube (link o codice)<input data-campo="youtubeId" value="${esc(b.youtubeId)}"></label>
    <button class="btn-piccolo" data-a="cercaYt">🔎 Cerca su YouTube</button>
    <h3 style="margin:.4em 0 0">Spezzone della carta</h3>
    <label>Modalità<select data-campo="tipo">
      <option value="indovina" ${b.tipo !== 'continua' ? 'selected' : ''}>🎵 Indovina titolo e artista</option>
      <option value="continua" ${b.tipo === 'continua' ? 'selected' : ''}>🎤 Continua il testo (si ferma prima della frase da cantare)</option>
    </select></label>
    <div class="due">
      <label>Inizio (secondi)<input type="number" min="0" data-campo="inizio" value="${b.inizio || 0}"></label>
      <label>Fine (secondi)<input type="number" min="0" data-campo="fine" value="${b.fine || (b.inizio || 0) + 15}"></label>
    </div>
    ${b.nota ? `<p class="tenue">🤖 ${esc(b.nota)}</p>` : ''}
    ${b.youtubeId ? `<button class="btn-piccolo" data-a="provaSpezzone">▶ Prova lo spezzone (${(b.fine || (b.inizio || 0) + 15) - (b.inizio || 0)}")</button>
      <iframe class="anteprima" id="anteprima" src="https://www.youtube-nocookie.com/embed/${b.youtubeId}?start=${b.inizio || 0}&end=${b.fine || (b.inizio || 0) + 15}" allow="autoplay; encrypted-media" allowfullscreen></iframe>` : '<p class="errore">Nessun video: senza video la carta non si può giocare.</p>'}
    <div class="riga">
      <button class="btn-ok" data-a="verificato" ${b.youtubeId ? '' : 'disabled'}>✔ Verificato</button>
      <button class="btn-no btn-piccolo" data-a="elimina">${b.ritirata ? '↩ Rimetti in gioco' : '🗄 Ritira dal mazzo'}</button>
    </div>`;
}

function disegna() { disegnaTabella(); disegnaEditor(); }

// ---------- azioni ----------
const AZ = {
  espModifica() {
    const e = espScelta();
    if (!e) { toast('Scegli un\'espansione o creane una nuova'); return; }
    const r = e.regola;
    const tag = [...new Set(brani.flatMap((b) => b.tag))].sort();
    const dec = [...new Set(brani.map((b) => decennio(b.anno)))].sort();
    const filtro = `<div class="riga">
      <select data-esp-campo="tag"><option value="">Qualsiasi tag</option>${tag.map((t) => `<option ${r.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <select data-esp-campo="decennio"><option value="">Qualsiasi decennio</option>${dec.map((d) => `<option value="${d}" ${Number(r.decennio) === d ? 'selected' : ''}>Anni ${d}</option>`).join('')}</select>
      <select data-esp-campo="lingua"><option value="">Qualsiasi lingua</option><option value="it" ${r.lingua === 'it' ? 'selected' : ''}>Italiane</option><option value="estero" ${r.lingua === 'estero' ? 'selected' : ''}>Straniere</option></select></div>`;
    const elenco = `<p class="tenue">Spunta le carte nella colonna ${esc(e.icona)} della tabella, oppure:</p>
      <div class="riga"><button class="btn-piccolo" data-a="espAggiungi">➕ Aggiungi le filtrate ora</button><button class="btn-piccolo" data-a="espTogli">➖ Togli le filtrate ora</button></div>`;
    $('#modale').innerHTML = `<div class="finestra pannello colonna">
      <h2>🧩 Mazzo espansione</h2>
      <label class="colonna">Nome<input data-esp-campo="nome" value="${esc(e.nome)}"></label>
      <div class="riga"><label class="colonna">Icona<input data-esp-campo="icona" value="${esc(e.icona)}" style="width:5em"></label>
        <label class="colonna">Colore del retro<input type="color" data-esp-campo="colore" value="${esc(e.colore)}" style="width:5em;height:2.8em;padding:.2em"></label></div>
      <label class="riga"><input type="radio" name="esp-regola" value="filtro" ${r.codici ? '' : 'checked'}> Filtro sul catalogo (le canzoni nuove entrano da sole)</label>
      <label class="riga"><input type="radio" name="esp-regola" value="elenco" ${r.codici ? 'checked' : ''}> Elenco di carte scelte a mano</label>
      ${r.codici ? elenco : filtro}
      <p><b>${membri(e).length} carte</b> · i codici restano quelli: una canzone può stare in più mazzi.</p>
      <h3>🧭 Modalità mazzo</h3>
      <p class="tenue small">Carta modalità <b>M/${esc(chiaveEsp(e))}</b>, stampata col mazzo: nel lettore valgono solo queste carte. Campi vuoti: come la Classica.</p>
      ${[['consegna', 'Consegna', 'segue la carta: indovina o continua'], ['punti', 'Punti', 'come la Classica'], ['bonus', 'Bonus', 'es. +1 se indovini anche l\'anno']].map(([k, n, ph]) =>
        `<label class="colonna">${n}<input data-esp-campo="regole.${k}" value="${esc(e.regole?.[k] ?? '')}" placeholder="${esc(ph)}"></label>`).join('')}
      <div class="riga"><button class="btn-no btn-piccolo" data-a="espElimina">🗑 Elimina</button><span class="spazio"></span>
        <button class="btn-giallo" data-a="espStampa">🖨️ Stampa il mazzo</button><button class="btn-pri" data-a="chiudiModale">Fatto</button></div>
    </div>`;
  },
  espAggiungi() {
    const c = espScelta().regola.codici;
    filtrati().forEach((b) => { if (!c.includes(b.id)) c.push(b.id); });
    espCambiata();
    AZ.espModifica();
  },
  espTogli() {
    const via = new Set(filtrati().map((b) => b.id));
    const r = espScelta().regola;
    r.codici = r.codici.filter((id) => !via.has(id));
    espCambiata();
    AZ.espModifica();
  },
  espElimina() {
    const e = espScelta();
    if (!e || !confirm(`Eliminare l'espansione "${e.nome}"? Le carte restano nel catalogo.`)) return;
    espansioni = espansioni.filter((x) => x !== e);
    espSel = '';
    $('#modale').innerHTML = '';
    espCambiata();
  },
  espStampa() { AZ.apriStampa(null, true); },
  async salvaEsp() {
    const testo = JSON.stringify(espansioni, (k, v) => (k === 'nuova' ? undefined : v), 1);
    try {
      if (!espHandle && window.showSaveFilePicker) {
        espHandle = await window.showSaveFilePicker({ suggestedName: 'espansioni.json', types: [{ description: 'Espansioni', accept: { 'application/json': ['.json'] } }] });
      }
      if (espHandle) {
        const w = await espHandle.createWritable();
        await w.write(testo);
        await w.close();
      } else {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([testo], { type: 'application/json' })), download: 'espansioni.json' });
        a.click();
      }
      espansioni.forEach((e) => delete e.nuova);
      espModificate = false;
      riempiEsp();
      toast('Espansioni salvate ✔');
    } catch { /* annullato */ }
  },
  async apri() {
    if (!window.showOpenFilePicker) return toast('Usa Chrome o Edge per aprire e salvare direttamente il file');
    try {
      [fileHandle] = await window.showOpenFilePicker({ types: [{ description: 'Catalogo', accept: { 'application/json': ['.json'] } }] });
      brani = JSON.parse(await (await fileHandle.getFile()).text());
      selId = null;
      riempiFiltri();
      segnaModificato(false);
      disegna();
    } catch { /* annullato */ }
  },
  async salva() {
    const testo = JSON.stringify(brani, null, 1);
    try {
      if (!fileHandle && window.showSaveFilePicker) {
        fileHandle = await window.showSaveFilePicker({ suggestedName: 'brani.json', types: [{ description: 'Catalogo', accept: { 'application/json': ['.json'] } }] });
      }
      if (fileHandle) {
        const w = await fileHandle.createWritable();
        await w.write(testo);
        await w.close();
      } else {
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([testo], { type: 'application/json' })), download: 'brani.json' });
        a.click();
      }
      segnaModificato(false);
      toast('Salvato ✔');
    } catch { /* annullato */ }
  },
  nuovo() {
    const b = { id: nuovoId(new Set(brani.map((x) => x.id))), titolo: 'Nuova canzone', artista: '', anno: new Date().getFullYear(), lingua: 'it', tag: [], youtubeId: '', inizio: 0 };
    brani.push(b);
    selId = b.id;
    $('#f-testo').value = b.id;
    segnaModificato();
    disegna();
  },
  elimina() {
    // Le carte non si cancellano mai: un codice già stampato deve continuare a funzionare.
    const b = brani.find((x) => x.id === selId);
    if (!b) return;
    b.ritirata = !b.ritirata;
    segnaModificato();
    disegna();
  },
  verificato() {
    const b = brani.find((x) => x.id === selId);
    if (!b) return;
    delete b.daVerificare;
    segnaModificato();
    // passa alla prossima da verificare, se si sta lavorando su quelle
    const lista = filtrati();
    selId = $('#f-stato').value === 'verificare' ? lista[0]?.id ?? null : selId;
    disegna();
  },
  provaSpezzone() {
    const f = $('#anteprima');
    if (f) f.src = f.src.replace(/&autoplay=1$/, '') + '&autoplay=1';
  },
  cercaYt() {
    const b = brani.find((x) => x.id === selId);
    if (b) window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${b.artista} ${b.titolo}`)}`, '_blank');
  },
  async musicbrainz() {
    const b = brani.find((x) => x.id === selId);
    const out = $('#mb');
    if (!b) return;
    out.textContent = 'Cerco…';
    try {
      const q = `recording:"${b.titolo.replace(/"/g, '')}" AND artist:"${b.artista.replace(/"/g, '')}"`;
      const r = await fetch(`https://musicbrainz.org/ws/2/recording?fmt=json&limit=40&query=${encodeURIComponent(q)}`).then((x) => x.json());
      const anni = (r.recordings || []).filter((x) => x.score >= 90 && x['first-release-date']).map((x) => Number(x['first-release-date'].slice(0, 4)));
      if (!anni.length) { out.textContent = 'Nessun risultato sicuro'; return; }
      const min = Math.min(...anni);
      out.innerHTML = min === b.anno ? `✔ prima uscita ${min}` : `<span class="avviso">prima uscita: ${min}</span> <button class="btn-piccolo" data-a="usaAnno" data-anno="${min}">Usa</button>`;
    } catch {
      out.textContent = 'MusicBrainz non raggiungibile';
    }
  },
  usaAnno(d) {
    const b = brani.find((x) => x.id === selId);
    if (!b) return;
    b.anno = Number(d.anno);
    segnaModificato();
    disegna();
  },
  apriStampa(_, espStampa = false) {
    const filtrate = filtrati().filter((b) => b.youtubeId && !b.ritirata);
    const tutte = brani.filter((b) => b.youtubeId && !b.ritirata);
    const base = localStorage.getItem('tormentone.base') || location.href.replace(/admin\.html.*$/, 'index.html');
    $('#modale').innerHTML = `<div class="finestra pannello colonna">
      <h2>Stampa carte musicali</h2>
      <label class="riga"><input type="radio" name="quali" value="tutte" ${espStampa ? '' : 'checked'}> Tutte (${tutte.length})</label>
      <label class="riga"><input type="radio" name="quali" value="filtrate"> Solo quelle filtrate ora (${filtrate.length})</label>
      ${espScelta() ? `<label class="riga"><input type="radio" name="quali" value="esp" ${espStampa ? 'checked' : ''}> Mazzo espansione ${esc(espScelta().icona)} ${esc(espScelta().nome)} (${membri(espScelta()).filter((b) => b.youtubeId && !b.ritirata).length}), con il suo retro</label>` : ''}
      <label class="colonna">Indirizzo del gioco (finisce nel QR, non cambiarlo più dopo aver stampato)<input id="s-base" value="${esc(base)}"></label>
      <p id="s-avviso" class="avviso"></p>
      <label class="riga"><input type="checkbox" id="s-eco"> Risparmia inchiostro (sfondo bianco)</label>
      <p class="tenue">Si apre la pagina di stampa con la grafica scelta in 🎨 Grafica carte. Solo fronte: la soluzione si vede solo nell'app.</p>
      <div class="riga"><button data-a="chiudiModale">Annulla</button><span class="spazio"></span><button class="btn-pri" data-a="stampa">🖨️ Apri la stampa</button></div>
    </div>`;
    const avvisa = () => {
      const v = $('#s-base').value;
      $('#s-avviso').textContent = /localhost|127\.0\.0\.1/.test(v) ? '⚠ I telefoni non raggiungono "localhost": metti l\'indirizzo pubblico (GitHub Pages).' : '';
    };
    $('#s-base').oninput = avvisa;
    avvisa();
  },
  chiudiModale() { $('#modale').innerHTML = ''; },
  statEsporta() {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([esporta()], { type: 'application/json' })),
      download: `tormentone-statistiche-${new Date().toISOString().slice(0, 10)}.json`,
    });
    a.click();
  },
  statImporta() { $('#stat-file').click(); },
  stampa() {
    const base = $('#s-base').value.trim();
    const quali = document.querySelector('input[name="quali"]:checked').value;
    if (quali === 'esp' && espModificate) { toast('Prima salva le espansioni sopra dati/espansioni.json'); return; }
    localStorage.setItem('tormentone.base', base);
    const p = new URLSearchParams({ mazzo: quali === 'esp' ? `esp-${espSel}` : 'musica', base });
    if (quali === 'filtrate') {
      p.set('ids', filtrati().filter((b) => b.youtubeId && !b.ritirata).map((b) => b.id).join(','));
    }
    if ($('#s-eco').checked) p.set('eco', '');
    $('#modale').innerHTML = '';
    window.open('stampa.html?' + p, '_blank');
  },
};

document.addEventListener('click', (e) => {
  const m = e.target.closest('[data-membro]');
  if (m) { // carta dentro/fuori dall'espansione (elenco)
    const r = espScelta().regola;
    r.codici = m.checked ? [...r.codici, m.dataset.membro] : r.codici.filter((id) => id !== m.dataset.membro);
    espCambiata();
    return;
  }
  const riga = e.target.closest('tr[data-id]');
  if (riga) { selId = riga.dataset.id; disegna(); return; }
  const el = e.target.closest('[data-a]');
  if (el && AZ[el.dataset.a]) AZ[el.dataset.a](el.dataset);
});

document.addEventListener('input', (e) => {
  const ec = e.target.closest('[data-esp-campo]');
  if (ec) {
    const esp = espScelta();
    const k = ec.dataset.espCampo;
    if (k === 'nome' || k === 'icona' || k === 'colore') {
      esp[k] = ec.value;
      if (k === 'nome' && esp.nuova) espSel = esp.id = siglaLibera(ec.value, esp);
    } else if (k.startsWith('regole.')) { // regole della modalità mazzo: { consegna, punti, bonus }, tutte facoltative
      const r = (esp.regole ??= {});
      const c = k.slice(7);
      if (ec.value.trim()) r[c] = ec.value.trim(); else delete r[c];
      if (!Object.keys(r).length) delete esp.regole;
    } else if (ec.value) esp.regola[k] = k === 'decennio' ? Number(ec.value) : ec.value;
    else delete esp.regola[k];
    espCambiata();
    if (ec.tagName === 'SELECT') AZ.espModifica(); // aggiorna il conteggio
    return;
  }
  const el = e.target.closest('[data-campo]');
  if (el) {
    const b = brani.find((x) => x.id === selId);
    if (!b) return;
    const k = el.dataset.campo;
    if (k === 'anno' || k === 'inizio' || k === 'fine') b[k] = Number(el.value) || 0;
    else if (k === 'tag') b.tag = el.value.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    else if (k === 'youtubeId') { b.youtubeId = idYoutube(el.value); b.daVerificare = true; }
    else b[k] = el.value;
    segnaModificato();
    disegnaTabella();
    return;
  }
  if (e.target.closest('.filtri')) disegnaTabella();
});
document.addEventListener('change', async (e) => {
  if (e.target.id === 'stat-file') {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const n = importa(await f.text());
      stat = totali();
      disegnaTabella();
      toast(n ? `Statistiche unite: ${n} telefon${n > 1 ? 'i' : 'o'} aggiornat${n > 1 ? 'i' : 'o'}` : 'Niente di nuovo in questo file');
    } catch (err) {
      toast(err.message || 'File non valido');
    }
    return;
  }
  if (e.target.id === 'f-esp') {
    if (e.target.value === '+') {
      const nuova = { id: '', nome: 'Nuova espansione', icona: '🎶', colore: '#7b3fe4', regola: { codici: [] }, nuova: true };
      nuova.id = siglaLibera(nuova.nome, nuova);
      espansioni.push(nuova);
      espSel = nuova.id;
      espCambiata();
      AZ.espModifica();
    } else { espSel = e.target.value; disegnaTabella(); }
    return;
  }
  if (e.target.name === 'esp-regola') { // filtro ↔ elenco: l'elenco parte dalle carte che il filtro prendeva
    const esp = espScelta();
    esp.regola = e.target.value === 'elenco' ? { codici: membri(esp).map((b) => b.id) } : {};
    espCambiata();
    AZ.espModifica();
    return;
  }
  if (e.target.closest('.filtri')) disegnaTabella();
  // ricarica l'anteprima quando cambia il video o il secondo di partenza
  if (e.target.matches('[data-campo="youtubeId"], [data-campo="inizio"], [data-campo="fine"], [data-campo="tipo"], [data-campo="lingua"]')) disegnaEditor();
});

(async function avvio() {
  try {
    brani = await fetch('dati/brani.json', { cache: 'no-cache' }).then((r) => r.json());
  } catch {
    document.body.innerHTML = '<p style="padding:2em">Apri il portale da un server locale: <code>python -m http.server</code> nella cartella del gioco.</p>';
    return;
  }
  espansioni = await caricaEspansioni();
  riempiFiltri();
  riempiEsp();
  segnaModificato(false);
  disegna();
})();
