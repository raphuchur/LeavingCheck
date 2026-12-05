# Changelog – LeavingCheck

Alle relevanten Änderungen an **LeavingCheck** werden in dieser Datei nach Version dokumentiert.
Beim Erstellen eines Releases liest die GitHub-Actions-Pipeline (`.github/workflows/build-apk.yml`) automatisch den passenden Abschnitt `## [X.Y.Z]` aus dieser Datei aus, legt ihn als Release-Notes auf GitHub ab und stellt ihn direkt für die In-App-Update-Benachrichtigung bereit.

<!--
Vorlage für neue Versionen (direkt unter dieser Kommentar-Box einfügen):

## [X.Y.Z] – JJJJ-MM-TT

### Neu
- Kurze Beschreibung neuer Funktionen

### Verbessert
- Kurze Beschreibung von Verbesserungen

### Behoben
- Kurze Beschreibung behobener Fehler
-->

## [1.3.0] – 2026-12-05

### Neu
- **Intelligente Zuordnung für neue NFC-Tags:** Beim Scannen eines unbekannten NFC-Tags prüft LeavingCheck automatisch anhand des aktuellen WLANs, in welchem Zuhause du dich befindest, und fragt nach, ob ein bestehender Prüfpunkt ohne Tag ausgestattet oder ein neuer Prüfpunkt angelegt werden soll.
- **Direktes Anlegen bei vollständiger Ausstattung:** Haben bereits alle Prüfpunkte im erkannten (oder gewählten) Zuhause einen NFC-Tag, wird ohne Umweg direkt ein neuer Prüfpunkt angelegt.
- **Explizite Zuhause-Auswahl ohne WLAN-Treffer:** Kann das aktuelle WLAN keinem gespeicherten Zuhause zugeordnet werden (z. B. unterwegs oder im Mobilfunknetz), fragt die App bei mehreren Zuhause zuerst nach dem gewünschten Zuhause.
- **Sofortige UID-Verknüpfung & direktes Beschreiben:** Nach der Auswahl wird die Hardware-UID sofort mit dem Prüfpunkt verknüpft – der bestehende Abhak-Status bleibt dabei unverändert. Im selben Schritt bietet die App direkt an, den Tag optional im v3-Format inkl. Heim-WLAN zu beschreiben.

## [1.2.4] – 2026-12-05

### Neu
- **In-App-Changelog bei Updates:** Die Update-Benachrichtigung auf dem Startbildschirm und die Update-Karte in den Einstellungen zeigen ab sofort alle Änderungen neuer Versionen strukturiert und aufklappbar an.
- **Changelog-Archiv & automatische Release-Notes:** Vollständige Versionshistorie in `CHANGELOG.md` (inkl. nachgepflegter früherer Versionen), die von GitHub Actions automatisch in jedes Release übernommen wird.

### Behoben
- **Automatische Versionierung pro Build wiederhergestellt:** Die GitHub-Actions-Pipeline erhöht die Patch-Version ab `1.2.4` bei jedem neuen Build wieder automatisch anhand des letzten GitHub-Release-Tags (`1.2.4` → `1.2.5` → `1.2.6` …) inklusive streng steigendem Android-`versionCode`, sodass der In-App-Auto-Updater neue Releases wieder zuverlässig erkennt.

## [1.2.1] – 2026-12-04

### Neu
- **Berechtigungs-Assistent beim Erststart:** Direkt nach dem Begrüßungs-Tutorial erscheint eine Übersichtskarte, die alle drei optionalen Android-Freigaben (Standort für Heim-WLAN, Hintergrund-Standort und App-Updates) vorab verständlich erklärt und ihren Status live anzeigt.
- **Einmalige Erinnerung beim nächsten Start:** Wurden einzelne Berechtigungen beim ersten Start übersprungen, erinnert LeavingCheck beim nächsten App-Start einmalig gezielt an die noch fehlenden Freigaben – danach nicht erneut.
- **Berechtigungen jederzeit in den Einstellungen:** Neuer Menüpunkt „Berechtigungen prüfen“ unter *Einstellungen → Updates & Hilfe* zum nachträglichen Einsehen und Freigeben.

### Behoben
- Doppelte Funktions- und Deklarationsreste im Einstellungs-Sheet behoben, damit Release-Builds wieder sauber kompilieren.

## [1.2.0] – 2026-12-03

