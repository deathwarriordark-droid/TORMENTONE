// Pagina del giocatore: si collega alla stanza del banco e manda il "buzz".
import { esc } from './util.js';
import { scoppio } from './effetti.js';
const PREFISSO = 'tormentone-buzz-';
const $ = (s) => document.querySelector(s);
let conn = null;
let peer = null;
let nome = localStorage.getItem('tormentone.nome') || '';
let codice = (location.hash.slice(1) || '').toUpperCase();
let stato = { stato: 'attesa' };
let esito = null; // "✔ Giusto!" / "✘ Sbagliato" per un paio di secondi (senza game master)

$('#nome').value = nome;
$('#stanza').value = codice;

function mostra() {
  const s = stato;
  let vista = 'attesa';
  let msg = 'Aspetta la prossima canzone…';
  if (!conn?.open) { msg = 'Collegamento al banco…'; }
  else if (s.stato === 'armato' && s.escluso) { vista = 'escluso'; msg = 'Hai già risposto: tocca agli altri'; }
  else if (s.stato === 'armato') { vista = 'armato'; msg = 'PRENOTATI!'; }
  else if (s.stato === 'preso' && s.tuo) { vista = 'mio'; msg = 'Tocca a te: rispondi!'; }
  else if (s.stato === 'preso' && s.posizione) { vista = 'altro'; msg = `Risponde ${s.primo} · tu sei ${s.posizione}° in coda`; }
  else if (s.stato === 'preso' && !s.escluso) { vista = 'armato'; msg = `Risponde ${s.primo}: prenotati per il turno dopo!`; }
  else if (s.stato === 'preso') { vista = 'altro'; msg = `Risponde ${s.primo}`; }
  if (!(s.stato === 'preso' && s.tuo)) $('#scelte').hidden = true;
  $('#pulsante').hidden = !$('#scelte').hidden;
  document.body.dataset.s = vista;
  $('#pulsante').textContent = vista === 'mio' ? 'TOCCA A TE!' : 'BUZZ';
  $('#msg').textContent = esito || msg;
  $('#info').textContent = `${nome} · stanza ${codice} · ${s.punti ?? 0} punti`;
}

function collega() {
  peer ??= new window.Peer();
  let attesa = null;
  const riprova = (ms) => { clearTimeout(attesa); attesa = setTimeout(vai, ms); }; // un solo tentativo in attesa
  const vai = () => {
    try { conn?.close(); } catch { /* già chiusa */ } // prima di riprovare: niente connessioni lasciate aperte
    riprova(8000); // una chiamata persa (banco che si sta riaprendo) non dà errore: senza scadenza si resta appesi
    const c = peer.connect(PREFISSO + codice, { reliable: true });
    conn = c;
    conn.on('open', () => { clearTimeout(attesa); conn.send({ tipo: 'ciao', nome }); mostra(); });
    conn.on('data', (m) => {
      if (m?.tipo === 'scelte') { mostraScelte(m); return; }
      if (m?.tipo === 'esito') {
        esito = m.ok ? '✔ Giusto! +1' : '✘ Sbagliato';
        navigator.vibrate?.(m.ok ? [60, 40, 60] : 300);
        if (m.ok) scoppio($('#msg'), 40);
        setTimeout(() => { esito = null; mostra(); }, 2500);
        mostra();
        return;
      }
      if (m?.tipo !== 'stato') return;
      const prima = stato;
      stato = m;
      if (m.stato === 'preso' && m.tuo && !(prima.stato === 'preso' && prima.tuo)) navigator.vibrate?.([80, 40, 200]);
      if (m.stato === 'armato' && prima.stato !== 'armato') navigator.vibrate?.(40);
      mostra();
    });
    c.on('close', () => { if (c !== conn) return; mostra(); riprova(2000); }); // il banco si è ricaricato: si riprova
  };
  if (peer.open) vai(); else peer.on('open', vai);
  peer.on('disconnected', () => { try { peer.reconnect(); } catch { /* chiuso */ } }); // come il banco
  peer.on('error', (e) => {
    $('#msg').textContent = e.type === 'peer-unavailable' ? 'Stanza non trovata: controlla il codice o riapri il buzzer sul banco' : 'Problema di rete, riprovo…';
    if (e.type === 'peer-unavailable') riprova(3000);
  });
  mostra();
}

/** Modalità senza game master: chi si è prenotato sceglie tra le risposte mandate dal banco. */
function mostraScelte(m) {
  const box = $('#scelte');
  box.innerHTML = `<p class="domanda">${esc(m.domanda)}</p>` +
    m.opzioni.map((o) => `<button class="scelta" data-i="${o.i}">${esc(o.testo)}</button>`).join('');
  box.hidden = false;
  navigator.vibrate?.([80, 40, 200]);
  mostra();
}
$('#scelte').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]');
  if (!b || !conn?.open) return;
  conn.send({ tipo: 'scelta', i: Number(b.dataset.i) });
  $('#scelte').querySelectorAll('button').forEach((x) => { x.disabled = true; });
  b.classList.add('scelto');
});

$('#entra').onsubmit = (e) => {
  e.preventDefault();
  nome = $('#nome').value.trim();
  codice = $('#stanza').value.trim().toUpperCase();
  if (!nome || codice.length !== 4) return;
  localStorage.setItem('tormentone.nome', nome);
  history.replaceState(null, '', '#' + codice);
  $('#entra').hidden = true;
  $('#gioco').hidden = false;
  collega();
};

// pointerdown: scatta al primo contatto del dito, senza aspettare che si alzi
$('#pulsante').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (conn?.open && stato.stato !== 'attesa' && !stato.escluso && !stato.posizione) { conn.send({ tipo: 'buzz' }); navigator.vibrate?.(30); }
});

if (nome && codice.length === 4) $('#entra').requestSubmit();
