"""TORMENTONE — scatola del gioco stampata in 3D (stampo-x2d, Bambu Lab X2D).

Tutta in plastica, niente cartoncino. Cinque stampe, tutte senza supporti:
  1. coperchio   — PETG nero a tutta altezza, stampato capovolto: logo e slogan in PLA incassati
                   sulla faccia sopra (escono lisci dal piatto); tasche 0,4 mm per i fogli di carta
                   sui lati lunghi e dentro il coperchio; sedi per i medaglioni sui lati corti
  2. fondo       — PETG nero, due file di carte 63×88 in piedi, costola centrale con scanalature
  3. medaglioni  — due placche PETG con icona e scritta in PLA, a incastro nei lati corti
  4. separatori A — 4 separatori PLA colorati con la scritta sulla linguetta
  5. separatori B — gli altri 4

I fogli di carta (A4 normale, colla stick) si stampano da scatola.html?3d.
Uso:  python modello_scatola.py [preview|check|export|all] [cartella] [versione]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import *  # noqa: F401,F403
from forge import _font, _render, _centra2d  # foglio d'assieme

# filamenti di Nicolas (dic 2026): PETG nero + PLA rosso, giallo, blu, verdino
NERO = "PETG Nero"
ROSSO = "PLA Rosso"
GIALLO = "PLA Giallo"
BLU = filamento("PLA Blu", "PLA", "#2456B8")
VERDINO = filamento("PLA Verdino", "PLA", "#9CCB3B")

P = dict(
    # contenuto: carte 63×88 in piedi sul lato lungo, due file
    fila=93.2,          # larghezza utile di una fila (carta 88 + gioco; separatori 93,6 con 0,8 nella scanalatura)
    costola=3.2,        # spessore costola centrale
    scan_l=1.8,         # scanalatura: larghezza (separatore 1,4 + gioco)
    scan_p=0.8,         # scanalatura: profondità per lato
    scan_passo=10,
    costola_h=63,       # costola a filo delle carte: il tabellone piegato ci appoggia sopra
    # fondo
    fondo_parete=1.8,
    fondo_pavimento=1.6,
    fondo_h=72,         # dentro 70,4: carte 63 + linguette fino a 67 + tabellone piegato
    # coperchio
    L=250,              # lunghezza esterna (il piatto X2D è 256)
    parete=2.4,
    cielo=2.8,          # spessore sopra: inlay 1,2 + PETG 1,2 + tasca interna 0,4
    gioco=0.4,          # fondo ↔ coperchio, per lato
    r=4,                # raggio spigoli verticali del coperchio
    inlay=1.2,          # PLA incassato nel PETG (regola X2D: ≥ 1 mm)
    tasca=0.4,          # tasche per i fogli di carta
    tasca_lato=(240, 64),
    tasca_dentro=(238, 184),
    # medaglioni
    med=(150, 46),
    med_s=2.4,
    med_sede=1.0,       # profondità della sede: il medaglione sporge 1,4 mm
    med_gioco=0.15,     # incastro forzato
    # separatori
    sep_l=93.6,
    sep_h=58,
    ling=(50, 9),
    sep_s=1.4,
    sep_inlay=0.6,
)

# ───────────────────────── misure derivate ─────────────────────────
FY = 2 * P["fila"] + P["costola"] + 2 * P["fondo_parete"]      # fondo esterno Y
FX = P["L"] - 2 * P["parete"] - 2 * P["gioco"]                  # fondo esterno X
FH = P["fondo_h"]
W = FY + 2 * P["gioco"] + 2 * P["parete"]                       # coperchio esterno Y
L = P["L"]
H = FH + P["cielo"] + 0.3                                       # il bordo resta 0,3 mm sopra il tavolo
FI_X, FI_Y = FX - 2 * P["fondo_parete"], FY - 2 * P["fondo_parete"]


def piastra(profilo, spessore):
    """Profilo 2D disegnato nel piano XZ (x→X, y→Z), spessore verso −Y da y=0."""
    return profilo.extrude(spessore).rotate((90, 0, 0))


def sede_smussata(w, h, r, prof):
    """Cavità su una faccia verticale (apertura verso −Y, faccia a y=0, centro z=0) con il bordo
    inferiore smussato a 45°: capovolto per la stampa diventa un soffitto inclinato, non uno sbalzo."""
    eps = 0.3
    pr = piastra(rett(w, h, r), prof + eps).translate((0, eps, 0))
    lama = piastra(rett(w, h + 2 * prof, r), 0.01).translate((0, eps, -prof))
    return Manifold.batch_hull([pr, lama])


def fit_testo(s, cap, max_w, **kw):
    t = profilo_testo(s, cap, **kw)
    b = t.bounds()
    if b[2] - b[0] > max_w:
        t = profilo_testo(s, cap * max_w / (b[2] - b[0]), **kw)
    return t


def larg(cs):
    b = cs.bounds()
    return b[2] - b[0]


# ───────────────────────── grafica del coperchio (vista dall'alto) ─────────────────────────
def disco(d):
    """Vinile al posto della O: anello e solco in giallo, etichetta rossa col foro."""
    giallo = (cerchio(d, 96) - cerchio(d - 6, 96)) + (cerchio(d - 10, 96) - cerchio(d - 12, 96))
    rosso = cerchio(d * 0.4, 64) - cerchio(2.6, 32)
    return giallo, rosso


def logo(cap):
    pezzi, gap = [], cap * 0.1
    d = cap * 1.06
    for s in ["T", "O", "RMENT", "O", "NE"]:
        if s == "O":
            g, r = disco(d)
            pezzi.append((g, r, d))
        else:
            t = profilo_testo(s, cap)
            pezzi.append((t, None, larg(t)))
    tot = sum(w for *_, w in pezzi) + gap * (len(pezzi) - 1)
    x = -tot / 2
    gi, ro = [], []
    for g, r, w in pezzi:
        c = x + w / 2
        gi.append(_centra2d(g).translate((c, 0)) if r is None else g.translate((c, 0)))
        if r is not None:
            ro.append(r.translate((c, 0)))
        x += w + gap
    return union2d(gi), union2d(ro), tot


def union2d(lst):
    out = lst[0]
    for c in lst[1:]:
        out = out + c
    return out


def grafica_sopra():
    """Restituisce {filamento: profilo 2D} come si vede guardando il coperchio dall'alto."""
    cornice = rett(L - 14, W - 14, 8) - rett(L - 18, W - 18, 6)
    lg, lr, tot = logo(26)
    if tot > L - 40:                      # stringe se non entra nella cornice
        lg, lr, tot = logo(26 * (L - 40) / tot)
    lg, lr = lg.translate((0, 42)), lr.translate((0, 42))
    s1 = fit_testo("Il party game delle canzoni", 7.5, L - 50).translate((0, 10))
    s2 = fit_testo("che non ti escono dalla testa", 7.5, L - 50).translate((0, -4))
    s1, s2 = _centra2d(s1).translate((0, 11)), _centra2d(s2).translate((0, -3))
    tag = _centra2d(fit_testo("ASCOLTA  ·  INDOVINA  ·  CANTA", 6, L - 60)).translate((0, -24))
    # equalizzatore in basso
    alt = [8, 14, 22, 12, 28, 18, 10, 24, 16, 30, 20, 12, 26, 18, 9, 22, 14, 28, 12, 20, 16, 10, 24, 14, 8]
    passo, lb = 8.4, 5
    x0 = -passo * (len(alt) - 1) / 2
    base_y = -W / 2 + 14
    blu, verde = [], []
    for i, h in enumerate(alt):
        b = rett(lb, h, 1.2).translate((x0 + i * passo, base_y + h / 2))
        (blu if i % 2 == 0 else verde).append(b)
    return {GIALLO: lg, ROSSO: cornice + lr + tag, VERDINO: s1 + s2 + union2d(verde), BLU: union2d(blu)}


