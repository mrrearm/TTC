# Tap To Chat (TTC)

Applicazione di messaggistica Bluetooth e di prossimità **senza connessione internet**, con crittografia end-to-end reale (**ECDH P-256 + AES-256-GCM**) per messaggi di testo, immagini, video e file.

---

## Generare e scaricare l'APK su GitHub (Automatico)

Il repository include già la configurazione **Capacitor Android** (`capacitor.config.json`), i permessi Bluetooth LE + icona TTC (`scripts/configure-android.mjs`) e il workflow automatico **GitHub Actions** (`.github/workflows/build-android-apk.yml`).

### Passaggi:
1. **Esporta o carica questo progetto su GitHub** (dal pulsante *Save to GitHub* di AI Studio oppure con `git push` su `main`).
2. Apri il tuo repository su GitHub e vai nella scheda **Actions**.
3. Seleziona il workflow **Build Tap To Chat Android APK**:
   - Parte automaticamente a ogni push su `main` / `master`.
   - Puoi anche avviarlo manualmente cliccando **Run workflow** (con l'opzione per creare subito una **Release** su GitHub).
4. Al termine della compilazione (~2–3 minuti):
   - Scarica `TapToChat-Android-APK` dalla sezione **Artifacts** del run, oppure scarica direttamente `TapToChat-debug.apk` dalla sezione **Releases**.
5. Installa `TapToChat-debug.apk` su entrambi i dispositivi Android vicini.

---

## Sviluppo locale

```bash
npm install
npm run dev
```

Per preparare localmente il progetto Android con Capacitor (richiede Android Studio / JDK 21):

```bash
npm run android:prepare
npx cap open android
```
