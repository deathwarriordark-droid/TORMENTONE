# Scheda di stampa — TORMENTONE coperchio

- **Stampante:** Bambu Lab X2D, ugello 0.4, piatto Textured PEI
- **Dimensioni:** 198.8 × 250.0 × 75.1 mm (già orientato come va stampato)
- **Uso:** decorativo

## Filamenti

| Parte | Filamento | Dove caricarlo |
|---|---|---|
| coperchio | PETG Nero | ugello ausiliario |
| logo | PLA Giallo | ugello principale |
| cornice e tagline | PLA Rosso | ugello principale |
| slogan | PLA Verdino | ugello principale |
| equalizzatore | PLA Blu | ugello principale |

Peso stimato: PETG Nero ≈ 277 g, PLA Giallo ≈ 3.2 g, PLA Rosso ≈ 3.1 g, PLA Verdino ≈ 3.1 g, PLA Blu ≈ 1.6 g

## Impostazioni Bambu Studio

1. Apri il `.3mf` → se chiede *«caricare come singolo oggetto con più parti?»* rispondi **Sì**.
2. Nella lista oggetti assegna a ogni parte il filamento indicato nel nome tra [ ].
3. Profilo processo: **0.16 mm Optimal (dettagli/scritte più nitidi)**.
4. Pareti **2**, superfici sup./inf. **4/3**, riempimento **15 % gyroid**.
5. Supporti: **No**.
6. Brim: **No**.
7. Due materiali (PLA + PETG): stampa a **due ugelli** — PLA sull'ugello principale, PETG sull'ausiliario. Volume utile 235,5 × 256 × 256 mm.

## Temperature (profili Bambu già corretti)

- PLA: ugello ~220 °C, piatto 55 °C, sportello chiuso ok, ventola alta.
- PETG: ugello ~250 °C, piatto 70 °C, ventola media, asciuga la bobina se scoppietta.

## Controllo stampabilità

```
Controllo stampabilità — TORMENTONE coperchio
✅ Dimensioni 198.8 × 250.0 × 75.1 mm entro il volume X2D (due ugelli: 235.5×256×256)
✅ Tutto appoggia sul piatto, nessun pezzo volante
✅ Base d'appoggio 49325 mm², stabile
✅ Nessuno sbalzo oltre 45°: stampa senza supporti
⚠️  Dettagli/pareti < 0,8 mm (2 linee ugello 0.4) che rischiano di non uscire: 'slogan' (Z 0.1–1.1 mm, ~1 mm²)
✅ 'logo' (PLA) incassata 1.2 mm in PETG: tenuta ok
✅ 'cornice e tagline' (PLA) incassata 1.2 mm in PETG: tenuta ok
✅ 'slogan' (PLA) incassata 1.2 mm in PETG: tenuta ok
✅ 'equalizzatore' (PLA) incassata 1.2 mm in PETG: tenuta ok
ℹ️  Cambio ugello PLA↔PETG su ~6 layer (Z 0.0–1.2 mm): pochi cambi, costo trascurabile
Filamento stimato: PETG Nero ≈ 277 g, PLA Giallo ≈ 3.2 g, PLA Rosso ≈ 3.1 g, PLA Verdino ≈ 3.1 g, PLA Blu ≈ 1.6 g
ESITO: STAMPABILE CON ACCORGIMENTI
```

## Note

Si stampa capovolto: logo e slogan sono i primi 6 layer, sul piatto. Tasche 0,4 mm per i fogli di carta: lati lunghi 240×64, dentro il coperchio 238×184.
