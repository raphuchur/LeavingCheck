import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import {
  ANDROID_FILE_CATEGORIES,
  ANDROID_PROJECT_FILES,
} from '../data/androidProjectFiles';
import { AndroidFileCategory } from '../types/leavingCheck';

interface AndroidCodeExplorerProps {
  onDownloadZip: () => void;
  isExporting: boolean;
}

export function AndroidCodeExplorer({
  onDownloadZip,
  isExporting,
}: AndroidCodeExplorerProps) {
  const [selectedCategory, setSelectedCategory] = useState<AndroidFileCategory | 'Alle'>('Alle');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(ANDROID_PROJECT_FILES[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return ANDROID_PROJECT_FILES.filter((file) => {
      const matchesCategory =
        selectedCategory === 'Alle' || file.category === selectedCategory;
      const matchesQuery =
        !query ||
        file.path.toLowerCase().includes(query) ||
        file.summary.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [searchQuery, selectedCategory]);

  const activeFile =
    filteredFiles.find((file) => file.path === selectedPath) ??
    filteredFiles[0] ??
    ANDROID_PROJECT_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Vollständiges Android-Studio-Projekt (Kotlin &amp; Jetpack Compose)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {ANDROID_PROJECT_FILES.length} produktionsreife Dateien ohne Platzhalter · Package{' '}
            <code className="font-mono text-xs text-slate-800 dark:text-slate-200">
              com.leavingcheck.app
            </code>{' '}
            · SDK 35 · Material 3
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isExporting}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Download className="h-4 w-4" />
          <span>{isExporting ? 'Erstelle ZIP…' : 'Gesamtes Projekt als .zip laden'}</span>
        </button>
      </div>

      {/* Category Filter Segmented Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          {(['Alle', ...ANDROID_FILE_CATEGORIES] as const).map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Datei oder Modul suchen…"
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Master-Detail Split Layout */}
      <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
        {/* Left File List */}
        <aside className="max-h-[640px] overflow-y-auto border-b border-slate-200 lg:col-span-4 lg:border-b-0 lg:border-r dark:border-slate-800">
          {filteredFiles.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Keine passende Datei gefunden.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredFiles.map((file) => {
                const isSelected = file.path === activeFile.path;
                const fileName = file.path.split('/').pop() ?? file.path;
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-blue-50/75 text-blue-950 dark:bg-blue-950/40 dark:text-blue-100'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <FileCode2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isSelected
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-mono text-xs font-medium">{fileName}</div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {file.path}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Right Code Viewer */}
        <div className="flex flex-col lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="min-w-0">
              <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {activeFile.path}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activeFile.summary}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Kopiert</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Kopieren</span>
                </>
              )}
            </button>
          </div>

          <pre className="max-h-[580px] flex-1 overflow-auto bg-slate-950 p-5 font-mono text-xs leading-6 text-slate-100">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
