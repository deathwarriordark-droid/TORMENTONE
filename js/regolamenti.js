// Regolamenti preimpostati: ognuno è un elenco di round con i loro parametri.
export const ORDINE_ROUND = ['quiz', 'blind', 'linea', 'mimo', 'parola'];

const VARIETA = [
  { tipo: 'quiz', opz: { giri: 1, sec: 45 } },
  { tipo: 'blind', opz: { brani: 5, sec: 30 } },
  { tipo: 'linea', opz: { turni: 3 } },
  { tipo: 'mimo', opz: { turni: 2, sec: 45, rub: 15 } },
  { tipo: 'parola', opz: { parole: 7, sec: 20 } },
];

export const PRESET = [
  {
    id: 'veloce', nome: 'Serata Veloce', icona: '⚡', durata: '~20 min', desc: 'Un assaggio di tutto, ritmo alto',
    round: [
      { tipo: 'quiz', opz: { giri: 1, sec: 30 } },
      { tipo: 'blind', opz: { brani: 3, sec: 30 } },
      { tipo: 'linea', opz: { turni: 2 } },
      { tipo: 'parola', opz: { parole: 5, sec: 20 } },
    ],
  },
  { id: 'varieta', nome: 'Gran Varietà', icona: '🎪', durata: '~60 min', desc: 'Tutti e cinque i round', round: VARIETA },
  {
    id: 'classica', nome: 'Solo Linea del Tempo', icona: '⏳', durata: '30–45 min', desc: 'Vince chi arriva prima a 10 carte',
    round: [{ tipo: 'linea', opz: { obiettivo: 10 } }],
  },
  {
    id: 'coop', nome: 'Tutti Insieme', icona: '🤝', durata: '~30 min', desc: 'Cooperativa: 10 carte prima di finire le 5 vite', coop: true,
    round: [{ tipo: 'linea', opz: { coop: true, obiettivo: 10 } }],
  },
  { id: 'italia', nome: 'Solo Italia', icona: '🇮🇹', durata: '~60 min', desc: 'Gran Varietà, solo canzoni italiane', mazzo: 'italia', round: VARIETA },
  { id: 'misura', nome: 'Su Misura', icona: '🎛️', durata: 'a scelta', desc: 'Scegli tu i round e il mazzo', round: VARIETA, misura: true },
];

export const preset = (id) => PRESET.find((p) => p.id === id) || PRESET[0];
