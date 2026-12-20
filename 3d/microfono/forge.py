"""
forge.py — motore di stampo-x2d: modelli 3D parametrici pronti per Bambu Lab X2D.

Dipendenze (tutte gratuite): manifold3d, numpy, matplotlib (Pillow incluso).
    pip install manifold3d numpy matplotlib

Uso tipico (file modello.py accanto a questo):

    import sys; sys.path.insert(0, "<cartella skill>/scripts")
    from forge import *

    P = dict(larghezza=60, profondita=40, altezza=20)     # parametri modificabili
    corpo = box(P["larghezza"], P["profondita"], P["altezza"], r=4)
    m = Model("Portabiglietti", uso="decorativo")
    m.add("corpo", corpo, "PLA Blu opaco")
    m.run()     # python3 modello.py [preview|check|export|all] [cartella_output]

Convenzioni: millimetri, Z verso l'alto, il pezzo poggia su Z=0 così come verrà
stampato (l'orientamento nel file È l'orientamento di stampa).
"""
from __future__ import annotations

import datetime
import math
import os
import re
import struct
import sys
import zipfile

import numpy as np
import manifold3d as _m3d
from manifold3d import CrossSection, FillRule, JoinType, Manifold, OpType

_m3d.set_min_circular_angle(3.0)
_m3d.set_min_circular_edge_length(0.4)

# ───────────────────────────── Stampante ─────────────────────────────
X2D = {
    "nome": "Bambu Lab X2D",
    "volume_singolo": (256.0, 256.0, 260.0),   # ugello principale
    "volume_doppio": (235.5, 256.0, 256.0),    # stampa con entrambi gli ugelli
    "ugello": 0.4,
    "layer": 0.2,
}

# ───────────────────────────── Filamenti ─────────────────────────────
# Inventario di Nicolas: principalmente PLA colorati + PETG nero.
# Aggiungi qui i colori reali (nome: (materiale, hex)).
FILAMENTI = {
    "PETG Nero":      ("PETG", "#1A1A1C"),
    "PLA Blu opaco":  ("PLA",  "#2E4E8C"),
    "PLA Bianco":     ("PLA",  "#F1F1EC"),
    "PLA Grigio":     ("PLA",  "#8E9399"),
    "PLA Rosso":      ("PLA",  "#C3272B"),
    "PLA Giallo":     ("PLA",  "#F2C230"),
    "PLA Verde":      ("PLA",  "#2F8F4E"),
    "PLA Arancione":  ("PLA",  "#EE7A22"),
    "PLA Azzurro":    ("PLA",  "#4FA3D9"),
    "PLA Viola":      ("PLA",  "#6B4AA0"),
    "PLA Oro":        ("PLA",  "#C9A43A"),
    "PLA Argento":    ("PLA",  "#B8BCC2"),
}
DENSITA = {"PLA": 1.24, "PETG": 1.27}
LUCIDO = {"PLA": 0.10, "PETG": 0.28}


def filamento(nome: str, materiale: str = "PLA", colore: str = "#999999") -> str:
    """Registra un filamento non in inventario (es. filamento('PLA Rosa', 'PLA', '#E89AB8'))."""
    FILAMENTI[nome] = (materiale.upper(), colore)
    return nome


def _fil(nome: str):
    if nome in FILAMENTI:
        return nome, *FILAMENTI[nome]
    for k, v in FILAMENTI.items():
        if k.lower() == nome.lower():
            return k, *v
    mat = "PETG" if "petg" in nome.lower() else "PLA"
    print(f"⚠️  filamento '{nome}' non in inventario: uso grigio. Registralo con filamento().")
    FILAMENTI[nome] = (mat, "#999999")
    return nome, mat, "#999999"


# ───────────────────────────── Profili 2D ─────────────────────────────
def rett(x, y, r=0.0) -> CrossSection:
    """Rettangolo centrato, angoli raggiati r."""
    if r <= 0:
        return CrossSection.square((x, y), True)
    r = min(r, x / 2 - 1e-3, y / 2 - 1e-3)
    return CrossSection.square((x - 2 * r, y - 2 * r), True).offset(r, JoinType.Round)


def cerchio(d, lati=0) -> CrossSection:
    return CrossSection.circle(d / 2, lati)


def poligono(punti, r=0.0) -> CrossSection:
    """Poligono da lista di (x,y). r>0 arrotonda TUTTI gli angoli (convessi e concavi).
    Attenzione: arrotondare la punta in alto di un foro crea un piccolo soffitto (ponte)."""
    cs = CrossSection([np.asarray(punti, float)], FillRule.EvenOdd)
    if r > 0:
        cs = cs.offset(-r, JoinType.Round).offset(r, JoinType.Round)
        cs = cs.offset(r, JoinType.Round).offset(-r, JoinType.Round)
    return cs


def esagono(d_spigoli, r=0.0) -> CrossSection:
    cs = CrossSection.circle(d_spigoli / 2, 6)
    return cs.offset(-r, JoinType.Round).offset(r, JoinType.Round) if r > 0 else cs


def _centra2d(cs: CrossSection) -> CrossSection:
    b = cs.bounds()
    return cs.translate((-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2))


def profilo_testo(s: str, altezza: float, grassetto=True, font="DejaVu Sans") -> CrossSection:
    """Testo come profilo 2D. altezza = altezza delle maiuscole in mm. Centrato."""
    from matplotlib.font_manager import FontProperties
    from matplotlib.textpath import TextPath

    fp = FontProperties(family=font, weight="bold" if grassetto else "normal")
    k = TextPath((0, 0), "H", size=1, prop=fp).get_extents().height
    tp = TextPath((0, 0), s, size=altezza / k, prop=fp)
    polys = []
    for p in tp.to_polygons(closed_only=True):
        p = np.asarray(p, float)
        if len(p) > 3 and np.allclose(p[0], p[-1]):
            p = p[:-1]
        if len(p) >= 3:
            polys.append(p)
    return _centra2d(CrossSection(polys, FillRule.EvenOdd))


