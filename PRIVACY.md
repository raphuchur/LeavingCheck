# Datenschutzhinweis (LeavingCheck)

**LeavingCheck** ist ein rein privates, nicht-kommerzielles Open-Source-Freizeitprojekt ohne kommerzielle Absicht, ohne Werbung, ohne Spendenfunktionen und ohne eigene Server.

## 1. Lokale Datenspeicherung (keine Nutzerdaten-Übertragung)
- Alle Checklisten, Zuhause-Profile, WLAN-Namen und NFC-Verknüpfungen bleiben **ausschließlich lokal auf deinem Gerät** (Android DataStore).
- Es gibt **keine Benutzerkonten, keine Cloud-Synchronisation, kein Tracking, keine Analyse-Tools und keine Werbung**.
- Durch das Deinstallieren der App oder das Löschen der App-Daten in den Android-Einstellungen werden alle gespeicherten Daten vollständig entfernt.

## 2. Optionale Update-Prüfung über GitHub Releases
- Standardmäßig prüft die App höchstens einmal täglich beim App-Start (sowie auf Wunsch manuell in den Einstellungen) per HTTPS über die öffentliche GitHub-Releases-API (`api.github.com/repos/raphuchur/LeavingCheck/releases/latest`), ob eine neuere Version vorliegt. Diese automatische Prüfung lässt sich jederzeit in den Einstellungen deaktivieren.
- Dabei werden keinerlei persönliche Daten oder Checklisten-Inhalte gesendet; technisch bedingt erhält GitHub lediglich die üblichen Verbindungsdaten (z. B. IP-Adresse und App-Version im User-Agent) gemäß dem [GitHub Privacy Statement](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).
- Heruntergeladene Update-APKs werden ausschließlich im App-privaten Cache abgelegt und nach der Installation, bei Abbruch oder nach spätestens 24 Stunden automatisch gelöscht.

## 3. Verwendete Geräteberechtigungen
- **NFC (`NFC`):** Ausschließlich zum lokalen Auslesen und Beschreiben eigener NFC-Sticker.
- **Standort (`ACCESS_FINE_LOCATION` / `ACCESS_BACKGROUND_LOCATION`) & WLAN-Status (`ACCESS_WIFI_STATE`, `ACCESS_NETWORK_STATE`):** Ab Android 10 verlangt das Betriebssystem diese Berechtigungen technisch, damit eine App den Namen (SSID) des aktuell verbundenen WLANs auslesen kann. LeavingCheck nutzt diese Information **ausschließlich lokal** zum Erkennen des hinterlegten Heim-WLANs für den automatischen Checklisten-Reset. GPS-Koordinaten oder Bewegungsprofile werden weder erfasst noch gespeichert oder weitergegeben.
- **Internet (`INTERNET`) & App-Installation (`REQUEST_INSTALL_PACKAGES`):** Ausschließlich für die optionale GitHub-Release-Prüfung und den direkten Download sowie Start des Android-Installers für neue LeavingCheck-Releases.

---

*English summary: LeavingCheck is a purely private, non-commercial hobby project. All checklists, home profiles, Wi-Fi SSIDs, and NFC links remain strictly on your device with zero tracking or accounts. An optional, toggleable GitHub Releases check (max once daily or manual) queries only the public GitHub Releases API to detect and download newer APKs; cached update APKs are automatically deleted after installation or within 24 hours.*
