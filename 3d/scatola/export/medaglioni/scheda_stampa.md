# Scheda di stampa — TORMENTONE medaglioni

- **Stampante:** Bambu Lab X2D, ugello 0.4, piatto Textured PEI
- **Dimensioni:** 150.0 × 100.0 × 2.4 mm (già orientato come va stampato)
- **Uso:** decorativo

## Filamenti

| Parte | Filamento | Dove caricarlo |
|---|---|---|
| canta placca | PETG Nero | ugello ausiliario |
| canta cornice | PLA Rosso | ugello principale |
| canta scritta | PLA Giallo | ugello principale |
| ascolta placca | PETG Nero | ugello ausiliario |
| ascolta cornice | PLA Rosso | ugello principale |
| ascolta scritta | PLA Giallo | ugello principale |

Peso stimato: PETG Nero ≈ 37 g, PLA Rosso ≈ 1.7 g, PLA Giallo ≈ 2.4 g

## Impostazioni Bambu Studio

1. Apri il `.3mf` → se chiede *«caricare come singolo oggetto con più parti?»* rispondi **Sì**.
2. Nella lista oggetti assegna a ogni parte il filamento indicato nel nome tra [ ].
3. Profilo processo: **0.12 mm Fine**.
4. Pareti **2**, superfici sup./inf. **4/3**, riempimento **15 % gyroid**.
5. Supporti: **No**.
6. Brim: **No**.
7. Due materiali (PLA + PETG): stampa a **due ugelli** — PLA sull'ugello principale, PETG sull'ausiliario. Volume utile 235,5 × 256 × 256 mm.

## Temperature (profili Bambu già corretti)

- PLA: ugello ~220 °C, piatto 55 °C, sportello chiuso ok, ventola alta.
- PETG: ugello ~250 °C, piatto 70 °C, ventola media, asciuga la bobina se scoppietta.

## Controllo stampabilità

```
Controllo stampabilità — TORMENTONE medaglioni
✅ Dimensioni 150.0 × 100.0 × 2.4 mm entro il volume X2D (due ugelli: 235.5×256×256)
✅ Tutto appoggia sul piatto, nessun pezzo volante
✅ Base d'appoggio 13428 mm², stabile
✅ Nessuno sbalzo oltre 45°: stampa senza supporti
⚠️  Dettagli/pareti < 0,8 mm (2 linee ugello 0.4) che rischiano di non uscire: 'canta placca' (Z 0.1–1.1 mm, ~2 mm²); 'canta scritta' (Z 0.1–1.1 mm, ~3 mm²); 'ascolta placca' (Z 0.1–1.1 mm, ~1 mm²)
✅ 'canta cornice' (PLA) incassata 1.2 mm in PETG: tenuta ok
✅ 'canta scritta' (PLA) incassata 1.2 mm in PETG: tenuta ok
✅ 'ascolta cornice' (PLA) incassata 1.2 mm in PETG: tenuta ok
✅ 'ascolta scritta' (PLA) incassata 1.2 mm in PETG: tenuta ok
ℹ️  Cambio ugello PLA↔PETG su ~6 layer (Z 0.0–1.2 mm): pochi cambi, costo trascurabile
Filamento stimato: PETG Nero ≈ 37 g, PLA Rosso ≈ 1.7 g, PLA Giallo ≈ 2.4 g
ESITO: STAMPABILE CON ACCORGIMENTI
```

## Note

Si stampano a faccia in giù. Si incastrano a pressione nelle sedi dei lati corti; se ballano, una goccia di colla a caldo dietro.
