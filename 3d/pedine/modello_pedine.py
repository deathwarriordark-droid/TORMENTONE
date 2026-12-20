"""TORMENTONE — pedine a tema musicale (stampo-x2d, Bambu Lab X2D).

Tre proposte da far scegliere a Nicolas, quattro pedine diverse ciascuna:
  A · sagome a incastro — icona piatta (nota, microfono, chitarra, cuffie) infilata in una base tonda
  B · plettri           — plettro in piedi con l'icona incassata sulle due facce
  C · mini-strumenti    — microfono, metronomo, campanella, tamburo in 3D

Vincolo: la base sta in una casella del segnapunti (29,8 × 17,8 mm) → Ø 17 mm.

Scelta di Nicolas (20/12/2026): C · mini-strumenti, MONO COLORE, una pedina per piatto.
In mono colore le fasce diventano solchi a V (45°: niente sbalzi), il pendolo del metronomo è inciso.

Uso:  python modello_pedine.py [proposte|preview|check|export|all] [cartella]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import *  # noqa: F401,F403
from forge import Parte, _centra2d, _tagli_base

# filamenti di Nicolas (dic 2026): PETG nero + PLA rosso, giallo, blu, verdino
ROSSO = "PLA Rosso"
GIALLO = "PLA Giallo"
BLU = filamento("PLA Blu", "PLA", "#2456B8")
VERDINO = filamento("PLA Verdino", "PLA", "#9CCB3B")

# (corpo, dettagli) per le quattro pedine
COLORI = [(ROSSO, GIALLO), (BLU, GIALLO), (VERDINO, BLU), (GIALLO, ROSSO)]
MONO = False        # True: una pedina = un filamento (versione da stampare)
PEDINE = [("microfono", ROSSO), ("metronomo", BLU), ("campanella", VERDINO), ("tamburo", GIALLO)]

P = dict(
    base_d=17,          # la casella del segnapunti è alta 17,8 mm
    base_h=3,
    h=32,               # altezza delle pedine
    passo=26,           # distanza tra le pedine nelle anteprime
    inlay=1.0,          # dettagli colorati incassati
    # A · sagome
    sag_h=26,           # altezza dell'icona
    sag_s=4,            # spessore della sagoma
    sag_bordo=1.8,      # bordo colorato attorno all'icona
    tab=(9, 3.5),       # linguetta che entra nella base
    gioco=0.15,         # incastro forzato linguetta ↔ base
    # B · plettri
    plettro_s=4.4,
    plettro_icona=14,
)


# ───────────────────────── utilità ─────────────────────────
def tornio(punti, seg=0):
    """Solido di rivoluzione da un profilo (r, z) con r >= 0 (asse = Z)."""
    return poligono(punti).revolve(seg)


def arco(cx, cz, r, a0, a1, n=12):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def piastra(profilo, spessore, y=0.0):
    """Profilo 2D disegnato nel piano XZ (x→X, y→Z), estruso lungo Y da y a y+spessore."""
    return profilo.extrude(spessore).rotate((90, 0, 0)).translate((0, y + spessore, 0))


def anello(r_in, z0, z1, r_out=50):
    """Fascia per i dettagli dei solidi di rivoluzione: va intersecata col corpo."""
    return tornio([(r_in, z0), (r_out, z0), (r_out, z1), (r_in, z1)])


def alto(cs):
    b = cs.bounds()
    return b[3] - b[1]


def scala(cs, h):
    k = h / alto(cs)
    return _centra2d(cs.scale((k, k)))


class ModelPulito(Model):
    """Model con parti GIA' disgiunte (le separa proposta()): niente sottrazione automatica,
    che su facce coincidenti lascia schegge a volume zero. Scarta i frammenti ~0."""

    def finale(self):
        if self._fin is not None:
            return self._fin
        out = [Parte(p.nome, p.mesh, p.fil) for p in self.parti]
        tot = union(*[p.mesh for p in out])
        b = tot.bounding_box()
        t = (-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])
        tagli = _tagli_base(tot.translate(t), self.smusso_base) if self.smusso_base > 0 else None
        for p in out:
            p.mesh = p.mesh.translate(t)
            p.orig = p.mesh
            if tagli is not None:
                p.mesh = p.mesh - tagli
            p.mesh = union(*[c for c in p.mesh.decompose() if c.volume() > 0.5])
        self._fin = out
        return out

    def unione(self):
        tot = super().unione()
        return union(*[c for c in tot.decompose() if c.volume() > 0.5])


# ───────────────────────── icone 2D (centrate, ~20-34 mm) ─────────────────────────
def icona_nota():
    testa = cerchio(8, 48).scale((1.3, 0.95)).rotate(25).translate((-3, -7))
    gambo = rett(2, 21).translate((1.6, 3))
    bandiera = poligono([(2.6, 13.5), (5, 11.5), (7.8, 8.5), (8.6, 4.5), (7.2, 0.5),
                         (7.2, 4), (6, 7), (2.6, 9.5)])
    return _centra2d(testa + gambo + bandiera)


def icona_microfono():
    capsula = rett(13, 20, 6.5).translate((0, 6)) - rett(13, 1.2).translate((0, 8)) - rett(13, 1.2).translate((0, 4))
    arc = (cerchio(26, 96) - cerchio(21, 96)) ^ rett(30, 15).translate((0, 4 - 7.5))
    asta = rett(2.6, 6).translate((0, -11.5))
    piede = rett(16, 2.6, 1.2).translate((0, -15.5))
    return _centra2d(capsula + arc.translate((0, 3)) + asta + piede)


def icona_cuffie():
    archetto = (cerchio(22, 96) - cerchio(17.6, 96)) ^ rett(24, 12).translate((0, 6))
    lati = rett(2.2, 4).translate((9.9, -2)) + rett(2.2, 4).translate((-9.9, -2))
    coppe = rett(5.5, 10, 2.2).translate((9, -7)) + rett(5.5, 10, 2.2).translate((-9, -7))
    return _centra2d(archetto + lati + coppe)


def icona_chitarra():
    corpo = cerchio(12, 64).translate((0, -7)) + cerchio(9, 64).translate((0, 1))
    corpo -= cerchio(3.4, 32).translate((0, -1.5)) + rett(4.5, 1.2).translate((0, -8))
    manico = rett(2.4, 14).translate((0, 9))
    paletta = rett(4, 5, 1).translate((0, 18))
    return _centra2d(corpo + manico + paletta)


ICONE = [icona_nota, icona_microfono, icona_chitarra, icona_cuffie]


# ───────────────────────── A · sagome a incastro ─────────────────────────
def sagoma_profili(icona):
    sil = scala(icona(), P["sag_h"])
    contorno = sil.offset(P["sag_bordo"] + 1, JoinType.Round).offset(-1, JoinType.Round)
    b = contorno.bounds()
    tw, th = P["tab"]
    cx = (b[0] + b[2]) / 2
    zoccolo = rett(min(b[2] - b[0], 16), 2.5, 1).translate((cx, b[1] + 1.25))   # unisce i piedi (cuffie)
    tab = rett(tw, th + 1).translate((cx, b[1] - th / 2 + 0.5))
    return sil, contorno + zoccolo + tab, b[1] - th


def sagoma_piatta(icona, fc, fd):
    """Sagoma come si stampa: distesa, icona colorata sulle due facce."""
    s, k = P["sag_s"], 0.8
    sil, cont, _ = sagoma_profili(icona)
    return [(cont.extrude(s), fc), (sil.extrude(k), fd), (sil.extrude(k).translate((0, 0, s - k)), fd)]


def base_a(fc, larghezza_tab):
    d, h = P["base_d"], P["base_h"] + 1.5
    corpo = tornio([(0, 0), (d / 2, 0), (d / 2, h - 1), (d / 2 - 1, h), (0, h)])
    g = P["gioco"]
    fessura = box(larghezza_tab + 2 * g, P["sag_s"] + 2 * g, P["tab"][1] + 1).translate((0, 0, h - P["tab"][1]))
    return [(corpo - fessura, fc)]


def pedina_a(icona, fc, fd):
    """Sagoma montata nella base, come si usa."""
    h = P["base_h"] + 1.5
    sil, cont, fondo = sagoma_profili(icona)
    dz = h - P["tab"][1] - fondo
    s, k = P["sag_s"], 0.8
    pezzi = base_a(fc, P["tab"][0])
    pezzi += [(piastra(cont, s, -s / 2).translate((0, 0, dz)), fc),
              (piastra(sil, k, -s / 2).translate((0, 0, dz)), fd),
              (piastra(sil, k, s / 2 - k).translate((0, 0, dz)), fd)]
    return pezzi


# ───────────────────────── B · plettri ─────────────────────────
def pedina_b(icona, fc, fd):
    d = P["base_d"]
    piede = tornio([(0, 0), (d / 2, 0), (d / 2, 2.2), (d / 2 - 1, 3.2), (4.6, 6.5), (3.2, 9), (0, 9)])
    forma = (cerchio(8, 48).translate((-6, P["h"] - 5)) + cerchio(8, 48).translate((6, P["h"] - 5))
             + cerchio(3, 24).translate((0, 8))).hull()
    s, k = P["plettro_s"], P["inlay"]
    plettro = piastra(forma, s, -s / 2)
    ic = scala(icona(), P["plettro_icona"]).translate((0, P["h"] - 10.5))
    # bordo del plettro nel colore dei dettagli, icona davanti e dietro
    bordo = forma - forma.offset(-1.4, JoinType.Round)
    return [(piede + plettro, fc),
            (piastra(ic, k, -s / 2), fd), (piastra(ic.mirror((1, 0)), k, s / 2 - k), fd),
            (piastra(bordo, s - 2 * k, -s / 2 + k), fd)]


# ───────────────────────── C · mini-strumenti ─────────────────────────
def c_microfono(fc, fd):
    R = 6.5
    c = 20 + R * math.sin(math.radians(45))              # la sfera parte a -45°: niente sbalzi
    prof = [(0, 0), (8.5, 0), (8.5, 2.4), (7.6, 3.3), (3.2, 4.5), (3.9, 17.5), (4.6, 18), (4.6, 20)]
    prof += arco(0, c, R, -45, 90, 18)[1:]
    corpo = tornio(prof)
    reg = (anello(5.4, c - 0.7, c + 0.7) + anello(4.2, c + 3.2, c + 4.2)
           + anello(3.6, 17.5, 20) + anello(7.2, 0, 3.4))
    solchi = solco(R - 0.6, c) + solco(5.34 - 0.6, c + 3.7)
    return colora(corpo, reg, fc, fd, solchi=solchi)


def c_metronomo(fc, fd):
    corpo = estrudi(rett(15, 11, 1.5), 29, scala_alto=(5 / 15, 4 / 11))
    pomolo = cil(3, 3).translate((0, 0, 29))
    zoccolo = box(17, 13, 2.4, 1.5)
    corpo = corpo + pomolo + zoccolo
    asta = rett(1.6, 17).translate((0, 8.5)).rotate(-9)
    peso = poligono([(-2.2, -1.5), (2.2, -1.5), (1.5, 1.5), (-1.5, 1.5)]).translate((0, 10)).rotate(-9)
    perno = cerchio(3.4, 24)
    pend = (asta + peso + perno).translate((0, 6))
    pelle = corpo - corpo.translate((0, P["inlay"], 0))     # 1 mm sotto la faccia davanti (−Y)
    inciso = piastra(pend, 10, -10) ^ (corpo - corpo.translate((0, 0.8, 0)))
    return colora(corpo, (piastra(pend, 10, -10) ^ pelle) + zoccolo, fc, fd, solchi=inciso)


def c_campanella(fc, fd):
    r = 4.0
    z0 = 25.5
    prof = [(0, 0), (8.4, 0), (8.4, 1.2), (7.4, 2.6), (6.4, 5), (5.9, 8), (5.7, 11), (5.6, 13),
            (5.3, 15), (4.6, 16.6), (3.4, 17.6), (2.8, 17.9), (2.8, z0)]
    prof += arco(0, z0 + r * math.sin(math.radians(45)), r, -45, 90, 14)[1:]
    corpo = tornio(prof)
    return colora(corpo, anello(6.4, 0, 2.6) + anello(4.8, 9.5, 11) + anello(0, z0, 40), fc, fd,
                  solchi=solco(5.75 - 0.6, 10.25))


def c_tamburo(fc, fd):
    R, H = 7.5, 22
    prof = [(0, 0), (8.4, 0), (8.4, 3), (R, 3.6), (R, H - 4), (8.1, H - 3.4), (8.1, H), (0, H)]
    corpo = tornio(prof)
    # bacchette: sezione a D (fondo piatto sulla pelle), incrociate
    sez = rett(2.2, 1.1).translate((0, 0.55)) + (cerchio(2.2, 24).translate((0, 1.1)) ^ rett(3, 2).translate((0, 2)))
    bacc = estrudi_lato(sez, 15)
    pallina = sfera(2.8).translate((7.4, 0, 1.4))
    bacc = (bacc + pallina) ^ box(30, 30, 3)
    bacchette = (bacc.rotate((0, 0, 32)) + bacc.rotate((0, 0, -32))).translate((0, 0, H))
    return colora(corpo, anello(7.9, 0, 3.6) + anello(7.6, H - 3.4, H + 1), fc, fd, bacchette,
                  solchi=solco(R - 0.6, 8) + solco(R - 0.6, 13))


def solco(r_in, z):
    """Solco a V con fianchi a 45° attorno all'asse Z: fondo al raggio r_in, quota z."""
    return tornio([(r_in, z), (r_in + 40, z - 40), (r_in + 40, z + 40)])


