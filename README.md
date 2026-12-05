# LeavingCheck

Schlanke, lokal arbeitende Android-Checklisten-App für den Moment vor dem Verlassen der Wohnung – per Fingertipp oder **NFC-Sticker**.

> **Download (Android APK):**
>
> ### [Aktuelle APK unter GitHub Releases herunterladen](https://github.com/raphuchur/LeavingCheck/releases)
>
> Neuestes Release öffnen → `leavingCheck_<Version>.apk` laden → auf dem Android-Smartphone installieren.
> Vollständige Versionshistorie: **[CHANGELOG.md](CHANGELOG.md)**

---

## Was die App kann

- **Sofortiger Überblick:** Die Status-Karte oben zeigt sofort *Noch X offen* (Amber) oder *Alles geprüft* (Grün) inklusive letztem Prüfzeitpunkt.
- **NFC-Sticker (Direktstart & gemeinsam nutzbar):** Beschriebene NTAG-Sticker öffnen LeavingCheck auch bei geschlossener App, wechseln ins passende Zuhause und haken sofort ab – komplett offline und auf mehreren Handys nutzbar.
- **Mehrere Zuhause & Heim-WLANs:** Eigene Checklisten für z. B. *Mein Zuhause* und *Bei Freundin* mit automatischem Wechsel per WLAN oder NFC.
- **Automatischer Reset mit Karenzzeit:** Setzt beim Heimkommen ins jeweilige Heim-WLAN automatisch zurück (Standard: erst ab 10 Min. Abwesenheit) – optional zusätzlich täglich zu einer festen Uhrzeit.
- **Homescreen-Widget (2×1 bis 4×2):** Zeigt Status, letzte Prüfzeit und offene Punkte direkt auf dem Startbildschirm.
- **Integrierte GitHub-Updates:** Prüft auf Wunsch max. 1× täglich (oder manuell in den Einstellungen) auf neue GitHub-Releases, lädt die APK direkt in der App und löscht nicht mehr benötigte APK-Dateien automatisch aus dem Cache.
- **Mehrsprachig (Deutsch & Englisch):** Erkennt automatisch die Gerätesprache (Fallback: Englisch) und lässt sich jederzeit direkt in den Einstellungen umschalten.
- **Lokal & datensparsam:** Keine Cloud, keine Accounts, kein Tracking. System-, Hell- und Dunkelmodus integriert.

---

## Schnellstart

1. **Prüfpunkte pflegen:** Über **+** Punkte hinzufügen oder bestehende über **⋮** bearbeiten.
2. **NFC-Sticker beschreiben (optional):** Im Tab **NFC-Tags** einen Prüfpunkt antippen und einen NTAG213/215/216-Sticker kurz an die Rückseite des Smartphones halten.
3. **Heim-WLAN & Reset einstellen:** Über das **Zahnrad** oben rechts Zuhause-Profile, Heim-WLANs, Karenzzeit und Design konfigurieren.
4. **Widget platzieren:** Startbildschirm gedrückt halten → **Widgets** → **LeavingCheck**.

---

## Hinweise & Fehlerbehebung

- **Standort-Berechtigung fürs Heim-WLAN:** Android verlangt ab Version 10 die Standortfreigabe, damit Apps den Namen des verbundenen WLANs (SSID) auslesen dürfen. GPS-Koordinaten werden weder erhoben noch gespeichert.
- **NFC reagiert nicht:** NFC muss in den Android-Systemeinstellungen aktiv und der Bildschirm entsperrt sein.
- **Hintergrund-Reset verzögert sich:** Android prüft den WLAN-Status im Hintergrund frühestens alle 15 Minuten; bei strengen Akku-Einstellungen LeavingCheck unter *App-Info → Akku* auf **Uneingeschränkt** stellen.

---

## Sprachen & Übersetzen / Languages & Translations

Alle Sprachdateien liegen als einzelne JSON-Dateien im Ordner `locales/` (aktuell `en.json` und `de.json`). Für eine neue Sprache genügt es, `locales/en.json` zu kopieren (z. B. als `locales/fr.json`), den `_meta`-Block sowie die Texte unter `strings` zu übersetzen und einen Pull Request zu öffnen – die App erkennt neue Dateien beim nächsten Build automatisch.

---

## Selber bauen (optional)

Repository in **Android Studio (Ladybug oder neuer)** öffnen, Gradle Sync abwarten und über **Build → Build APK(s)** oder `gradle assembleDebug` bauen.

---

## Privatprojekt, KI-Hinweis, Haftung & Lizenz

- **Reines Privatprojekt:** LeavingCheck ist ein privates, nicht-kommerzielles Hobbyprojekt ohne Werbung, Spendenfunktionen oder Support-Anspruch.
- **Hinweis zur KI-Nutzung:** Diese App wurde mithilfe von KI über **Google AI Studio** erstellt.
- **Haftungsausschluss:** Die App ist lediglich eine persönliche Gedächtnisstütze. Die Nutzung erfolgt auf eigenes Risiko – ohne Gewährleistung oder Haftung (z. B. für vergessene Geräte, offene Fenster/Türen oder ausbleibende Resets).
- **Datenschutz & Lizenz:** Alle Daten bleiben ausschließlich lokal auf dem Gerät ([Datenschutzhinweis](PRIVACY.md)). Veröffentlicht unter der [MIT-Lizenz](LICENSE).
