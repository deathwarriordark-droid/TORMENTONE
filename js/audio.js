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
const lettore = new Audio(); // secondo lettore, per i file audio diretti (anteprime): niente YouTube, niente pubblicità

export let statoAudio = 'vuoto';

export const onAudio = (f) => { ascoltatore = f; };

export function imposta(s) {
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
          if (corrente?.file) return; // sta suonando un file: gli eventi in ritardo di YouTube non contano
          if (sbloccando) { // primo tocco: il player ha suonato in muto, ora è sbloccato
            if (e.data === 1) { sbloccando = false; player.pauseVideo(); player.unMute(); }
            return;
          }
          if (e.data === 1) { clearTimeout(guardia); imposta('suona'); }
          else if (e.data === 2) { imposta(aFine ? 'fine' : 'pausa'); aFine = false; }
          else if (e.data === 0) imposta('fine');
        },
        onError: () => { if (corrente?.file) return; clearTimeout(guardia); imposta('errore'); },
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
  if (statoAudio !== 'suona' || !corrente?.fine) return;
  if (corrente.file) {
    if (lettore.currentTime >= corrente.fine) { aFine = true; lettore.pause(); }
  } else if (player?.getCurrentTime?.() >= corrente.fine) {
    aFine = true;
    player.pauseVideo();
  }
}, 150);

// ---------- file audio diretti ----------
lettore.addEventListener('playing', () => { if (corrente?.file) { clearTimeout(guardia); imposta('suona'); } });
lettore.addEventListener('pause', () => { if (corrente?.file && statoAudio === 'suona') { imposta(aFine || lettore.ended ? 'fine' : 'pausa'); aFine = false; } });
lettore.addEventListener('ended', () => { if (corrente?.file) imposta('fine'); });
lettore.addEventListener('error', () => { if (corrente?.file) { clearTimeout(guardia); imposta('errore'); } });

function avviaLettore() {
  lettore.play().catch((e) => { if (e.name === 'NotAllowedError' && corrente?.file) imposta('bloccato'); }); // il browser vuole un tocco su ▶
}

/** Suona un file audio (url o blob) da "inizio" a "fine". Come suona(), va chiamata dentro un tocco. */
export function suonaFile(url, inizio = 0, fine = null) {
  clearTimeout(guardia);
  sbloccando = false;
  inCoda = null;
  const stesso = corrente?.file && corrente.videoId === url;
  corrente = { videoId: url, inizio, fine, file: true };
  aFine = false;
  imposta('carica');
  if (!stesso) lettore.src = url;
  lettore.currentTime = inizio;
  // la schermata di blocco del telefono non deve svelare il titolo
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: 'TORMENTONE' });
  avviaLettore();
  guardia = setTimeout(() => { if (statoAudio === 'carica') imposta('bloccato'); }, 8000);
}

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
  if (corrente?.file) {
    if (statoAudio === 'fine') lettore.currentTime = corrente.inizio;
    avviaLettore();
    return true;
  }
  if (!pronto || !corrente) return false;
  if (statoAudio === 'fine') player.seekTo(corrente.inizio, true);
  player.playVideo();
  return true;
}

export const pausa = () => (corrente?.file ? lettore.pause() : pronto && player.pauseVideo());

export function daCapo() {
  if (corrente?.file) { lettore.currentTime = corrente.inizio; avviaLettore(); return; }
  if (!pronto || !corrente) return;
  player.seekTo(corrente.inizio, true);
  player.playVideo();
}

export function stop() {
  clearTimeout(guardia);
  inCoda = null;
  corrente = null;
  lettore.pause();
  if (pronto) player.stopVideo();
  imposta('vuoto');
}

export const videoCorrente = () => corrente?.videoId ?? null;
