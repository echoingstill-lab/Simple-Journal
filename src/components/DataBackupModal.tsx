import { AccountForm, AccountSettings } from './AccountForm';
import React, { useEffect, useRef, useState } from 'react';
import { cloud, type Account as User } from '../cloud';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SyncStatus } from '../hooks/useJournalStore';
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
  getBackup: () => Promise<AuroraStoreData>;
  user: User | null;
  authBusy: boolean;
  authError: string | null;
  syncStatus: SyncStatus;
  localGuestEntryCount: number;
  onClose: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncLocalToCloud: () => Promise<number>;
  onImportEntries: (
    entries: Record<string, DailyJournalEntry>,
    mode: 'merge' | 'replace',
    defaultMedLabels?: DefaultMedLabels
  ) => void | Promise<void>;
  onClearAllEntries: () => void | Promise<void>;
  onClearSeedEntries: () => void | Promise<void>;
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
  getBackup,
  user,
  authBusy,
  authError,
  syncStatus,
  localGuestEntryCount,
  onClose,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onImportEntries,
  onClearAllEntries,
  onClearSeedEntries,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPendingImport(null);
      setConfirmReset(false);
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

  const handleExport = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const backup = await getBackup();
      const count = Object.keys(backup.entries).length;
      const stamp = toDateKey(new Date());
      triggerJsonDownload(`aurora-journal-backup-${stamp}.json`, buildBackupJson(backup));
      setStatusMsg(`Exported ${count} ${count === 1 ? 'day' : 'days'} to JSON.`);
    } catch {
      setErrorMsg('Could not export a complete backup. Check your connection and try again.');
    }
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

  const applyImport = async (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    await onImportEntries(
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

  const handlePushLocal = async () => {
    setSyncingLocal(true);
    setErrorMsg(null);
    try {
      const uploaded = await onSyncLocalToCloud();
      setStatusMsg(
        uploaded > 0
          ? `Merged ${uploaded} local ${uploaded === 1 ? 'day' : 'days'}. Check sync status before switching devices.`
          : 'No new dates to merge. Existing dates were kept.'
      );
    } finally {
      setSyncingLocal(false);
    }
  };

  const tactileMotion =
    'transition-[transform,background-color,color,border-color,opacity,box-shadow] duration-state-change ease-state-change active:scale-[0.97] disabled:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/60 dark:focus-visible:ring-dark-primary/60';

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-40 flex items-center justify-center p-gutter-md bg-light-on-surface/35 dark:bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-md max-h-[85vh] overflow-y-auto rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
          <div>
            <h2
              id="backup-modal-title"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              Cloud Sync &amp; Backup
            </h2>
            <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {user ? 'Signed in' : 'Saved locally in this browser'} ·{' '}
              {entryCount} {entryCount === 1 ? 'day' : 'days'} stored
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backup dialog"
            className={`w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high ${tactileMotion}`}
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>

        {/* Cloud Sync Section */}
        <section className="flex flex-col gap-gutter-xs rounded-md bg-light-surface-container/60 dark:bg-dark-surface-container-high/70 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Cloud Account Sync
            </span>
            {user && (
              <span className="inline-flex items-center gap-1 font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                {syncStatus === 'syncing' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Syncing</span>
                  </>
                ) : syncStatus === 'error' ? <span>Not synced</span> : syncStatus === 'offline' ? (
                  <>
                    <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Offline</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Live</span>
                  </>
                )}
              </span>
            )}
          </div>

          {!user && cloud ? <AccountForm /> : !user ? (
            <>
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                Sign in with Google to automatically sync your journal, medications, and handwriting across iPad, phone, and desktop.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignIn}
                className={`mt-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 ${tactileMotion} whitespace-nowrap disabled:opacity-60`}
              >
                <LogIn className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-label text-label-lg">
                  {authBusy ? 'Signing in...' : 'Sign in with Google'}
                </span>
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm py-gutter-xs border border-light-outline-variant dark:border-dark-outline-variant">
                <div className="min-w-0">
                  <p className="font-title text-sm font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {user.displayName || 'Aurora Member'}
                  </p>
                  <p className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignOut}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm ${tactileMotion} whitespace-nowrap shrink-0`}
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>

              {cloud && <AccountSettings uid={user.uid} />}
              {localGuestEntryCount > 0 && (
                <button
                  type="button"
                  disabled={syncingLocal}
                  onClick={() => void handlePushLocal()}
                  className={`inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm hover:opacity-90 ${tactileMotion} whitespace-nowrap disabled:opacity-60`}
                >
                  <Cloud className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {syncingLocal
                      ? 'Uploading...'
                      : `Merge ${localGuestEntryCount} Local Browser Entries`}
                  </span>
                </button>
              )}
            </div>
          )}

          {authError && (
            <p className="font-body text-xs text-light-error dark:text-dark-error">
              {authError}
            </p>
          )}
        </section>

        {/* Export Section */}
        <section className="flex flex-col gap-gutter-xs rounded-md bg-light-surface-container/60 dark:bg-dark-surface-container-high/70 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
          <span className="font-label text-label-sm uppercase">Test content</span>
          <p className="text-xs text-light-on-surface-variant">Remove only the built-in sample entries. Your own records stay here.</p>
          <button type="button" onClick={() => { if (confirm('Remove built-in test content?')) void onClearSeedEntries(); }} className="inline-flex items-center justify-center gap-2 rounded-full border border-light-error/40 px-3 py-2 text-light-error hover:bg-light-error-container">
            <Trash2 className="w-4 h-4" /> Clean test content
          </button>
        </section>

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
            className={`mt-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:opacity-90 ${tactileMotion} whitespace-nowrap`}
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
              className={`mt-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high ${tactileMotion} whitespace-nowrap`}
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
                  onClick={() => void applyImport('merge')}
                  className={`flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap hover:opacity-90 ${tactileMotion}`}
                >
                  Merge
                </button>
                <button
                  type="button"
                  onClick={() => void applyImport('replace')}
                  className={`flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm whitespace-nowrap hover:opacity-90 ${tactileMotion}`}
                >
                  Replace All
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className={`inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm ${tactileMotion} whitespace-nowrap`}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Reset / Clear All Section */}
        <section className="flex flex-col gap-gutter-xs rounded-md bg-light-surface-container/60 dark:bg-dark-surface-container-high/70 border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
          <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Start Fresh
          </span>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Clear all {user ? 'cloud & cached' : 'demo or saved'} entries to start with a blank journal.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              disabled={entryCount === 0}
              onClick={() => {
                setConfirmReset(true);
                setStatusMsg(null);
                setErrorMsg(null);
              }}
              className={`mt-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full border ${tactileMotion} whitespace-nowrap ${
                entryCount === 0
                  ? 'border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-light-outline/50 dark:text-dark-outline/50 cursor-not-allowed'
                  : 'border-light-error/40 dark:border-dark-error/40 text-light-error dark:text-dark-error hover:bg-light-error-container/60 dark:hover:bg-dark-error-container/40'
              }`}
            >
              <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-lg">Clear All Entries</span>
            </button>
          ) : (
            <div className="mt-1 flex items-center gap-gutter-xs">
              <button
                type="button"
                onClick={async () => {
                  await onClearAllEntries();
                  setConfirmReset(false);
                  setErrorMsg(null);
                  setStatusMsg('All journal entries have been cleared.');
                }}
                className={`flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-sm whitespace-nowrap hover:opacity-90 ${tactileMotion}`}
              >
                Confirm Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className={`inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm ${tactileMotion} whitespace-nowrap`}
              >
                Cancel
              </button>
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
