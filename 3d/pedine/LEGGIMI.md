# TORMENTONE — pedine stampate in 3D

Quattro pedine a tema musicale, **una per piatto, mono colore**, in piedi senza supporti.
La base è di Ø 17 mm e sta nelle caselle del tabellone segnapunti (29,8 × 17,8 mm).

![Pedine](export/pedine.png)

| Pedina | File (cartella `export/`) | Filamento | Misure | Peso* |
|---|---|---|---|---|
| Microfono | `microfono/tormentone-pedina-microfono.3mf` | PLA Rosso | 17 × 17 × 31 mm | 2 g |
| Metronomo | `metronomo/tormentone-pedina-metronomo.3mf` | PLA Blu | 17 × 13 × 32 mm | 2 g |
| Campanella | `campanella/tormentone-pedina-campanella.3mf` | PLA Verdino | 17 × 17 × 32 mm | 2 g |
| Tamburo | `tamburo/tormentone-pedina-tamburo.3mf` | PLA Giallo | 17 × 17 × 25 mm | 2 g |

\* Stima del modello. Ugello 0.4, profilo 0.20 mm Standard, piatto Textured PEI, nessun supporto.

- Solchi a V (fianchi a 45°) al posto delle fasce colorate; il pendolo del metronomo è inciso 0,8 mm sulla faccia davanti.
- Pezzi piccoli e alti: se il piatto è freddo o la ventola forte, aggiungi un brim di 3 mm.
- La scatola ne prevede 6: le altre due si possono fare ristampando due forme in un altro colore.
- `export/proposte.png` è il foglio delle tre proposte iniziali (A sagome, B plettri, C mini-strumenti a due colori).

## Rigenerare i file

```powershell
$env:PYTHONIOENCODING="utf-8"; python modello_pedine.py all
```

- Comandi: `proposte` (foglio A/B/C a due colori), `preview`, `check`, `export`, `all` (versione mono colore).
- Parametri nel dizionario `P` in testa a `modello_pedine.py`; colori delle pedine in `PEDINE`.
- `forge.py` è la stessa copia del motore stampo-x2d usata per scatola e microfono.
