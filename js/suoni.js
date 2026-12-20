// Effetti sonori sintetizzati (niente file audio) + vibrazione.
let ctx;
function nota(freq, dur = .12, tipo = 'square', vol = .08, ritardo = 0) {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  const t = ctx.currentTime + ritardo;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}
const vibra = (p) => navigator.vibrate?.(p);

export const suoni = {
  tick: () => nota(880, .06),
  buzzer: () => { nota(140, .6, 'sawtooth', .12); vibra([200, 80, 200]); },
  giusto: () => { nota(660, .1, 'triangle', .12); nota(990, .18, 'triangle', .12, .1); vibra(60); },
  sbagliato: () => { nota(220, .25, 'sawtooth', .08); vibra(150); },
  fanfara: () => [523, 659, 784, 1046].forEach((f, i) => nota(f, .25, 'triangle', .12, i * .14)),
};
