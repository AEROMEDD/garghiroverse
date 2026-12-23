/**
 * GARGHIROVERSE 2.0 — Configurazione Firebase Realtime Database (GRATIS)
 * =====================================================================
 * Finché enabled è false, la modalità Online funziona comunque in
 * "DEMO 2 SCHEDE (LOCALE)" così puoi testare subito due giocatori aprendo
 * due finestre del browser affiancate sul tuo PC!
 *
 * Quando vuoi giocare LIVE DA DUE TELEFONI DIVERSI via internet (gratis):
 * 1. Vai su https://console.firebase.google.com → Crea progetto (piano Spark gratuito)
 * 2. Menu a sinistra: Build → Realtime Database → Crea database (Europa) → Modalità test
 * 3. Rotella Impostazioni Progetto → Le tue app → Icona Web (</>) → Registra app
 * 4. Copia i valori qui sotto e cambia enabled: false --> enabled: true
 */
window.GARGHIR_FIREBASE_CONFIG = {
  enabled: true,
  apiKey: "AIzaSyAlsWEkSVVuYTFL9wDJlQ8eNSQDJOe3gZs",
  authDomain: "garghiroverse.firebaseapp.com",
  databaseURL: "https://garghiroverse-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "garghiroverse",
  storageBucket: "garghiroverse.firebasestorage.app",
  messagingSenderId: "149372693592",
  appId: "1:149372693592:web:c0b7444f7f483edc362e2d"
};