# ───────────────────────── icone dei medaglioni ─────────────────────────
def icona_microfono():
    capsula = rett(13, 20, 6.5).translate((0, 6)) - rett(13, 1.2).translate((0, 8)) - rett(13, 1.2).translate((0, 4))
    arco = (cerchio(26, 96) - cerchio(21, 96)) ^ rett(30, 15).translate((0, 4 - 7.5))
    asta = rett(2.6, 6).translate((0, -11.5))
    piede = rett(16, 2.6, 1.2).translate((0, -15.5))
    return _centra2d(capsula + arco.translate((0, 3)) + asta + piede)


def icona_note():
    testa = cerchio(9, 48).scale((1, 0.72)).rotate(-20)
    t1, t2 = testa.translate((-7, -10)), testa.translate((9, -7))
    g1 = rett(2.2, 24).translate((-3.4 + 1.1 - 1.1, 2))
    g2 = rett(2.2, 24).translate((12.6, 5))
    trave = poligono([(-4.5, 11.5), (13.7, 14.5), (13.7, 19), (-4.5, 16)])
    return _centra2d(t1 + t2 + g1 + g2 + trave)


def grafica_medaglione(icona, parola):
    w, h = P["med"]
    cornice = rett(w - 5, h - 5, 4) - rett(w - 8.2, h - 8.2, 2.4)
    ic = icona.translate((-w / 2 + 26, 0))
    t = _centra2d(fit_testo(parola, 13, w - 60))
    x1 = -w / 2 + 26 + larg(icona) / 2 + 4                 # testo centrato tra icona e cornice
    t = t.translate(((x1 + w / 2 - 8) / 2, 0))
    return {ROSSO: cornice, GIALLO: ic + t}


