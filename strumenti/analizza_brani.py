"""Raccoglie, per ogni brano, i dati che servono a scegliere lo spezzone da ascoltare.

Per brano: durata del video YouTube, picchi "più riprodotti" (heatmap) e righe del
testo sincronizzato (LRCLIB, gratuito). Scrive lotti in strumenti/analisi/ (cartella
di lavoro, esclusa dal repo: i testi servono solo per decidere, non entrano nel gioco).

Uso:  python strumenti/analizza_brani.py            (tutti i brani con video)
      python strumenti/analizza_brani.py --id 7KQ2M (un brano solo)
      python strumenti/analizza_brani.py --nuovi    (solo i brani che non sono in nessun lotto: nuovo lotto)
"""
import json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
BRANI = RADICE / "dati" / "brani.json"
OUT = RADICE / "strumenti" / "analisi"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
      "Accept-Language": "it-IT,it;q=0.9", "Cookie": "SOCS=CAI; CONSENT=YES+1"}
LOTTO = 50


def get(url, h=UA):
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=25) as r:
        return r.read().decode("utf-8", "replace")


def youtube(vid):
    html = get("https://www.youtube.com/watch?v=" + vid)
    m = re.search(r'"lengthSeconds":"(\d+)"', html)
    durata = int(m.group(1)) if m else None
    picchi = []
    j = html.find('"markerType":"MARKER_TYPE_HEATMAP"')
    if j > 0:
        blocco = html[j:j + 30000]
        mk = re.findall(r'"startMillis":"(\d+)","durationMillis":"(\d+)","intensityScoreNormalized":([\d.eE-]+)', blocco)
        pts = [(int(s) / 1000 + int(d) / 2000, float(v)) for s, d, v in mk]
        # massimi locali, i 4 più alti, distanti almeno 15 s
        loc = [p for i, p in enumerate(pts) if 0 < i < len(pts) - 1 and p[1] >= pts[i - 1][1] and p[1] >= pts[i + 1][1]]
        for t, v in sorted(loc, key=lambda x: -x[1]):
            if all(abs(t - q[0]) >= 15 for q in picchi):
                picchi.append((round(t), round(v, 2)))
            if len(picchi) == 4:
                break
    return durata, sorted(picchi)


def lrclib(artista, titolo, durata):
    h = {"User-Agent": "tormentone-party-game/1.0"}
    q = urllib.parse.urlencode({"artist_name": artista, "track_name": titolo})
    try:
        cand = json.loads(get("https://lrclib.net/api/search?" + q, h))
    except Exception:
        cand = []
    cand = [c for c in cand if c.get("syncedLyrics")]
    if not cand:
        return None
    if durata:
        cand.sort(key=lambda c: abs((c.get("duration") or 0) - durata))
    return cand[0]


def righe(lrc):
    """Righe distinte con i secondi in cui iniziano (ritornelli = più tempi)."""
    viste = {}
    for m in re.finditer(r"\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)", lrc):
        t = int(m.group(1)) * 60 + float(m.group(2))
        testo = m.group(3).strip()
        if not testo:
            continue
        viste.setdefault(testo[:50], []).append(round(t, 1))
    return [[k, v] for k, v in viste.items()]


def analizza(b):
    rec = {"id": b["id"], "artista": b["artista"], "titolo": b["titolo"], "anno": b["anno"]}
    try:
        rec["video_s"], rec["picchi"] = youtube(b["youtubeId"])
    except Exception as e:
        rec["video_s"], rec["picchi"] = None, []
        rec["errore_yt"] = str(e)[:80]
    c = lrclib(b["artista"], b["titolo"], rec["video_s"])
    if c:
        rec["testo_s"] = round(c.get("duration") or 0)
        diff = (rec["video_s"] or 0) - rec["testo_s"]
        rec["allineato"] = abs(diff) <= 3
        if not rec["allineato"]:
            rec["video_piu_lungo_di_s"] = diff
        rec["righe"] = righe(c["syncedLyrics"])
    else:
        rec["righe"] = None
    return rec


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    OUT.mkdir(exist_ok=True)
    brani = [b for b in json.loads(BRANI.read_text(encoding="utf-8")) if b.get("youtubeId")]
    if "--id" in sys.argv:
        b = next(x for x in brani if x["id"] == sys.argv[sys.argv.index("--id") + 1])
        print(json.dumps(analizza(b), ensure_ascii=False, indent=1))
        return
    if "--nuovi" in sys.argv:
        fatti = {r["id"] for f in OUT.glob("lotto_*.json") for r in json.loads(f.read_text(encoding="utf-8"))}
        nuovi = [b for b in brani if b["id"] not in fatti]
        f = OUT / f"lotto_{len(list(OUT.glob('lotto_*.json'))) + 1:02d}.json"
        lotto = []
        for b in nuovi:
            lotto.append(analizza(b))
            print(b["id"], b["artista"], "-", b["titolo"], "testo", "sì" if lotto[-1]["righe"] else "no", flush=True)
            time.sleep(0.3)
        f.write_text(json.dumps(lotto, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print("scritto", f.name, len(lotto), flush=True)
        return
    for n in range(0, len(brani), LOTTO):
        f = OUT / f"lotto_{n // LOTTO + 1:02d}.json"
        if f.exists():
            continue
        lotto = []
        for b in brani[n:n + LOTTO]:
            r = analizza(b)
            lotto.append(r)
            print(f"{b['id']} {b['artista']} - {b['titolo']}: video {r['video_s']}s, picchi {len(r['picchi'])}, "
                  f"testo {'sì' if r['righe'] else 'no'}{'' if r.get('allineato', True) else ' (non allineato)'}", flush=True)
            time.sleep(0.3)
        f.write_text(json.dumps(lotto, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print("scritto", f.name, flush=True)


if __name__ == "__main__":
    main()
