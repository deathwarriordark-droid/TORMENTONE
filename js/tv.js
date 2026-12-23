// Schermo TV: si collega alla stanza del buzzer come "schermo" (non gioca, non si prenota)
// e mostra in grande buzzer, coda, classifica, timer. La soluzione arriva dal banco solo dopo il Rivela.
import { esc } from './util.js';
import { prima, dopo, salta, scoppio } from './effetti.js';

const PREFISSO = 'tormentone-buzz-';
const $ = (s) => document.querySelector(s);
let codice = (location.hash.slice(1) || '').toUpperCase();
let peer = null;
let conn = null;
let st = null; // ultimo stato ricevuto dal banco
let fineTimer = null;

const GETTONI = [['ind', '🎵'], ['con', '🎤'], ['bot', '⚡'], ['mim', '🎭']]; // come CAT_TRIVIA in kit.js
const sec = (ms) => (ms / 1000).toFixed(2).replace('.', ',') + ' s';

let solMostrata = null; // il sipario si apre una volta sola per soluzione
$('#vu').innerHTML = Array.from({ length: 13 }, (_, i) => `<i style="--n:${(i * 5) % 7}"></i>`).join('');

function disegna() {
  $('#info').textContent = `Stanza ${codice}${st ? ` · ${st.giocatori} giocatori` : ''}`;
  if (!conn?.open || !st) { $('#stato').textContent = 'Collegamento al banco…'; $('#stato').className = ''; return; }
  $('#modo').textContent = `${st.modo?.icona ?? ''} ${st.modo?.nome ?? ''}`;
  $('#modo').style.background = st.modo?.colore || ''; // mazzo espansione: il suo colore
  $('#carta').hidden = !st.carta || !!st.modo?.senzaCarte;
  $('#carta').textContent = `Carta ${st.carta}`;
  const scritta = $('#stato').textContent;
  prima();

  let stato = '';
  let sotto = '';
  if (st.stato === 'armato') { stato = '🔔 Prenotatevi!'; sotto = st.carta ? st.modo?.chiede : ''; }
  else if (st.stato === 'preso') { stato = `🙋 ${st.primo}`; sotto = st.senzaGM ? 'sceglie la risposta sul suo telefono…' : 'risponde!'; }
  else if (st.soluzione) { stato = 'Soluzione'; }
  else if (st.carta) { stato = '⏳ Tocca al banco'; sotto = 'La soluzione arriva col Rivela'; }
  else if (st.modo?.senzaCarte) { stato = '🎧 Si comincia…'; sotto = 'Il banco fa partire la prima canzone'; }
  else { stato = '🃏 Prossima carta…'; sotto = 'Il banco inquadra la carta'; }
  $('#stato').textContent = stato;
  $('#stato').className = st.stato;
  $('#sotto').textContent = sotto || '';

  const s = st.soluzione;
  const inOnda = st.stato === 'armato' && !!st.carta && !s;
  $('#onair').classList.toggle('on', inOnda);
  $('#palco').classList.toggle('vivo', inOnda);
  $('#palco').hidden = !s && st.stato === 'preso'; // risponde qualcuno: tutto lo spazio al nome e alla coda
  $('.disco-tv').hidden = !!s;
  $('#coda').classList.toggle('fila', !$('#palco').hidden);
  $('#vu').hidden = !!s;
  $('#sol').hidden = !s;
  const chiave = s ? `${st.carta}|${s.titolo}` : null;
  if (chiave !== solMostrata) {
    solMostrata = chiave;
    $('#palco').classList.remove('sipario');
    if (s) {
      void $('#palco').offsetWidth; // riparte da sipario aperto
      $('#palco').classList.add('sipario');
      setTimeout(() => { if (solMostrata === chiave) scoppio($('#palco'), 70); }, 1200);
    }
  }
  if (s) $('#sol').innerHTML = `<div class="etichetta">🎵 Titolo</div><div class="titolo">${esc(s.titolo)}</div>
    <div class="etichetta">🎤 Cantante</div><div class="artista">${esc(s.artista)}</div><div class="anno">📅 ${esc(s.anno)}</div>`;

  const esclusi = new Set(st.esclusi || []);
  const primoMs = st.coda[0]?.ms ?? 0;
  $('#coda').innerHTML = st.coda.map((c, i) => `<li data-flip="coda-${esc(c.nome)}" class="${c.nome === st.primo ? 'risponde' : ''} ${esclusi.has(c.nome) ? 'fuori' : ''}">
    <b>${i + 1}°</b> ${esc(c.nome)}<span class="ms">${i ? '+' + sec(c.ms - primoMs) : sec(c.ms)}</span></li>`).join('');

  const tr = st.trivia; // Trivia "Il Vinile": al posto dei punti, i gettoni di ogni squadra e chi è di turno
  if (tr && st.stato === 'attesa' && !st.carta) { $('#stato').textContent = `💿 Turno di ${tr.turno ?? '…'}`; $('#sotto').textContent = `tiro ${tr.tiro} di 3`; }
  $('#tit-classifica').textContent = tr ? '💿 Gettoni' : '🏆 Classifica';
  $('#classifica').classList.toggle('trivia', !!tr);
  const cl = Object.entries(st.punti || {}).sort((a, b) => b[1] - a[1]).slice(0, 10);
  $('#classifica').innerHTML = (tr
    ? Object.keys(st.punti || {}).map((n) => `<li data-flip="cl-${esc(n)}" class="${n === tr.turno ? 'turno' : ''}"><b>${esc(n)}</b><span class="gettoni">${GETTONI.map(([c, i]) =>
      `<i class="${(tr.gettoni[n] || []).includes(c) ? 'on' : ''}">${i}</i>`).join('')}</span></li>`).join('')
    : cl.map(([n, p], i) => `<li data-flip="cl-${esc(n)}"><span>${i + 1}.</span><b>${esc(n)}</b><span class="num">${p}</span></li>`).join(''))
    || '<li class="tenue">Ancora nessuno</li>';
  dopo('tv');
  if ($('#stato').textContent !== scritta) salta($('#stato'));
  tick();
}

