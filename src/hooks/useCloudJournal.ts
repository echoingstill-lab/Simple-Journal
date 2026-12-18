import { useCallback, useEffect, useRef, useState } from 'react';
import { openDB } from 'idb';
import { cloud } from '../cloud';
import { INITIAL_MED_LABELS, SEED_ENTRIES } from '../data/seedEntries';
import type { AuroraStoreData, DefaultMedLabels } from '../types/journal';
import { reconcile, type Snapshot, type Draft } from '../sync';
import { loadGuestStore, useJournalActions, type SyncStatus, type SaveState } from './useJournalStore';

const empty: AuroraStoreData = { entries: {}, defaultMedLabels: INITIAL_MED_LABELS };
const initial: Snapshot = { revision: 0, content: empty };
const noop = () => {};
const cache = () => openDB('aurora-private-v1', 1, {
  upgrade(db) { db.createObjectStore('drafts'); },
});
const noLoad = async () => {};

// Keep untouched examples out of the cloud without discarding edited sample dates.
function guestEntries() {
  return Object.fromEntries(Object.entries(loadGuestStore().entries).filter(([date, entry]) =>
    !SEED_ENTRIES[date] || JSON.stringify(entry) !== JSON.stringify(SEED_ENTRIES[date])
  ));
}

export function useCloudJournal(uid: string) {
  const key = import.meta.env.VITE_SUPABASE_URL + '/' + uid;
  const [store, render] = useState(empty);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SyncStatus>('syncing');
  const [save, setSave] = useState<SaveState>('idle');
  const [warning, warn] = useState('');
  const [conflict, setConflict] = useState<Snapshot | null>(null);
  const current = useRef(empty);
  const base = useRef(initial);
  const alive = useRef(false);
  const busy = useRef(false);
  const pending = useRef(false);
  const localWrite = useRef(Promise.resolve());
  const timer = useRef(0);
  const saved = useRef(0);
  const run = useRef(noop);

  const persist = useCallback(() => {
    const draft: Draft = { base: base.current, local: current.current };
    localWrite.current = localWrite.current.then(async () => {
      const db = await cache();
      try { await db.put('drafts', draft, key); } finally { db.close(); }
    }).catch(() => {
      if (alive.current) warn('Device storage unavailable. Keep this page open and export a backup.');
    });
  }, [key]);

  const change = useCallback((next: AuroraStoreData | ((s: AuroraStoreData) => AuroraStoreData)) => {
    current.current = typeof next === 'function' ? next(current.current) : next;
    render(current.current);
    persist();
    pending.current = true;
    clearTimeout(saved.current);
    setSave('saving');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => run.current(), 850);
  }, [persist]);

  const sync = useCallback(async () => {
    if (!alive.current || busy.current || !navigator.onLine) {
      if (!navigator.onLine) setStatus('offline');
      return;
    }
    busy.current = true;
    const table = () => cloud!.from('journals');
    try {
      const head = await table().select('revision').eq('owner', uid).maybeSingle().throwOnError();
      if (!alive.current) return;
      let remote = base.current;
      if (!head.data && remote.revision) throw Error('Missing cloud journal');
      if (head.data && head.data.revision !== remote.revision) {
        const row = await table().select('revision,content').eq('owner', uid).single().throwOnError();
        remote = row.data as Snapshot;
      }
      if (!alive.current) return;
      const draft = { base: base.current, local: current.current };
      const result = reconcile(draft, remote);
      if (result.conflicts.length) {
        setConflict(remote);
        setStatus('error');
        setSave('error');
        return;
      }
      setConflict(null);
      if (result.changed) {
        setStatus('syncing');
        const next = { revision: remote.revision + 1, content: result.content, updated_at: new Date().toISOString() };
        const write = remote.revision
          ? table().update(next).eq('owner', uid).eq('revision', remote.revision)
          : table().insert({ owner: uid, ...next });
        const response = await write.select('revision').maybeSingle();
        if (!alive.current) return;
        if (response.error?.code === '23505' || (!response.error && !response.data)) {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => run.current(), 500);
          return;
        }
        if (response.error) throw response.error;
        remote = next;
      }
      if (draft.local !== current.current) {
        // Edits made while a write was in flight must remain pending.
        const newer = reconcile({ base: { ...remote, content: draft.local }, local: current.current }, remote);
        if (newer.conflicts.length) {
          base.current = { ...remote, revision: 0, content: draft.local };
          persist();
          setConflict(remote);
          setStatus('error');
          return;
        }
        base.current = remote;
        current.current = newer.content;
        render(newer.content);
        persist();
        timer.current = window.setTimeout(() => run.current(), 300);
        return;
      }
      if (remote !== base.current || pending.current || current.current !== remote.content) {
        base.current = remote;
        current.current = remote.content;
        render(remote.content);
        persist();
      }
      if (pending.current) {
        setSave('saved');
        saved.current = window.setTimeout(() => setSave('idle'), 1800);
      }
      pending.current = false;
      setStatus('synced');
    } catch {
      if (alive.current) {
        setStatus(navigator.onLine ? 'error' : 'offline');
        if (pending.current) setSave('error');
      }
    } finally { busy.current = false; }
  }, [persist, uid]);

  useEffect(() => {
    let closed = false;
    run.current = () => { void sync(); };
    const refresh = () => { if (alive.current && !document.hidden) run.current(); };
    const offline = () => setStatus('offline');
    void (async () => {
      try {
        const db = await cache();
        const data: Draft | undefined = await db.get('drafts', key);
        db.close();
        if (closed) return;
        if (data) {
          base.current = data.base;
          current.current = data.local;
          render(data.local);
          pending.current = reconcile(data, data.base).changed;
        }
      } catch {
        if (!closed) warn('Cannot load offline storage. Export a backup before closing.');
      }
      if (closed) return;
      alive.current = true;
      setReady(true);
      refresh();
    })();
    const interval = window.setInterval(refresh, 15000);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      closed = true;
      alive.current = false;
      clearInterval(interval);
      clearTimeout(timer.current);
      clearTimeout(saved.current);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [key, sync]);

  const actions = useJournalActions(store, current, change, noop, noop);
  return {
    ...actions, store, ready, warning, conflict,
    resolveConflict(prefer: 'local' | 'remote') {
      if (!conflict) return;
      const result = reconcile({ base: base.current, local: current.current }, conflict, prefer);
      base.current = conflict;
      setConflict(null);
      change(result.content);
    },
    syncStatus: status, saveState: save, saveTarget: 'cloud' as const,
    loadDateIfNeeded: noLoad,
    getBackup: async () => current.current,
    getLocalGuestEntryCount: () => Object.keys(guestEntries()).length,
    syncLocalGuestToCloud: async () => {
      const guest = guestEntries();
      const entries = current.current.entries;
      const missing = Object.keys(guest).filter(k => !entries[k]);
      change({ ...current.current, entries: { ...guest, ...entries } });
      return missing.length;
    },
    importEntries: async (entries: AuroraStoreData['entries'], mode: 'merge' | 'replace', labels?: DefaultMedLabels) => {
      change({ defaultMedLabels: labels ?? current.current.defaultMedLabels,
        entries: mode === 'merge' ? { ...current.current.entries, ...entries } : entries });
    },
    clearAllEntries: async () => change(empty),
  };
}
