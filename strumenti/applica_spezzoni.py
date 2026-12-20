"""Applica a dati/brani.json gli spezzoni decisi (strumenti/analisi/decisioni_*.json).

Ogni decisione: {"id", "tipo": "indovina"|"continua", "inizio", "fine", "nota"}.
Controlla i valori; i brani restano "da verificare" per l'ascolto nel portale.
"""
import json, sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
BRANI = RADICE / "dati" / "brani.json"
ANALISI = RADICE / "strumenti" / "analisi"


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    brani = json.loads(BRANI.read_text(encoding="utf-8"))
    per_id = {b["id"]: b for b in brani}
    durate = {r["id"]: r.get("video_s") for f in ANALISI.glob("lotto_*.json") for r in json.loads(f.read_text(encoding="utf-8"))}
    ok, scarti = 0, []
    for f in sorted(ANALISI.glob("decisioni_*.json")):
        for d in json.loads(f.read_text(encoding="utf-8")):
            b = per_id.get(d.get("id"))
            if not b:
                scarti.append((d.get("id"), "codice inesistente")); continue
            ini, fin = int(round(d["inizio"])), int(round(d["fine"]))
            lim = durate.get(b["id"]) or 10_000
            tipo = d.get("tipo") if d.get("tipo") in ("indovina", "continua") else "indovina"
            if not (0 <= ini < fin <= lim) or not (6 <= fin - ini <= 25):
                scarti.append((b["id"], f"tempi non validi {ini}-{fin} (video {lim}s)")); continue
            b.update(tipo=tipo, inizio=ini, fine=fin, nota=str(d.get("nota", ""))[:90])
            b["daVerificare"] = True
            ok += 1
    BRANI.write_text(json.dumps(brani, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"applicati {ok}; continua: {sum(1 for b in brani if b.get('tipo') == 'continua')}; "
          f"senza spezzone: {sum(1 for b in brani if 'fine' not in b)}")
    for i, motivo in scarti:
        print("SCARTATO", i, motivo)


if __name__ == "__main__":
    main()
