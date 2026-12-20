# TORMENTONE — scatola stampata in 3D

La scatola del gioco tutta in plastica: niente cartoncino. Le grafiche fini (lati lunghi e interno del coperchio)
sono fogli A4 di **carta normale** incollati con la colla stick in tasche incassate. Logo, slogan, medaglioni e
separatori sono stampati a colori.

![Assieme](export/anteprima.png)

- **Coperchio** 250 × 198 × 75 mm, a tutta altezza. **Fondo** 245 × 193 × 72 mm (dentro 242 × 190 × 70).
- Dentro: due file di carte 63×88 in piedi (93 mm per fila), costola centrale alta 63 mm con scanalature ogni
  10 mm per i separatori, 3 mm sopra le linguette per il tabellone piegato.
- Stampante: Bambu Lab X2D, ugello 0.4, piatto Textured PEI. **Nessun supporto** su nessun pezzo.

## Le 5 stampe

| # | Pezzo | File (cartella `export/`) | Filamenti | Peso* |
|---|---|---|---|---|
| 1 | Coperchio (capovolto) | `coperchio/tormentone-coperchio.3mf` | PETG Nero + PLA Giallo, Rosso, Verdino, Blu (grafica incassata 1,2 mm) | 281 g |
| 2 | Fondo | `fondo/tormentone-fondo.3mf` | PETG Nero | 276 g |
| 3 | Medaglioni CANTA e ASCOLTA | `medaglioni/tormentone-medaglioni.3mf` | PETG Nero + PLA Rosso, Giallo | 41 g |
| 4 | Separatori A: Musica, Quiz, Parole, Mimo | `separatori-a/tormentone-separatori-a.3mf` | PLA Rosso, Giallo, Blu, Verdino | 40 g |
| 5 | Separatori B: Imprevisti, Malus, Modalità, Espansioni | `separatori-b/tormentone-separatori-b.3mf` | PLA Rosso, Giallo, Blu, Verdino | 40 g |

\* Stima del modello (pareti piene, 15 % riempimento). **Totale ≈ 680 g**, quasi tutto PETG nero (~580 g).
Il tempo e il peso veri li dà Bambu Studio dopo lo slicing.

Ogni cartella ha la sua `scheda_stampa.md` (generata) con filamenti e controllo di stampabilità.
Le immagini `export/faccia_*.png` mostrano la faccia con la grafica, che in stampa sta sotto, sul piatto.

## Impostazioni di stampa

1. Apri il `.3mf` in Bambu Studio → «caricare come un solo oggetto con più parti?» → **Sì**.
   Assegna a ogni parte il filamento scritto nel nome.
2. **Coperchio e fondo:** profilo `0.20mm Standard` (sono alti 75 mm: lo 0.16 della scheda allunga molto e la grafica
   non ci guadagna, perché sta tutta nei primi layer). 3 pareti. PETG su PEI texturizzato: colla stick sul piatto
   per staccarlo senza strappare la superficie; **brim 3–5 mm** se gli angoli si alzano.
3. **Coperchio:** si stampa capovolto e già ruotato di 90°: a due ugelli il piatto utile è 235,5 mm in X.
   La grafica è nei primi 6 layer (0–1,2 mm): PETG su un ugello, i 4 PLA sull'altro dall'AMS.
   I cambi colore ci sono solo in quei 6 layer, poi stampa il solo PETG.
4. **Medaglioni:** a faccia in giù, come il coperchio. Tre colori, solo nei primi 6 layer.
5. **Separatori:** solo PLA, un ugello e AMS. Spessore 1,4 mm, scritta incassata 0,6 mm nella faccia sul piatto.

## Montaggio

1. **Fogli di carta:** apri `scatola.html?3d` (o scegli «🧊 Scatola 3D: fogli da incollare» in alto in
   `scatola.html`) e stampa i 2 fogli A4 su carta normale, scala 100 %. Taglia sulle linee:
   - foglio 1: i due lati lunghi del coperchio (239 × 63 mm, tasche 240 × 64);
   - foglio 2: l'interno del coperchio, con contenuto, regole e QR (237 × 183 mm, tasca 238 × 184).
   Stendi la colla stick nella tasca, appoggia il foglio, liscia dal centro verso i bordi.
2. **Medaglioni:** premili nelle sedi dei lati corti (0,15 mm di gioco, a pressione). Sporgono di 1,4 mm.
   Se ballano, una goccia di colla a caldo dietro.
3. **Separatori:** in piedi tra i mazzi, il lato verso la costola infilato in una scanalatura. Linguette sfalsate
   a sinistra e a destra, così si leggono tutte.
4. Il tabellone piegato in quattro va sopra le carte, appoggiato alla costola. Le pedine vanno nello spazio libero.

## Ritocchi facili (dizionario `P` in testa a `modello_scatola.py`)

- `parete` 2.0 e `fondo_parete` 1.6 (prima 2.4 e 1.8: ~20 g di PETG in meno). Sotto la sede dei medaglioni restano 1 mm
  di parete, sotto le tasche della carta 1,6 mm: non scendere oltre.
- `fila` larghezza di una fila, `fondo_h` altezza interna, `scan_passo` passo delle scanalature.
- `tasca_lato` / `tasca_dentro`: se le cambi, cambia anche `fogli3d()` in `scatola.html` (foglio 1 mm più piccolo).

## Rigenerare i file

```powershell
pip install "manifold3d<4" numpy matplotlib
```

```powershell
$env:PYTHONIOENCODING="utf-8"; python modello_scatola.py all
```

- `forge.py` è la stessa copia del motore della skill **stampo-x2d** usata per il microfono (manifold3d 3.x).
- Comandi: `preview` (anteprime e controllo), `check`, `export`, `all`. Un quarto argomento limita i pezzi:
  `python modello_scatola.py preview export v2 coperchio,medaglioni`.
- Uscita in `export/` (la cartella non si chiama `stampa/` perché quel nome è nel `.gitignore` del repo).
