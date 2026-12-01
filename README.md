# LeavingCheck (Android App)

**Repository:** [github.com/raphuchur/LeavingCheck](https://github.com/raphuchur/LeavingCheck) · [Releases](https://github.com/raphuchur/LeavingCheck/releases)

**LeavingCheck** ist eine schlanke, vollständig offline arbeitende Android-Checklisten-App in **Kotlin**, **Jetpack Compose** und **Material 3**. Sie hilft dir beim Verlassen der Wohnung sicherzugehen, dass Herd, Fenster, Licht oder Wohnungstür erledigt sind – per Fingertipp oder durch kurzes Dranhalten an einen **NFC-Sticker**.

> **Privates Freizeitprojekt:** LeavingCheck ist ein rein privates, nicht-kommerzielles Hobbyprojekt ohne Werbung, Spendenfunktionen oder Gewinnerzielungsabsicht. Nutzung auf eigene Verantwortung (siehe [Haftung, Datenschutz & Lizenz](#privatprojekt-haftung-datenschutz--lizenz)).

---

## Inhaltsverzeichnis

1. [Funktionen im Überblick](#funktionen-im-überblick)
2. [APK herunterladen & installieren](#apk-herunterladen--installieren)
3. [Android Homescreen-Widget einrichten](#android-homescreen-widget-einrichten)
4. [Erste Schritte & NFC-Sticker nutzen](#erste-schritte--nfc-sticker-nutzen)
5. [Einstellungen & automatischer Reset](#einstellungen--automatischer-reset)
6. [Automatische Versionierung & APK-Build](#automatische-versionierung--apk-build)
7. [Häufige Fragen & Fehlerbehebung](#häufige-fragen--fehlerbehebung)
8. [Privatprojekt, Haftung, Datenschutz & Lizenz](#privatprojekt-haftung-datenschutz--lizenz)

---

## Funktionen im Überblick

- **Klare Status-Karte oben:** Zeigt sofort in Amber (`Noch X von Y Punkten offen`) oder Grün (`Alles geprüft – bereit zum Gehen`), ob du startklar bist.
- **Android Homescreen-Widget (2×1 bis 4×2):** Zeigt direkt auf dem Startbildschirm, ob alles abgehakt wurde und wann zuletzt geprüft wurde (`Heute, 08:15 Uhr`). In größerer Ansicht (4×2) erscheinen zusätzlich die ersten noch offenen Punkte. Ein Tipp öffnet direkt die App zum Abhaken.
- **Mehrere Zuhause & eigene Heim-WLANs:** Verwalte beliebig viele Wohnungen (z. B. *Mein Zuhause* und *Bei Freundin*) mit jeweils eigener Checkliste und eigenen WLAN-SSIDs. LeavingCheck wechselt automatisch per WLAN oder NFC-Tag ins richtige Zuhause (plus manueller Umschalter oben in der App).
- **NFC Tap = Check & Offline-Sharing (v2):**
  - **Bekannter Sticker:** Ein kurzer Tap wechselt automatisch ins richtige Zuhause, hakt den zugehörigen Punkt sofort ab, speichert den Zeitstempel und gibt Vibrationsfeedback.
  - **Gemeinsame Nutzung auf mehreren Handys (100 % offline):** Beschriebene NFC-Tags enthalten im kompakten v2-Format Prüfpunkt-Name, Zuhause-Kennung und Android Application Record (`com.leavingcheck.app`). Scannt ein zweites Handy denselben Sticker, erkennt es Zuhause und Namen automatisch – ohne Cloud-Account und ohne Duplikate.
  - **Neuer, leerer Sticker:** Legt den Prüfpunkt sofort automatisch im aktiven Zuhause an (bereits abgehakt) und öffnet ein fokussiertes Eingabefeld zur Benennung.
- **Smarter Pro-Zuhause-WLAN-Rückkehr-Reset mit Karenzzeit (Standard: 10 Min.):**
  - Jedes Zuhause verfolgt seine Abwesenheitszeit getrennt. Bei Rückkehr ins jeweilige Heim-WLAN nach Ablauf der Karenzzeit wird ausschließlich dieses Zuhause zurückgesetzt – niemals unterwegs und ohne andere Zuhause anzufassen.
- **Täglicher Reset zur festen Uhrzeit:** Optionaler unabhängiger Reset einmal pro Tag ab einer frei wählbaren Uhrzeit (z. B. `04:00 Uhr`).
- **Verlauf bleibt erhalten:** Beim automatischen oder manuellen Reset werden nur die Haken (`isChecked = false`) zurückgesetzt – der letzte Prüfzeitpunkt bleibt als Historie sichtbar.
- **Design-Wahl:** Systemstandard, Heller Modus oder Dunkler Modus direkt in den Einstellungen.
- **100 % lokal & datensparsam:** Alle Daten liegen ausschließlich lokal in Android DataStore; es werden keine Daten an Server übertragen.

---

## APK herunterladen & installieren

### Weg 1: Fertige APK direkt über GitHub Releases laden (ohne Android Studio)

1. Öffne [github.com/raphuchur/LeavingCheck/releases](https://github.com/raphuchur/LeavingCheck/releases).
2. Wähle das neueste Release (`LeavingCheck v1.0.x`) und tippe unter **Assets** direkt auf `leavingCheck_<Version>.apk` (kein Entpacken einer ZIP-Datei nötig).
3. Tippe die heruntergeladene APK-Datei auf deinem Android-Smartphone an und erlaube bei Bedarf *„Aus dieser Quelle installieren“*.
4. *(Optional)* Zusätzlich steht jeder Build 30 Tage lang auch im Reiter **Actions** als Workflow-Artifact bereit.

### Weg 2: Lokal in Android Studio / Terminal bauen

1. Dieses Repository klonen und direkt in **Android Studio (Ladybug oder neuer)** öffnen und den Gradle Sync abwarten.
2. Über **Build → Build Bundle(s) / APK(s) → Build APK(s)** oder im Terminal über `gradle assembleDebug` bauen.
3. Die fertig benannte APK liegt anschließend unter:
   `app/build/outputs/apk/debug/leavingCheck_<Version>.apk`

---

## Android Homescreen-Widget einrichten

1. Halte auf deinem Android-Homescreen eine freie Stelle gedrückt und wähle **Widgets**.
2. Suche nach **LeavingCheck** und ziehe das Widget auf deinen Homescreen.
3. Ziehe die Ränder des Widgets nach Wunsch auf deine bevorzugte Größe:
   - **Kompakt (2×1):** Status-Icon, *„Alles geprüft“* bzw. *„X von Y offen“* und Zeitstempel des zuletzt abgehakten Punkts (z. B. `Heute, 08:15 Uhr`).
   - **Mittel (4×2):** Zeigt zusätzlich eine kompakte Vorschau der ersten noch offenen Prüfpunkte.
4. Tippe jederzeit auf das Widget, um **LeavingCheck** direkt zum Abhaken zu öffnen. Das Widget aktualisiert sich automatisch nach jedem Check, NFC-Scan und Reset.

---

## Erste Schritte & NFC-Sticker nutzen

1. **Prüfpunkte pflegen:** Tippe auf das **+** unten rechts, um manuell einen Punkt anzulegen. Über das **⋮**-Menü an jedem Eintrag kannst du Punkte umbenennen, löschen oder eine NFC-Verknüpfung entfernen.
2. **NFC-Sticker beschreiben (Direktstart & gemeinsame Nutzung):**
   - Wähle oben in der Leiste das gewünschte Zuhause aus und wechsle unten auf den Tab **NFC-Tags**.
   - Wähle einen Prüfpunkt aus (oder lege direkt dort einen neuen an) und halte einen leeren oder wiederbeschreibbaren NFC-Sticker (NTAG213/215/216) ca. 1 Sekunde ruhig an die Rückseite deines Smartphones.
   - LeavingCheck schreibt das kompakte Offline-v2-Format (Prüfpunkt-Name + Zuhause-Kennung) plus **Android Application Record (`com.leavingcheck.app`)** auf den Sticker – damit startet Android auch bei geschlossener App direkt LeavingCheck, wechselt ins passende Zuhause und funktioniert sofort auf einem zweiten Handy.
3. **Im Alltag abhaken:** Entsperrtes Handy kurz an die beklebten Stellen (z. B. Herd, Balkontür, Haustür) halten oder verbleibende Punkte manuell antippen, bis die Status-Karte grün wird.

---

## Einstellungen & automatischer Reset

Tippe oben rechts auf das **Zahnrad-Symbol (Einstellungen)**, um alle Zuhause-, Automatik- und Design-Optionen zu konfigurieren:

| Einstellung | Funktion & Erklärung |
| :--- | :--- |
| **Meine Zuhause & Heim-WLANs** | Lege mehrere Zuhause (z. B. *Mein Zuhause*, *Bei Freundin*) an und verknüpfe pro Zuhause eine oder mehrere WLAN-SSIDs (manuell oder per *„Aktuelles“*). |
| **Reset bei Rückkehr ins Heim-WLAN** | Setzt nach Abwesenheit jeweils nur das Zuhause zurück, in dessen Heim-WLAN du zurückkehrst. Kein Dauer-Reset zu Hause und kein Reset unterwegs. |
| **Mindest-Abwesenheitszeit (Karenzzeit)** | Legt fest, wie lange du mindestens außerhalb des jeweiligen Heim-WLANs gewesen sein musst (Standard: **10 Minuten**, wählbar `0 / 5 / 10 / 15 / 30 / 60 Min.`), bevor bei Rückkehr zurückgesetzt wird. |
| **Täglicher Reset zur festen Uhrzeit** | Setzt alle Zuhause einmal pro Tag ab der gewählten Uhrzeit (z. B. `04:00 Uhr`) automatisch zurück – völlig unabhängig vom WLAN. |
| **Erscheinungsbild (Dark Mode)** | Wähle zwischen **System**, **Hell** und **Dunkel**. |
| **Kurzanleitung & GitHub-Link** | Kompakte Hilfe direkt in der App sowie Direktlink zu [github.com/raphuchur/LeavingCheck](https://github.com/raphuchur/LeavingCheck). |

### Warum verlangt Android die Standortfreigabe für das Heim-WLAN?

Ab Android 10 stuft Google den Namen eines verbundenen WLANs (SSID) als standortbezogene Information ein. Ohne **Genauer Standort** (und für den Hintergrund-Check via WorkManager **Standort immer zulassen**) liefert Android der App lediglich `<unknown ssid>`. LeavingCheck verarbeitet oder speichert keinerlei GPS-Koordinaten, sondern vergleicht lokal ausschließlich den WLAN-Namen.

---

## Automatische Versionierung & APK-Build

- **Dateiname:** Jede erzeugte APK heißt automatisch `leavingCheck_<Version>.apk`.
- **Automatische Version & Releases in GitHub Actions:**
  - Bei jedem Push auf `main`/`master` erhöht sich die Version automatisch auf `1.0.<GITHUB_RUN_NUMBER>` und es wird automatisch ein neues Release `v1.0.<GITHUB_RUN_NUMBER>` mit direkt herunterladbarer `leavingCheck_1.0.<GITHUB_RUN_NUMBER>.apk` und automatischen Release-Notes auf der **Releases**-Seite erstellt.
  - Beim Pushen eines Git-Tags wie `v1.2.0` übernimmt der Workflow automatisch den Tag-Namen → Release `v1.2.0` mit `leavingCheck_1.2.0.apk`.
- **Automatische Version lokal:** Ohne übergebene Parameter ermittelt `app/build.gradle.kts` die Commit-Anzahl über `git rev-list --count HEAD` und erzeugt daraus automatisch `versionCode` und `versionName = "1.0.<Commits>"`.

---

## Häufige Fragen & Fehlerbehebung

- **NFC-Sticker wird nicht erkannt:** Prüfe, ob NFC in den Android-Systemeinstellungen aktiviert ist und der Bildschirm entsperrt ist (Android blockiert NFC-Scans bei gesperrtem Bildschirm aus Sicherheitsgründen).
- **Aktuelles WLAN wird nicht ausgelesen:** Stelle sicher, dass sowohl die App-Berechtigung *Genauer Standort* als auch der allgemeine Android-**Standort-Schalter (GPS)** in den Schnelleinstellungen aktiviert sind.
- **Hintergrund-Reset verzögert sich:** Android führt periodische `WorkManager`-Aufgaben frühestens im 15-Minuten-Takt aus. Falls dein Hersteller aggressive Akku-Sparfunktionen nutzt (z. B. Xiaomi/Samsung), stelle LeavingCheck unter *App-Info → Akku* auf **Uneingeschränkt**.

---

## Privatprojekt, Haftung, Datenschutz & Lizenz

- **Reines Privatprojekt:** Dieses Repository wird rein privat und unentgeltlich als Hobbyprojekt gepflegt – ohne geschäftsmäßigen Betrieb, ohne Werbung, ohne Spenden- oder Sponsoring-Angebote und ohne Anspruch auf Support oder Weiterentwicklung.
- **Haftungsausschluss:** LeavingCheck ist ausschließlich eine persönliche Gedächtnisstütze und ersetzt keine eigene Sorgfaltspflicht. Die Nutzung erfolgt auf eigenes Risiko; es wird keinerlei Gewährleistung oder Haftung übernommen (insbesondere nicht für vergessene Geräte, offene Fenster/Türen, ausbleibende Resets oder sonstige Schäden).
- **Datenschutz:** LeavingCheck arbeitet zu 100 % offline und überträgt keinerlei Daten an Server oder Dritte. Details zu den lokal genutzten Berechtigungen stehen in der [PRIVACY.md](PRIVACY.md).
- **Lizenz:** Veröffentlicht unter der [MIT-Lizenz](LICENSE).
