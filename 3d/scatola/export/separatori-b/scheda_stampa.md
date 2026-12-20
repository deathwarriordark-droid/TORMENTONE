# Scheda di stampa — TORMENTONE separatori B

- **Stampante:** Bambu Lab X2D, ugello 0.4, piatto Textured PEI
- **Dimensioni:** 195.2 × 142.0 × 1.4 mm (già orientato come va stampato)
- **Uso:** decorativo

## Filamenti

| Parte | Filamento | Dove caricarlo |
|---|---|---|
| imprevisti corpo | PLA Rosso | AMS slot 1 |
| imprevisti scritta | PLA Giallo | AMS slot 2 |
| malus corpo | PLA Giallo | AMS slot 2 |
| malus scritta | PLA Blu | AMS slot 3 |
| modalità corpo | PLA Blu | AMS slot 3 |
| modalità scritta | PLA Giallo | AMS slot 2 |
| espansioni corpo | PLA Verdino | AMS slot 4 |
| espansioni scritta | PLA Blu | AMS slot 3 |

Peso stimato: PLA Rosso ≈ 10 g, PLA Giallo ≈ 10 g, PLA Blu ≈ 10 g, PLA Verdino ≈ 10 g

## Impostazioni Bambu Studio

1. Apri il `.3mf` → se chiede *«caricare come singolo oggetto con più parti?»* rispondi **Sì**.
2. Nella lista oggetti assegna a ogni parte il filamento indicato nel nome tra [ ].
3. Profilo processo: **0.12 mm Fine**.
4. Pareti **2**, superfici sup./inf. **4/3**, riempimento **15 % gyroid**.
5. Supporti: **No**.
6. Brim: **No**.
7. Più colori PLA: un solo ugello con cambio colore AMS (attiva *torre di spurgo*).

## Temperature (profili Bambu già corretti)

- PLA: ugello ~220 °C, piatto 55 °C, sportello chiuso ok, ventola alta.
- PETG: ugello ~250 °C, piatto 70 °C, ventola media, asciuga la bobina se scoppietta.

## Controllo stampabilità

```
Controllo stampabilità — TORMENTONE separatori B
✅ Dimensioni 195.2 × 142.0 × 1.4 mm entro il volume X2D (ugello singolo: 256×256×260)
✅ Tutto appoggia sul piatto, nessun pezzo volante
✅ Base d'appoggio 22906 mm², stabile
✅ Nessuno sbalzo oltre 45°: stampa senza supporti
⚠️  Dettagli/pareti < 0,8 mm (2 linee ugello 0.4) che rischiano di non uscire: 'imprevisti corpo' (Z 0.1–0.5 mm, ~2 mm²); 'malus corpo' (Z 0.1–0.5 mm, ~1 mm²); 'modalità corpo' (Z 0.1–0.5 mm, ~3 mm²); 'modalità scritta' (Z 0.1–0.5 mm, ~1 mm²); 'espansioni corpo' (Z 0.1–0.5 mm, ~2 mm²)
Filamento stimato: PLA Rosso ≈ 10 g, PLA Giallo ≈ 10 g, PLA Blu ≈ 10 g, PLA Verdino ≈ 10 g
ESITO: STAMPABILE CON ACCORGIMENTI
```

## Note

Si stampano a faccia in giù: la scritta della linguetta viene liscia dal piatto.
