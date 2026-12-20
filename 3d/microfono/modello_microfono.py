"""TORMENTONE — microfono-buzzer da tavolo (stampo-x2d, Bambu Lab X2D).

Quattro pezzi, tutti senza supporti:
  1. manico     — impugnatura PETG nera, scritta TORMENTONE in PLA incassata, vite in cima, foro conico sotto
  2. testa      — griglia sferica in PLA, si avvita sul manico (PLA e PETG non si incollano: niente fasce miste)
  3. base       — "vinile" PETG nero pesante, con vano zavorra filettato
  4. etichetta  — tappo filettato del vano, con il perno su cui si infila il microfono

Uso:  python modello_microfono.py [preview|check|export|all] [cartella] [versione]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import *  # noqa: F401,F403
from forge import Parte, _font, _render, _tagli_base  # per ModelPulito e il foglio d'assieme

# filamenti di Nicolas (dic 2026): PETG nero + PLA rosso, giallo, blu, verdino
NERO = "PETG Nero"
ROSSO = "PLA Rosso"
GIALLO = "PLA Giallo"
BLU = filamento("PLA Blu", "PLA", "#2456B8")

P = dict(
    # microfono
    testa_d=55,         # sfera della griglia
    manico_d0=31,       # impugnatura in basso
    manico_d1=36,       # impugnatura in alto
    manico_h=84,        # fine impugnatura (inizio collare)
    collare_h=16,       # collare nero con la scritta
    anello_h=4,         # anello rosso alla base della testa
    vite_d=24,          # vite manico → testa (filetto stampato)
    vite_passo=3,
    vite_h=10,
    solco=1.2,          # larghezza solchi della griglia
    solco_p=1.0,        # profondità solchi
    meridiani=24,
    testo="TORMENTONE",
    testo_h=5.5,        # altezza maiuscole sul collare
    inlay=1.2,          # profondità scritte a colori
    # base "vinile"
    base_d=120,
    base_h=22,
    fondo=2.0,
    vano_d=60,          # vano zavorra
    filetto_d=64,       # filetto del tappo
    filetto_passo=3,
    filetto_h=6,
    flangia_d=67,
    gioco=0.3,
    # perno (sull'etichetta) e foro (nel microfono)
    perno_r0=9.5,       # raggio alla radice
    perno_h=18,
    conicita=0.12,      # mm di raggio persi per mm di altezza
    gioco_perno=0.5,    # gioco radiale: il microfono si sfila senza attrito
)

R_TESTA = P["testa_d"] / 2
R_COLLO = R_TESTA * math.sin(math.radians(45))      # la sfera parte a -45°: niente sbalzi oltre 45°


# ───────────────────────── utilità ─────────────────────────
def tornio(punti, seg=0):
    """Solido di rivoluzione da un profilo (r, z) con r >= 0 (asse = Z)."""
    return poligono(punti).revolve(seg)


def arco(cx, cz, r, a0, a1, n=12):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


class ModelPulito(Model):
    """Model con parti GIA' disgiunte per costruzione: niente sottrazione automatica tra parti
    (su facce coincidenti lascia schegge a volume zero). L'unione scarta comunque i frammenti ~0."""

    def add(self, nome, mesh, filamento="PLA Blu opaco", pieno=None):
        """pieno: il solido prima di scavarci gli inlay (serve al controllo d'incasso PLA/PETG)."""
        super().add(nome, mesh, filamento)
        self.parti[-1].pieno = pieno if pieno is not None else mesh
        return self

    def finale(self):
        if self._fin is not None:
            return self._fin
        out = []
        for p in self.parti:
            q = Parte(p.nome, p.mesh, p.fil)
            q.orig = p.pieno
            out.append(q)
        tot = union(*[p.mesh for p in out])
        b = tot.bounding_box()
        t = (-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])
        tagli = _tagli_base(tot.translate(t), self.smusso_base) if self.smusso_base > 0 else None
        for p in out:
            p.mesh, p.orig = p.mesh.translate(t), p.orig.translate(t)
            if tagli is not None:
                p.mesh = p.mesh - tagli
            p.mesh = union(*[c for c in p.mesh.decompose() if c.volume() > 0.5])
        self._fin = out
        return out

    def unione(self):
        tot = super().unione()
        return union(*[c for c in tot.decompose() if c.volume() > 0.5])


