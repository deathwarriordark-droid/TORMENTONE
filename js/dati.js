export const D = { brani: [], mazzi: [], quiz: [], parole: [], anteprime: {}, perId: new Map() }; // anteprime: { id: numero Deezer }

export async function caricaDati() {
  const nomi = ['brani', 'mazzi', 'quiz', 'parole', 'anteprime'];
  const [brani, mazzi, quiz, parole, anteprime] = await Promise.all(
    nomi.map((n) => fetch(`dati/${n}.json`, { cache: 'no-cache' }).then((r) => r.json()))
  );
  Object.assign(D, { brani, mazzi, quiz, parole, anteprime, perId: new Map(brani.map((b) => [b.id, b])) });
}

/** Brani che si possono ascoltare (hanno un video). */
export const giocabili = () => D.brani.filter((b) => b.youtubeId);

export function filtra(lista, f = {}) {
  return lista.filter((b) =>
    (!f.lingua || b.lingua === f.lingua) &&
    (!f.estero || b.lingua !== 'it') &&
    (!f.da || b.anno >= f.da) &&
    (!f.a || b.anno <= f.a) &&
    (!f.tag || b.tag.includes(f.tag)));
}

export const mazzo = (id) => D.mazzi.find((m) => m.id === id) || D.mazzi[0];
