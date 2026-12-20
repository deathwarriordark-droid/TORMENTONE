# Scheda di stampa — TORMENTONE manico

- **Stampante:** Bambu Lab X2D, ugello 0.4, piatto Textured PEI
- **Dimensioni:** 38.9 × 38.9 × 110.0 mm (già orientato come va stampato)
- **Uso:** funzionale

## Filamenti

| Parte | Filamento | Dove caricarlo |
|---|---|---|
| manico | PETG Nero | ugello ausiliario |
| scritta | PLA Giallo | ugello principale |

Peso stimato: PETG Nero ≈ 47 g, PLA Giallo ≈ 0.2 g

## Impostazioni Bambu Studio

1. Apri il `.3mf` → se chiede *«caricare come singolo oggetto con più parti?»* rispondi **Sì**.
2. Nella lista oggetti assegna a ogni parte il filamento indicato nel nome tra [ ].
3. Profilo processo: **0.16 mm Optimal (dettagli/scritte più nitidi)**.
4. Pareti **3**, superfici sup./inf. **5/4**, riempimento **25 % gyroid**.
5. Supporti: **No**.
6. Brim: **Sì, 5 mm**.
7. Due materiali (PLA + PETG): stampa a **due ugelli** — PLA sull'ugello principale, PETG sull'ausiliario. Volume utile 235,5 × 256 × 256 mm. Cambio ugello su ~29 layer: lascia attiva la torre di spurgo.

## Temperature (profili Bambu già corretti)

- PLA: ugello ~220 °C, piatto 55 °C, sportello chiuso ok, ventola alta.
- PETG: ugello ~250 °C, piatto 70 °C, ventola media, asciuga la bobina se scoppietta.

## Controllo stampabilità

```
Controllo stampabilità — TORMENTONE manico
✅ Dimensioni 38.9 × 38.9 × 110.0 mm entro il volume X2D (due ugelli: 235.5×256×256)
✅ Tutto appoggia sul piatto, nessun pezzo volante
⚠️  Base d'appoggio ridotta (269 mm²) rispetto all'altezza: attiva un brim 5 mm
✅ Nessuno sbalzo oltre 45°: stampa senza supporti
✅ Pareti e dettagli ≥ 0,8 mm
✅ 'scritta' (PLA) incassata 5.7 mm in PETG: tenuta ok
ℹ️  Cambio ugello PLA↔PETG su ~29 layer (Z 89.9–95.6 mm): stampa più lunga; tieni attiva la torre di spurgo
Filamento stimato: PETG Nero ≈ 47 g, PLA Giallo ≈ 0.2 g
ESITO: STAMPABILE CON ACCORGIMENTI
```

## Note

Si infila sul perno dell'etichetta e si sfila tirando verso l'alto. La testa si avvita sulla vite in cima (a mano, senza colla).