def lettere(s, h):
    """Profili delle singole lettere (centrati) con la loro larghezza."""
    out = []
    for ch in s:
        cs = profilo_testo(ch, h)
        b = cs.bounds()
        out.append((cs, b[2] - b[0]))
    return out


# ───────────────────────── 1. MICROFONO ─────────────────────────
z_col0 = P["manico_h"]
z_col1 = z_col0 + P["collare_h"]
z_anello1 = z_col1 + P["anello_h"]
z_testa = z_anello1 + R_TESTA * math.cos(math.radians(45))   # centro sfera
r0, r1 = P["manico_d0"] / 2, P["manico_d1"] / 2

corpo = tornio([(0, 0), (r0, 0),                                  # piede: smusso 0,4 automatico
                (r1, z_col0 - (R_COLLO - r1)),                    # rastremazione
                (R_COLLO, z_col0),                                # gradino a 45°
                (R_COLLO, z_col1), (0, z_col1)])
sfera_t = sfera(P["testa_d"]).translate((0, 0, z_testa))

# griglia: solchi orizzontali (paralleli) e verticali (meridiani) incisi sul guscio
guscio = sfera_t - sfera(P["testa_d"] - 2 * P["solco_p"]).translate((0, 0, z_testa))
Rb = R_TESTA + 3
fascia_eq = 6                                                     # fascia liscia all'equatore


def parallelo(z0, w0=0.3):
    """Solco orizzontale ad anello: pavimento piano, cielo a 45° (si stampa senza supporti)."""
    r_in = math.sqrt(max(R_TESTA ** 2 - (z0 - z_testa) ** 2, 1)) - P["solco_p"]
    return tornio([(r_in, z0), (Rb, z0), (Rb, z0 + w0 + Rb - r_in), (r_in, z0 + w0)])   # fondo cilindrico


paralleli = [parallelo(z) for z in [z_testa + k * 4.2 for k in range(-4, 6)]
             if abs(z - z_testa) > fascia_eq / 2 + 2 and z > z_anello1 + 2]
