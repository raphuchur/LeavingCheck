import {
  Cloud,
  Download,
  ExternalLink,
  Laptop,
  LayoutGrid,
  Nfc,
  Smartphone,
  Wifi,
} from 'lucide-react';

const GITHUB_URL = 'https://github.com/raphuchur/LeavingCheck';
const GITHUB_RELEASES_URL = 'https://github.com/raphuchur/LeavingCheck/releases';

interface ApkBuildGuideProps {
  onDownloadZip: () => void;
  isExporting: boolean;
}

export function ApkBuildGuide({ onDownloadZip, isExporting }: ApkBuildGuideProps) {
  return (
    <div className="space-y-8">
      {/* Intro Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Automatisch versionierte APK: leavingCheck_&lt;Version&gt;.apk
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Jeder Build erzeugt automatisch eine eindeutig benannte APK (z. B.{' '}
            <code className="font-mono text-xs text-slate-900 dark:text-slate-100">
              leavingCheck_1.0.1.apk
            </code>{' '}
            oder bei Git-Tag <code className="font-mono text-xs">v1.2.0</code> direkt{' '}
            <code className="font-mono text-xs">leavingCheck_1.2.0.apk</code>) – inklusive
            anpassbarem Android-Homescreen-Widget (2×1 bis 4×2) und 10-Minuten-WLAN-Karenzzeit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={GITHUB_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <span>GitHub Releases öffnen</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={onDownloadZip}
            disabled={isExporting}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Download className="h-4 w-4" />
            <span>{isExporting ? 'Erstelle ZIP…' : 'LeavingCheck-Android-Project.zip laden'}</span>
          </button>
        </div>
      </div>

      {/* Two Build Paths Side by Side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <Cloud className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              01. Direkt aus AI Studio auf GitHub pushen (Hybrid-Repo)
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Alle echten Android-Dateien (<code className="font-mono text-xs">app/</code>,{' '}
            <code className="font-mono text-xs">gradle/</code>,{' '}
            <code className="font-mono text-xs">README.md</code> und{' '}
            <code className="font-mono text-xs">.github/workflows/build-apk.yml</code>) liegen direkt
            im Projekt-Root von{' '}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-blue-700 underline underline-offset-2 dark:text-blue-400"
            >
              raphuchur/LeavingCheck
            </a>
            .
          </p>

          <ol className="mt-5 space-y-3.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums dark:text-blue-400">
                1.
              </span>
              <span>
                Pushe dieses Projekt direkt über <strong>GitHub Sync / Push</strong> aus AI Studio
                (alternativ kannst du weiterhin das reine Android-ZIP oben herunterladen).
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums dark:text-blue-400">
                2.
              </span>
              <span>
                Der Workflow baut automatisch{' '}
                <code className="font-mono text-xs">leavingCheck_1.0.&lt;Run&gt;.apk</code> (oder
                Git-Tag <code className="font-mono text-xs">v*</code>) und erstellt im privaten Repo
                automatisch ein neues <strong>GitHub Release</strong> inkl. Release-Notes.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums dark:text-blue-400">
                3.
              </span>
              <span>
                Unter{' '}
                <a
                  href={GITHUB_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-blue-700 underline underline-offset-2 dark:text-blue-400"
                >
                  Releases
                </a>{' '}
                lädst du die fertige{' '}
                <code className="font-mono text-xs">leavingCheck_1.0.x.apk</code> direkt ohne
                ZIP-Entpacken auf dein Android-Smartphone (bleibt im privaten Repo privat).
              </span>
            </li>
          </ol>

          <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Hinweis zu GitHub-Berechtigungen:</strong> Falls GitHub beim ersten Direkt-Push
            die Workflow-Datei ablehnt (fehlendes <code className="font-mono">workflow</code>-Recht
            der AI-Studio-Verknüpfung), lege{' '}
            <code className="font-mono">.github/workflows/build-apk.yml</code> einmalig direkt im
            GitHub-Browser an – danach löst jeder künftige AI-Studio-Push automatisch Build &amp;
            Release aus.
          </p>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <Laptop className="h-5 w-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              02. APK lokal in Android Studio kompilieren
            </h2>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Für direktes USB-Debugging und automatische lokale Versionierung aus deiner Git-Historie.
          </p>

          <ol className="mt-5 space-y-3.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                1.
              </span>
              <span>
                Öffne den entpackten Ordner{' '}
                <code className="font-mono text-xs">LeavingCheck-Android</code> in Android Studio
                (Ladybug oder neuer) und warte den Gradle Sync ab.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                2.
              </span>
              <span>
                <code className="font-mono text-xs">app/build.gradle.kts</code> ermittelt
                automatisch die Commit-Anzahl via{' '}
                <code className="font-mono text-xs">git rev-list --count HEAD</code> (Fallback:
                1.0.1) und benennt die Ausgabe automatisch um.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                3.
              </span>
              <span>
                Wähle <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong> – die fertige
                Datei liegt unter{' '}
                <code className="font-mono text-xs">
                  app/build/outputs/apk/debug/leavingCheck_&lt;Version&gt;.apk
                </code>
                .
              </span>
            </li>
          </ol>
        </article>
      </div>

      {/* Section 3: On-Device Test Guide */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <Smartphone className="h-5 w-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            Test-Checkliste auf dem echten Android-Gerät
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <LayoutGrid className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
              <span>Homescreen-Widget (2×1 bis 4×2)</span>
            </div>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                • Lang auf den Android-Startbildschirm tippen → <strong>Widgets → LeavingCheck</strong>{' '}
                hinzufügen.
              </li>
              <li>
                • In 2×1 zeigt es Status &amp; letzten Prüfzeitpunkt (
                <code className="font-mono text-xs">Heute, 08:15 Uhr</code>), in 4×2 zusätzlich die
                ersten offenen Punkte. Ein Klick öffnet direkt die App.
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Wifi className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>Heim-WLAN &amp; 10-Min-Karenzzeit</span>
            </div>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                • Im Zahnrad-Menü Heim-WLAN übernehmen und Karenzzeit (Standard 10 Min.) wählen.
              </li>
              <li>
                • Kurzes Verlassen (&lt; 10 Min., z. B. Müll rausbringen) setzt bei Rückkehr nichts
                zurück; längere Abwesenheit setzt erst nach Rückkehr ins Heim-WLAN alle Haken zurück.
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Nfc className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
              <span>NFC, Uhrzeit-Reset &amp; Dark Mode</span>
            </div>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li>
                • Neuen NFC-Sticker dranhalten → sofort abgehakt + Namensdialog; bekannter Sticker
                bestätigt direkt mit Vibration und aktualisiert das Widget sofort.
              </li>
              <li>
                • Täglicher Uhrzeit-Reset, Dark Mode und GitHub-Link liegen im Zahnrad-Menü.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
