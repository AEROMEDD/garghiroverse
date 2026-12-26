COME PUBBLICARE QUESTO AGGIORNAMENTO (3 PASSI CON GITHUB DESKTOP)
=================================================================

Tutto e' gia' pronto e configurato:
  - Bizza del Caos! (Solo + 1v1 Live)
  - Tutti i 15 avatar di Musta (characters/musta/*.webp)
  - Tutti i 15 avatar della Sciura (characters/sciura/*.webp)
  - characters/expressions.json gia' impostato su "useImages": true per entrambi!
  - data/firebase_config.js e' stato RIMOSSO apposta da questo pacchetto,
    cosi' il tuo file Firebase funzionante nella cartella garghiroverse NON viene sovrascritto!

PASSI:
  1. Apri questa cartella (GARGHIROVERSE_READY_TO_PUSH), premi Ctrl + A e poi Ctrl + C.
  2. Apri la tua cartella locale "garghiroverse" (quella collegata a GitHub Desktop),
     premi Ctrl + V e clicca "Sostituisci i file nella destinazione".
  3. Apri GitHub Desktop -> scrivi "Add Bizza game and Musta/Sciura avatars" ->
     clicca "Commit to main" -> clicca "Push origin".

NOTA FIREBASE (solo una volta per le stanze 1v1 di Bizza del Caos):
  Se non l'hai ancora fatto, apri FIREBASE_RULES.json, copia tutto e incollalo su
  Firebase Console -> Realtime Database -> Rules -> Publish.
