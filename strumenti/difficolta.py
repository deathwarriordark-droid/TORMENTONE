"""Assegna a ogni brano difficoltà (1 facile, 2 media, 3 difficile) e tre spezzoni per livello.

Difficoltà della canzone: dalle visualizzazioni del video YouTube (più è vista, più è facile).
Spezzoni (campo "spezzoni": {"facile": [i, f], "medio": [i, f], "difficile": [i, f]}):
  - medio     = lo spezzone scelto brano per brano (inizio/fine già in brani.json)
  - facile    = indovina: il primo ritornello (dal testo sincronizzato o dal punto più riascoltato);
                continua: stessa fine, ma 20 secondi di rincorsa
  - difficile = indovina: 6 secondi dall'inizio dello spezzone medio;
                continua: solo gli ultimi 6 secondi prima della frase da cantare
Uso:  python strumenti/difficolta.py            (visualizzazioni + spezzoni)
      python strumenti/difficolta.py --spezzoni (solo spezzoni, senza rete)
"""
import json, re, sys, time, urllib.request
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
BRANI = RADICE / "dati" / "brani.json"
ANALISI = RADICE / "strumenti" / "analisi"
VISTE = ANALISI / "viste.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
      "Accept-Language": "it-IT,it;q=0.9", "Cookie": "SOCS=CAI; CONSENT=YES+1"}


def viste(vid):
    req = urllib.request.Request("https://www.youtube.com/watch?v=" + vid, headers=UA)
    html = urllib.request.urlopen(req, timeout=25).read().decode("utf-8", "replace")
    m = re.search(r'"viewCount":"(\d+)"', html)
    return int(m.group(1)) if m else None


def difficolta(v):
    if v is None:
        return 2
    return 1 if v >= 50_000_000 else 2 if v >= 5_000_000 else 3


def spezzoni(b, a):
    ini, fin = b["inizio"], b["fine"]
    lim = (a or {}).get("video_s") or fin + 60
    if b.get("tipo") == "continua":
        facile = [max(0, fin - 20), fin]
        difficile = [max(0, fin - 6), fin]
    else:
        rit = None
        if a and a.get("righe"):
            ripetute = sorted(t[0] for _, t in a["righe"] if len(t) >= 2)
            if ripetute:
                rit = ripetute[0] + (a.get("video_piu_lungo_di_s") or 0)
        if rit is None and a and a.get("picchi"):
            rit = max(a["picchi"], key=lambda p: p[1])[0] - 3
        if rit is None:
            facile = [ini, min(fin + 5, lim - 2)]
        else:
            s = int(max(0, min(rit - 2, lim - 18)))
            facile = [s, s + 15]
        difficile = [ini, ini + 6]
    return {"facile": facile, "medio": [ini, fin], "difficile": difficile}


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    brani = json.loads(BRANI.read_text(encoding="utf-8"))
    analisi = {r["id"]: r for f in ANALISI.glob("lotto_*.json") for r in json.loads(f.read_text(encoding="utf-8"))}
    cache = json.loads(VISTE.read_text(encoding="utf-8")) if VISTE.exists() else {}
    if "--spezzoni" not in sys.argv:
        for n, b in enumerate(brani, 1):
            if b["id"] in cache or not b.get("youtubeId"):
                continue
            try:
                cache[b["id"]] = viste(b["youtubeId"])
            except Exception:
                cache[b["id"]] = None
            print(f"[{n}/{len(brani)}] {b['artista']} - {b['titolo']}: {cache[b['id']]}", flush=True)
            if n % 20 == 0:
                VISTE.write_text(json.dumps(cache), encoding="utf-8")
            time.sleep(0.3)
        VISTE.write_text(json.dumps(cache), encoding="utf-8")
    for b in brani:
        if b["id"] in cache:
            b["difficolta"] = difficolta(cache[b["id"]])
        if "fine" in b:
            b["spezzoni"] = spezzoni(b, analisi.get(b["id"]))
    BRANI.write_text(json.dumps(brani, ensure_ascii=False, indent=1), encoding="utf-8")
    from collections import Counter
    print("difficoltà:", Counter(b.get("difficolta") for b in brani))


if __name__ == "__main__":
    main()