# ───────────────────────── solidi (orientamento d'uso: Z in su) ─────────────────────────
def coperchio_uso():
    """Coperchio come si usa: bordo aperto in basso (z=0), cielo in alto (z=H)."""
    corpo = box(L, W, H, P["r"]) - box(L - 2 * P["parete"], W - 2 * P["parete"], H - P["cielo"] + 1,
                                       P["r"] - P["parete"]).translate((0, 0, -1))
    tx, ty = P["tasca_dentro"]
    corpo -= box(tx, ty, P["tasca"] + 0.01, 3).translate((0, 0, H - P["cielo"] - 0.01))
    # tasche per i fogli sui lati lunghi (y = ±W/2)
    lw, lh = P["tasca_lato"]
    zc = H / 2 - 1
    for s in (1, -1):
        sede = sede_smussata(lw, lh, 2, P["tasca"]).translate((0, W / 2, zc))
        corpo -= sede if s == 1 else sede.rotate((0, 0, 180))
    # sedi dei medaglioni sui lati corti (x = ±L/2)
    mw, mh = P["med"]
    g = P["med_gioco"]
    for rz in (-90, 90):
        sede = sede_smussata(mw + 2 * g, mh + 2 * g, 6 + g, P["med_sede"]).translate((0, W / 2, 0))
        sede = sede.translate((0, -W / 2 + L / 2, zc)).rotate((0, 0, rz))
        corpo -= sede
    # grafica incassata sul cielo
    parti = {NERO: corpo}
    for fil, cs in grafica_sopra().items():
        parti[fil] = cs.extrude(P["inlay"]).translate((0, 0, H - P["inlay"]))
    return parti, zc


