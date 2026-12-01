# Datenschutzhinweis (LeavingCheck)

**LeavingCheck** ist ein rein privates, nicht-kommerzielles Open-Source-Freizeitprojekt ohne kommerzielle Absicht, ohne Werbung, ohne Spendenfunktionen und ohne eigene Server.

## 1. Keine Datenübertragung (100 % Offline)
- Die App verarbeitet und speichert **alle Daten ausschließlich lokal auf deinem Gerät** (Android DataStore).
- Es gibt **keine Benutzerkonten, keine Cloud-Synchronisation, kein Tracking, keine Analyse-Tools und keine Werbung**.
- Es werden zu keinem Zeitpunkt Daten an den Entwickler oder an Dritte übertragen.
- Durch das Deinstallieren der App oder das Löschen der App-Daten in den Android-Einstellungen werden alle gespeicherten Checklisten und Einstellungen vollständig entfernt.

## 2. Verwendete Geräteberechtigungen
- **NFC (`NFC`):** Ausschließlich zum lokalen Auslesen und Beschreiben eigener NFC-Sticker.
- **Standort (`ACCESS_FINE_LOCATION` / `ACCESS_BACKGROUND_LOCATION`) & WLAN-Status (`ACCESS_WIFI_STATE`, `ACCESS_NETWORK_STATE`):** Ab Android 10 verlangt das Betriebssystem diese Berechtigungen technisch, damit eine App den Namen (SSID) des aktuell verbundenen WLANs auslesen kann. LeavingCheck nutzt diese Information **ausschließlich lokal** zum Erkennen des hinterlegten Heim-WLANs für den automatischen Checklisten-Reset. GPS-Koordinaten oder Bewegungsprofile werden weder erfasst noch gespeichert oder weitergegeben.

## 3. Hinweis zu GitHub
Beim Besuch dieses Repositorys oder beim Herunterladen von Releases über GitHub verarbeitet GitHub selbst technische Zugriffsdaten gemäß der [GitHub Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).

---

*English summary: LeavingCheck is a purely private, non-commercial offline hobby project. All checklist data stays exclusively on your device; no data is collected, tracked, or sent to any server. Location permission is required by Android solely to read the local Wi-Fi SSID for the automatic return-home reset.*
