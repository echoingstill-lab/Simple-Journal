import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Upload, X } from 'lucide-react';
import {
  AuroraStoreData,
  DailyJournalEntry,
  DefaultMedLabels,
} from '../types/journal';
import {
  buildBackupJson,
  parseAndValidateBackup,
  triggerJsonDownload,
} from '../utils/backupUtils';
import { toDateKey } from '../utils/dateUtils';

interface DataBackupModalProps {
  open: boolean;
  store: AuroraStoreData;
  onClose: () => void;
  onImportEntries: (
    entries: Record<string, DailyJournalEntry>,
    mode: 'merge' | 'replace',
    defaultMedLabels?: DefaultMedLabels
  ) => void;
}

interface PendingImport {
  filename: string;
  count: number;
  entries: Record<string, DailyJournalEntry>;
  defaultMedLabels?: DefaultMedLabels;
}

export const DataBackupModal: React.FC<DataBackupModalProps> = ({
  open,
  store,
  onClose,
  onImportEntries,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPendingImport(null);
      setStatusMsg(null);
      setErrorMsg(null);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const entryCount = Object.keys(store.entries).length;

  const handleExport = () => {
    setErrorMsg(null);
    const json = buildBackupJson(store);
    const stamp = toDateKey(new Date());
    triggerJsonDownload(`aurora-journal-backup-${stamp}.json`, json);
    setStatusMsg(`Exported ${entryCount} ${entryCount === 1 ? 'day' : 'days'} to JSON.`);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMsg(null);
    setErrorMsg(null);

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      if (!parsed.ok) {
        setPendingImport(null);
        setErrorMsg(parsed.error);
        return;
      }
      setPendingImport({
        filename: file.name,
        count: parsed.count,
        entries: parsed.entries,
        defaultMedLabels: parsed.defaultMedLabels,
      });
    } catch {
      setErrorMsg('Could not read the selected file.');
    }
  };

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    onImportEntries(
      pendingImport.entries,
      mode,
      pendingImport.defaultMedLabels
    );
    setStatusMsg(
      mode === 'merge'
        ? `Merged ${pendingImport.count} ${pendingImport.count === 1 ? 'day' : 'days'} into your journal.`
        : `Replaced journal data with ${pendingImport.count} ${pendingImport.count === 1 ? 'day' : 'days'}.`
    );
    setPendingImport(null);
    setErrorMsg(null);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-gutter-md bg-light-on-surface/35 dark:bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
          <div>
            <h2
              id="backup-modal-title"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              Data &amp; Backup
            </h2>
            <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Auto-saved locally in this browser · {entryCount}{' '}
              {entryCount === 1 ? 'day' : 'days'} stored
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        {/* Export Section */}
        <section className="flex flex-col gap-gutter-xs rounded-md bg-light-surface-container/60 dark:bg-dark-surface-container-high/70 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Export Backup
          </span>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            Download all meals, medications, journal notes, gratitude entries, and handwriting strokes as a portable JSON file.
          </p>
          <button
            type="button"
            onClick={handleExport}
            className="mt-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-label text-label-lg">Export JSON Backup</span>
          </button>
        </section>

        {/* Import Section */}
        <section className="flex flex-col gap-gutter-xs rounded-md bg-light-surface-container/60 dark:bg-dark-surface-container-high/70 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Import Backup
          </span>
          <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
            Restore from a previously exported Aurora JSON file or transfer entries from another device.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelected}
            className="hidden"
          />

          {!pendingImport ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-lg">Choose JSON File</span>
            </button>
          ) : (
            <div className="mt-1 flex flex-col gap-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm">
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface break-words">
                Ready to import <strong className="font-semibold">{pendingImport.count}</strong>{' '}
                {pendingImport.count === 1 ? 'day' : 'days'} from{' '}
                <span className="font-mono text-xs">{pendingImport.filename}</span>:
              </p>
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => applyImport('merge')}
                  className="flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap hover:opacity-90"
                >
                  Merge
                </button>
                <button
                  type="button"
                  onClick={() => applyImport('replace')}
                  className="flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm whitespace-nowrap hover:opacity-90"
                >
                  Replace All
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        {errorMsg && (
          <p className="font-body text-body-md text-light-error dark:text-dark-error bg-light-error-container/60 dark:bg-dark-error-container/40 px-gutter-sm py-gutter-xs rounded-sm">
            {errorMsg}
          </p>
        )}

        {statusMsg && (
          <p className="flex items-center gap-gutter-xs font-body text-body-md text-light-on-secondary-container dark:text-dark-on-secondary-container bg-light-secondary-container/70 dark:bg-dark-secondary-container/70 px-gutter-sm py-gutter-xs rounded-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{statusMsg}</span>
          </p>
        )}
      </div>
    </div>
  );
};
