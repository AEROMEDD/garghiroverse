# GARGHIROVERSE 2.0 — Physical Gift, 3D-Printed Coasters & NFC Guide

Sostituisci `https://TUO-USERNAME.github.io/garghiroverse/` con il tuo vero link di GitHub Pages (vedi `DEVELOPER_MANUAL.md`).

---

## 1. Mappa Esatta dei Tag NFC (URL da scrivere su ogni oggetto)

| Oggetto Fisico | Stile / Grafica consigliata | URL da scrivere sul Tag NFC | Cosa apre sul telefono |
|---|---|---|---|
| **Quadro Nero A4** | Poster minimalista *"TE SE UN GARGHIR"* + piccolo QR code di backup nell'angolo in basso a destra | `https://TUO-USERNAME.github.io/garghiroverse/` | Arena principale, Musta vs La Sciura, Perla del giorno & Secret Drops |
| **Coaster 1 · Musta (Verde/Oro)** | Fetta di pizza / foglia di rucola in rilievo | `https://TUO-USERNAME.github.io/garghiroverse/?mode=infame` | Lobby diretta su **Quanto sei Infame?** |
| **Coaster 2 · La Sciura (Giallo/Bordeaux)** | Occhiali bassi sul naso + *"TE SE MAT NEL DNA!"* | `https://TUO-USERNAME.github.io/garghiroverse/?mode=garghir` | Lobby diretta su **Chi è più Garghir?** |
| **Coaster 3 · Fuga Arcade (Arancio/Blu)** | Ciabatta volante 🩴 + fulmine | `https://TUO-USERNAME.github.io/garghiroverse/?mode=escape` | Lancia **Fuga dalla Sciura!** (carica faccia + punizioni) |
| **Coaster 4 · Red Flag 18+ (Rosso/Nero)** | Bandierina / simbolo 18+ | `https://TUO-USERNAME.github.io/garghiroverse/?deck=corna` *(oppure `?deck=senza_filtri`)* | Apre direttamente il mazzo piccante **Corna & Red Flag** (o 18+) |
| **Sticker Vinile "Trappola" (1–2 pz)** | Adesivo *"NON TOCCARE"* / faccia di Musta sopra un tag NFC sottile | `https://TUO-USERNAME.github.io/garghiroverse/?mode=emergency` | Schermata **Allerta Scientifica** con sirena a sorpresa! |
| **Link Segreto solo per TE (sul tuo telefono)** | Salvalo nei preferiti del tuo telefono (NON scriverlo sul regalo!) | `https://TUO-USERNAME.github.io/garghiroverse/?studio=1` | Apre il **Creator Studio** protetto da PIN |

---

## 2. Come programmare i Tag NFC in 2 minuti (Gratis)

1. Compra **tag adesivi NFC NTAG215 o NTAG216** (diametro 25 mm, ~€8–12 per 20–30 pezzi su Amazon).
2. Scarica l'app gratuita **NFC Tools** (Android o iPhone).
3. Apri **NFC Tools → Scrivi → Aggiungi un record → URL / URI**.
4. Seleziona `https://` e incolla il resto del link (es. `TUO-USERNAME.github.io/garghiroverse/?mode=escape`).
5. Tocca **OK → Scrivi**, poi appoggia il retro del telefono sul tag NFC finché compare la spunta verde.
6. **NON bloccare ("Lock") il tag in sola lettura** finché non hai testato tutti gli oggetti su Android e iPhone — così se cambi URL puoi riscriverli gratis quando vuoi!

---

## 3. Consigli CAD / Stampa 3D per i Sottobicchieri (Coasters)

- **Dimensioni standard:** Diametro **95–100 mm**, spessore totale **5–6 mm**.
- **Sede incassata per il tag NFC:** Sul lato inferiore modella una tasca circolare **Ø 27 mm × profondità 1,2 mm** (per tag da 25 mm).
- **Distanza di lettura:** Lascia **1,0–1,6 mm** di plastica (PLA o PETG) sopra il tag. Evita filamenti caricati con metallo o fibra di carbonio (schermano il segnale NFC!).
- **Cambio colore (Filament Swap / M600):** Stampa la base in nero/blu, poi fai il cambio filamento negli ultimi 0,8 mm per far risaltare le icone in rilievo (giallo, verde, rosso).
- **Protezione da condensa / bevande:** Dopo aver incollato il tag nella tasca inferiore, chiudilo con un disco di **sughero adesivo** o **feltro nero** (funge anche da piedino antiscivolo sul tavolo!).
- **Test rapido prima della stampa finale:** Stampa un piccolo provino da 35 mm con la tua stessa profondità di parete e prova a scansionare il tag col telefono attraverso la plastica.

---

## 4. Idee Sticker con Cutter Plotter + Quadro A4

- **Stampa A4:** Cartoncino opaco 250–300 g/m² con scritta centrale gigante **`TE SE UN GARGHIR`**, cornice nera A4 (IKEA FISKBO/LOMVIKEN ~€5–8). Nascondi il tag NFC sul retro del cartoncino (con un piccolo simbolo NFC discreto sul fronte per indicare dove appoggiare il telefono) e un piccolo **QR Code** (generabile gratis su `qr-code-generator.com` o `goqr.me`) in basso a destra come fallback.
- **Foglio Sticker Vinile:** Taglia adesivi pop con *"TE SE UN GARGHIR"*, *"TE SE MAT NEL DNA!"*, *"RED FLAG AMBULANTE"*, *"WALLAHI FALSO!"*, *"INFAME CERTIFICATO"*, *"SBUGIARDATO"*. Metti 1–2 tag NFC sotto gli sticker più innocenti!

### Stima Budget (Sotto i €50)
- Cornice nera A4: ~€6–10
- Stampa cartoncino A4 in copisteria: ~€2–3
- 20 tag NFC NTAG215 adesivi: ~€9–12
- Filamento PLA (4 coasters ~80–100g totali) + vinile cutter + foglio sughero: ~€6–10
- **Totale stimato: ~€23–35** (ben sotto il limite di €50!).