def fondo_uso():
    pav = P["fondo_pavimento"]
    corpo = box(FX, FY, FH, P["r"] - P["parete"] + P["gioco"]) - box(FI_X, FI_Y, FH, 0.6).translate((0, 0, pav))
    costola = box(FI_X + 0.2, P["costola"], P["costola_h"]).translate((0, 0, pav - 0.1))
    n = int((FI_X - 20) // P["scan_passo"]) + 1
    x0 = -P["scan_passo"] * (n - 1) / 2
    tagli = []
    for i in range(n):
        for s in (1, -1):
            tagli.append(box(P["scan_l"], 2 * P["scan_p"], P["costola_h"] + 2)
                         .translate((x0 + i * P["scan_passo"], s * P["costola"] / 2, pav)))
    costola -= union(*tagli)
    return {NERO: corpo + costola}


def medaglione_uso(icona, parola):
    w, h = P["med"]
    corpo = box(w, h, P["med_s"], 6)
    parti = {NERO: corpo}
    for fil, cs in grafica_medaglione(icona, parola).items():
        parti[fil] = cs.extrude(P["inlay"]).translate((0, 0, P["med_s"] - P["inlay"]))
    return parti


SEP = [  # nome, corpo, scritta
    ("MUSICA", ROSSO, GIALLO), ("QUIZ", GIALLO, BLU), ("PAROLE", BLU, GIALLO), ("MIMO", VERDINO, BLU),
    ("IMPREVISTI", ROSSO, GIALLO), ("MALUS", GIALLO, BLU), ("MODALITÀ", BLU, GIALLO), ("ESPANSIONI", VERDINO, BLU),
]


def separatore_2d(i):
    """Profilo del separatore in piedi (x larghezza, y altezza), linguetta sfalsata."""
    sl, sh = P["sep_l"], P["sep_h"]
    lw, lh = P["ling"]
    x0 = 4 if i % 2 == 0 else sl - 4 - lw
    corpo = rett(sl, sh, 2).translate((sl / 2, sh / 2))
    ling = poligono([(x0, sh - 3), (x0 + lw, sh - 3), (x0 + lw - 2, sh + lh), (x0 + 2, sh + lh)], 1.5)
    return corpo + ling, (x0 + lw / 2, sh + lh / 2)


def separatore_uso(i):
    """Separatore disteso a faccia in su: {filamento: solido}."""
    nome, fc, ft = SEP[i]
    prof, (cx, cy) = separatore_2d(i)
    t = _centra2d(fit_testo(nome, 5.5, P["ling"][0] - 7)).translate((cx, cy))
    s, k = P["sep_s"], P["sep_inlay"]
    return {fc: prof.extrude(s)}, {ft: t.extrude(k).translate((0, 0, s - k))}


# ───────────────────────── pezzi di stampa ─────────────────────────
def capovolgi(m):
    return m.rotate((180, 0, 0))


cop_parti, ZC = coperchio_uso()
cop = Model("TORMENTONE coperchio", uso="decorativo",
            note="Si stampa capovolto: logo e slogan sono i primi 6 layer, sul piatto. "
                 f"Tasche 0,4 mm per i fogli di carta: lati lunghi {P['tasca_lato'][0]}×{P['tasca_lato'][1]}, "
                 f"dentro il coperchio {P['tasca_dentro'][0]}×{P['tasca_dentro'][1]}.")
for fil, m in cop_parti.items():
    cop.add({NERO: "coperchio", GIALLO: "logo", ROSSO: "cornice e tagline", VERDINO: "slogan", BLU: "equalizzatore"}[fil],
            capovolgi(m).rotate((0, 0, 90)), fil)   # ruotato: a due ugelli X max 235,5

fon = Model("TORMENTONE fondo", uso="decorativo",
            note=f"Due file da {P['fila']} mm per le carte 63×88 in piedi; costola con scanalature ogni "
                 f"{P['scan_passo']} mm per i separatori.")
fon.add("fondo", fondo_uso()[NERO], NERO)

MED = [(icona_microfono(), "CANTA"), (icona_note(), "ASCOLTA")]
med = Model("TORMENTONE medaglioni", uso="decorativo",
            note="Si stampano a faccia in giù. Si incastrano a pressione nelle sedi dei lati corti; "
                 "se ballano, una goccia di colla a caldo dietro.")
for k, (ic, parola) in enumerate(MED):
    dy = (k - 0.5) * (P["med"][1] + 8)
    for fil, m in medaglione_uso(ic, parola).items():
        med.add(f"{parola.lower()} {'placca' if fil == NERO else ('cornice' if fil == ROSSO else 'scritta')}",
                capovolgi(m).translate((0, dy, 0)), fil)


def piatto_separatori(nome, idx):
    m = Model(nome, uso="decorativo",
              note="Si stampano a faccia in giù: la scritta della linguetta viene liscia dal piatto.")
    for j, i in enumerate(idx):
        cx = (j % 2 - 0.5) * (P["sep_l"] + 8)
        cy = (j // 2 - 0.5) * (P["sep_h"] + P["ling"][1] + 8)
        corpo, testo = separatore_uso(i)
        for parti in (corpo, testo):
            for fil, s in parti.items():
                s = capovolgi(s.translate((-P["sep_l"] / 2, -(P["sep_h"] + P["ling"][1]) / 2, 0))).translate((cx, cy, 0))
                m.add(f"{SEP[i][0].lower()} {'corpo' if parti is corpo else 'scritta'}", s, fil)
    return m


sepA = piatto_separatori("TORMENTONE separatori A", [0, 1, 2, 3])
sepB = piatto_separatori("TORMENTONE separatori B", [4, 5, 6, 7])

PEZZI = {"coperchio": cop, "fondo": fon, "medaglioni": med, "separatori-a": sepA, "separatori-b": sepB}


# ───────────────────────── assieme (solo anteprima) ─────────────────────────
def assieme(alzato=95):
    a = Model("TORMENTONE scatola — assieme", smusso_base=0)
    for fil, m in fondo_uso().items():
        a.add("fondo", m, fil)
    pav = P["fondo_pavimento"]
    for i in range(8):
        corpo, testo = separatore_uso(i)
        fila = 1 if i < 4 else -1
        x = -FI_X / 2 + 30 + (i % 4) * 50 + 5
        x = round(x / P["scan_passo"]) * P["scan_passo"]
        for parti in (corpo, testo):
            for fil, s in parti.items():
                s = s.translate((0, 0, -P["sep_s"] / 2)).rotate((90, 0, 0)).rotate((0, 0, 90 if fila > 0 else -90))
                y0 = P["costola"] / 2 - P["scan_p"] + 0.2
                s = s.translate((x, fila * y0, pav))
                a.add("sep", s, fil)
    for fil, m in cop_parti.items():
        su = 0 if fil == NERO else 0.3        # solo anteprima: evita lo sfarfallio delle facce a filo nel render
        a.add("cop", m.translate((0, 0, FH + alzato + su)), fil)
    for rz, (ic, parola) in zip((-90, 90), MED):
        for fil, m in medaglione_uso(ic, parola).items():
            m = m.rotate((90, 0, 180)).translate((0, L / 2 - P["med_sede"], ZC + FH + alzato)).rotate((0, 0, rz))
            a.add("med", m, fil)
    return a


def faccia_png(m, percorso, w=1500, h=1000):
    """La faccia che sul piatto sta sotto (grafica), vista dal davanti come la vedrà chi gioca."""
    from PIL import Image, ImageDraw
    f = Model(m.nome + " — faccia a vista", smusso_base=0)
    for p in m.finale():
        f.add(p.nome, capovolgi(p.mesh), p.fil)
    img = Image.new("RGB", (w, h + 70), (246, 247, 249))
    ImageDraw.Draw(img).text((30, 20), f.nome, fill=(25, 28, 34), font=_font(30, True))
    img.paste(_render(f, w, h, 0, 89, persp=False, piatto=False, ombra=False, sfondo=(246, 247, 249)), (0, 70))
    img.save(percorso, optimize=True)
    return percorso


def foglio(percorso):
    from PIL import Image, ImageDraw
    Wp, Hp = 1800, 1180
    img = Image.new("RGB", (Wp, Hp), (246, 247, 249))
    dr = ImageDraw.Draw(img)
    A = assieme()
    dr.text((40, 26), "TORMENTONE — scatola stampata in 3D", fill=(25, 28, 34), font=_font(40, True))
    gtot = sum(sum(m.stima_grammi().values()) for m in PEZZI.values())
    dr.text((42, 78), f"Coperchio {L:.0f} × {W:.0f} × {H:.0f} mm  ·  5 stampe  ·  ≈ {gtot:.0f} g di filamento",
            fill=(95, 100, 110), font=_font(22))
    dr.line([(40, 122), (Wp - 40, 122)], fill=(222, 225, 230), width=2)
    img.paste(_render(A, 980, 1030, 38, 30), (20, 136))
    titoli = ["1 · Coperchio (PETG + PLA)", "2 · Fondo (PETG)", "3 · Medaglioni lati corti",
              "4 · Separatori A (PLA)", "5 · Separatori B (PLA)"]
    for i, (m, nome) in enumerate(zip(PEZZI.values(), titoli)):
        y0 = 136 + i * 206
        dr.rounded_rectangle([1010, y0, Wp - 30, y0 + 196], radius=14, fill=(255, 255, 255), outline=(228, 230, 234))
        az, el = (0, 89) if i in (0, 2, 3, 4) else (-50, 35)
        v = _render(m, 740, 140, az, el, persp=False, piatto=False, ombra=False, sfondo=(255, 255, 255))
        img.paste(v, (1020, y0 + 36))
        dx, dy, dz = m.dimensioni()
        liv, esito = m.verdetto()
        colv = {"ok": (34, 139, 84), "warn": (204, 132, 20), "err": (200, 50, 50)}[liv]
        dr.text((1030, y0 + 10), nome, fill=(40, 44, 52), font=_font(19, True))
        dim = f"{dx:.0f} × {dy:.0f} × {dz:.0f} mm · ≈ {sum(m.stima_grammi().values()):.0f} g"
        dr.text((Wp - 50 - dr.textlength(dim, font=_font(17)), y0 + 12), dim, fill=(110, 115, 125), font=_font(17))
        dr.text((1030, y0 + 174), esito, fill=colv, font=_font(16, True))
    img.save(percorso, optimize=True)
    return percorso


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "export")
    ver = sys.argv[3] if len(sys.argv) > 3 else ""
    solo = sys.argv[4].split(",") if len(sys.argv) > 4 else list(PEZZI)
    os.makedirs(out, exist_ok=True)
    print(f"Fondo esterno {FX:.1f} × {FY:.1f} × {FH} · dentro {FI_X:.1f} × {FI_Y:.1f} · coperchio {L} × {W:.1f} × {H:.1f}")
    for nome in solo:
        m = PEZZI[nome]
        if cmd in ("check", "all", "preview"):
            m.check()
            print()
        if cmd in ("preview", "all"):
            print("Anteprima:", m.preview(os.path.join(out, f"anteprima_{nome}{'_' + ver if ver else ''}.png")))
            if nome != "fondo":
                print("Faccia:", faccia_png(m, os.path.join(out, f"faccia_{nome}{'_' + ver if ver else ''}.png")))
        if cmd in ("export", "all"):
            for f in m.export(os.path.join(out, nome)):
                print("File:", f)
    if cmd in ("preview", "all") and len(solo) == len(PEZZI):
        print("Assieme:", foglio(os.path.join(out, f"anteprima{'_' + ver if ver else ''}.png")))
