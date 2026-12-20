# TORMENTONE — microfono buzzer (stampa 3D)

Microfono da palco da mettere al centro del tavolo: chi lo afferra per primo si prenota.
Niente elettronica. Il microfono si **sfila** da un perno conico; la base "vinile" zavorrata resta sul tavolo.

![Assieme](export/anteprima.png)

- Ingombro montato: Ø 120 × 173 mm. Microfono: 151 mm, impugnatura Ø 31 → 36 mm, testa Ø 55 mm.
- Stampante: Bambu Lab X2D, ugello 0.4, piatto Textured PEI. **Nessun supporto** su nessun pezzo.

## I 4 pezzi

| # | Pezzo | File (cartella `export/`) | Filamenti | Tempo* | Peso* |
|---|---|---|---|---|---|
| 1 | Manico | `manico/tormentone-manico.3mf` | PETG Nero + PLA Giallo (scritta incassata 1,2 mm) | ~1 h 50 + cambi ugello | 31 g |
| 2 | Testa a griglia | `testa/tormentone-testa.3mf` | PLA Blu + PLA Rosso (anelli) | ~1 h 15 + cambi colore | 33 g |
| 3 | Base "vinile" | `base/tormentone-base-vinile.3mf` | PETG Nero | ~1 h 25 | 68 g |
| 4 | Etichetta / tappo con perno | `etichetta/tormentone-etichetta.3mf` | PLA Rosso + PLA Giallo (scritta) | ~35 min | 18 g |

\* Tempo e peso calcolati con Bambu Studio da riga di comando con profili X2D `0.20mm Standard`, 2 pareti, 15 % riempimento,
in un solo colore. I cambi colore/ugello si aggiungono: manico ~29 layer PETG↔PLA, testa ~35 layer blu↔rosso
(con i due PLA su due ugelli diversi bastano ~20–30 min in più; con un solo ugello e AMS anche 1 h).
**Totale indicativo: 5½–6½ h, ~150 g di filamento.** Il valore vero lo dà Bambu Studio dopo lo slicing.

Ogni cartella ha la sua `scheda_stampa.md` (generata) con impostazioni e controllo di stampabilità.
Gli `.stl` per parte ci sono se servono a un altro slicer.

## Impostazioni di stampa

1. Apri il `.3mf` in Bambu Studio → alla domanda «caricare come un solo oggetto con più parti?» rispondi **Sì**.
2. Assegna a ogni parte il filamento scritto tra [ ] nel nome.
3. **Manico:** due ugelli (PETG e PLA non si mescolano sullo stesso ugello), **brim 5 mm** (è alto e stretto),
   torre di spurgo attiva. È l'unico pezzo con PETG + PLA: la scritta è incassata 1,2 mm, come da regole X2D.
4. **Testa:** si stampa "in piedi" sull'anello rosso, foro filettato verso il piatto. I solchi della griglia hanno
   il cielo a 45°: niente supporti.
5. **Base:** PETG, 3 pareti; riempimento 15–25 % (più riempimento = più peso, va bene).
6. **Etichetta:** si stampa con il filetto sul piatto e il perno in alto; 3–4 pareti per un perno robusto.

## Montaggio

1. **Zavorra:** nel vano della base (Ø 60 × 10 mm, ~28 cm³) metti rondelle M27/M30, dadi o monete
   (3 monete da 2 € per strato × 4 strati = 12 monete ≈ 100 g; rondelle d'acciaio fino a ~200 g). Un disco di feltro o un po' di carta evita che sbattano.
2. **Tappo:** avvita l'etichetta nella base (filetto Ø 64 passo 3) finché il bordo è a filo: il perno fa da manopola.
3. **Microfono:** avvita la testa sulla vite in cima al manico (Ø 24 passo 3), a mano. Se si svita giocando,
   una goccia di colla a caldo sul filetto la blocca restando smontabile.
4. Infila il microfono sul perno: il foro conico ha 0,5 mm di gioco, si sfila tirando dritto verso l'alto.

## Pulsante elettronico (in futuro)

Il vano zavorra è già una cavità chiusa da un tappo avvitato. Per un pulsante basterà ristampare solo
l'etichetta con un foro nel perno (un microswitch sotto il perno sente il peso del microfono)
e far passare i fili dal vano. Base e microfono restano uguali.

## Rigenerare i file

Il modello è parametrico: le misure stanno nel dizionario `P` in testa a `modello_microfono.py`.

```powershell
pip install "manifold3d<4" numpy matplotlib
```

```powershell
python modello_microfono.py all
```

- `forge.py` è una copia del motore della skill **stampo-x2d** (funziona con manifold3d 3.x, non con la 4.0).
- Comandi: `preview` (anteprime + controllo), `check`, `export`, `all`. Uscita in `export/`
  (la cartella non si chiama `stampa/` perché quel nome è nel `.gitignore` del repo).
