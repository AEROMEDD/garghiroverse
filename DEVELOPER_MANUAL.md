# GARGHIROVERSE 2.0 — Manuale Completo dello Sviluppatore
**Proprietario & Autore:** Mohamed Ashraf Sobhy Moustafa Abdeldaim  
**Versione:** 2.0 Final (Pop Caos Edition · 3 Giochi + Online Live + Creator Studio + NFC)

Questo manuale ti dà **controllo totale al 100%** sul gioco — dal modificare domande e punizioni, al sostituire le 15 pose di Musta e La Sciura, fino a pubblicare aggiornamenti su GitHub Pages e mandare Secret Drops dal telefono.

---

## 1. Mappa Completa dei File

```text
garghiroverse_v2_final/
├── index.html                  ← Struttura di tutte le 17 schermate dell'app
├── manifest.json               ← Configurazione "Aggiungi a schermata Home" (PWA)
├── icon.svg                    ← Icona app 🍕
├── .nojekyll                   ← Dice a GitHub Pages di servire tutto senza modifiche
├── FIREBASE_RULES.json         ← Regole permanenti per Firebase (non scadono mai!)
├── FIREBASE_SETUP.md           ← Guida rapida creazione progetto Firebase gratuito
├── NFC_GIFT_GUIDE.md           ← Mappa URL per quadro A4, 4 coasters 3D e sticker NFC
├── DEVELOPER_MANUAL.md         ← Questo manuale
│
├── css/
│   └── style.css               ← Tutti i colori, i 3 temi (Pop/Bar/Pizzeria) e le animazioni
│
├── data/                       ← TUTTI I CONTENUTI MODIFICABILI SENZA TOCCARE IL CODICE!
│   ├── firebase_config.js      ← Le tue chiavi Firebase (COPIA QUI IL TUO FILE FUNZIONANTE!)
│   ├── config.json             ← Titolo, temi, timer, timbri sabotaggio, rotte NFC, PIN default
│   ├── decks.json              ← Nomi, emoji e colori dei 4 mazzi + 3 livelli piccantezza
│   ├── prompts_infame.json     ← 24 domande di "Quanto sei Infame?" (slider + scommesse)
│   ├── prompts_garghir.json    ← 24 domande di "Chi è più Garghir?" (voto cieco + difese)
│   ├── modifiers.json          ← 4 Imprevisti dell'Istituto (Doppia, Specchio, Giuramento, Turbo)
│   ├── punishments.json        ← 5 Punizioni animate di "Fuga dalla Sciura!"
│   ├── quotes.json             ← 8 Perle milanesi/egiziane della Home
│   └── emergencies.json        ← 4 schermate di Allerta Scientifica (per gli sticker NFC)
│
├── characters/
│   ├── expressions.json        ← Elenco personaggi, 15 pose, catchphrase e dialogo test
│   ├── musta/                  ← Metti qui le 15 immagini .webp di Musta (opzionale)
│   └── sciura/                 ← Metti qui le 15 immagini .webp della Sciura (opzionale)
│
└── js/                         ← Il motore (di solito non serve toccarlo)
    ├── app.js                  ← Controller principale, temi, Home, routing
    ├── audio.js                ← Effetti sonori Web Audio (zero MP3)
    ├── router.js               ← Lettore parametri URL (?mode=, ?deck=, ?room=, ?studio=1)
    ├── storage.js              ← Salvataggio locale (zero ripetizioni + domande al volo)
    ├── cloud_transport.js      ← Ponte Firebase Live + Demo 2 Schede locale
    ├── character_stage.js      ← Expression Director (15 pose + SVG fallback + coriandoli)
    ├── game_engine.js          ← Logica 1v1 Locale (Infame + Garghir)
    ├── multiplayer.js          ← Logica Online Live 4 lettere + Timbri Disturbo
    ├── archive.js              ← Archivio della Vergogna + Classifica Rivalità eterna
    ├── creator_studio.js       ← Pannello segreto PIN + Secret Drops + Avatar Live
    └── escape_game.js          ← Arcade "Fuga dalla Sciura!" + Faccia Sticker + Punizioni
```

---

## 2. Come Pubblicare Online GRATIS su GitHub Pages (5 minuti)