def colora(corpo, regione, fc, fd, extra=None, solchi=None):
    """Corpo e dettagli gia' disgiunti: la regione dei dettagli scava il corpo per intero
    (niente facce esterne coincidenti, che lasciano schegge). Con MONO: un pezzo solo, solchi incisi."""
    if MONO:
        pezzo = corpo - solchi if solchi is not None else corpo
        return [(pezzo + extra if extra is not None else pezzo, fc)]
    resto = corpo - regione
    if extra is not None:
        resto = resto + extra
    return [(resto, fc), (corpo ^ regione, fd)]


STRUMENTI = [c_microfono, c_metronomo, c_campanella, c_tamburo]


# ───────────────────────── proposte ─────────────────────────
def proposta(nome, pedine):
    m = ModelPulito(nome, uso="decorativo", smusso_base=0)
    for i, pezzi in enumerate(pedine):
        dx = (i - 1.5) * P["passo"]
        for j, (sol, fil) in enumerate(pezzi):
            dopo = [q for q, _ in pezzi[j + 1:]]
            if dopo:                                  # i dettagli scavano il corpo
                sol = sol - union(*dopo)
            m.add(f"pedina {i + 1} · {j}", sol.translate((dx, 0, 0)), fil)
    return m


def proposte():
    A = proposta("A · Sagome a incastro", [pedina_a(ic, *COLORI[i]) for i, ic in enumerate(ICONE)])
    B = proposta("B · Plettri", [pedina_b(ic, *COLORI[i]) for i, ic in enumerate(ICONE)])
    C = proposta("C · Mini-strumenti", [f(*COLORI[i]) for i, f in enumerate(STRUMENTI)])
    return A, B, C


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "proposte"
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "export")
    os.makedirs(out, exist_ok=True)
    if cmd in ("preview", "check", "export", "all"):
        MONO = True
        modelli = []
        for (nome, fil), f in zip(PEDINE, STRUMENTI):
            m = Model(f"TORMENTONE pedina {nome}", uso="decorativo",
                      note="Mono colore, in piedi sul piatto, senza supporti. Una pedina per piatto.")
            m.add(nome, f(fil, fil)[0][0], fil)
            modelli.append(m)
            m.check()
            print()
            if cmd in ("preview", "all"):
                print("Anteprima:", m.preview(os.path.join(out, f"anteprima_{nome}.png")))
            if cmd in ("export", "all"):
                for x in m.export(os.path.join(out, nome)):
                    print("File:", x)
        if cmd in ("preview", "all"):
            print("Insieme:", confronta(modelli, os.path.join(out, "pedine.png"), [n.capitalize() for n, _ in PEDINE]))
    elif cmd == "proposte":
        A, B, C = proposte()
        for m in (B, C):
            m.check()
            print()
        print("Proposte:", confronta([A, B, C], os.path.join(out, "proposte.png"),
                                     ["A · Sagome a incastro", "B · Plettri", "C · Mini-strumenti"]))
