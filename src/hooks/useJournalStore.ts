import { getTodayDateKey, supportsTodoSections } from '../utils/dateUtils';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Account as User } from '../cloud';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createEmptyEntry,
  INITIAL_MED_LABELS,
  SEED_ENTRIES,
} from '../data/seedEntries';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  AuroraStoreData,
  DailyJournalEntry,
  DefaultMedLabels,
  MealSlot,
  MealSlotKey,
  MealSource,
  Stroke,
  TodoSection,
} from '../types/journal';

// Read old nested lists without rewriting any day just because it was opened.
export function flatTodoSection(section: TodoSection): TodoSection {
  if (!section.items.some(item => item.subtasks?.length)) return section;
  const ids = new Set(section.items.map(item => item.id));
  const items = section.items.flatMap(({ subtasks = [], ...item }) => [
    item,
    ...subtasks.map(child => {
      let id = child.id;
      let suffix = 0;
      while (ids.has(id)) id = child.id.slice(0, 65) + '-' + ++suffix;
      ids.add(id);
      return { ...child, id };
    }),
  ]);
  return { ...section, items };
}

const todoSectionKey = (title: string) => title.replace(/\s+/g, '').toUpperCase();

type SectionHeader = Pick<TodoSection, 'id' | 'title'>;

export function dailySections(store: AuroraStoreData, date: string): TodoSection[] {
  const own = store.entries[date]?.todos ?? [];
  if (!supportsTodoSections(date) || date < getTodayDateKey()) return own;

  const prior = Object.keys(store.entries).filter(key =>
    key < date && store.entries[key].todos?.some(section => section.title.trim())
  ).sort().pop();
  const template = prior ? store.entries[prior].todos ?? [] : [];
  const result = [...own];
  const matches = (a: SectionHeader, b: SectionHeader) =>
    a.id === b.id || todoSectionKey(a.title) === todoSectionKey(b.title);
  const headers: SectionHeader[] = [];
  for (const { id, title } of template) {
    if (title.trim() && !headers.some(h => matches(h, { id, title }))) headers.push({ id, title });
  }
  // Repair partial default layouts while keeping user-defined layouts intact.
  const defaults = ['LIFE', 'WORK & STUDY', 'PERSONAL PROJECT'];
  if (headers.length < 3 && [...headers, ...own].some(h =>
    defaults.some(title => todoSectionKey(title) === todoSectionKey(h.title)))) {
    defaults.forEach((title, index) => {
      const header = { title, id: `todo-default-${index}` };
      if (!headers.some(h => matches(h, header))) headers.splice(index, 0, header);
    });
  }
  headers.forEach((header, index) => {
    if (!result.some(section => matches(section, header))) {
      result.splice(index, 0, { ...header, items: [] });
    }
  });
  return result;
}

function applyLayout(own: TodoSection[], headers: SectionHeader[], rename?: { id: string; before: string }) {
  if (rename) {
    const next = headers.find(h => h.id === rename.id);
    if (!next || !rename.before.trim()) return own;
    const match = own.find(s => s.id === rename.id) ??
      own.find(s => todoSectionKey(s.title) === todoSectionKey(rename.before));
    return own.map(s => s === match && s.title !== next.title ? { ...s, title: next.title } : s);
  }
  const rank = (s: TodoSection) => headers.findIndex(h =>
    h.id === s.id || (h.title.trim() && todoSectionKey(h.title) === todoSectionKey(s.title)));
  const sorted = own.filter(s => rank(s) >= 0).sort((a, b) => rank(a) - rank(b));
  let i = 0;
  return own.map(s => rank(s) < 0 ? s : sorted[i++]);
}

const STORE_KEY = 'aurora-journal-store-v1';
const CLOUD_CACHE_PREFIX = 'aurora-cloud-cache-v1-';

// Payload limits mirrored verbatim from firebase-blueprint.json & firestore.rules
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_MEAL_TEXT_LEN = 500;
const MAX_MED_LABEL_LEN = 80;
const MAX_NOTES_LEN = 10000;
const MAX_HAPPY_LEN = 5000;
const MAX_GRATITUDE_LEN = 500;
const MAX_STROKES_PER_LAYER = 400;
const MAX_POINTS_PER_STROKE = 2000;
const WRITE_DEBOUNCE_MS = 1200;
const LOCAL_SAVE_SETTLE_MS = 450;
const SAVED_BADGE_HIDE_MS = 1800;

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type SaveTarget = 'local' | 'cloud' | 'offline';

function normalizeStoredEntries(
  rawEntries: Record<string, unknown>,
  medDefaults: DefaultMedLabels
): Record<string, DailyJournalEntry> {
  const normalized: Record<string, DailyJournalEntry> = {};
  for (const [key, val] of Object.entries(rawEntries)) {
    if (!DATE_KEY_PATTERN.test(key) || !val || typeof val !== 'object') continue;
    normalized[key] = parseFirestoreEntry(
      key,
      val as Record<string, unknown>,
      medDefaults
    );
  }
  return normalized;
}

function normalizeMedLabels(
  raw?: Partial<DefaultMedLabels> | null
): DefaultMedLabels {
  return {
    am:
      typeof raw?.am === 'string' && raw.am.trim()
        ? raw.am.trim().slice(0, MAX_MED_LABEL_LEN)
        : INITIAL_MED_LABELS.am,
    noon:
      typeof raw?.noon === 'string' && raw.noon.trim()
        ? raw.noon.trim().slice(0, MAX_MED_LABEL_LEN)
        : INITIAL_MED_LABELS.noon,
    pm:
      typeof raw?.pm === 'string' && raw.pm.trim()
        ? raw.pm.trim().slice(0, MAX_MED_LABEL_LEN)
        : INITIAL_MED_LABELS.pm,
    bedtime:
      typeof raw?.bedtime === 'string' && raw.bedtime.trim()
        ? raw.bedtime.trim().slice(0, MAX_MED_LABEL_LEN)
        : INITIAL_MED_LABELS.bedtime,
  };
}

