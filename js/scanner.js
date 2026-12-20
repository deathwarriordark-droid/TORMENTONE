// Lettore QR: usa BarcodeDetector se il browser lo offre, altrimenti jsQR (vendor/jsQR.js).
// C'è sempre l'alternativa del codice di 5 lettere stampato sotto il QR.
import { idDaTesto } from './util.js';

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