def profilo_immagine(percorso: str, larghezza: float, soglia=0.5, inverti=False,
                     semplifica=0.05) -> CrossSection:
    """Logo/sagoma da immagine (PNG/JPG): le zone SCURE (o opache se PNG trasparente)
    diventano materiale. Larghezza finale in mm. Centrato."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from PIL import Image

    im = Image.open(percorso)
    im.thumbnail((700, 700))
    if im.mode in ("RGBA", "LA") or "transparency" in im.info:
        a = np.asarray(im.convert("RGBA"), float) / 255.0
        lum = a[..., :3] @ [0.299, 0.587, 0.114]
        mask = (a[..., 3] > 0.5) & (lum < max(soglia, 0.98))
    else:
        lum = np.asarray(im.convert("L"), float) / 255.0
        mask = lum < soglia
    if inverti:
        mask = ~mask
    mask = np.pad(mask.astype(float), 2)
    h, w = mask.shape
    fig = plt.figure()
    cs = plt.contour(mask, levels=[0.5])
    segs = cs.allsegs[0]
    plt.close(fig)
    sc = larghezza / (w - 4)
    polys = [np.column_stack([sg[:, 0] * sc, (h - sg[:, 1]) * sc]) for sg in segs if len(sg) >= 4]
    out = CrossSection(polys, FillRule.EvenOdd).simplify(semplifica)
    return _centra2d(out)


# ───────────────────────────── Solidi ─────────────────────────────
def union(*ms) -> Manifold:
    ms = [m for m in ms if m is not None]
    return Manifold.batch_boolean(ms, OpType.Add) if len(ms) > 1 else ms[0]


def estrudi(cs: CrossSection, h: float, smusso=0.0, torsione=0.0, scala_alto=(1.0, 1.0)) -> Manifold:
    """Estrude un profilo 2D da Z=0 a Z=h. (Lo smusso anti 'piede d'elefante' lo applica Model da solo.)"""
    m = cs.extrude(h, 0 if not torsione else max(8, int(abs(torsione) / 6)), torsione, scala_alto)
    return smussa_base(m, smusso) if smusso > 0 else m


def estrudi_lato(profilo: CrossSection, larghezza: float) -> Manifold:
    """Profilo disegnato di LATO (u = profondità → Y, v = altezza → Z), estruso in larghezza
    lungo X e centrato. Ideale per supporti, staffe, squadrette, ganci."""
    return profilo.extrude(larghezza).rotate((90, 0, 90)).translate((-larghezza / 2, 0, 0))


def box(x, y, z, r=0.0, smusso=0.0) -> Manifold:
    """Parallelepipedo centrato in XY, base su Z=0; r = raggio spigoli verticali."""
    return estrudi(rett(x, y, r), z, smusso)


def rbox(x, y, z, r=3.0) -> Manifold:
    """Parallelepipedo con spigoli verticali E superiori arrotondati, base piatta."""
    r = min(r, x / 2 - 0.01, y / 2 - 0.01, z - 0.01)
    sph, disc = Manifold.sphere(r), Manifold.cylinder(0.01, r)
    pts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (x / 2 - r), sy * (y / 2 - r)
            pts += [sph.translate((cx, cy, z - r)), disc.translate((cx, cy, 0))]
    return Manifold.batch_hull(pts)


def cil(d, h, d2=None, smusso=0.0) -> Manifold:
    """Cilindro (o tronco di cono se d2) con base su Z=0, centrato in XY."""
    m = Manifold.cylinder(h, d / 2, (d2 if d2 is not None else d) / 2)
    return smussa_base(m, smusso) if smusso > 0 else m


def tubo(de, di, h, smusso=0.0) -> Manifold:
    return estrudi(cerchio(de) - cerchio(di), h, smusso)


def sfera(d) -> Manifold:
    return Manifold.sphere(d / 2)


def testo3d(s, altezza, spessore, grassetto=True, font="DejaVu Sans") -> Manifold:
    """Testo 3D centrato in XY, da Z=0 a Z=spessore, leggibile guardando dall'alto."""
    return profilo_testo(s, altezza, grassetto, font).extrude(spessore)


def ruota(m, x=0, y=0, z=0):
    return m.rotate((x, y, z))


def sposta(m, x=0, y=0, z=0):
    return m.translate((x, y, z))


def serie_polare(m: Manifold, n: int, raggio=0.0, fase=0.0) -> Manifold:
    return union(*[m.translate((raggio, 0, 0)).rotate((0, 0, fase + 360 * i / n)) for i in range(n)])


def serie_lineare(m: Manifold, n: int, passo=(10, 0, 0)) -> Manifold:
    return union(*[m.translate(tuple(np.multiply(passo, i))) for i in range(n)])


def smussa_base(m: Manifold, c=0.4, layer=0.2) -> Manifold:
    """Smusso a gradini (1 layer per gradino) sul bordo a contatto col piatto: evita il
    'piede d'elefante' e rende i bordi netti. Funziona su qualsiasi forma."""
    t = _tagli_base(m, c, layer)
    return m - t if t is not None else m


def _tagli_base(m: Manifold, c=0.4, layer=0.2):
    n = max(1, round(c / layer))
    tagli = []
    for i in range(n):
        z0 = i * layer
        rientro = c * (n - i) / n
        sez = m.slice(z0 + layer / 2)
        if sez.is_empty():
            continue
        fascia = (sez.offset(1.0, JoinType.Miter) - sez.offset(-rientro, JoinType.Round)).simplify(0.02)
        tagli.append(fascia.extrude(layer + 0.002).translate((0, 0, z0 - 0.001)))
    return union(*tagli) if tagli else None


def filetto(d, passo, h, interno=False, gioco=0.4, smusso=True) -> Manifold:
    """Filetto stampabile (profilo arrotondato, destro). d = diametro esterno vite.
    interno=True restituisce il 'tagliente' da sottrarre per il dado (d + gioco).
    Consigliato: d ≥ 10 mm, passo ≥ 2 mm."""
    prof = 0.55 * passo
    e = prof / 2
    rmax = d / 2 + (gioco if interno else 0)
    r = rmax - e
    giri = h / passo
    if interno:
        hh = h + 0.02
        m = CrossSection.circle(r).translate((e, 0)).extrude(hh, max(8, int(hh / passo * 36)), 360 * hh / passo)
        m = m.translate((0, 0, -0.01))
        svasa = cil(2 * rmax + 0.8, prof + 0.4, 2 * (rmax - prof))   # invito d'ingresso a 45° (niente sbalzi)
        return union(m, svasa.translate((0, 0, -0.01)), svasa.mirror((0, 0, 1)).translate((0, 0, h + 0.01)))
    m = CrossSection.circle(r).translate((e, 0)).extrude(h, max(8, int(giri * 36)), 360 * giri)
    if smusso:
        c = prof
        m = m ^ union(cil(2 * rmax + 2, h - c), cil(2 * rmax, c, 2 * (rmax - c)).translate((0, 0, h - c)))
    return m


# ───────────────────────────── Modello ─────────────────────────────
class Parte:
    def __init__(self, nome, mesh: Manifold, fil: str):
        self.nome = nome
        self.mesh = mesh
        self.fil, self.materiale, self.colore = _fil(fil)


def _slug(s):
    s = re.sub(r"[^A-Za-z0-9]+", "-", s.strip()).strip("-").lower()
    return s or "modello"


class Model:
    """Insieme di parti, ognuna con il suo filamento. Le parti aggiunte DOPO vincono
    sulle sovrapposizioni (es. corpo poi logo incassato: il corpo viene scavato)."""

    def __init__(self, nome: str, uso: str = "decorativo", note: str = "", smusso_base: float = 0.4):
        """uso: 'decorativo' | 'funzionale'. smusso_base: smusso automatico sul bordo a contatto
        col piatto (anti piede d'elefante), 0 per disattivarlo."""
        self.nome, self.uso, self.note, self.smusso_base = nome, uso, note, smusso_base
        self.parti: list[Parte] = []
        self._fin = None
        self._report = None

    def add(self, nome, mesh: Manifold, filamento="PLA Blu opaco"):
        if mesh.is_empty():
            raise ValueError(f"La parte '{nome}' è vuota")
        self.parti.append(Parte(nome, mesh, filamento))
        self._fin = None
        return self

    # risolve sovrapposizioni, appoggia sul piatto e centra
    def finale(self):
        if self._fin is not None:
            return self._fin
        ms = [p.mesh for p in self.parti]
        out = []
        for i, p in enumerate(self.parti):
            m = ms[i]
            dopo = ms[i + 1:]
            if dopo:
                m = m - union(*dopo)
            q = Parte(p.nome, m, p.fil)
            q.orig = p.mesh
            out.append(q)
        tot = union(*[p.mesh for p in out])
        b = tot.bounding_box()
        t = (-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])
        tot = tot.translate(t)
        tagli = _tagli_base(tot, self.smusso_base) if self.smusso_base > 0 else None
        for p in out:
            p.mesh = p.mesh.translate(t)
            p.orig = p.orig.translate(t)
            if tagli is not None:
                p.mesh = p.mesh - tagli
        self._fin = [p for p in out if not p.mesh.is_empty()]
        return self._fin

    def unione(self):
        return union(*[p.mesh for p in self.finale()])

    def dimensioni(self):
        b = self.unione().bounding_box()
        return (b[3] - b[0], b[4] - b[1], b[5] - b[2])

    def materiali(self):
        return sorted({p.materiale for p in self.finale()})

    def stima_grammi(self, infill=None):
        infill = infill if infill is not None else (0.25 if self.uso == "funzionale" else 0.15)
        guscio = 1.2 if self.uso == "funzionale" else 0.9
        res = {}
        for p in self.finale():
            v = p.mesh.volume()
            a = p.mesh.surface_area()
            pieno = min(v, a * guscio)
            g = (pieno + (v - pieno) * infill) * DENSITA.get(p.materiale, 1.25) / 1000
            res[p.fil] = res.get(p.fil, 0) + g
        return res

    # ─────────── controllo stampabilità ───────────
    def check(self, stampa=True):
        R = []   # (livello, messaggio)  livello: ok | warn | err | info
        self._cambi = 0
        parti = self.finale()
        tot = self.unione()
        X, Y, Z = self.dimensioni()
        mats = self.materiali()
        doppio = len(mats) > 1
        vx, vy, vz = X2D["volume_doppio" if doppio else "volume_singolo"]
        if X <= vx and Y <= vy and Z <= vz:
            R.append(("ok", f"Dimensioni {X:.1f} × {Y:.1f} × {Z:.1f} mm entro il volume X2D "
                            f"({'due ugelli' if doppio else 'ugello singolo'}: {vx:g}×{vy:g}×{vz:g})"))
        elif not doppio and Y <= vx and X <= vy and Z <= vz:
            R.append(("warn", "Entra solo ruotato di 90° sul piatto"))
        else:
            R.append(("err", f"Troppo grande ({X:.0f}×{Y:.0f}×{Z:.0f} mm) per il volume "
                             f"{vx:g}×{vy:g}×{vz:g}: scala o dividi in pezzi con incastro"))

        for p in parti:
            if p.mesh.status().name != "NoError":
                R.append(("err", f"'{p.nome}': mesh non valida ({p.mesh.status().name})"))
            pb = p.mesh.bounding_box()
            if pb[5] - pb[2] < 0.4:
                R.append(("warn", f"'{p.nome}' è alta {pb[5]-pb[2]:.2f} mm (< 2 layer): rischia di sparire"))

        # parti/isole che fluttuano
        flott = [c for c in tot.decompose() if c.bounding_box()[2] > 0.01]
        if flott:
            R.append(("err", f"{len(flott)} corpo/i staccato/i dal piatto: servono supporti o va riorientato"))
        else:
            R.append(("ok", "Tutto appoggia sul piatto, nessun pezzo volante"))

        # contatto col piatto e stabilità
        base = tot.slice(0.1).area()
        if base < 30 or Z > 3.0 * math.sqrt(max(base, 1e-6)):
            R.append(("warn", f"Base d'appoggio ridotta ({base:.0f} mm²) rispetto all'altezza: attiva un brim 5 mm"))
        else:
            R.append(("ok", f"Base d'appoggio {base:.0f} mm², stabile"))

        # sbalzi: come un slicer, layer per layer (ogni strato può sporgere ≤ 1 layer = 45°)
        dz = max(0.2, Z / 400)
        prec = None
        a_sb, z_sb, a_ponte, campata, dove = 0.0, [], 0.0, 0.0, None
        for z in np.arange(dz / 2, Z, dz):
            cs = tot.slice(float(z))
            if prec is not None and not cs.is_empty():
                libero = cs - prec.offset(dz + 0.05, JoinType.Round)
                libero = libero.offset(-0.2, JoinType.Round).offset(0.2, JoinType.Round)
                a = libero.area()
                if a > 0.5:
                    a_sb += a
                    z_sb.append(z)
                    # ponte = zona libera interamente racchiusa da materiale dello strato sotto
                    if (libero - prec.hull()).area() < 0.05 * a:
                        a_ponte += a
                        for comp in libero.decompose():
                            # campata ≈ 2 × distanza massima dal materiale che lo sostiene
                            k = 0.5
                            while k < 60 and (comp - prec.offset(k, JoinType.Round)).area() > 0.05:
                                k += 0.5
                            b = comp.bounds()
                            sp = 2 * k
                            if sp > campata:
                                campata, dove = sp, ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, z)
            prec = cs
        if a_sb < 4:
            R.append(("ok", "Nessuno sbalzo oltre 45°: stampa senza supporti"))
        elif a_ponte >= 0.9 * a_sb and campata <= 15:
            R.append(("ok", f"Solo ponti brevi (campata max {campata:.1f} mm a X {dove[0]:.0f}, Y {dove[1]:.0f}, "
                            f"Z {dove[2]:.1f}): si stampano senza supporti"))
        elif a_ponte >= 0.9 * a_sb:
            R.append(("warn", f"Ponte lungo: campata {campata:.0f} mm a X {dove[0]:.0f}, Y {dove[1]:.0f}, "
                              f"Z {dove[2]:.1f} → supporti, oppure trasforma il soffitto in arco/smusso a 45°"))
        else:
            R.append(("warn", f"Sbalzi oltre 45°: {a_sb:.0f} mm² (Z {min(z_sb):.1f}–{max(z_sb):.1f} mm) "
                              "→ supporti ad albero"
                              + (", interfaccia in PETG Nero sul 2° ugello per staccarli puliti" if "PLA" in mats else "")))

        # pareti sottili (apertura morfologica a 0,8 mm sulle sezioni)
        sottili = []
        for p in parti:
            pb = p.mesh.bounding_box()
            zz = np.arange(pb[2] + 0.1, pb[5] - 0.05, max(0.2, (pb[5] - pb[2]) / 50))
            peggiore = 0.0
            zbad = []
            for z in zz:
                cs = p.mesh.slice(float(z))
                if cs.is_empty():
                    continue
                # ciò che sparisce con un'apertura di 0,8 mm, ripulito dalle schegge degli spigoli vivi
                persa_cs = cs - cs.offset(-0.4, JoinType.Round).offset(0.4, JoinType.Round)
                persa = persa_cs.offset(-0.12, JoinType.Round).offset(0.12, JoinType.Round).area()
                if persa > 0.5:
                    zbad.append(z)
                    peggiore = max(peggiore, persa)
            if len(zbad) >= 3:          # una sola quota = tangenza di una curva, non una parete
                sottili.append(f"'{p.nome}' (Z {min(zbad):.1f}–{max(zbad):.1f} mm, ~{peggiore:.0f} mm²)")
        if sottili:
            R.append(("warn", "Dettagli/pareti < 0,8 mm (2 linee ugello 0.4) che rischiano di non uscire: "
                              + "; ".join(sottili)))
        else:
            R.append(("ok", "Pareti e dettagli ≥ 0,8 mm"))

        # parti vicine che si fonderebbero / materiali diversi a contatto
        coppie_miste = []
        for i in range(len(parti)):
            for j in range(i + 1, len(parti)):
                g = parti[i].mesh.min_gap(parti[j].mesh, 1.0)
                if g <= 0.001 and parti[i].materiale != parti[j].materiale:
                    coppie_miste.append((parti[i], parti[j]))
                if 0.001 < g < 0.25:
                    R.append(("warn", f"'{parti[i].nome}' e '{parti[j].nome}' distano {g:.2f} mm: "
                                      "si saldano. Per parti mobili usa gioco ≥ 0,3 mm"))

        for a, b in coppie_miste:   # PLA e PETG si legano poco: il pezzo piccolo deve stare incassato
            pic, gra = (a, b) if a.mesh.volume() < b.mesh.volume() else (b, a)
            emb = (pic.orig ^ gra.orig).volume() / max(pic.orig.volume(), 1e-9)
            bb = pic.mesh.bounding_box()
            prof = min(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2])
            if emb < 0.5:
                R.append(("warn", f"'{pic.nome}' ({pic.materiale}) è appoggiata su '{gra.nome}' ({gra.materiale}) "
                                  "invece che incassata: i due materiali si legano poco e si staccherà → incassala ≥ 1 mm"))
            elif prof < 0.95:
                R.append(("warn", f"'{pic.nome}' incassata solo {prof:.1f} mm in {gra.materiale}: portala a ≥ 1 mm"))
            else:
                R.append(("ok", f"'{pic.nome}' ({pic.materiale}) incassata {prof:.1f} mm in {gra.materiale}: tenuta ok"))
        if coppie_miste:
            zs = [(min(a.mesh.bounding_box()[5], b.mesh.bounding_box()[5]),
                   max(a.mesh.bounding_box()[2], b.mesh.bounding_box()[2])) for a, b in coppie_miste]
            z1, z0 = max(z[0] for z in zs), min(z[1] for z in zs)
            nl = max(1, round((z1 - z0) / 0.2))
            self._cambi = nl
            R.append(("info", f"Cambio ugello PLA↔PETG su ~{nl} layer (Z {z0:.1f}–{z1:.1f} mm): "
                              + ("pochi cambi, costo trascurabile" if nl <= 10 else
                                 "stampa più lunga; tieni attiva la torre di spurgo")))

        self._report = R
        if stampa:
            print(self.report_testo())
        return R

    def verdetto(self):
        R = self._report or self.check(stampa=False)
        if any(l == "err" for l, _ in R):
            return "err", "NON STAMPABILE"
        if any(l == "warn" for l, _ in R):
            return "warn", "STAMPABILE CON ACCORGIMENTI"
        return "ok", "PRONTO PER LA STAMPA"

    def report_testo(self):
        R = self._report or self.check(stampa=False)
        ic = {"ok": "✅", "warn": "⚠️ ", "err": "❌", "info": "ℹ️ "}
        lines = [f"Controllo stampabilità — {self.nome}"]
        lines += [f"{ic[l]} {m}" for l, m in R]
        g = self.stima_grammi()
        lines.append("Filamento stimato: " + ", ".join(f"{k} ≈ {_g(v)}" for k, v in g.items()))
        lines.append("ESITO: " + self.verdetto()[1])
        return "\n".join(lines)

    # ─────────── anteprima ───────────
    def preview(self, percorso="anteprima.png"):
        _foglio(self, percorso)
        return percorso

    # ─────────── export ───────────
    def export(self, cartella="output"):
        os.makedirs(cartella, exist_ok=True)
        slug = _slug(self.nome)
        parti = self.finale()
        files = []
        p3 = os.path.join(cartella, f"{slug}.3mf")
        _scrivi_3mf(self, p3)
        files.append(p3)
        for p in parti:
            ps = os.path.join(cartella, f"{slug}__{_slug(p.nome)}__{_slug(p.fil)}.stl")
            _scrivi_stl(p.mesh, ps)
            files.append(ps)
        pm = os.path.join(cartella, "scheda_stampa.md")
        with open(pm, "w", encoding="utf-8") as f:
            f.write(_scheda(self))
        files.append(pm)
        return files

    def run(self):
        cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
        out = sys.argv[2] if len(sys.argv) > 2 else os.path.join("output", _slug(self.nome))
        ver = sys.argv[3] if len(sys.argv) > 3 else ""          # es. v2 → anteprima_v2.png
        os.makedirs(out, exist_ok=True)
        if cmd in ("check", "all", "preview"):
            self.check()
        if cmd in ("preview", "all"):
            print("Anteprima:", self.preview(os.path.join(out, f"anteprima{'_' + ver if ver else ''}.png")))
        if cmd in ("export", "all"):
            for f in self.export(out):
                print("File:", f)


