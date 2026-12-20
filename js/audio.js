// Player YouTube nascosto: l'iframe sta sotto l'app (vedi #yt-box in gioco.css),
// quindi nessuno vede titolo, copertina o video. Lo stato è esposto su body[data-audio].
let player = null;
let pronto = false;
let inCoda = null;
let guardia = null;
let ascoltatore = () => {};
let corrente = null; // { videoId, inizio, fine }
let aFine = false; // la pausa l'abbiamo data noi a fine spezzone
let sbloccando = false; // riproduzione muta di sblocco in corso

export let statoAudio = 'vuoto';

export const onAudio = (f) => { ascoltatore = f; };

function imposta(s) {
  statoAudio = s;
  document.body.dataset.audio = s;
  ascoltatore(s);
}

// YouTube scrive il titolo del brano nell'attributo title dell'iframe: lo cancelliamo.
function nascondiTitolo() {
  const f = document.querySelector('#yt-box iframe');
  if (f) { f.title = 'lettore'; f.tabIndex = -1; }
}

export function initAudio() {
  imposta('vuoto');
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('yt', {
      host: 'https://www.youtube-nocookie.com',
      width: 240,
      height: 240,
      playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, playsinline: 1, origin: location.origin },
      events: {
        onReady: () => {
          pronto = true;
          if (inCoda) { const c = inCoda; inCoda = null; suona(c.videoId, c.inizio, c.fine); }
        },
        onStateChange: (e) => {
          nascondiTitolo();
          if (sbloccando) { // primo tocco: il player ha suonato in muto, ora è sbloccato
            if (e.data === 1) { sbloccando = false; player.pauseVideo(); player.unMute(); }
            return;
          }
          if (e.data === 1) { clearTimeout(guardia); imposta('suona'); }
          else if (e.data === 2) { imposta(aFine ? 'fine' : 'pausa'); aFine = false; }
          else if (e.data === 0) imposta('fine');
        },
        onError: () => { clearTimeout(guardia); imposta('errore'); },
      },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => imposta('errore');
  document.head.append(s);
}

// Ferma lo spezzone quando arriva a "fine"
setInterval(() => {
  if (statoAudio === 'suona' && corrente?.fine && player?.getCurrentTime?.() >= corrente.fine) {
    aFine = true;
    player.pauseVideo();
  }
}, 150);

/**
 * Da chiamare DENTRO un tocco dell'utente, una volta sola: fa partire il player in muto e lo ferma.
 * Dopo, i brani delle carte scansionate partono subito senza altri tocchi.
 */
export function sblocca(videoId) {
  if (!pronto) { inCoda = null; return false; }
  sbloccando = true;
  player.mute();
  player.loadVideoById({ videoId, startSeconds: 0 });
  setTimeout(() => { if (sbloccando) { sbloccando = false; player.unMute(); } }, 6000);
  return true;
}

/** Va chiamata dentro un tocco dell'utente (i telefoni bloccano l'audio automatico). */
export function suona(videoId, inizio = 0, fine = null) {
  sbloccando = false;
  if (pronto) player.unMute();
  corrente = { videoId, inizio, fine };
  imposta('carica');
  if (!pronto) { inCoda = corrente; return; }
  player.loadVideoById({ videoId, startSeconds: inizio });
  clearTimeout(guardia);
  // Il player incorporato non dice se c'è una pubblicità: dopo 3 s avvisiamo, dopo 20 s proponiamo di cambiare.
  guardia = setTimeout(() => {
    if (statoAudio !== 'carica') return;
    imposta('attesa');
    guardia = setTimeout(() => { if (statoAudio === 'attesa') imposta('bloccato'); }, 17000);
  }, 3000);
}

export function play() {
  if (!pronto || !corrente) return false;
  if (statoAudio === 'fine') player.seekTo(corrente.inizio, true);
  player.playVideo();
  return true;
}

export const pausa = () => pronto && player.pauseVideo();

export function daCapo() {
  if (!pronto || !corrente) return;
  player.seekTo(corrente.inizio, true);
  player.playVideo();
}

export function stop() {
  clearTimeout(guardia);
  inCoda = null;
  corrente = null;
  if (pronto) player.stopVideo();
  imposta('vuoto');
}

export const videoCorrente = () => corrente?.videoId ?? null;
