# TORMENTONE — gettoni del Trivia "Il Vinile"

Un gettone per categoria per squadra: dischetto Ø 24 mm con bordo e icona in rilievo, **mono colore**.
Un piatto = una categoria = 4 gettoni (uno per squadra), nel colore più vicino al cartoncino del mazzo (Botta e risposta verde, Mima azzurro).

![Gettoni](export/gettoni.png)

| Categoria | File (cartella `export/`) | Filamento | Peso* |
|---|---|---|---|
| 🎵 Indovina la canzone (nota) | `indovina/tormentone-gettoni-indovina.3mf` | PLA Rosso | 6 g |
| 🎤 Continua il testo (microfono) | `continua/tormentone-gettoni-continua.3mf` | PLA Giallo | 6 g |
| ⚡ Botta e risposta (fulmine) | `botta-e-risposta/tormentone-gettoni-botta-e-risposta.3mf` | PLA Verdino | 6 g |
| 🎭 Mima o canticchia (maschere) | `mima/tormentone-gettoni-mima.3mf` | PLA Blu | 6 g |

\* Stima del modello, 4 gettoni. Ugello 0.4, profilo come da `scheda_stampa.md`, piatto Textured PEI, nessun supporto.

- Misure: Ø 24 mm, disco 2,4 mm + rilievo 1 mm (3,4 mm in tutto).
- Punte del fulmine e della bandierina della nota sotto 0,8 mm: escono un po' arrotondate, nient'altro.
- Più squadre: cambia `copie` in `P`.

## Rigenerare i file

```powershell
$env:PYTHONIOENCODING="utf-8"; python modello_gettoni.py all
```

- Comandi: `preview` (solo `export/gettoni.png`), `check`, `export`, `all`.
- Usa `../pedine/forge.py` e le icone nota/microfono di `../pedine/modello_pedine.py`.