Così il gioco avrà un vero indirizzo web tipo `https://TUO-NOME.github.io/garghiroverse/` apribile da qualsiasi telefono nel mondo (e dai tag NFC!).

### Passo A — Prepara la cartella sul tuo PC
1. Estrai `garghiroverse_v2_final.zip` in una cartella pulita (es. `C:\GARGHIROVERSE\garghiroverse_v2_final\`).
2. **IMPORTANTE:** Copia il tuo file funzionante **`data/firebase_config.js`** dalla cartella M4.5 (o M3) e sovrascrivi **`garghiroverse_v2_final/data/firebase_config.js`**.
3. Apri la cartella in VS Code → tasto destro su `index.html` → **Open with Live Server** → controlla che **Sfida Online Live** mostri `🟢 FIREBASE LIVE CONNESSO`.

### Passo B — Crea il repository su GitHub
1. Vai su [github.com](https://github.com) e fai login (o crea un account gratis).
2. Clicca il tasto **`+`** in alto a destra → **New repository**.
3. **Repository name:** scrivi `garghiroverse` (tutto minuscolo, senza spazi).
4. Seleziona **Public** (necessario per GitHub Pages gratis — per questo teniamo gli inside joke più privati nel Creator Studio o nel mazzo privato!).
5. **NON** spuntare "Add a README" (lasciamolo vuoto). Clicca **Create repository**.
6. Copia l'URL HTTPS che appare in cima, es.: `https://github.com/TUO-NOME/garghiroverse.git`.

### Passo C — Carica i file da VS Code (Terminale)
In VS Code apri **Terminal → New Terminal** dentro `garghiroverse_v2_final` ed esegui questi comandi uno alla volta:
```powershell
git init
git add .
git commit -m "Release finale GARGHIROVERSE 2.0"
git branch -M main
git remote add origin https://github.com/TUO-NOME/garghiroverse.git
git push -u origin main
```
*(Se GitHub chiede il login la prima volta, si aprirà una finestra browser: clicca **Sign in with your browser**.)*

### Passo D — Accendi GitHub Pages
1. Torna su GitHub nel tuo repository `garghiroverse` → clicca **Settings** (in alto).
2. Nel menu a sinistra clicca **Pages**.
3. Sotto **Build and deployment → Branch**, seleziona **`main`** e cartella **`/ (root)`**, poi clicca **Save**.
4. Aspetta **1–2 minuti** e ricarica la pagina: in alto apparirà il tuo link ufficiale:
   **`https://TUO-NOME.github.io/garghiroverse/`** 🎉
5. Aprilo subito sul tuo telefono!

### Come pubblicare modifiche future da VS Code
Ogni volta che modifichi un JSON o un'immagine in VS Code:
```powershell
git add .
git commit -m "Aggiunte nuove domande e immagini"
git push
```
Dopo ~60 secondi il sito online si aggiorna automaticamente!

---

## 3. Regole Permanenti Firebase (FONDAMENTALE prima di regalare!)

La "Modalità Test" di Firebase scade dopo **30 giorni** e bloccherebbe il multiplayer. Per farlo funzionare **per sempre**:

1. Vai su [console.firebase.google.com](https://console.firebase.google.com) → apri il tuo progetto `garghiroverse`.
2. Nel menu a sinistra clicca **Build → Realtime Database**.
3. Clicca la scheda **Rules** (Regole) in alto.
4. Cancella tutto quello che c'è nella casella e incolla esattamente il contenuto del file **`FIREBASE_RULES.json`** di questo progetto:
   ```json
   {
     "rules": {
       ".read": false,
       ".write": false,
       "rooms": {
         "$roomCode": {
           ".read": true,
           ".write": true,
           ".validate": "$roomCode.length == 4"
         }
       },
       "escape_rooms": {
         "$roomCode": {
           ".read": true,
           ".write": true,
           ".validate": "$roomCode.length == 4"
         }
       },
       "garghir_archive_v2": {
         ".read": true,
         ".write": true
       },
       "garghir_ledger_v2": {
         ".read": true,
         ".write": true
       },
       "studio": {
         ".read": true,
         ".write": true
       }
     }
   }
   ```
5. Clicca **Publish** (Pubblica). Fatto! Ora non scadrà mai più.

> **Nota sulla sicurezza:** Nei progetti Firebase Web l'`apiKey` in `firebase_config.js` è normale che sia visibile nel sito (identifica solo il progetto). Cambia però subito il **PIN del Creator Studio** da `1234` a un tuo codice segreto a 4–6 cifre (vedi Sezione 5)!

---

## 4. Come Modificare i Contenuti JSON (Con Esempi Pronti)

**Regole d'oro dei file JSON (per evitare errori):**
- Ogni testo va tra doppi apici `"..."`. Se dentro una frase vuoi le virgolette, usa `«...»` oppure `"`.
- Tra un blocco `{ ... }` e il successivo ci vuole la virgola `,`.
- **MAI** mettere la virgola dopo l'ULTIMO elemento di una lista `[ ... ]` o di un oggetto `{ ... }`.
- Se VS Code sottolinea qualcosa in rosso in un file `.json`, correggilo prima di salvare!

### A. Aggiungere una domanda in "Quanto sei Infame?" (`data/prompts_infame.json`)
Copia questo blocco dentro `[ ... ]` e cambia `id`, `deck`, `spice`, `prompt` e le 3 reazioni:
```json
{
  "id": "inf_99",
  "deck": "privato",
  "spice": 3,
  "prompt": "Per quanti euro racconteresti cos'è successo a Ferragosto ai genitori di Marco?",
  "unit": "€",
  "min": 0,
  "max": 2000,
  "step": 50,
  "defaultVal": 500,
  "lowLabel": "0€ · Subito gratis",
  "highLabel": "2000€ · Tomba chiusa",
  "invertInfamia": true,
  "reactions": {
    "low": { "character": "sciura", "expression": "shocked", "sfx": "gasp", "text": "Ostia, te vendet i amis per on piatto de risott!" },
    "mid": { "character": "musta", "expression": "mischievous", "sfx": "stamp", "text": "Wallahi prezzo giusto di mercato nero!" },
    "high": { "character": "musta", "expression": "celebrating", "sfx": "chime", "text": "Bravo habibi, vero fratello!" }
  }
}
```
- `deck`: scegli tra `"amici"`, `"corna"`, `"senza_filtri"`, `"privato"`.
- `spice`: `1` (Soft), `2` (Infami), `3` (18+ Senza Filtri).
- `invertInfamia`: metti `true` se un numero **basso** è più infame (es. `0€`, `0 giorni`), oppure `false` se un numero **alto** è più infame (es. `100%`).

### B. Aggiungere una domanda in "Chi è più Garghir?" (`data/prompts_garghir.json`)
Usa `{target}` nel testo `agree` — il gioco lo sostituisce automaticamente col nome del colpevole!
```json
{
  "id": "gar_99",
  "deck": "privato",
  "spice": 3,
  "prompt": "Chi dei due finirebbe per sbagliare aereo al rientro da una vacanza?",
  "defenses": [
    "Il tabellone del gate era chiaramente scritto in una lingua aliena!",
    "Volevo solo prolungare la vacanza a sorpresa per tutti!",
    "Mi sono fidato dell'istinto, il GPS del telefono era rotto."
  ],
  "reactions": {
    "agree": { "character": "sciura", "expression": "facepalm", "sfx": "stamp", "text": "Unanime! {target} l'è bon de perdes anca in ascensor!" },
    "split": { "character": "musta", "expression": "laughing", "sfx": "sting", "text": "Wallahi due turisti per caso! 15 secondi di difesa!" }
  }
}
```

### C. Modificare le Punizioni di "Fuga dalla Sciura!" (`data/punishments.json`)
Puoi cambiare titoli, badge e battute di tutte le 5 punizioni (`ciabatta`, `rucola`, `conto`, `forno`, `torta`). Mantieni gli `id` esatti se vuoi le rispettive animazioni cartoon!

### D. Effetti audio (`sfx`) e 15 espressioni (`expression`) validi
- **SFX disponibili:** `pop`, `tick`, `stamp`, `buzzer`, `siren`, `sting`, `gasp`, `chime`, `win`.
- **15 Espressioni:** `neutral`, `welcoming`, `thinking`, `suspicious`, `shocked`, `laughing`, `angry`, `confident`, `panicking`, `celebrating`, `disappointed`, `mischievous`, `exhausted`, `questioning`, `facepalm`.

---

## 5. Usare il Creator Studio & i Secret Drops dal Telefono

Il tuo superpotere dopo aver consegnato il regalo:
1. Apri il sito sul tuo telefono andando su `.../?studio=1` (oppure **tocca 5 volte di fila il logo `🍕 GARGHIROVERSE`** in alto a sinistra!).
2. Sblocca con il PIN iniziale **`1234`**.
3. **Prima cosa da fare:** vai nella scheda **🎨 Tema/PIN**, inserisci un tuo nuovo PIN segreto e clicca **SALVA IMPOSTAZIONI CLOUD**!
4. **Mandare un Secret Drop:** vai in **🚀 Drops**, scrivi titolo, frase d'annuncio e 1–5 domande fresche (una per riga) → premi **🚀 PUBBLICA DROP LIVE**. La prossima volta che il tuo amico apre il gioco o appoggia il telefono sul quadro/coaster, gli esplodono i coriandoli sullo schermo con le nuove domande già attive!
5. **Backup delle domande cloud:** nella scheda **✍️ Carte**, premi **📋 Backup JSON** ogni tanto per copiarti tutto ciò che hai aggiunto dal telefono.

---

## 6. Sostituire le 15 Immagini di Musta & La Sciura (o Aggiungere un 3° Personaggio)

Hai **2 modi**:
- **Metodo Rapido (dal telefono, senza codice):** Apri **Creator Studio → 🎭 Avatar**, scegli personaggio + espressione, carica la foto/disegno (viene ridimensionato automaticamente in WebP) — si aggiorna subito su tutti i telefoni!
- **Metodo Professionale (file fissi nel progetto):**
  1. Salva i 15 file quadrati `512×512 px` (`.webp` o `.png` trasparente) dentro `characters/musta/` e `characters/sciura/` con i nomi esatti (`neutral.webp`, `angry.webp`, ..., `facepalm.webp`).
  2. Apri `characters/expressions.json` e cambia `"useImages": false` in `"useImages": true`.
  3. Fai `git add .`, `git commit -m "Nuovi disegni"`, `git push`.
- **Aggiungere un 3° personaggio:** Copia il blocco `"musta": { ... }` dentro `characters/expressions.json`, rinominalo es. `"zio_gino"`, metti le sue immagini in `characters/zio_gino/`, e potrai usarlo subito come `"character": "zio_gino"` in qualsiasi domanda o citazione!

---

## 7. Risoluzione Problemi & Backup

| Problema | Causa & Soluzione |
|---|---|
| Compare il banner giallo *"Stai aprendo il file direttamente (file://)"* | Non fare doppio clic su `index.html`: aprilo tramite **VS Code Live Server** o `python -m http.server 8000` (o dal link GitHub Pages). |
| In Online Live compare `🟡 DEMO 2 SCHEDE` invece di `🟢 FIREBASE LIVE` | Controlla `data/firebase_config.js`: `enabled` deve essere `true`, `databaseURL` non deve contenere `INCOLLA_QUI`, e controlla le virgole. |
| Il Multiplayer smette di funzionare dopo 30 giorni | Hai dimenticato la Sezione 3! Incolla `FIREBASE_RULES.json` in **Firebase → Realtime Database → Rules → Publish**. |
| Un file JSON non carica dopo una tua modifica | C'è una virgola di troppo o mancante. Incolla il file su `jsonlint.com` (o guarda le righe rosse in VS Code) per trovare la riga esatta. |
| Voglio tornare a una versione precedente funzionante | Nel terminale VS Code scrivi `git log --oneline` per vedere i salvataggi, oppure tieni sempre una copia zippata della cartella funzionante! |

---

## 8. Come Aggiungere un 4° Mini-Gioco in Futuro

L'architettura è modulare:
1. Crea un nuovo file `js/nuovo_gioco.js` (es. `window.NuovoGioco = ...`) e un eventuale file dati `data/nuovo_gioco.json`.
2. Aggiungi una `<section id="view-nuovo" class="view hidden">` in `index.html` e carica lo script prima di `js/app.js`.
3. Aggiungi un pulsante card nella Home (`data-action="open-nuovo"`) e collega la rotta NFC (`?mode=nuovo`) dentro `handleRoute()` in `js/app.js`.
