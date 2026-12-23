# Come attivare il Multiplayer Online su 2 Telefoni (Firebase GRATIS · 3 minuti)

Di base l'app parte in **DEMO 2 SCHEDE (LOCALE)**: puoi già testare tutto sul tuo PC aprendo due finestre di Chrome/Edge affiancate su `http://127.0.0.1:5500`.

Quando vuoi giocare **a distanza con il tuo amico da due telefoni diversi** (100% gratis, piano Spark di Google):

1. Vai su [console.firebase.google.com](https://console.firebase.google.com) con un account Google.
2. Clicca **Aggiungi progetto** → chiamalo `garghiroverse` → disattiva Google Analytics (non serve) → **Crea progetto**.
3. Nel menu a sinistra clicca **Build → Realtime Database → Crea database**.
   - Scegli **Europe (europe-west1)**.
   - Scegli **Avvia in modalità test** → **Abilita**.
4. Clicca l'ingranaggio **Impostazioni progetto** in alto a sinistra → scorri fino a **Le tue app** → clicca l'icona Web **`</>`**.
   - Nome app: `garghiroverse-web` → **Registra app**.
   - Copia il blocco `firebaseConfig` che appare.
5. Apri **`data/firebase_config.js`** nel progetto, incolla i tuoi valori e cambia:
   ```js
   enabled: true,
   ```
6. Salva e ricarica! Il banner in **Sfida Online Live** diventerà **`🟢 FIREBASE LIVE CONNESSO`**.
