"""Anteprime ufficiali Deezer (30", senza pubblicità) per la modalità "Solo canzoni": dati/anteprime.json = { id: numero del brano }.
I link audio di Deezer scadono: il gioco li chiede al momento partendo dal numero, che invece non cambia.

Uso: python strumenti/anteprime.py [--da 2010] [--a 2026]   (solo stdlib; riprende da dove era rimasto)
Accetta solo titolo e artista che coincidono: i brani incerti restano fuori e vengono elencati.
"""
import argparse, json, re, sys, threading, time, unicodedata, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
DATI = Path(__file__).resolve().parent.parent / "dati"
FALSI = re.compile(r"karaoke|cover|tribute|remix|\blive\b|dal vivo|instrumental|strumentale|sped up|slowed|acoustic|acustic|made famous|in the style|liberamente|8d", re.I)
fermo = False  # Deezer ha chiesto di rallentare: ci si ferma e si salva
turno = threading.Lock()  # una richiesta ogni 0,15 s: sotto il limite di Deezer (50 ogni 5 s)


def norma(s):
    s = unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", s.replace("'", "").replace("$", "s")).strip()


def titolo(s):
    return norma(re.split(r"\s[-–]\s", re.sub(r"[(\[].*?[)\]]", "", s))[0]) or norma(s)


def artisti(s):
    return [a for a in (norma(x) for x in re.split(r"\s+(?:e|feat\.?|ft\.?|con|x|vs|and)\s+|[,&]", s, flags=re.I)) if a]


def cerca(termine):
    global fermo
    if fermo:
        return []
    with turno:
        time.sleep(0.15)
    try:
        with urllib.request.urlopen("https://api.deezer.com/search?" + urllib.parse.urlencode({"q": termine, "limit": 25}), timeout=15) as r:
            d = json.load(r)
    except OSError:
        return []
    if "error" in d:
        fermo = True
    return d.get("data", [])


def anteprima(b):
    mio, miei = titolo(b["titolo"]), artisti(b["artista"])
    for termine in (f'{b["artista"]} {b["titolo"]}', f'{miei[0]} {b["titolo"]}', b["titolo"]):
        for r in cerca(termine):
            suo = f' {norma(r["artist"]["name"])} '
            if (r.get("preview") and titolo(r["title"]) == mio and any(f" {a} " in suo for a in miei)
                    and not FALSI.search(f'{r["title"].replace(b["titolo"], "")} {r["artist"]["name"]} {r["album"]["title"]}')):
                return b, r
    return b, None


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--da", type=int, default=2010)
    p.add_argument("--a", type=int, default=2026)
    o = p.parse_args()
    f = DATI / "anteprime.json"
    fatte = json.loads(f.read_text("utf-8")) if f.exists() else {}
    brani = [b for b in json.loads((DATI / "brani.json").read_text("utf-8")) if o.da <= b["anno"] <= o.a and b["id"] not in fatte]
    fuori = []
    with ThreadPoolExecutor(3) as ex:
        for b, r in ex.map(anteprima, brani):
            if r:
                fatte[b["id"]] = r["id"]
                print(f'{b["id"]}  {b["titolo"]} – {b["artista"]} ({b["anno"]})  =>  {r["title"]} – {r["artist"]["name"]} · {r["album"]["title"]}')
            else:
                fuori.append(f'{b["id"]}  {b["titolo"]} – {b["artista"]}')
    f.write_text("{\n" + ",\n".join(f' "{k}": {v}' for k, v in sorted(fatte.items())) + "\n}\n", "utf-8", newline="\n")
    print(f"\nCon anteprima: {len(fatte)} · senza: {len(fuori)}" + (" · FERMATO dal limite di Deezer: rilanciare fra un minuto" if fermo else ""))
    print("\n".join(fuori))


main()
