// Mazzi espansione (dati/espansioni.json): stesse carte del catalogo, raccolte per categoria o playlist.
// regola = filtro sul catalogo { tag, decennio, lingua: "it" | "estero" } oppure elenco { codici: [...] }.
// I codici carta non cambiano: una canzone può stare in più espansioni.

export function inEspansione(b, e) {
  const r = e.regola || {};
  if (r.codici) return r.codici.includes(b.id);
  return (!r.tag || b.tag.includes(r.tag)) &&
    (!r.decennio || Math.floor(b.anno / 10) * 10 === Number(r.decennio)) &&
    (!r.lingua || (r.lingua === 'estero' ? b.lingua !== 'it' : b.lingua === r.lingua));
}

export async function caricaEspansioni() {
  try {
    const r = await fetch('dati/espansioni.json', { cache: 'no-cache' });
    return r.ok ? await r.json() : [];
  } catch { return []; }
}
