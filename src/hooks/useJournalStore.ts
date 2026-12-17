import { useCallback, useEffect, useState } from 'react';
import {
  createEmptyEntry,
  INITIAL_MED_LABELS,
  SEED_ENTRIES,
} from '../data/seedEntries';
import {
  AuroraStoreData,
  DailyJournalEntry,
  DefaultMedLabels,
  MealSlotKey,
  MealSource,
  Stroke,
} from '../types/journal';

const STORE_KEY = 'aurora-journal-store-v1';

function loadInitialStore(): AuroraStoreData {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuroraStoreData>;
      return {
        entries:
          parsed.entries && Object.keys(parsed.entries).length > 0
            ? parsed.entries
            : SEED_ENTRIES,
        defaultMedLabels: parsed.defaultMedLabels ?? INITIAL_MED_LABELS,
      };
    }
  } catch {
    // fallback to seed
  }
  return {
    entries: SEED_ENTRIES,
    defaultMedLabels: INITIAL_MED_LABELS,
  };
}

export function isEntryMeaningful(entry: DailyJournalEntry | undefined): boolean {
  if (!entry) return false;
  const hasMeals =
    Boolean(entry.meals.am.text.trim()) ||
    Boolean(entry.meals.noon.text.trim()) ||
    Boolean(entry.meals.pm.text.trim()) ||
    entry.meals.am.source !== null ||
    entry.meals.noon.source !== null ||
    entry.meals.pm.source !== null;
  const hasMeds =
    entry.meals.am.medTaken ||
    entry.meals.noon.medTaken ||
    entry.meals.pm.medTaken;
  const hasNotes = Boolean(entry.notes.trim());
  const hasGratitude = entry.gratitude.some((g) => Boolean(g.trim()));
  const hasHappy = Boolean(entry.happyMoment.trim());
  const hasStrokes =
    entry.strokes.notes.length > 0 || entry.strokes.highlight.length > 0;
  return hasMeals || hasMeds || hasNotes || hasGratitude || hasHappy || hasStrokes;
}

export function hasHandwriting(entry: DailyJournalEntry | undefined): boolean {
  if (!entry) return false;
  return entry.strokes.notes.length > 0 || entry.strokes.highlight.length > 0;
}

export function useJournalStore() {
  const [store, setStore] = useState<AuroraStoreData>(loadInitialStore);

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }, [store]);

  const getEntry = useCallback(
    (dateKey: string): DailyJournalEntry => {
      return (
        store.entries[dateKey] ??
        createEmptyEntry(dateKey, store.defaultMedLabels ?? INITIAL_MED_LABELS)
      );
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
    },
    []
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
            text,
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
      setStore((prev) => {
        const prevDefaults = prev.defaultMedLabels ?? INITIAL_MED_LABELS;
        const prevSlotDefault = prevDefaults[slot];
        const nextDefaults: DefaultMedLabels = {
          ...prevDefaults,
          [slot]: medLabel,
        };

        const updatedEntries: Record<string, DailyJournalEntry> = {};
        for (const [k, existing] of Object.entries(prev.entries)) {
          if (k === dateKey || existing.meals[slot].medLabel === prevSlotDefault) {
            updatedEntries[k] = {
              ...existing,
              meals: {
                ...existing.meals,
                [slot]: {
                  ...existing.meals[slot],
                  medLabel,
                },
              },
            };
          } else {
            updatedEntries[k] = existing;
          }
        }

        if (!updatedEntries[dateKey]) {
          const base = createEmptyEntry(dateKey, nextDefaults);
          updatedEntries[dateKey] = base;
        }

        return {
          ...prev,
          defaultMedLabels: nextDefaults,
          entries: updatedEntries,
        };
      });
    },
    []
  );

  const setNotes = useCallback(
    (dateKey: string, notes: string) => {
      updateEntry(dateKey, (entry) => ({ ...entry, notes }));
    },
    [updateEntry]
  );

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
        next[index] = value;
        return { ...entry, gratitude: next };
      });
    },
    [updateEntry]
  );

  const setHappyMoment = useCallback(
    (dateKey: string, happyMoment: string) => {
      updateEntry(dateKey, (entry) => ({ ...entry, happyMoment }));
    },
    [updateEntry]
  );

  const setStrokes = useCallback(
    (dateKey: string, target: 'notes' | 'highlight', strokes: Stroke[]) => {
      updateEntry(dateKey, (entry) => ({
        ...entry,
        strokes: {
          ...entry.strokes,
          [target]: strokes,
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

  const importEntries = useCallback(
    (
      imported: Record<string, DailyJournalEntry>,
      mode: 'merge' | 'replace',
      importedMedLabels?: DefaultMedLabels
    ) => {
      setStore((prev) => ({
        defaultMedLabels:
          importedMedLabels ?? prev.defaultMedLabels ?? INITIAL_MED_LABELS,
        entries:
          mode === 'replace'
            ? { ...imported }
            : { ...prev.entries, ...imported },
      }));
    },
    []
  );

  return {
    store,
    getEntry,
    toggleMealSource,
    setMealText,
    toggleMedTaken,
    setMedLabel,
    setNotes,
    setGratitude,
    setHappyMoment,
    setStrokes,
    clearEntryStrokes,
    importEntries,
  };
}