# meridiani: finiscono in alto con un cielo conico a 45°
z_end = z_testa + R_TESTA * math.sin(math.radians(62))
r_end = R_TESTA * math.cos(math.radians(62)) - P["solco_p"]
zona_m = tornio([(0, z_anello1 + 2), (Rb, z_anello1 + 2), (Rb, z_end + Rb - r_end), (r_end, z_end), (0, z_end)])
meridiani = [box(P["solco"], P["testa_d"] + 4, P["testa_d"] + 4).translate((0, 0, z_testa - R_TESTA - 2))
             .rotate((0, 0, 180 * i / (P["meridiani"] / 2))) for i in range(P["meridiani"] // 2)]
eq_esclusa = cil(P["testa_d"] + 4, fascia_eq + 1).translate((0, 0, z_testa - (fascia_eq + 1) / 2))
solchi = union(*paralleli) + (guscio ^ zona_m ^ union(*meridiani))
solchi = solchi - eq_esclusa
testa = sfera_t - solchi

# anello rosa all'equatore: sporge 1 mm, smusso a 45° sotto
re = R_TESTA
zb = z_testa - fascia_eq / 2
equatore = tornio([(re - 3, zb - 3), (re - 2, zb - 3), (re + 1, zb),          # esce dalla sfera a 45°
                   (re + 1, zb + fascia_eq), (re - 3, zb + fascia_eq)])

# foro conico sotto: si infila sul perno dell'etichetta
g = P["gioco_perno"]
rf0 = P["perno_r0"] + g
zf1 = P["perno_h"] + 2
rf1 = rf0 - P["conicita"] * zf1
foro = tornio([(0, -1), (rf0 + 1.6, -1), (rf0 + 1.6, 0.0), (rf0, 2.6),    # invito ~32°: lascia posto al raccordo del perno
               (rf1, zf1), (0, zf1 + rf1)])                               # cielo a cono: niente ponti

# vite in cima al manico e madrevite nella testa (cielo conico a 45°: niente ponti)
vite_t = filetto(P["vite_d"], P["vite_passo"], P["vite_h"]).translate((0, 0, z_col1))
rv = P["vite_d"] / 2 + 0.4
madrevite_t = (filetto(P["vite_d"], P["vite_passo"], P["vite_h"] + 0.5, interno=True)
               + cil(2 * rv, rv, 0).translate((0, 0, P["vite_h"] + 0.5))).translate((0, 0, z_col1))
manico_pieno = corpo + vite_t - foro
Z_sopra = cil(200, 200).translate((0, 0, z_col1))
testa_pieno = ((cil(2 * R_COLLO, P["anello_h"]).translate((0, 0, z_col1)) + testa) ^ Z_sopra) + equatore
testa_pieno = testa_pieno - madrevite_t

# scritta TORMENTONE sul collare, lettera per lettera attorno al cilindro (leggibile da -Y)
zt = (z_col0 + 1.5 + z_col1) / 2
L = lettere(P["testo"], P["testo_h"])
spazio = 1.3
tot = sum(w for _, w in L) + spazio * (len(L) - 1)
pezzi, s = [], -tot / 2
for cs, w in L:
    ang = math.degrees((s + w / 2) / R_COLLO)                    # angolo lungo l'arco
    let = cs.extrude(P["inlay"] + 0.6).rotate((90, 0, 0))         # in piedi, faccia verso -Y
    let = let.translate((0, -R_COLLO + P["inlay"], zt)).rotate((0, 0, ang))
    pezzi.append(let)
    s += w + spazio
lettere_mic = union(*pezzi)                                    # sporgono 0,6 mm: tagliano pulito
scritta = lettere_mic ^ manico_pieno                           # a filo della superficie, incassata 1,2 mm

man = ModelPulito("TORMENTONE manico", uso="funzionale",
                  note="Si infila sul perno dell'etichetta e si sfila tirando verso l'alto. "
                       "La testa si avvita sulla vite in cima (a mano, senza colla).")
man.add("manico", manico_pieno - lettere_mic, NERO, pieno=manico_pieno)
man.add("scritta", scritta, GIALLO)

# testa: parti disgiunte per costruzione (anello alla base e fascia all'equatore in rosso)
Z_anello = cil(200, P["anello_h"]).translate((0, 0, z_col1))
tes = ModelPulito("TORMENTONE testa", uso="decorativo",
                  note="Si avvita sul manico. Due PLA: blu (griglia) e rosso (anelli).")
tes.add("griglia", testa_pieno - Z_anello - equatore, BLU)
tes.add("anello", testa_pieno ^ Z_anello, ROSSO)
tes.add("equatore", testa_pieno ^ equatore, ROSSO)


# ───────────────────────── 3. ETICHETTA (tappo + perno) ─────────────────────────
fh = P["filetto_h"]
rfl = P["flangia_d"] / 2
rmax = P["filetto_d"] / 2
r_min = rmax - 2 * 0.55 * P["filetto_passo"] / 2 - 0.2         # fondo del filetto
h_cono = rfl - r_min                                           # flangia che si allarga a 45° sopra il filetto
z_top = fh + h_cono + 0.6                                      # + bordino
flangia = tornio([(0, fh - 0.01), (r_min, fh - 0.01), (rfl, fh + h_cono), (rfl, z_top), (0, z_top)])
vite = filetto(P["filetto_d"], P["filetto_passo"], fh)
pr0, ph = P["perno_r0"], P["perno_h"]
pr1 = pr0 - P["conicita"] * ph
cupola = [(pr1 * math.cos(math.radians(a)), z_top + ph + 2.5 * math.sin(math.radians(a)))
          for a in range(10, 91, 10)]                             # punta arrotondata
perno = tornio([(0, z_top - 0.01), (pr0 + 1.3, z_top - 0.01), (pr0, z_top + 1.3), (pr1, z_top + ph)] + cupola)
tappo = vite + flangia + perno

# TORMENTONE ad arco sul davanti dell'etichetta, leggibile da chi guarda da -Y (testa delle lettere verso il centro)
L2 = lettere(P["testo"], 5.0)
r_arco = 22.0
tot2 = sum(w for _, w in L2) + 0.8 * (len(L2) - 1)
pez2, s = [], -tot2 / 2
for cs, w in L2:
    a = 270 + math.degrees((s + w / 2) / r_arco)                 # da sinistra a destra sul davanti
    q = cs.rotate(a + 90).translate((r_arco * math.cos(math.radians(a)), r_arco * math.sin(math.radians(a))))
    pez2.append(q)
    s += w + 0.8
arco_txt = union(*[p.extrude(1.6) for p in pez2]).translate((0, 0, z_top - 1.0))       # sporge 0,6: taglia pulito
# due cerchi incisi richiamano i solchi del vinile
cerchietti = union(tubo(2 * 30.2, 2 * 29.2, 1.6), tubo(2 * 14.4, 2 * 13.4, 1.6)).translate((0, 0, z_top - 1.0))
inlay_eti = arco_txt + cerchietti

eti = ModelPulito("TORMENTONE etichetta", uso="funzionale",
            note="Tappo del vano zavorra: si avvita nella base (filetto 64 × 3). Il perno fa da manopola.")
eti.add("etichetta", tappo - inlay_eti, ROSSO)
eti.add("scritte", inlay_eti ^ tappo, GIALLO)


# ───────────────────────── 2. BASE "VINILE" ─────────────────────────
H = P["base_h"]
rb = P["base_d"] / 2
disco = tornio([(0, 0), (rb, 0), *arco(rb - 3, H - 3, 3, 0, 90), (0, H)])
z_tap = H - z_top                                             # quota del fondo del tappo
gp = P["gioco"]
r_sede = rmax + 0.4                                            # = raggio del taglio della madrevite
sede = tornio([(0, z_tap + fh - 0.3), (r_sede, z_tap + fh - 0.3), (r_sede, z_tap + fh + r_sede - r_min - gp),
               (rfl + gp, z_tap + fh + h_cono), (rfl + gp, H + 1), (0, H + 1)])
madrevite = filetto(P["filetto_d"], P["filetto_passo"], fh, interno=True).translate((0, 0, z_tap))
vano = cil(P["vano_d"], z_tap - P["fondo"] + 0.5).translate((0, 0, P["fondo"]))
# solchi del vinile: anelli incisi 0,8 × 0,6, con due "pause" tra le tracce
r_in, r_out = rfl + gp + 1.5, rb - 4
anelli, r = [], r_in
k = 0
while r < r_out:
    if k not in (6, 7, 14, 15):
        anelli.append(tubo(2 * (r + 0.8), 2 * r, 0.7))
    r += 2.0
    k += 1
solchi_v = union(*anelli).translate((0, 0, H - 0.6))
base = disco - sede - madrevite - vano - solchi_v

bas = ModelPulito("TORMENTONE base vinile", uso="funzionale",
            note=f"Vano zavorra Ø {P['vano_d']} × {z_tap - P['fondo']:.0f} mm sotto il tappo: rondelle o monete. "
                 "Lo stesso vano può ospitare in futuro un pulsante.")
bas.add("base", base, NERO)


PEZZI = {"manico": man, "testa": tes, "base": bas, "etichetta": eti}


# ───────────────────────── assieme (solo anteprima) ─────────────────────────
def assieme():
    a = Model("TORMENTONE microfono — assieme", smusso_base=0)
    for p in bas.finale():
        a.add(p.nome, p.mesh, p.fil)
    for p in eti.finale():
        a.add("eti-" + p.nome, p.mesh.translate((0, 0, z_tap)), p.fil)
    for p in man.finale():
        a.add("man-" + p.nome, p.mesh.translate((0, 0, H)), p.fil)
    for p in tes.finale():
        a.add("tes-" + p.nome, p.mesh.translate((0, 0, H + z_col1)), p.fil)
    return a


def foglio(percorso):
    from PIL import Image, ImageDraw
    W, Hh = 1800, 1120
    img = Image.new("RGB", (W, Hh), (246, 247, 249))
    dr = ImageDraw.Draw(img)
    A = assieme()
    X, Y, Z = A.dimensioni()
    dr.text((40, 26), "TORMENTONE — microfono buzzer", fill=(25, 28, 34), font=_font(40, True))
    gtot = sum(sum(m.stima_grammi().values()) for m in PEZZI.values())
    dr.text((42, 78), f"Assieme {X:.0f} × {Y:.0f} × {Z:.0f} mm  ·  4 pezzi  ·  ≈ {gtot:.0f} g di filamento (+ zavorra)",
            fill=(95, 100, 110), font=_font(22))
    dr.line([(40, 122), (W - 40, 122)], fill=(222, 225, 230), width=2)
    img.paste(_render(A, 980, 980, -62, 18), (20, 130))
    titoli = ["1 · Manico (PETG + scritta PLA)", "2 · Testa (PLA)", "3 · Base vinile (PETG)", "4 · Etichetta / tappo (PLA)"]
    for i, (m, nome) in enumerate(zip(PEZZI.values(), titoli)):
        y0 = 136 + i * 246
        dr.rounded_rectangle([1010, y0, W - 30, y0 + 234], radius=14, fill=(255, 255, 255), outline=(228, 230, 234))
        az, el = (-90, 0) if m is man else (-60, 28)
        v = _render(m, 740, 170, az, el, persp=m is not man, piatto=False, ombra=False, sfondo=(255, 255, 255))
        img.paste(v, (1020, y0 + 36))
        dx, dy, dz = m.dimensioni()
        liv, esito = m.verdetto()
        colv = {"ok": (34, 139, 84), "warn": (204, 132, 20), "err": (200, 50, 50)}[liv]
        dr.text((1030, y0 + 12), nome, fill=(40, 44, 52), font=_font(19, True))
        dim = f"{dx:.0f} × {dy:.0f} × {dz:.0f} mm · ≈ {sum(m.stima_grammi().values()):.0f} g"
        dr.text((W - 50 - dr.textlength(dim, font=_font(17)), y0 + 14), dim, fill=(110, 115, 125), font=_font(17))
        dr.text((1030, y0 + 208), esito, fill=colv, font=_font(16, True))
    img.save(percorso, optimize=True)
    return percorso


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "export")   # "stampa/" è in .gitignore
    ver = sys.argv[3] if len(sys.argv) > 3 else ""
    os.makedirs(out, exist_ok=True)
    for nome, m in PEZZI.items():
        if cmd in ("check", "all", "preview"):
            m.check()
            print()
        if cmd in ("preview", "all"):
            print("Anteprima:", m.preview(os.path.join(out, f"anteprima_{nome}{'_' + ver if ver else ''}.png")))
        if cmd in ("export", "all"):
            for f in m.export(os.path.join(out, nome)):
                print("File:", f)
    if cmd in ("preview", "all"):
        print("Assieme:", foglio(os.path.join(out, f"anteprima{'_' + ver if ver else ''}.png")))