function tick() {
  const t = st?.timer;
  const el = $('#timer');
  el.hidden = !t?.visibile;
  if (el.hidden) return;
  const ms = fineTimer ? Math.max(0, fineTimer - Date.now()) : t.resto;
  const s = Math.ceil(ms / 1000);
  el.textContent = s > 0 ? `⏱ ${s}` : '⏱ TEMPO!';
  el.classList.toggle('urgente', s <= 5);
}
setInterval(tick, 200);

function collega() {
  peer ??= new window.Peer();
  let attesa = null;
  const riprova = (ms) => { clearTimeout(attesa); attesa = setTimeout(vai, ms); }; // un solo tentativo in attesa
  const vai = () => {
    try { conn?.close(); } catch { /* già chiusa */ } // prima di riprovare: niente connessioni lasciate aperte
    riprova(8000); // una chiamata persa (banco che si sta riaprendo) non dà errore: senza scadenza si resta appesi
    const c = peer.connect(PREFISSO + codice, { reliable: true });
    conn = c;
    conn.on('open', () => { clearTimeout(attesa); conn.send({ tipo: 'ciao', ruolo: 'schermo' }); disegna(); });
    conn.on('data', (m) => {
      if (m?.tipo !== 'tv') return;
      st = m;
      fineTimer = m.timer?.corre ? Date.now() + m.timer.resto : null;
      disegna();
    });
    c.on('close', () => { if (c !== conn) return; disegna(); riprova(2000); }); // il banco si è ricaricato: si riprova
  };
  if (peer.open) vai(); else peer.on('open', vai);
  peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* chiuso */ } }); // come il banco
  peer.on('error', (e) => {
    $('#stato').textContent = e.type === 'peer-unavailable' ? 'Stanza non trovata: apri il buzzer sul banco' : 'Problema di rete, riprovo…';
    if (e.type === 'peer-unavailable') riprova(3000);
  });
  disegna();
}

// schermo sempre acceso (se il browser lo permette; altrimenti riprova al tocco su "schermo intero")
const tieniAcceso = () => navigator.wakeLock?.request('screen').catch(() => {});

function entra() {
  $('#entra').hidden = true;
  $('#tv').hidden = false;
  history.replaceState(null, '', '#' + codice);
  tieniAcceso();
  collega();
}

$('#entra form').onsubmit = (e) => {
  e.preventDefault();
  codice = $('#stanza').value.trim().toUpperCase();
  if (codice.length === 4) entra();
};
$('#schermo-intero').onclick = () => { tieniAcceso(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); };

$('#stanza').value = codice;
if (codice.length === 4) entra();