# ───────────────────────────── Export ─────────────────────────────
def _g(v):
    return f"{v:.0f} g" if v >= 10 else f"{v:.1f} g"


def _vf(m: Manifold):
    me = m.to_mesh()
    return np.asarray(me.vert_properties, float)[:, :3], np.asarray(me.tri_verts, np.int64)


def _scrivi_stl(m: Manifold, percorso):
    V, F = _vf(m)
    t = V[F]
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    rec = np.zeros(len(F), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    rec["n"], rec["v"] = n, t
    with open(percorso, "wb") as f:
        f.write(b"stampo-x2d".ljust(80, b" "))
        f.write(struct.pack("<I", len(F)))
        f.write(rec.tobytes())


def _xml(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;"))


def _scrivi_3mf(model: Model, percorso):
    parti = model.finale()
    fils = []
    for p in parti:
        if p.fil not in fils:
            fils.append(p.fil)
    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<model unit="millimeter" xml:lang="it-IT" '
           'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
           f'<metadata name="Title">{_xml(model.nome)}</metadata>',
           '<metadata name="Application">stampo-x2d</metadata>',
           f'<metadata name="CreationDate">{datetime.date.today().isoformat()}</metadata>',
           "<resources>", '<basematerials id="1">']
    for f in fils:
        out.append(f'<base name="{_xml(f)}" displaycolor="{FILAMENTI[f][1].upper()}FF"/>')
    out.append("</basematerials>")
    ids = []
    for i, p in enumerate(parti):
        oid = i + 2
        ids.append(oid)
        V, F = _vf(p.mesh)
        out.append(f'<object id="{oid}" type="model" name="{_xml(p.nome)} [{_xml(p.fil)}]" '
                   f'pid="1" pindex="{fils.index(p.fil)}"><mesh><vertices>')
        out.append("\n".join(f'<vertex x="{x:.6f}" y="{y:.6f}" z="{z:.6f}"/>' for x, y, z in V))
        out.append("</vertices><triangles>")
        out.append("\n".join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in F))
        out.append("</triangles></mesh></object>")
    gid = len(parti) + 2
    out.append(f'<object id="{gid}" type="model" name="{_xml(model.nome)}"><components>')
    out += [f'<component objectid="{i}"/>' for i in ids]
    out.append("</components></object></resources>")
    out.append(f'<build><item objectid="{gid}" transform="1 0 0 0 1 0 0 0 1 128 128 0"/></build></model>')
    ct = ('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
          '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Target="/3D/3dmodel.model" Id="rel0" '
            'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    with zipfile.ZipFile(percorso, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", ct)
        z.writestr("_rels/.rels", rels)
        z.writestr("3D/3dmodel.model", "\n".join(out))


def _scheda(model: Model):
    X, Y, Z = model.dimensioni()
    mats = model.materiali()
    funz = model.uso == "funzionale"
    g = model.stima_grammi()
    R = model._report or model.check(stampa=False)
    sbalzi = any(l == "warn" and m.startswith("Sbalzi") for l, m in R)
    brim = any(l == "warn" and m.startswith("Base") for l, m in R)
    fils = []
    for p in model.finale():
        if p.fil not in fils:
            fils.append(p.fil)
    vols = [p.mesh.volume() for p in model.finale()]
    dettagli = len(vols) > 1 and min(vols) < 0.05 * sum(vols)
    layer = ("0.12 mm Fine" if Z < 15 else
             "0.16 mm Optimal (dettagli/scritte più nitidi)" if dettagli else "0.20 mm Standard")
    righe = [f"# Scheda di stampa — {model.nome}", "",
             f"- **Stampante:** Bambu Lab X2D, ugello 0.4, piatto Textured PEI",
             f"- **Dimensioni:** {X:.1f} × {Y:.1f} × {Z:.1f} mm (già orientato come va stampato)",
             f"- **Uso:** {model.uso}", ""]
    righe += ["## Filamenti", "", "| Parte | Filamento | Dove caricarlo |", "|---|---|---|"]
    for p in model.finale():
        if len(mats) > 1:
            dove = "ugello principale" if p.materiale == "PLA" else "ugello ausiliario"
        else:
            dove = f"AMS slot {fils.index(p.fil) + 1}"
        righe.append(f"| {p.nome} | {p.fil} | {dove} |")
    righe += ["", "Peso stimato: " + ", ".join(f"{k} ≈ {_g(v)}" for k, v in g.items()), ""]
    righe += ["## Impostazioni Bambu Studio", "",
              "1. Apri il `.3mf` → se chiede *«caricare come singolo oggetto con più parti?»* rispondi **Sì**.",
              "2. Nella lista oggetti assegna a ogni parte il filamento indicato nel nome tra [ ].",
              f"3. Profilo processo: **{layer}**.",
              f"4. Pareti **{3 if funz else 2}**, superfici sup./inf. **{5 if funz else 4}/{4 if funz else 3}**, "
              f"riempimento **{'25 % gyroid' if funz else '15 % gyroid'}**.",
              f"5. Supporti: **{'Sì, tipo albero (auto)' if sbalzi else 'No'}**"
              + (" — imposta il PETG Nero come *materiale interfaccia supporto* sul secondo ugello: "
                 "PLA e PETG non si legano e i supporti si staccano puliti." if sbalzi and 'PLA' in mats else "") + ".",
              f"6. Brim: **{'Sì, 5 mm' if brim else 'No'}**.",
              ]
    if len(mats) > 1:
        nl = getattr(model, "_cambi", 0)
        righe.append("7. Due materiali (PLA + PETG): stampa a **due ugelli** — PLA sull'ugello principale, "
                     "PETG sull'ausiliario. Volume utile 235,5 × 256 × 256 mm."
                     + (f" Cambio ugello su ~{nl} layer: lascia attiva la torre di spurgo." if nl > 10 else ""))
    elif len(fils) > 1:
        righe.append("7. Più colori PLA: un solo ugello con cambio colore AMS (attiva *torre di spurgo*).")
    righe += ["", "## Temperature (profili Bambu già corretti)", "",
              "- PLA: ugello ~220 °C, piatto 55 °C, sportello chiuso ok, ventola alta.",
              "- PETG: ugello ~250 °C, piatto 70 °C, ventola media, asciuga la bobina se scoppietta.",
              "", "## Controllo stampabilità", "", "```", model.report_testo(), "```", ""]
    if model.note:
        righe += ["## Note", "", model.note, ""]
    return "\n".join(righe)


# ───────────────────────────── Rendering ─────────────────────────────
def _font(sz, bold=False):
    import matplotlib
    from PIL import ImageFont
    f = os.path.join(matplotlib.get_data_path(), "fonts", "ttf",
                     "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")
    return ImageFont.truetype(f, sz)


def _hex(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255.0


def _raster(P, iz, F, W, H, budget=3_000_000):
    """Z-buffer vettoriale: P (Nv,2) pixel, iz (Nv,) = 1/profondità. Ritorna id triangolo per pixel."""
    T = P[F]
    IZ = iz[F]
    x0 = np.clip(np.floor(T[:, :, 0].min(1)), 0, W - 1).astype(np.int64)
    x1 = np.clip(np.ceil(T[:, :, 0].max(1)), 0, W - 1).astype(np.int64)
    y0 = np.clip(np.floor(T[:, :, 1].min(1)), 0, H - 1).astype(np.int64)
    y1 = np.clip(np.ceil(T[:, :, 1].max(1)), 0, H - 1).astype(np.int64)
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    n = np.where((T[:, :, 0].max(1) >= 0) & (T[:, :, 0].min(1) < W) & (T[:, :, 1].max(1) >= 0)
                 & (T[:, :, 1].min(1) < H), bw * bh, 0)
    zb = np.full(W * H, -np.inf)
    ib = np.full(W * H, -1, np.int64)
    cum = np.cumsum(n)
    start = 0
    while start < len(F):
        base = cum[start - 1] if start else 0
        end = int(np.searchsorted(cum, base + budget, side="right"))
        end = max(end, start + 1)
        idx = np.arange(start, end)
        cnt = n[idx]
        tot = int(cnt.sum())
        start = end
        if tot == 0:
            continue
        t = np.repeat(idx, cnt)
        k = np.arange(tot) - np.repeat(np.cumsum(cnt) - cnt, cnt)
        px = x0[t] + k % bw[t]
        py = y0[t] + k // bw[t]
        a, b, c = T[t, 0], T[t, 1], T[t, 2]
        v0, v1 = b - a, c - a
        qx, qy = px + 0.5 - a[:, 0], py + 0.5 - a[:, 1]
        den = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]
        den = np.where(np.abs(den) < 1e-12, 1e-12, den)
        l1 = (qx * v1[:, 1] - v1[:, 0] * qy) / den
        l2 = (v0[:, 0] * qy - qx * v0[:, 1]) / den
        l0 = 1 - l1 - l2
        ok = (l0 >= -1e-7) & (l1 >= -1e-7) & (l2 >= -1e-7)
        if not ok.any():
            continue
        z = (l0 * IZ[t, 0] + l1 * IZ[t, 1] + l2 * IZ[t, 2])[ok]
        pix = (py * W + px)[ok]
        t = t[ok]
        o = np.lexsort((-z, pix))
        pix, z, t = pix[o], z[o], t[o]
        first = np.ones(len(pix), bool)
        first[1:] = pix[1:] != pix[:-1]
        pix, z, t = pix[first], z[first], t[first]
        better = z > zb[pix]
        zb[pix[better]] = z[better]
        ib[pix[better]] = t[better]
    return ib.reshape(H, W), zb.reshape(H, W)


def _render(model: Model, w, h, az, el, persp=True, piatto=True, ombra=True, ss=2, sfondo=None):
    from PIL import Image, ImageDraw, ImageFilter

    W, H = w * ss, h * ss
    Vs, Fs, cols, gl, pid = [], [], [], [], []
    off = 0
    for i, p in enumerate(model.finale()):
        V, F = _vf(p.mesh)
        if not len(F):
            continue
        Vs.append(V)
        Fs.append(F + off)
        off += len(V)
        cols.append(np.repeat(_hex(p.colore)[None], len(F), 0))
        gl.append(np.full(len(F), LUCIDO.get(p.materiale, 0.12)))
        pid.append(np.full(len(F), i))
    V, F = np.vstack(Vs), np.vstack(Fs)
    col, gloss, pid = np.vstack(cols), np.concatenate(gl), np.concatenate(pid)
    lo, hi = V.min(0), V.max(0)
    c = (lo + hi) / 2
    R = np.linalg.norm(hi - lo) / 2 + 1e-6
    a, e = math.radians(az), math.radians(el)
    d = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)])
    eye = c + d * R * 4.2
    f = -d
    up = np.array([0, 0, 1.0]) if abs(el) < 89 else np.array([0, 1.0, 0])
    r = np.cross(f, up)
    r /= np.linalg.norm(r)
    u = np.cross(r, f)

    def proj(P):
        rel = P - eye
        x, y, z = rel @ r, rel @ u, rel @ f
        if persp:
            return np.stack([x / z, y / z], -1), z
        return np.stack([x, y], -1), z

    corners = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    pc, _ = proj(corners)
    pmin, pmax = pc.min(0), pc.max(0)
    span = np.maximum(pmax - pmin, 1e-9)
    s = min(W * 0.78 / span[0], H * 0.74 / span[1])
    mid = (pmin + pmax) / 2

    def px(P2):
        return np.stack([W / 2 + (P2[..., 0] - mid[0]) * s, H / 2 - (P2[..., 1] - mid[1]) * s], -1)

    bg = sfondo or (246, 247, 249)
    img = Image.new("RGB", (W, H), bg)
    dr = ImageDraw.Draw(img)
    if piatto and el > 3:  # piatto + griglia 10 mm
        ext = max(hi[0] - lo[0], hi[1] - lo[1]) * 0.85 + 12
        x0, x1, y0, y1 = c[0] - ext, c[0] + ext, c[1] - ext, c[1] + ext
        quad = np.array([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]])
        dr.polygon([tuple(p) for p in px(proj(quad)[0])], fill=(214, 217, 222))
        for gx in np.arange(math.ceil(x0 / 10) * 10, x1, 10):
            sg = px(proj(np.array([[gx, y0, 0], [gx, y1, 0]]))[0])
            dr.line([tuple(sg[0]), tuple(sg[1])], fill=(200, 204, 210), width=ss)
        for gy in np.arange(math.ceil(y0 / 10) * 10, y1, 10):
            sg = px(proj(np.array([[x0, gy, 0], [x1, gy, 0]]))[0])
            dr.line([tuple(sg[0]), tuple(sg[1])], fill=(200, 204, 210), width=ss)
    if ombra and el > 3:  # ombra morbida sul piatto
        sh = Image.new("L", (W, H), 0)
        sd = ImageDraw.Draw(sh)
        Lz = np.array([0.25, 0.35, 1.0])
        Pp = px(proj(V - Lz[None, :] * (V[:, 2:3] / Lz[2]))[0])
        for tri in Pp[F]:
            sd.polygon([tuple(tri[0]), tuple(tri[1]), tuple(tri[2])], fill=255)
        sh = sh.filter(ImageFilter.GaussianBlur(7 * ss))
        img = Image.composite(Image.new("RGB", (W, H), (150, 155, 165)), img, sh.point(lambda v: int(v * 0.45)))

    # shading per triangolo (luce principale + riempimento + cielo + riflesso)
    T = V[F]
    N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    cen = T.mean(1)
    view = (eye - cen) if persp else np.broadcast_to(d, cen.shape).copy()
    view /= np.linalg.norm(view, axis=1, keepdims=True)
    L = -0.45 * r + 0.8 * u + 0.55 * d
    L /= np.linalg.norm(L)
    L2 = 0.7 * r - 0.1 * u + 0.6 * d
    L2 /= np.linalg.norm(L2)
    k1, k2 = np.clip(N @ L, 0, 1), np.clip(N @ L2, 0, 1)
    hv = view + L[None, :]
    hv /= np.linalg.norm(hv, axis=1, keepdims=True)
    sp = gloss * np.clip((N * hv).sum(1), 0, 1) ** 28
    lin = col ** 2.2
    shade = lin * (0.30 + 0.62 * k1 + 0.20 * k2 + 0.10 * np.clip(N[:, 2], 0, 1))[:, None] + sp[:, None]
    rgb = np.clip(shade, 0, 1) ** (1 / 2.2) * 255

    # z-buffer (solo facce rivolte alla camera)
    vis = (N * view).sum(1) > 1e-6
    P2, depth = proj(V)
    Pp = px(P2)
    iz = 1.0 / np.maximum(depth, 1e-9) if persp else -depth
    sel = np.nonzero(vis)[0]
    ib, zb = _raster(Pp, iz, F[sel], W, H)
    hit = ib >= 0
    tid = np.where(hit, sel[np.maximum(ib, 0)], -1)
    out = np.asarray(img, float)
    out[hit] = rgb[tid[hit]]

    # contorni: silhouette, spigoli vivi e confini tra colori (post-process in screen space)
    z = np.where(hit, 1.0 / np.where(hit, zb, 1.0), 1e18) if persp else np.where(hit, -zb, 1e18)
    Nn = np.where(hit[..., None], N[np.maximum(tid, 0)], 0)
    pp = np.where(hit, pid[np.maximum(tid, 0)], -1)
    edge = np.zeros((H, W), bool)
    soglia = R * 0.04
    cs = math.cos(math.radians(55))
    for dy, dx in ((0, 1), (1, 0)):
        A = (slice(0, H - dy), slice(0, W - dx))
        B = (slice(dy, H), slice(dx, W))
        h1, h2 = hit[A], hit[B]
        diff = (h1 != h2)
        both = h1 & h2
        dz = np.abs(np.where(both, z[A] - z[B], 0)) > soglia
        dn = (Nn[A] * Nn[B]).sum(-1) < cs
        dp = pp[A] != pp[B]
        e2 = diff | (both & (dz | dn | dp))
        edge[A] |= e2
    linea = np.where(hit[..., None], out * 0.33, np.array([60, 64, 72], float))
    out[edge] = linea[edge]
    res = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    return res.resize((w, h), Image.LANCZOS)


