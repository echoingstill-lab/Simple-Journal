import { createEmptyEntry, INITIAL_MED_LABELS } from '../data/seedEntries';
import {
  AuroraStoreData,
  DailyJournalEntry,
  DefaultMedLabels,
  MealSlot,
  MealSource,
  PencilTool,
  Stroke,
  StrokePoint,
} from '../types/journal';

export interface AuroraBackupPayload {
  app: 'aurora-journal';
  version: 1;
  exportedAt: string;
  defaultMedLabels?: DefaultMedLabels;
  entries: Record<string, DailyJournalEntry>;
}

const VALID_SOURCES = new Set<Exclude<MealSource, null>>(['Home', 'Takeout', 'Out']);
const VALID_TOOLS = new Set<PencilTool>(['pen', 'highlighter', 'eraser']);
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeMealSlot(raw: unknown, fallback: MealSlot): MealSlot {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const source =
    typeof obj.source === 'string' && VALID_SOURCES.has(obj.source as Exclude<MealSource, null>)
      ? (obj.source as Exclude<MealSource, null>)
      : null;
  return {
    source,
    text: typeof obj.text === 'string' ? obj.text : fallback.text,
    medLabel:
      typeof obj.medLabel === 'string' && obj.medLabel.trim()
        ? obj.medLabel
        : fallback.medLabel,
    medTaken: typeof obj.medTaken === 'boolean' ? obj.medTaken : fallback.medTaken,
    medOptional: typeof obj.medOptional === 'boolean' ? obj.medOptional : Boolean(fallback.medOptional),
    optionalMedLabel: typeof obj.optionalMedLabel === 'string' ? obj.optionalMedLabel : (fallback.optionalMedLabel || ''),
    optionalMedTaken: typeof obj.optionalMedTaken === 'boolean' ? obj.optionalMedTaken : Boolean(fallback.optionalMedTaken),
    imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl : null,
  };
}

function sanitizeStrokes(raw: unknown): Stroke[] {
  if (!Array.isArray(raw)) return [];
  const result: Stroke[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const tool: PencilTool =
      typeof obj.tool === 'string' && VALID_TOOLS.has(obj.tool as PencilTool)
        ? (obj.tool as PencilTool)
        : 'pen';
    if (!Array.isArray(obj.points)) continue;
    const points: StrokePoint[] = [];
    for (const pt of obj.points) {
      if (!pt || typeof pt !== 'object') continue;
      const p = pt as Record<string, unknown>;
      if (typeof p.x === 'number' && typeof p.y === 'number') {
        points.push({
          x: p.x,
          y: p.y,
          pressure: typeof p.pressure === 'number' ? p.pressure : 0.55,
        });
      }
    }
    if (points.length > 0) {
      result.push({ tool, points });
    }
  }
  return result;
}

function sanitizeEntry(dateKey: string, raw: unknown): DailyJournalEntry {
  const base = createEmptyEntry(dateKey);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const rawMeals =
    obj.meals && typeof obj.meals === 'object'
      ? (obj.meals as Record<string, unknown>)
      : {};

  const rawGratitude = Array.isArray(obj.gratitude) ? obj.gratitude : [];
  const gratitude: [string, string, string, string, string] = [
    typeof rawGratitude[0] === 'string' ? rawGratitude[0] : '',
    typeof rawGratitude[1] === 'string' ? rawGratitude[1] : '',
    typeof rawGratitude[2] === 'string' ? rawGratitude[2] : '',
    typeof rawGratitude[3] === 'string' ? rawGratitude[3] : '',
    typeof rawGratitude[4] === 'string' ? rawGratitude[4] : '',
  ];

  const rawStrokes =
    obj.strokes && typeof obj.strokes === 'object'
      ? (obj.strokes as Record<string, unknown>)
      : {};

  return {
    dateKey,
    meals: {
      am: sanitizeMealSlot(rawMeals.am, base.meals.am),
      noon: sanitizeMealSlot(rawMeals.noon, base.meals.noon),
      pm: sanitizeMealSlot(rawMeals.pm, base.meals.pm),
      bedtime: sanitizeMealSlot(rawMeals.bedtime, base.meals.bedtime),
    },
    notes: typeof obj.notes === 'string' ? obj.notes : '',
    feelings: typeof obj.feelings === 'string' ? obj.feelings : '',
    todos: Array.isArray(obj.todos) ? (obj.todos as DailyJournalEntry['todos']) : [],
    smoking: obj.smoking && typeof obj.smoking === 'object' ? {
      am: Number((obj.smoking as Record<string, unknown>).am) || 0,
      noon: Number((obj.smoking as Record<string, unknown>).noon) || 0,
      pm: Number((obj.smoking as Record<string, unknown>).pm) || 0,
      bedtime: Number((obj.smoking as Record<string, unknown>).bedtime) || 0,
    } : { am: 0, noon: 0, pm: 0, bedtime: 0 },
    gratitude,
    happyMoment: typeof obj.happyMoment === 'string' ? obj.happyMoment : '',
    strokes: {
      notes: sanitizeStrokes(rawStrokes.notes),
      highlight: sanitizeStrokes(rawStrokes.highlight),
    },
  };
}

export function buildBackupJson(store: AuroraStoreData): string {
  const payload: AuroraBackupPayload = {
    app: 'aurora-journal',
    version: 1,
    exportedAt: new Date().toISOString(),
    defaultMedLabels: {
      ...INITIAL_MED_LABELS,
      ...(store.defaultMedLabels ?? {}),
    },
    entries: store.entries,
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerJsonDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackup(
  rawText: string
):
  | {
      ok: true;
      entries: Record<string, DailyJournalEntry>;
      defaultMedLabels?: DefaultMedLabels;
      count: number;
    }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please choose a valid Aurora backup.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Unrecognized backup format.' };
  }

  const root = parsed as Record<string, unknown>;
  const rawEntries =
    root.entries && typeof root.entries === 'object' && !Array.isArray(root.entries)
      ? (root.entries as Record<string, unknown>)
      : null;

  if (!rawEntries) {
    return {
      ok: false,
      error: 'No journal entries found in this file.',
    };
  }

  const cleanEntries: Record<string, DailyJournalEntry> = {};
  for (const [key, val] of Object.entries(rawEntries)) {
    if (!DATE_KEY_RE.test(key)) continue;
    cleanEntries[key] = sanitizeEntry(key, val);
  }

  const count = Object.keys(cleanEntries).length;
  if (count === 0) {
    return {
      ok: false,
      error: 'Backup contains zero valid YYYY-MM-DD journal entries.',
    };
  }

  let defaultMedLabels: DefaultMedLabels | undefined;
  if (root.defaultMedLabels && typeof root.defaultMedLabels === 'object') {
    const m = root.defaultMedLabels as Record<string, unknown>;
    defaultMedLabels = {
      am: typeof m.am === 'string' && m.am.trim() ? m.am.trim() : INITIAL_MED_LABELS.am,
      noon:
        typeof m.noon === 'string' && m.noon.trim()
          ? m.noon.trim()
          : INITIAL_MED_LABELS.noon,
      pm: typeof m.pm === 'string' && m.pm.trim() ? m.pm.trim() : INITIAL_MED_LABELS.pm,
      bedtime:
        typeof m.bedtime === 'string' && m.bedtime.trim()
          ? m.bedtime.trim()
          : INITIAL_MED_LABELS.bedtime,
    };
  }

  return { ok: true, entries: cleanEntries, defaultMedLabels, count };
}