### Neu
- **Erweiterter NFC-Tag-Inspektor:** Jeder verknüpfte Prüfpunkt im NFC-Tab lässt sich per Tipp auf die Zeile ausklappen und zeigt detaillierte Chip- und Tag-Daten: Chip-Typ & Hersteller, UID/Seriennummer, Speicherbalken mit Byte-Auslastung, Schreibstatus, erkannte Technologien (ATQA, SAK, Max-Transceive), LeavingCheck-Payload, alle NDEF-Records sowie umschaltbare Hex- und UTF-8-Rohdaten.
- **Live-Scan-Inspektor für beliebige Tags:** Im NFC-Tab lassen sich beliebige NFC-Tags direkt auslesen und technisch analysieren, ohne dabei einen Prüfpunkt abzuhaken oder zu verändern.
- **Vollständiges Backup & Gerätewechsel (JSON):** Export aller Zuhause, Prüfpunkte, Heim-WLANs, NFC-Verknüpfungen und Einstellungen als JSON-Datei (Speichern oder direkt Teilen) sowie Import per **Ersetzen** oder **Zusammenführen** mit vorheriger Zusammenfassung.

### Verbessert
- Klarere Trennung im NFC-Tab: Tippen auf die Zeile klappt die gespeicherten Tag-Details auf, der separate Aktionsbutton startet gezielt das Beschreiben bzw. Aktualisieren.

## [1.1.0] – 2026-11-28

### Neu
- **NFC-Offline-Format v3 mit Heim-WLAN & Geräte-Sharing:** Beschriebene NFC-Tags speichern nun eine eindeutige Zuhause-ID (`shareKey`), Namen, Prüfpunkt, optional das Heim-WLAN (bei ausreichendem Tag-Speicher) und einen Android Application Record (AAR) zum direkten Öffnen der App – vollständig offline und ohne Account für mehrere Smartphones nutzbar.
- **Automatisches Erkennen & Anlegen fremder Zuhause:** Wird ein fremder LeavingCheck-Tag gescannt, legt die App das zugehörige Zuhause (inkl. Heim-WLAN) und den Prüfpunkt automatisch an und hakt ihn direkt ab.
- **Aktualisierungshinweis für geänderte Tags:** Nach dem Umbenennen eines Zuhauses/Prüfpunkts oder dem Speichern eines neuen Heim-WLANs bietet die App beim nächsten Scan automatisch an, den NFC-Tag zu aktualisieren.
- **Mehrsprachigkeit (Deutsch & Englisch):** Zentralisierte Sprachdateien (`locales/de.json`, `locales/en.json`) mit umschaltbarer App-Sprache (Systemstandard, Deutsch, Englisch).

### Verbessert
- Kapazitätsprüfung beim Schreiben von NFC-Tags (NTAG213/215/216): Passt die Heim-WLAN-SSID nicht zusätzlich auf kleinere Tags, wird der Kern-Datensatz sicher geschrieben und ein klarer Hinweis angezeigt.

## [1.0.0] – 2026-11-20

### Neu
- **Checkliste mit Material-3-Oberfläche:** Übersichtliche Prüfpunkte mit Status-Karte (Grün bei „Alles geprüft“, Amber bei offenen Punkten) und Zeitstempel der letzten Prüfung.
- **Mehr-Zuhause-Verwaltung:** Beliebig viele Wohnungen oder Orte verwalten und oben in der Leiste oder automatisch über Heim-WLAN und NFC wechseln.
- **Automatischer Heim-WLAN- & Uhrzeit-Reset:** Haken werden erst beim Nachhausekommen nach einer einstellbaren Karenzzeit (Standard 10 Minuten) oder optional täglich zu einer festen Uhrzeit zurückgesetzt – inklusive WorkManager-Hintergrundprüfung.
- **NFC-Sticker-Steuerung:** NFC-Tags direkt in der App verknüpfen/beschreiben und durch einfaches Anhalten des entsperrten Smartphones sofort abhaken.
- **Homescreen-Widget (2×1 bis 4×2):** Adaptives Android-Widget zeigt Status, letzte Prüfzeit und offene Prüfpunkte direkt auf dem Startbildschirm.
- **Begrüßungs-Tutorial:** Interaktive 5-Schritte-Einführung beim ersten Start (jederzeit in den Einstellungen wiederholbar).
- **Integrierter GitHub-Release-Updater:** Automatische und manuelle Prüfung auf neue Versionen, direkter APK-Download im App-Cache, sicherer FileProvider-Installer und automatische Cache-Bereinigung nach Installation.
- **Darstellungsmodus:** Unterstützung für System-Design, Hell- und Dunkelmodus.