def _chip(dr, x, y, colore, testo, font):
    dr.ellipse([x, y, x + 22, y + 22], fill=tuple((_hex(colore) * 255).astype(int)), outline=(120, 124, 130))
    dr.text((x + 30, y + 1), testo, fill=(40, 44, 52), font=font)
    return x + 30 + dr.textlength(testo, font=font) + 28


def _foglio(model: Model, percorso):
    from PIL import Image, ImageDraw

    W, H = 1800, 1120
    img = Image.new("RGB", (W, H), (246, 247, 249))
    dr = ImageDraw.Draw(img)
    X, Y, Z = model.dimensioni()
    g = sum(model.stima_grammi().values())
    dr.text((40, 26), model.nome, fill=(25, 28, 34), font=_font(40, True))
    dr.text((42, 78), f"Bambu Lab X2D  ·  {X:.1f} × {Y:.1f} × {Z:.1f} mm  ·  ≈ {g:.0f} g  ·  uso {model.uso}",
            fill=(95, 100, 110), font=_font(22))
    fx = W - 40
    fils = []
    for p in model.finale():
        if (p.fil, p.colore) not in fils:
            fils.append((p.fil, p.colore))
    fnt = _font(20)
    tot = sum(30 + dr.textlength(f, font=fnt) + 28 for f, _ in fils)
    x = fx - tot
    for f, col in fils:
        x = _chip(dr, x, 48, col, f, fnt)
    dr.line([(40, 122), (W - 40, 122)], fill=(222, 225, 230), width=2)
    hero = _render(model, 1110, 980, -58, 27, persp=True)
    img.paste(hero, (20, 130))
    viste = [("Fronte", -90, 0, f"L {X:.1f} × H {Z:.1f} mm"),
             ("Lato destro", 0, 0, f"P {Y:.1f} × H {Z:.1f} mm"),
             ("Dall'alto (come sul piatto)", -90, 90, f"L {X:.1f} × P {Y:.1f} mm")]
    for i, (nome, az, el, dim) in enumerate(viste):
        y0 = 136 + i * 326
        dr.rounded_rectangle([1150, y0, W - 30, y0 + 312], radius=14, fill=(255, 255, 255), outline=(228, 230, 234))
        v = _render(model, 600, 260, az, el, persp=False, piatto=False, ombra=False, sfondo=(255, 255, 255))
        img.paste(v, (1160, y0 + 40))
        dr.text((1170, y0 + 12), nome, fill=(40, 44, 52), font=_font(19, True))
        dr.text((W - 50 - dr.textlength(dim, font=_font(17)), y0 + 14), dim, fill=(110, 115, 125), font=_font(17))
    liv, testo = model.verdetto()
    colv = {"ok": (34, 139, 84), "warn": (204, 132, 20), "err": (200, 50, 50)}[liv]
    dr.rounded_rectangle([40, H - 70, 70 + dr.textlength(testo, font=_font(20, True)) + 40, H - 28],
                         radius=20, fill=(255, 255, 255), outline=colv, width=2)
    dr.ellipse([54, H - 58, 72, H - 40], fill=colv)
    dr.text((82, H - 61), testo, fill=colv, font=_font(20, True))
    img.save(percorso, optimize=True)


