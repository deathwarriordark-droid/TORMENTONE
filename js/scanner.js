// Lettore QR: usa BarcodeDetector se il browser lo offre, altrimenti jsQR (vendor/jsQR.js).
// C'è sempre l'alternativa del codice di 5 lettere stampato sotto il QR.
import { idDaTesto } from './util.js';
import { modoDaTesto } from './modi.js';

let flusso = null;
let attivo = false;

export function chiudiScanner() {
  attivo = false;
  flusso?.getTracks().forEach((t) => t.stop());
  flusso = null;
  document.getElementById('modale').innerHTML = '';
}

export async function apriScanner(onCodice) {
  const modale = document.getElementById('modale');
  modale.innerHTML = `
    <div class="finestra pannello colonna centro">
      <h2>Inquadra il QR</h2>
      <video class="scanner-video" playsinline muted></video>
      <p class="tenue" data-msg>Avvicina la carta alla fotocamera</p>
      <form class="riga centro" data-codice>
        <input class="codice-input" maxlength="5" placeholder="CODICE" autocomplete="off" autocapitalize="characters">
        <button class="btn-pri">OK</button>
      </form>
      <button data-chiudi>Annulla</button>
    </div>`;
  const fatto = (id) => { chiudiScanner(); onCodice(id); };
  modale.querySelector('[data-chiudi]').onclick = chiudiScanner;
  modale.querySelector('[data-codice]').onsubmit = (e) => {
    e.preventDefault();
    const id = idDaTesto(e.target.querySelector('input').value);
    if (id) fatto(id);
    else modale.querySelector('[data-msg]').textContent = 'Il codice ha 5 caratteri (lettere e numeri)';
  };

  const video = modale.querySelector('video');
  const msg = modale.querySelector('[data-msg]');
  try {
    flusso = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    video.remove();
    msg.textContent = 'Fotocamera non disponibile: scrivi il codice sotto il QR, oppure inquadra la carta con la fotocamera del telefono.';
    return;
  }
  video.srcObject = flusso;
  await video.play().catch(() => {});
  attivo = true;

  const rilevatore = 'BarcodeDetector' in window
    ? new BarcodeDetector({ formats: ['qr_code'] })
    : null;
  const tela = document.createElement('canvas');
  const c2d = tela.getContext('2d', { willReadFrequently: true });

  const ciclo = async () => {
    if (!attivo) return;
    let testo = null;
    if (video.readyState >= 2) {
      try {
        if (rilevatore) {
          testo = (await rilevatore.detect(video))[0]?.rawValue ?? null;
        } else if (window.jsQR) {
          const w = (tela.width = video.videoWidth);
          const h = (tela.height = video.videoHeight);
          c2d.drawImage(video, 0, 0, w, h);
          testo = window.jsQR(c2d.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
        }
      } catch { /* frame non leggibile: si riprova */ }
    }
    const id = testo && idDaTesto(testo);
    if (id) { navigator.vibrate?.(60); fatto(id); return; }
    if (testo) msg.textContent = 'Questo QR non è una carta del gioco';
    setTimeout(ciclo, 150);
  };
  ciclo();
}

// ---------- Scanner continuo del lettore carte ----------
// La fotocamera resta accesa per tutta la partita: tra una carta e l'altra si ferma solo la ricerca.
let flussoL = null;
let cercando = false;
const rilevatoreL = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;

export async function accendiCamera() {
  if (flussoL?.active) return true;
  try {
    flussoL = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false,
    });
    return true;
  } catch {
    flussoL = null;
    return false;
  }
}

export function spegniCamera() {
  cercando = false;
  flussoL?.getTracks().forEach((t) => t.stop());
  flussoL = null;
}

export const cameraAccesa = () => !!flussoL?.active;

/**
 * Collega la fotocamera a un <video> della pagina e cerca un QR del gioco (carta musicale o carta modalità).
 * onTesto riceve il testo del QR: se restituisce true la ricerca continua (stesso QR ignorato), altrimenti si ferma.
 */
export async function cercaCarta(video, onTesto) {
  if (!flussoL?.active || !video) return;
  video.srcObject = flussoL;
  await video.play().catch(() => {});
  cercando = true;
  let ultimo = null;
  const tela = document.createElement('canvas');
  const c2d = tela.getContext('2d', { willReadFrequently: true });
  const ciclo = async () => {
    if (!cercando || !video.isConnected) return;
    let testo = null;
    if (video.readyState >= 2) {
      try {
        if (rilevatoreL) testo = (await rilevatoreL.detect(video))[0]?.rawValue ?? null;
        else if (window.jsQR) {
          const w = (tela.width = video.videoWidth);
          const h = (tela.height = video.videoHeight);
          c2d.drawImage(video, 0, 0, w, h);
          testo = window.jsQR(c2d.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
        }
      } catch { /* frame non leggibile */ }
    }
    if (testo && testo !== ultimo && (idDaTesto(testo) || modoDaTesto(testo))) {
      ultimo = testo;
      navigator.vibrate?.(50);
      cercando = false;
      if (!onTesto(testo)) return;
      cercando = true;
    }
    requestAnimationFrame(() => setTimeout(ciclo, 60));
  };
  ciclo();
}

export const fermaRicerca = () => { cercando = false; };
