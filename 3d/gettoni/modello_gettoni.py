"""TORMENTONE — gettoni del Trivia "Il Vinile" (stampo-x2d, Bambu Lab X2D).

Un gettone per categoria per squadra: dischetto con bordo e icona in rilievo, MONO COLORE.
Un piatto = una categoria = 4 gettoni (uno per squadra), nel colore della categoria.
Motore e icone nota/microfono condivisi con le pedine (../pedine).

Uso:  python modello_gettoni.py [preview|check|export|all] [cartella]
"""
import os
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(QUI, "..", "pedine"))
from forge import *  # noqa: F401,F403
from forge import _centra2d
from modello_pedine import icona_nota, icona_microfono, scala, VERDINO, BLU

P = dict(
    d=24,          # diametro del gettone
    h=2.4,         # spessore del disco
    rilievo=1.0,   # altezza di icona e bordo sopra il disco
    bordo=1.2,     # larghezza del bordo in rilievo
    icona=14,      # altezza dell'icona
    ingrosso=0.25, # tratti dell'icona ingrossati: niente dettagli sotto 0,8 mm
    copie=4,       # gettoni per piatto (uno per squadra)
    passo=30,      # distanza tra i gettoni sul piatto
)


# ───────────────────────── icone 2D nuove (le altre vengono dalle pedine) ─────────────────────────
def icona_fulmine():
    return _centra2d(poligono([(1.5, 10), (-4.5, -0.5), (-0.5, -0.5), (-2.5, -10), (4.5, 1.5), (0.5, 1.5), (3.5, 10)]))


def maschera(sorride):
    viso = cerchio(11, 64).scale((1, 1.25))
    occhi = cerchio(2.6, 24).scale((1.3, 1)).translate((-2.3, 2.2)) + cerchio(2.6, 24).scale((1.3, 1)).translate((2.3, 2.2))
    bocca = (cerchio(6, 48) - cerchio(4.2, 48)) ^ rett(8, 3.2).translate((0, -1.6))   # mezzaluna sorridente
    bocca = bocca.translate((0, -1.2)) if sorride else bocca.rotate(180).translate((0, -5.6))
    return viso - occhi - bocca


def icona_maschere():
    a = maschera(True).rotate(-12).translate((-3, 2.5))
    b = maschera(False).rotate(12).translate((3.5, -2.5))
    return _centra2d(a + (b - a.offset(1.0, JoinType.Round)))


CATEGORIE = [  # (nome, icona, filamento) — colori come sul tabellone
    ("indovina", icona_nota, "PLA Rosso"),
    ("continua", icona_microfono, "PLA Giallo"),
    ("botta-e-risposta", icona_fulmine, VERDINO),  # cartoncino verde
    ("mima", icona_maschere, BLU),                 # cartoncino azzurro
]


def gettone(icona):
    d, h, k = P["d"], P["h"], P["rilievo"]
    disco = cil(d, h)
    bordo = estrudi(cerchio(d, 96) - cerchio(d - 2 * P["bordo"], 96), k).translate((0, 0, h))
    segno = estrudi(scala(icona(), P["icona"]).offset(P["ingrosso"], JoinType.Round), k).translate((0, 0, h))
    return disco + bordo + segno


def piatto(icona):
    n, s = P["copie"], P["passo"]
    return union(*[gettone(icona).translate(((i % 2 - .5) * s, (i // 2 - .5) * s, 0)) for i in range(n)])


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "preview"
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(QUI, "export")
    os.makedirs(out, exist_ok=True)
    modelli = []
    for nome, icona, fil in CATEGORIE:
        m = Model(f"TORMENTONE gettoni {nome}", uso="decorativo",
                  note=f"Mono colore, piatti sul piatto di stampa, senza supporti. {P['copie']} gettoni per piatto: uno per squadra.")
        m.add(nome, piatto(icona), fil)
        modelli.append(m)
        m.check()
        print()
        if cmd in ("export", "all"):
            for x in m.export(os.path.join(out, nome)):
                print("File:", x)
    if cmd in ("preview", "all"):
        print("Insieme:", confronta(modelli, os.path.join(out, "gettoni.png"), ["Indovina", "Continua", "Botta e risposta", "Mima"]))