def confronta(modelli: list, percorso="proposte.png", etichette=None):
    """Foglio con 2–4 proposte affiancate (A, B, C…) per far scegliere una direzione."""
    from PIL import Image, ImageDraw

    n = len(modelli)
    cw, ch = 600, 640
    img = Image.new("RGB", (cw * n, ch + 40), (246, 247, 249))
    dr = ImageDraw.Draw(img)
    for i, m in enumerate(modelli):
        lab = chr(65 + i)
        v = _render(m, cw - 20, ch - 120, -58, 27)
        img.paste(v, (i * cw + 10, 90))
        X, Y, Z = m.dimensioni()
        dr.ellipse([i * cw + 24, 22, i * cw + 70, 68], fill=(30, 34, 42))
        dr.text((i * cw + 47 - dr.textlength(lab, font=_font(26, True)) / 2, 28), lab, fill=(255, 255, 255),
                font=_font(26, True))
        dr.text((i * cw + 84, 20), (etichette[i] if etichette else m.nome), fill=(25, 28, 34), font=_font(24, True))
        dr.text((i * cw + 84, 52), f"{X:.0f} × {Y:.0f} × {Z:.0f} mm · ≈ {sum(m.stima_grammi().values()):.0f} g",
                fill=(105, 110, 120), font=_font(18))
        if i:
            dr.line([(i * cw, 20), (i * cw, ch + 20)], fill=(222, 225, 230), width=2)
    img.save(percorso, optimize=True)
    return percorso


__all__ = [n for n in dir() if not n.startswith("_") and n not in ("annotations",)]
