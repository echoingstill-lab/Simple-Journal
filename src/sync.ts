import type { AuroraStoreData } from './types/journal';

export type Snapshot = { revision: number; content: AuroraStoreData };
export type Draft = { base: Snapshot; local: AuroraStoreData };

// JSONB may return object keys in a different order. Arrays keep their order.
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(k => Object.hasOwn(b, k) && same(Reflect.get(a, k), Reflect.get(b, k)));
}

export function reconcile(draft: Draft, remote: Snapshot, prefer?: 'local' | 'remote') {
  const conflicts: string[] = [];
  function merge(base: unknown, local: unknown, cloud: unknown, path: string): unknown {
    if (same(local, cloud) || same(base, cloud)) return local;
    if (same(base, local)) return cloud;
    // A stroke sequence is atomic. Gratitude slots can be merged individually.
    if (Array.isArray(local) && Array.isArray(cloud) && path.endsWith('.gratitude')) {
      return local.map((v, i) => merge(Array.isArray(base) ? base[i] : undefined, v, cloud[i], path + '.' + i));
    }
    if (local && cloud && typeof local === 'object' && typeof cloud === 'object'
        && !Array.isArray(local) && !Array.isArray(cloud)) {
      const result: Record<string, unknown> = Object.create(null);
      for (const k of new Set([...Object.keys(local), ...Object.keys(cloud)])) {
        const value = merge(base && typeof base === 'object' ? Reflect.get(base, k) : undefined,
          Reflect.get(local, k), Reflect.get(cloud, k), path ? path + '.' + k : k);
        if (value !== undefined) result[k] = value;
      }
      return result;
    }
    conflicts.push(path);
    return prefer === 'remote' ? cloud : local;
  }
  const content = merge(draft.base.content, draft.local, remote.content, '') as AuroraStoreData;
  return { content, conflicts, changed: !same(content, remote.content) };
}
type Changes = {
  revision: number;
  labels: AuroraStoreData['defaultMedLabels'] | null;
  entries: Record<string, AuroraStoreData['entries'][string] | null>;
};

export function changedDays(before: AuroraStoreData, after: AuroraStoreData) {
  const entries: Changes['entries'] = {};
  for (const date of new Set([...Object.keys(before.entries), ...Object.keys(after.entries)])) {
    if (!same(before.entries[date], after.entries[date])) entries[date] = after.entries[date] ?? null;
  }
  return { entries, labels: same(before.defaultMedLabels, after.defaultMedLabels) ? undefined : after.defaultMedLabels };
}

export function applyDays(base: Snapshot, changes: Changes): Snapshot {
  if (!Number.isSafeInteger(changes.revision) || changes.revision < base.revision) {
    throw new Error('Invalid journal revision');
  }
  if (base.revision === changes.revision) return base;
  const entries = { ...base.content.entries };
  for (const [date, entry] of Object.entries(changes.entries)) {
    if (entry === null) delete entries[date];
    else if (entry.dateKey === date) entries[date] = entry;
    else throw new Error('Invalid journal date');
  }
  return { revision: changes.revision, content: {
    entries, defaultMedLabels: changes.labels ?? base.content.defaultMedLabels,
  } };
}
