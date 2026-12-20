"""Riempie youtubeId mancanti in dati/brani.json cercando su YouTube.

Solo libreria standard. Per ogni brano senza video: cerca "artista titolo",
prova i primi risultati e tiene il primo incorporabile (controllo oEmbed).
Salva ogni 10 brani. Da verificare poi a orecchio nel portale (admin.html).

Uso:  python strumenti/cerca_youtube.py            (solo i mancanti)
      python strumenti/cerca_youtube.py --id 7KQ2M (rifà un brano)
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

FILE = Path(__file__).resolve().parent.parent / "dati" / "brani.json"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36",
      "Accept-Language": "it-IT,it;q=0.9", "Cookie": "SOCS=CAI; CONSENT=YES+1"}
EVITA = re.compile(r"\b(live|karaoke|cover|remix|lyrics?|testo|reaction|tutorial|8d|slowed|sped up|instrumental)\b", re.I)


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return r.read().decode("utf-8", "replace")


def candidati(query):
    html = get("https://www.youtube.com/results?search_query=" + urllib.parse.quote(query))
    # coppie (videoId, titolo) nell'ordine dei risultati
    trovati = re.findall(r'"videoRenderer":\{"videoId":"([\w-]{11})".*?"title":\{"runs":\[\{"text":"(.*?)"\}', html)
    visti, out = set(), []
    for vid, tit in trovati:
        if vid not in visti:
            visti.add(vid)
            out.append((vid, tit))
    return out[:8]


def incorporabile(vid):
    try:
        get("https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=" + vid)
        return True
    except Exception:
        return False


def scegli(b):
    lista = candidati(f"{b['artista']} {b['titolo']} official audio")
    # preferisce titoli senza live/cover/karaoke…, poi gli altri
    ordinati = [c for c in lista if not EVITA.search(c[1])] + [c for c in lista if EVITA.search(c[1])]
    for vid, tit in ordinati:
        if incorporabile(vid):
            return vid, tit
    return None, None


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    brani = json.loads(FILE.read_text(encoding="utf-8"))
    solo = sys.argv[sys.argv.index("--id") + 1] if "--id" in sys.argv else None
    da_fare = [b for b in brani if (b["id"] == solo if solo else not b.get("youtubeId"))]
    print(f"{len(da_fare)} brani da cercare", flush=True)
    for n, b in enumerate(da_fare, 1):
        try:
            vid, tit = scegli(b)
        except Exception as e:
            vid, tit = None, f"ERRORE {e}"
        if vid:
            b["youtubeId"] = vid
            b["daVerificare"] = True
        print(f"[{n}/{len(da_fare)}] {b['artista']} - {b['titolo']} -> {vid or '-'}  ({tit})", flush=True)
        if n % 10 == 0 or n == len(da_fare):
            FILE.write_text(json.dumps(brani, ensure_ascii=False, indent=1), encoding="utf-8")
        time.sleep(0.4)


if __name__ == "__main__":
    main()