export function loadGuestStore(): AuroraStoreData {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuroraStoreData>;
      if (parsed && typeof parsed.entries === 'object' && parsed.entries !== null) {
        const medDefaults = normalizeMedLabels(parsed.defaultMedLabels);
        return {
          entries: normalizeStoredEntries(
            parsed.entries as Record<string, unknown>,
            medDefaults
          ),
          defaultMedLabels: medDefaults,
        };
      }
    }
  } catch {
    // fallback to seed
  }
  return {
    entries: SEED_ENTRIES,
    defaultMedLabels: INITIAL_MED_LABELS,
  };
}

function loadCloudCache(uid: string): AuroraStoreData {
  try {
    const raw = localStorage.getItem(`${CLOUD_CACHE_PREFIX}${uid}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuroraStoreData>;
      if (parsed && typeof parsed.entries === 'object' && parsed.entries !== null) {
        const medDefaults = normalizeMedLabels(parsed.defaultMedLabels);
        return {
          entries: normalizeStoredEntries(
            parsed.entries as Record<string, unknown>,
            medDefaults
          ),
          defaultMedLabels: medDefaults,
        };
      }
    }
  } catch {
    // ignore cache read errors
  }
  return {
    entries: {},
    defaultMedLabels: INITIAL_MED_LABELS,
  };
}

function clampStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.slice(-MAX_STROKES_PER_LAYER).map((s) => ({
    tool: s.tool,
    points: s.points.slice(0, MAX_POINTS_PER_STROKE).map((p) => ({
      x: Number.isFinite(p.x) ? p.x : 0,
      y: Number.isFinite(p.y) ? p.y : 0,
      pressure: Number.isFinite(p.pressure) ? p.pressure : 0.55,
    })),
  }));
}

function clampMealSlot(slot: MealSlot, fallbackLabel: string): MealSlot {
  const medLabel = (slot.medLabel || fallbackLabel).trim().slice(0, MAX_MED_LABEL_LEN) || fallbackLabel;
  return {
    source: slot.source,
    text: (slot.text || '').slice(0, MAX_MEAL_TEXT_LEN),
    medLabel,
    medTaken: Boolean(slot.medTaken),
    medOptional: Boolean(slot.medOptional),
    optionalMedLabel: (slot.optionalMedLabel || '').trim().slice(0, MAX_MED_LABEL_LEN),
    optionalMedTaken: Boolean(slot.optionalMedTaken),
    imageUrl: typeof slot.imageUrl === 'string' ? slot.imageUrl : null,
  };
}

function sanitizeEntryForCloud(
  entry: DailyJournalEntry,
  medDefaults: DefaultMedLabels
) {
  return {
    dateKey: entry.dateKey,
    meals: {
      am: clampMealSlot(entry.meals.am, medDefaults.am),
      noon: clampMealSlot(entry.meals.noon, medDefaults.noon),
      pm: clampMealSlot(entry.meals.pm, medDefaults.pm),
      bedtime: clampMealSlot(entry.meals.bedtime, medDefaults.bedtime),
    },
    notes: (entry.notes || '').slice(0, MAX_NOTES_LEN),
    gratitude: [
      (entry.gratitude[0] || '').slice(0, MAX_GRATITUDE_LEN),
      (entry.gratitude[1] || '').slice(0, MAX_GRATITUDE_LEN),
      (entry.gratitude[2] || '').slice(0, MAX_GRATITUDE_LEN),
      (entry.gratitude[3] || '').slice(0, MAX_GRATITUDE_LEN),
      (entry.gratitude[4] || '').slice(0, MAX_GRATITUDE_LEN),
    ] as [string, string, string, string, string],
    happyMoment: (entry.happyMoment || '').slice(0, MAX_HAPPY_LEN),
    feelings: (entry.feelings || '').slice(0, MAX_NOTES_LEN),
    todos: (entry.todos || []).slice(0, 30).map((section) => ({
      id: String(section.id).slice(0, 80),
      title: String(section.title || '').slice(0, 120),
      items: (section.items || []).map((item) => ({
        id: String(item.id).slice(0, 80), text: String(item.text || '').slice(0, 500), done: Boolean(item.done), movedDirection: item.movedDirection === 'previous' || item.movedDirection === 'next' ? item.movedDirection : undefined, subtasks: (item.subtasks || []).slice(0, 20).map((subtask) => ({ id: String(subtask.id).slice(0, 80), text: String(subtask.text || '').slice(0, 300), done: Boolean(subtask.done) })),
      })),
    })),
    smoking: {
      am: Math.max(0, Math.min(99, Number(entry.smoking?.am) || 0)),
      noon: Math.max(0, Math.min(99, Number(entry.smoking?.noon) || 0)),
      pm: Math.max(0, Math.min(99, Number(entry.smoking?.pm) || 0)),
      bedtime: Math.max(0, Math.min(99, Number(entry.smoking?.bedtime) || 0)),
    },
    strokes: {
      notes: clampStrokes(entry.strokes.notes || []),
      highlight: clampStrokes(entry.strokes.highlight || []),
    },
  };
}

function parseFirestoreEntry(
  dateKey: string,
  data: Record<string, unknown>,
  fallbackMedLabels: DefaultMedLabels
): DailyJournalEntry {
  const base = createEmptyEntry(dateKey, fallbackMedLabels);
  const rawMeals =
    data.meals && typeof data.meals === 'object'
      ? (data.meals as Record<string, unknown>)
      : {};
  const parseSlot = (rawSlot: unknown, fallback: MealSlot): MealSlot => {
    if (!rawSlot || typeof rawSlot !== 'object') return fallback;
    const obj = rawSlot as Record<string, unknown>;
    const src =
      obj.source === 'Home' || obj.source === 'Takeout' || obj.source === 'Out'
        ? obj.source
        : null;
    return {
      source: src,
      text: typeof obj.text === 'string' ? obj.text : fallback.text,
      medLabel:
        typeof obj.medLabel === 'string' && obj.medLabel.trim()
          ? obj.medLabel
          : fallback.medLabel,
      medTaken: typeof obj.medTaken === 'boolean' ? obj.medTaken : fallback.medTaken,
      medOptional: typeof obj.medOptional === 'boolean' ? obj.medOptional : Boolean(fallback.medOptional),
      optionalMedLabel: typeof obj.optionalMedLabel === 'string' ? obj.optionalMedLabel.slice(0, MAX_MED_LABEL_LEN) : (fallback.optionalMedLabel || ''),
      optionalMedTaken: typeof obj.optionalMedTaken === 'boolean' ? obj.optionalMedTaken : Boolean(fallback.optionalMedTaken),
      imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl : null,
    };
  };

  const rawGrat = Array.isArray(data.gratitude) ? data.gratitude : [];
  const rawStrokes =
    data.strokes && typeof data.strokes === 'object'
      ? (data.strokes as Record<string, unknown>)
      : {};

  return {
    dateKey,
    meals: {
      am: parseSlot(rawMeals.am, base.meals.am),
      noon: parseSlot(rawMeals.noon, base.meals.noon),
      pm: parseSlot(rawMeals.pm, base.meals.pm),
      bedtime: parseSlot(rawMeals.bedtime, base.meals.bedtime),
    },
    notes: typeof data.notes === 'string' ? data.notes : '',
    gratitude: [
      typeof rawGrat[0] === 'string' ? rawGrat[0] : '',
      typeof rawGrat[1] === 'string' ? rawGrat[1] : '',
      typeof rawGrat[2] === 'string' ? rawGrat[2] : '',
      typeof rawGrat[3] === 'string' ? rawGrat[3] : '',
      typeof rawGrat[4] === 'string' ? rawGrat[4] : '',
    ],
    happyMoment: typeof data.happyMoment === 'string' ? data.happyMoment : '',
    feelings: typeof data.feelings === 'string' ? data.feelings : '',
    todos: Array.isArray(data.todos) ? (data.todos as DailyJournalEntry['todos']) : [],
    smoking: data.smoking && typeof data.smoking === 'object' ? {
      am: Number((data.smoking as Record<string, unknown>).am) || 0,
      noon: Number((data.smoking as Record<string, unknown>).noon) || 0,
      pm: Number((data.smoking as Record<string, unknown>).pm) || 0,
      bedtime: Number((data.smoking as Record<string, unknown>).bedtime) || 0,
    } : { am: 0, noon: 0, pm: 0, bedtime: 0 },
    strokes: {
      notes: Array.isArray(rawStrokes.notes) ? (rawStrokes.notes as Stroke[]) : [],
      highlight: Array.isArray(rawStrokes.highlight)
        ? (rawStrokes.highlight as Stroke[])
        : [],
    },
  };
}

function isPermissionError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string })?.code;
  return code === 'permission-denied' || msg.includes('permission') || msg.includes('insufficient');
}

export function isEntryMeaningful(entry: DailyJournalEntry | undefined): boolean {
  if (!entry) return false;
  const hasMeals =
    Boolean(entry.meals.am.text.trim()) ||
    Boolean(entry.meals.noon.text.trim()) ||
    Boolean(entry.meals.pm.text.trim()) ||
    Boolean(entry.meals.bedtime.text.trim()) ||
    entry.meals.am.source !== null ||
    entry.meals.noon.source !== null ||
    entry.meals.pm.source !== null ||
    entry.meals.bedtime.source !== null;
  const hasMeds =
    entry.meals.am.medTaken ||
    entry.meals.noon.medTaken ||
    entry.meals.pm.medTaken ||
    entry.meals.bedtime.medTaken;
  const hasNotes = Boolean(entry.notes.trim());
  const hasGratitude = entry.gratitude.some((g) => Boolean(g.trim()));
  const hasHappy = Boolean(entry.happyMoment.trim());
  const hasFeelings = Boolean(entry.feelings?.trim());
  const hasTodos = Boolean(entry.todos?.some((section) => section.items.some((item) => item.text.trim() || item.subtasks?.some((subtask) => subtask.text.trim()))));
  const hasMealImages = Object.values(entry.meals).some((meal) => Boolean(meal.imageUrl));
  const hasStrokes =
    entry.strokes.notes.length > 0 || entry.strokes.highlight.length > 0;
  return hasMeals || hasMeds || hasNotes || hasGratitude || hasHappy || hasFeelings || hasTodos || hasMealImages || hasStrokes;
}

export function hasHandwriting(entry: DailyJournalEntry | undefined): boolean {
  if (!entry) return false;
  return entry.strokes.notes.length > 0 || entry.strokes.highlight.length > 0;
}

export function useJournalStore(user: User | null, authReady: boolean) {
  const uid = authReady && user ? user.uid : null;

  const [store, setStore] = useState<AuroraStoreData>(() => uid ? loadCloudCache(uid) : loadGuestStore());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveTarget, setSaveTarget] = useState<SaveTarget>('local');

  const storeRef = useRef(store);
  storeRef.current = store;

  const uidRef = useRef<string | null>(uid);
  uidRef.current = uid;

  const knownCloudDocsRef = useRef<Set<string>>(new Set());
  const cloudSettingsExistsRef = useRef(false);
  const dirtyTimersRef = useRef<Map<string, number>>(new Map());
  const settingsTimerRef = useRef<number | null>(null);
  const localSaveTimerRef = useRef<number | null>(null);
  const savedHideTimerRef = useRef<number | null>(null);
  const pendingDirtyDatesRef = useRef<Set<string>>(new Set());
  const fetchedOlderDatesRef = useRef<Set<string>>(new Set());

  // Persist to localStorage (guest store when signed out, per-user cache when signed in)
  useEffect(() => {
    try {
      if (uid) {
        localStorage.setItem(`${CLOUD_CACHE_PREFIX}${uid}`, JSON.stringify(store));
      } else if (authReady) {
        localStorage.setItem(STORE_KEY, JSON.stringify(store));
      }
    } catch {
      // ignore storage quota errors
    }
  }, [store, uid, authReady]);

  const clearSavedHideTimer = useCallback(() => {
    if (savedHideTimerRef.current !== null) {
      window.clearTimeout(savedHideTimerRef.current);
      savedHideTimerRef.current = null;
    }
  }, []);

  const markSaving = useCallback(
    (target: SaveTarget) => {
      clearSavedHideTimer();
      setSaveTarget(target);
      setSaveState('saving');
    },
    [clearSavedHideTimer]
  );

  const markSaved = useCallback(
    (target: SaveTarget) => {
      clearSavedHideTimer();
      setSaveTarget(target);
      setSaveState('saved');
      savedHideTimerRef.current = window.setTimeout(() => {
        savedHideTimerRef.current = null;
        setSaveState('idle');
      }, target === 'offline' ? 2400 : SAVED_BADGE_HIDE_MS);
    },
    [clearSavedHideTimer]
  );

  // Clear pending timers on uid change or unmount
  const clearAllTimers = useCallback(() => {
    for (const timer of dirtyTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    dirtyTimersRef.current.clear();
    pendingDirtyDatesRef.current.clear();
    if (settingsTimerRef.current !== null) {
      window.clearTimeout(settingsTimerRef.current);
      settingsTimerRef.current = null;
    }
    if (localSaveTimerRef.current !== null) {
      window.clearTimeout(localSaveTimerRef.current);
      localSaveTimerRef.current = null;
    }
    clearSavedHideTimer();
  }, [clearSavedHideTimer]);

  // Switch between guest localStore and signed-in Firestore live sync
  useEffect(() => {
    if (!authReady) return;

    clearAllTimers();
    knownCloudDocsRef.current.clear();
    fetchedOlderDatesRef.current.clear();
    cloudSettingsExistsRef.current = false;
    setSaveState('idle');

    if (!uid) {
      setSyncStatus('local');
      setSaveTarget('local');
      return;
    }

    setSyncStatus('syncing');
    setSaveTarget('cloud');

    let cancelled = false;
    const userDocRef = doc(db, 'users', uid);

    (async () => {
      try {
        const snap = await getDoc(userDocRef);
        if (cancelled) return;
        if (snap.exists()) {
          cloudSettingsExistsRef.current = true;
          const data = snap.data() as { defaultMedLabels?: Partial<DefaultMedLabels> };
          if (data.defaultMedLabels) {
            const normalized = normalizeMedLabels(data.defaultMedLabels);
            setStore((prev) => ({
              ...prev,
              defaultMedLabels: normalized,
            }));
          }
        }
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
        if (!cancelled) setSyncStatus('offline');
      }
    })();

    const entriesPath = `users/${uid}/entries`;
    const q = query(
      collection(db, entriesPath),
      orderBy('dateKey', 'desc'),
      limit(120)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (cancelled) return;
        setStore((prev) => {
          const medDefaults = prev.defaultMedLabels ?? INITIAL_MED_LABELS;
          const nextEntries: Record<string, DailyJournalEntry> = { ...prev.entries };

          // Keep dirty entries untouched; replace/insert clean entries from snapshot
          const cloudKeysInWindow = new Set<string>();
          for (const docSnap of snapshot.docs) {
            const dk = docSnap.id;
            cloudKeysInWindow.add(dk);
            knownCloudDocsRef.current.add(dk);
            if (pendingDirtyDatesRef.current.has(dk)) continue;
            nextEntries[dk] = parseFirestoreEntry(
              dk,
              docSnap.data() as Record<string, unknown>,
              medDefaults
            );
          }

          return {
            ...prev,
            entries: nextEntries,
          };
        });
        setSyncStatus('synced');
      },
      (err) => {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.LIST, entriesPath);
        }
        setSyncStatus('offline');
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
      clearAllTimers();
    };
  }, [authReady, uid, clearAllTimers]);

  const flushSettingsToCloud = useCallback(
    async (targetUid: string, labels: DefaultMedLabels) => {
      const clamped = normalizeMedLabels(labels);
      const userPath = `users/${targetUid}`;
      const userRef = doc(db, 'users', targetUid);
      setSyncStatus('syncing');
      try {
        if (!cloudSettingsExistsRef.current) {
          const existingSnap = await getDoc(userRef);
          if (existingSnap.exists()) {
            cloudSettingsExistsRef.current = true;
          }
        }
        if (cloudSettingsExistsRef.current) {
          await updateDoc(userRef, {
            defaultMedLabels: clamped,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(userRef, {
            ownerId: targetUid,
            defaultMedLabels: clamped,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          cloudSettingsExistsRef.current = true;
        }
        setSyncStatus('synced');
        if (pendingDirtyDatesRef.current.size === 0 && settingsTimerRef.current === null) {
          markSaved('cloud');
        }
      } catch (err) {
        if (isPermissionError(err)) {
          setSaveState('error');
          handleFirestoreError(err, OperationType.WRITE, userPath);
        }
        setSyncStatus('offline');
        if (pendingDirtyDatesRef.current.size === 0 && settingsTimerRef.current === null) {
          markSaved('offline');
        }
      }
    },
    [markSaved]
  );

  const scheduleSettingsWrite = useCallback(
    (labels: DefaultMedLabels) => {
      const activeUid = uidRef.current;
      if (!activeUid) return;
      markSaving('cloud');
      if (settingsTimerRef.current !== null) {
        window.clearTimeout(settingsTimerRef.current);
      }
      settingsTimerRef.current = window.setTimeout(() => {
        settingsTimerRef.current = null;
        void flushSettingsToCloud(activeUid, labels);
      }, 1000);
    },
    [flushSettingsToCloud, markSaving]
  );

  const flushEntryToCloud = useCallback(
    async (targetUid: string, dateKey: string) => {
      if (!DATE_KEY_PATTERN.test(dateKey)) return;
      const latestStore = storeRef.current;
      const rawEntry = latestStore.entries[dateKey];
      if (!rawEntry) return;

      const medDefaults = latestStore.defaultMedLabels ?? INITIAL_MED_LABELS;
      const clean = sanitizeEntryForCloud(rawEntry, medDefaults);
      const entryPath = `users/${targetUid}/entries/${dateKey}`;
      const entryRef = doc(db, 'users', targetUid, 'entries', dateKey);

      setSyncStatus('syncing');
      try {
        let exists = knownCloudDocsRef.current.has(dateKey);
        if (!exists) {
          const snap = await getDoc(entryRef);
          exists = snap.exists();
          if (exists) knownCloudDocsRef.current.add(dateKey);
        }

        if (exists) {
          await updateDoc(entryRef, {
            meals: clean.meals,
            notes: clean.notes,
            gratitude: clean.gratitude,
            happyMoment: clean.happyMoment,
            strokes: clean.strokes,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(entryRef, {
            ownerId: targetUid,
            dateKey: clean.dateKey,
            meals: clean.meals,
            notes: clean.notes,
            gratitude: clean.gratitude,
            happyMoment: clean.happyMoment,
            strokes: clean.strokes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          knownCloudDocsRef.current.add(dateKey);
        }

        pendingDirtyDatesRef.current.delete(dateKey);
        if (pendingDirtyDatesRef.current.size === 0) {
          setSyncStatus('synced');
          if (settingsTimerRef.current === null) {
            markSaved('cloud');
          }
        }
      } catch (err) {
        if (isPermissionError(err)) {
          setSaveState('error');
          handleFirestoreError(err, OperationType.WRITE, entryPath);
        }
        pendingDirtyDatesRef.current.delete(dateKey);
        setSyncStatus('offline');
        if (pendingDirtyDatesRef.current.size === 0 && settingsTimerRef.current === null) {
          markSaved('offline');
        }
      }
    },
    [markSaved]
  );

  const scheduleEntryWrite = useCallback(
    (dateKey: string) => {
      const activeUid = uidRef.current;
      if (!activeUid) {
        markSaving('local');
        if (localSaveTimerRef.current !== null) {
          window.clearTimeout(localSaveTimerRef.current);
        }
        localSaveTimerRef.current = window.setTimeout(() => {
          localSaveTimerRef.current = null;
          markSaved('local');
        }, LOCAL_SAVE_SETTLE_MS);
        return;
      }

      markSaving('cloud');
      pendingDirtyDatesRef.current.add(dateKey);
      const existingTimer = dirtyTimersRef.current.get(dateKey);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const nextTimer = window.setTimeout(() => {
        dirtyTimersRef.current.delete(dateKey);
        void flushEntryToCloud(activeUid, dateKey);
      }, WRITE_DEBOUNCE_MS);
      dirtyTimersRef.current.set(dateKey, nextTimer);
    },
    [flushEntryToCloud, markSaved, markSaving]
  );

  // On-demand fetch for dates older than the 120-doc live window
  const loadDateIfNeeded = useCallback(
    async (dateKey: string) => {
      const activeUid = uidRef.current;
      if (!activeUid || !DATE_KEY_PATTERN.test(dateKey)) return;
      if (
        knownCloudDocsRef.current.has(dateKey) ||
        fetchedOlderDatesRef.current.has(dateKey) ||
        pendingDirtyDatesRef.current.has(dateKey)
      ) {
        return;
      }
      fetchedOlderDatesRef.current.add(dateKey);
      const entryPath = `users/${activeUid}/entries/${dateKey}`;
      try {
        const snap = await getDoc(doc(db, 'users', activeUid, 'entries', dateKey));
        if (snap.exists() && !pendingDirtyDatesRef.current.has(dateKey)) {
          knownCloudDocsRef.current.add(dateKey);
          setStore((prev) => ({
            ...prev,
            entries: {
              ...prev.entries,
              [dateKey]: parseFirestoreEntry(
                dateKey,
                snap.data() as Record<string, unknown>,
                prev.defaultMedLabels ?? INITIAL_MED_LABELS
              ),
            },
          }));
        }
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.GET, entryPath);
        }
      }
    },
    []
  );

  const actions = useJournalActions(store, storeRef, setStore, scheduleEntryWrite, scheduleSettingsWrite);

  const uploadEntriesBatchToCloud = useCallback(
    async (
      targetUid: string,
      entriesToWrite: Record<string, DailyJournalEntry>,
      medDefaults: DefaultMedLabels
    ) => {
      const keys = Object.keys(entriesToWrite).filter((k) => DATE_KEY_PATTERN.test(k));
      if (keys.length === 0) return;

      setSyncStatus('syncing');
      try {
        for (let i = 0; i < keys.length; i += 400) {
          const chunk = keys.slice(i, i + 400);
          const existenceEntries = await Promise.all(
            chunk.map(async (dk) => {
              if (knownCloudDocsRef.current.has(dk)) {
                return [dk, true] as const;
              }
              const snap = await getDoc(doc(db, 'users', targetUid, 'entries', dk));
              if (snap.exists()) {
                knownCloudDocsRef.current.add(dk);
                return [dk, true] as const;
              }
              return [dk, false] as const;
            })
          );
          const existsMap = new Map<string, boolean>(existenceEntries);

          const batch = writeBatch(db);
          for (const dk of chunk) {
            const clean = sanitizeEntryForCloud(entriesToWrite[dk], medDefaults);
            const entryRef = doc(db, 'users', targetUid, 'entries', dk);
            if (existsMap.get(dk)) {
              batch.update(entryRef, {
                meals: clean.meals,
                notes: clean.notes,
                gratitude: clean.gratitude,
                happyMoment: clean.happyMoment,
                strokes: clean.strokes,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(entryRef, {
                ownerId: targetUid,
                dateKey: clean.dateKey,
                meals: clean.meals,
                notes: clean.notes,
                gratitude: clean.gratitude,
                happyMoment: clean.happyMoment,
                strokes: clean.strokes,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              knownCloudDocsRef.current.add(dk);
            }
          }
          await batch.commit();
        }
        setSyncStatus('synced');
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.WRITE, `users/${targetUid}/entries`);
        }
        setSyncStatus('offline');
      }
    },
    []
  );

  const importEntries = useCallback(
    async (
      imported: Record<string, DailyJournalEntry>,
      mode: 'merge' | 'replace',
      importedMedLabels?: DefaultMedLabels
    ) => {
      const activeUid = uidRef.current;
      const nextMedLabels =
        importedMedLabels ?? storeRef.current.defaultMedLabels ?? INITIAL_MED_LABELS;

      if (activeUid && mode === 'replace') {
        try {
          const snap = await getDocs(collection(db, 'users', activeUid, 'entries'));
          const docs = snap.docs;
          for (let i = 0; i < docs.length; i += 400) {
            const batch = writeBatch(db);
            for (const d of docs.slice(i, i + 400)) {
              batch.delete(d.ref);
              knownCloudDocsRef.current.delete(d.id);
            }
            await batch.commit();
          }
        } catch (err) {
          if (isPermissionError(err)) {
            handleFirestoreError(err, OperationType.DELETE, `users/${activeUid}/entries`);
          }
        }
      }

      setStore((prev) => ({
        defaultMedLabels: nextMedLabels,
        entries:
          mode === 'replace'
            ? { ...imported }
            : { ...prev.entries, ...imported },
      }));

      if (activeUid) {
        if (importedMedLabels) {
          await flushSettingsToCloud(activeUid, importedMedLabels);
        }
        await uploadEntriesBatchToCloud(activeUid, imported, nextMedLabels);
      }
    },
    [flushSettingsToCloud, uploadEntriesBatchToCloud]
  );

  const clearAllEntries = useCallback(async () => {
    clearAllTimers();
    const activeUid = uidRef.current;

    setStore({
      entries: {},
      defaultMedLabels: INITIAL_MED_LABELS,
    });

    if (activeUid) {
      setSyncStatus('syncing');
      try {
        const snap = await getDocs(collection(db, 'users', activeUid, 'entries'));
        const docs = snap.docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = writeBatch(db);
          for (const d of docs.slice(i, i + 400)) {
            batch.delete(d.ref);
            knownCloudDocsRef.current.delete(d.id);
          }
          await batch.commit();
        }
        await flushSettingsToCloud(activeUid, INITIAL_MED_LABELS);
        setSyncStatus('synced');
      } catch (err) {
        if (isPermissionError(err)) {
          handleFirestoreError(err, OperationType.DELETE, `users/${activeUid}/entries`);
        }
        setSyncStatus('offline');
      }
    }
  }, [clearAllTimers, flushSettingsToCloud]);

  // A backup includes older days outside the live 120-day window. Never
  // present an incomplete cache as a complete backup when the server is offline.
  const getBackup = useCallback(async (): Promise<AuroraStoreData> => {
    if (!uid) return storeRef.current;
    const [snapshot, settings] = await Promise.all([
      getDocsFromServer(collection(db, 'users', uid, 'entries')),
      getDocFromServer(doc(db, 'users', uid)),
    ]);
    const local = storeRef.current;
    const defaults = settingsTimerRef.current !== null
      ? local.defaultMedLabels ?? INITIAL_MED_LABELS
      : normalizeMedLabels(settings.data()?.defaultMedLabels ?? local.defaultMedLabels);
    const entries: AuroraStoreData['entries'] = {};
    for (const day of snapshot.docs) {
      entries[day.id] = parseFirestoreEntry(day.id, day.data(), defaults);
    }
    for (const key of pendingDirtyDatesRef.current) {
      if (local.entries[key]) entries[key] = local.entries[key];
    }
    return { entries, defaultMedLabels: defaults };
  }, [uid]);

  const getLocalGuestEntryCount = useCallback(() => {
    const guest = loadGuestStore();
    return Object.keys(guest.entries).length;
  }, []);

  const syncLocalGuestToCloud = useCallback(async (): Promise<number> => {
    const activeUid = uidRef.current;
    if (!activeUid) return 0;
    const guest = loadGuestStore();
    const keys = Object.keys(guest.entries).filter((k) => DATE_KEY_PATTERN.test(k));
    if (keys.length === 0) return 0;

    const mergedEntries = {
      ...guest.entries,
      ...storeRef.current.entries,
    };
    const medDefaults = storeRef.current.defaultMedLabels ?? guest.defaultMedLabels ?? INITIAL_MED_LABELS;

    setStore({
      entries: mergedEntries,
      defaultMedLabels: medDefaults,
    });

    const missingInCloud: Record<string, DailyJournalEntry> = {};
    for (const k of keys) {
      if (!storeRef.current.entries[k]) {
        missingInCloud[k] = guest.entries[k];
      }
    }
    const countToUpload = Object.keys(missingInCloud).length;
    if (countToUpload > 0) {
      await uploadEntriesBatchToCloud(activeUid, missingInCloud, medDefaults);
    }
    return countToUpload;
  }, [uploadEntriesBatchToCloud]);

  return {
    store,
    getBackup,
    syncStatus,
    saveState,
    saveTarget,
    ...actions,
    loadDateIfNeeded,
    ready: true, warning: '', conflict: null, resolveConflict: (_: 'local' | 'remote') => {},
    importEntries,
    clearAllEntries,
    getLocalGuestEntryCount,
    syncLocalGuestToCloud,
  };
}

export function useJournalActions(
  store: AuroraStoreData,
  storeRef: { current: AuroraStoreData },
  setStore: React.Dispatch<React.SetStateAction<AuroraStoreData>>,
  scheduleEntryWrite: (day: string) => void,
  scheduleSettingsWrite: (labels: DefaultMedLabels) => void
) {
  const getEntry = useCallback(
    (dateKey: string): DailyJournalEntry => {
      const entry = store.entries[dateKey] ?? createEmptyEntry(dateKey, store.defaultMedLabels ?? INITIAL_MED_LABELS);
      return { ...entry, todos: dailySections(store, dateKey).map(flatTodoSection) };
    },
    [store.entries, store.defaultMedLabels]
  );

  const updateEntry = useCallback(
    (
      dateKey: string,
      updater: (prev: DailyJournalEntry) => DailyJournalEntry
    ) => {
      setStore((prev) => {
        const medDefaults = prev.defaultMedLabels ?? INITIAL_MED_LABELS;
        const current =
          prev.entries[dateKey] ?? createEmptyEntry(dateKey, medDefaults);
        const nextEntry = updater(current);
        return {
          ...prev,
          defaultMedLabels: medDefaults,
          entries: {
            ...prev.entries,
            [dateKey]: nextEntry,
          },
        };
      });
      scheduleEntryWrite(dateKey);
    },
    [scheduleEntryWrite]
  );

  const toggleMealSource = useCallback(
    (dateKey: string, slot: MealSlotKey, source: Exclude<MealSource, null>) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        meals: {
          ...entry.meals,
          [slot]: {
            ...entry.meals[slot],
            source: entry.meals[slot].source === source ? null : source,
          },
        },
      }));
    },
    [updateEntry]
  );

  const setMealText = useCallback(
    (dateKey: string, slot: MealSlotKey, text: string) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        meals: {
          ...entry.meals,
          [slot]: {
            ...entry.meals[slot],
            text: text.slice(0, MAX_MEAL_TEXT_LEN),
          },
        },
      }));
    },
    [updateEntry]
  );

  const toggleMedTaken = useCallback(
    (dateKey: string, slot: MealSlotKey) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        meals: {
          ...entry.meals,
          [slot]: {
            ...entry.meals[slot],
            medTaken: !entry.meals[slot].medTaken,
          },
        },
      }));
    },
    [updateEntry]
  );

  const setMedLabel = useCallback(
    (dateKey: string, slot: MealSlotKey, medLabel: string) => {
      const clampedLabel =
        medLabel.trim().slice(0, MAX_MED_LABEL_LEN) || INITIAL_MED_LABELS[slot];
      const snapshotStore = storeRef.current;
      const prevDefaults = snapshotStore.defaultMedLabels ?? INITIAL_MED_LABELS;
      const prevSlotDefault = prevDefaults[slot];
      const nextDefaults: DefaultMedLabels = {
        ...prevDefaults,
        [slot]: clampedLabel,
      };

      const changedKeys: string[] = [dateKey];
      for (const [k, existing] of Object.entries(snapshotStore.entries)) {
        if (k !== dateKey && existing.meals[slot].medLabel === prevSlotDefault) {
          changedKeys.push(k);
        }
      }

      setStore((prev) => {
        const curDefaults = prev.defaultMedLabels ?? INITIAL_MED_LABELS;
        const curSlotDefault = curDefaults[slot];
        const updatedDefaults: DefaultMedLabels = {
          ...curDefaults,
          [slot]: clampedLabel,
        };

        const updatedEntries: Record<string, DailyJournalEntry> = {};
        for (const [k, existing] of Object.entries(prev.entries)) {
          if (k === dateKey || existing.meals[slot].medLabel === curSlotDefault) {
            updatedEntries[k] = {
              ...existing,
              meals: {
                ...existing.meals,
                [slot]: {
                  ...existing.meals[slot],
                  medLabel: clampedLabel,
                },
              },
            };
          } else {
            updatedEntries[k] = existing;
          }
        }

        if (!updatedEntries[dateKey]) {
          updatedEntries[dateKey] = createEmptyEntry(dateKey, updatedDefaults);
        }

        return {
          ...prev,
          defaultMedLabels: updatedDefaults,
          entries: updatedEntries,
        };
      });

      scheduleSettingsWrite(nextDefaults);
      for (const k of changedKeys) {
        scheduleEntryWrite(k);
      }
    },
    [scheduleEntryWrite, scheduleSettingsWrite]
  );

  const setNotes = useCallback(
    (dateKey: string, notes: string) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        notes: notes.slice(0, MAX_NOTES_LEN),
      }));
    },
    [updateEntry]
  );

  const setFeelings = useCallback((dateKey: string, feelings: string) => {
    updateEntry(dateKey, (entry) => ({ ...entry, feelings: feelings.slice(0, MAX_NOTES_LEN) }));
  }, [updateEntry]);

  const setTodos = useCallback((dateKey: string, todos: TodoSection[]) => {
    updateEntry(dateKey, (entry) => ({ ...entry, todos }));
  }, [updateEntry]);

  const setTodosAllDates = useCallback((headers: SectionHeader[], rename?: { id: string; before: string }) => {
    const dates: string[] = [];
    for (const [day, entry] of Object.entries(storeRef.current.entries)) {
      if (!supportsTodoSections(day)) continue;
      const own = entry.todos;
      if (!own?.length) continue;
      const todos = applyLayout(own, headers, rename);
      if (todos.some((section, i) => section !== own[i])) dates.push(day);
    }
    if (!dates.length) return;
    setStore(prev => {
      const entries = { ...prev.entries };
      for (const day of dates) {
        const entry = entries[day];
        if (entry?.todos?.length) entries[day] = { ...entry, todos: applyLayout(entry.todos, headers, rename) };
      }
      return { ...prev, entries };
    });
    for (const day of dates) scheduleEntryWrite(day);
  }, [scheduleEntryWrite, storeRef]);

  const setSmoking = useCallback((dateKey: string, slot: 'am' | 'noon' | 'pm' | 'bedtime', value: number) => {
    updateEntry(dateKey, (entry) => ({ ...entry, smoking: { am: 0, noon: 0, pm: 0, bedtime: 0, ...entry.smoking, [slot]: Math.max(0, Math.min(99, Math.round(value || 0))) } }));
  }, [updateEntry]);

  const moveTodoToDate = useCallback((fromDate: string, toDate: string, sectionId: string, itemId: string) => {
    const direction: 'next' | 'previous' = toDate > fromDate ? 'next' : 'previous';
    setStore((prev) => {
      const source = prev.entries[fromDate] ?? createEmptyEntry(fromDate, prev.defaultMedLabels ?? INITIAL_MED_LABELS);
      const sourceSections = (source.todos ?? []).map(flatTodoSection);
      const section = sourceSections.find((s) => s.id === sectionId);
      const item = section?.items.find((i) => i.id === itemId);
      if (!section || !item) return prev;
      const copied = {
        ...item,
        // Preserve the active task's identity across dates. The arrow is a separate history row.
        id: item.id,
        movedDirection: undefined,
      };
      const target = prev.entries[toDate] ?? createEmptyEntry(toDate, prev.defaultMedLabels ?? INITIAL_MED_LABELS);
      const targetSections = [...dailySections(prev, toDate)];
      let targetIndex = supportsTodoSections(toDate)
        ? targetSections.findIndex(s => s.id === section.id)
        : targetSections.findIndex(s => !s.title.trim());
      if (targetIndex < 0 && supportsTodoSections(toDate)) targetIndex = targetSections.findIndex(s => todoSectionKey(s.title) === todoSectionKey(section.title));
      if (targetIndex >= 0) targetSections[targetIndex] = { ...targetSections[targetIndex], items: [...targetSections[targetIndex].items, copied] };
      else targetSections.push({ id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, title: supportsTodoSections(toDate) ? section.title : '', items: [copied] });
      const markedSource = {
        ...source,
        todos: sourceSections.map((sourceSection) => sourceSection.id === sectionId
          ? { ...sourceSection, items: sourceSection.items.map((sourceItem) => sourceItem.id === itemId ? { ...sourceItem, id: crypto.randomUUID(), movedDirection: direction } : sourceItem) }
          : sourceSection),
      };
      return { ...prev, entries: { ...prev.entries, [fromDate]: markedSource, [toDate]: { ...target, todos: targetSections } } };
    });
    scheduleEntryWrite(fromDate);
    scheduleEntryWrite(toDate);
  }, [scheduleEntryWrite]);

  const toggleMedOptional = useCallback((dateKey: string, slot: MealSlotKey) => {
    updateEntry(dateKey, (entry) => ({
      ...entry, meals: { ...entry.meals, [slot]: { ...entry.meals[slot], medOptional: !entry.meals[slot].medOptional } },
    }));
  }, [updateEntry]);

  const setOptionalMedLabel = useCallback((dateKey: string, slot: MealSlotKey, label: string) => {
    updateEntry(dateKey, (entry) => ({
      ...entry, meals: { ...entry.meals, [slot]: { ...entry.meals[slot], optionalMedLabel: label.slice(0, MAX_MED_LABEL_LEN), medOptional: Boolean(label.trim()) } },
    }));
  }, [updateEntry]);

  const toggleOptionalMedTaken = useCallback((dateKey: string, slot: MealSlotKey) => {
    updateEntry(dateKey, (entry) => ({
      ...entry, meals: { ...entry.meals, [slot]: { ...entry.meals[slot], optionalMedTaken: !entry.meals[slot].optionalMedTaken } },
    }));
  }, [updateEntry]);

  const setMealImage = useCallback((dateKey: string, slot: MealSlotKey, imageUrl: string | null) => {
    updateEntry(dateKey, (entry) => ({
      ...entry, meals: { ...entry.meals, [slot]: { ...entry.meals[slot], imageUrl } },
    }));
  }, [updateEntry]);

  const clearEntry = useCallback((dateKey: string) => {
    setStore((prev) => { const entries = { ...prev.entries }; delete entries[dateKey]; return { ...prev, entries }; });
    scheduleEntryWrite(dateKey);
  }, [scheduleEntryWrite]);

  const clearSeedEntries = useCallback(async () => {
    setStore((prev) => ({ ...prev, entries: Object.fromEntries(Object.entries(prev.entries).filter(([date, entry]) => !SEED_ENTRIES[date] || JSON.stringify(entry) !== JSON.stringify(SEED_ENTRIES[date]))) }));
    scheduleSettingsWrite(storeRef.current.defaultMedLabels ?? INITIAL_MED_LABELS);
  }, [scheduleSettingsWrite, storeRef]);

  const setGratitude = useCallback(
    (dateKey: string, index: number, value: string) => {
      updateEntry(dateKey, (entry) => {
        const next = [...entry.gratitude] as [
          string,
          string,
          string,
          string,
          string,
        ];
        next[index] = value.slice(0, MAX_GRATITUDE_LEN);
        return { ...entry, gratitude: next };
      });
    },
    [updateEntry]
  );

  const setHappyMoment = useCallback(
    (dateKey: string, happyMoment: string) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        happyMoment: happyMoment.slice(0, MAX_HAPPY_LEN),
      }));
    },
    [updateEntry]
  );

  const setStrokes = useCallback(
    (dateKey: string, target: 'notes' | 'highlight', strokes: Stroke[]) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        strokes: {
          ...entry.strokes,
          [target]: clampStrokes(strokes),
        },
      }));
    },
    [updateEntry]
  );

  const clearEntryStrokes = useCallback(
    (dateKey: string) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        strokes: { notes: [], highlight: [] },
      }));
    },
    [updateEntry]
  );

  return {
    getEntry,
    toggleMealSource,
    setMealText,
    toggleMedTaken,
    setMedLabel,
    setNotes,
    setFeelings,
    setTodos,
    setTodosAllDates,
    setSmoking,
    moveTodoToDate,
    toggleMedOptional,
    setOptionalMedLabel,
    toggleOptionalMedTaken,
    setMealImage,
    clearEntry,
    clearSeedEntries,
    setGratitude,
    setHappyMoment,
    setStrokes,
    clearEntryStrokes,
  };
}
