import { cloud } from './cloud';
import { createEmptyEntry, INITIAL_MED_LABELS } from './data/seedEntries';
import { dailySections, flatTodoSection } from './hooks/useJournalStore';
import type { AuroraStoreData, TodoItem, TodoSection } from './types/journal';
import { toDateKey } from './utils/dateUtils';

type Row = { id: string; day: string; title: string; done: boolean; plainTitle?: true };
type Input = { owner: string; start: string; rows: Row[]; base: Row[] };
const same = (a: Row, b: Row) => a.day === b.day && a.title === b.title && a.done === b.done;
const validDay = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && toDateKey(new Date(s + 'T12:00:00')) === s;
function index(rows: Row[]) {
  const result = new Map(rows.map(r => [r.id, r]));
  if (result.size !== rows.length) throw Error('Duplicate task identity');
  return result;
}

// Operate on the private snapshot returned by sync_days. Only Row fields leave this WebView.
export function plan(store: AuroraStoreData, input: Input) {
  if (!validDay(input.start)) throw Error('Invalid start');
  const apple = index(input.rows), base = index(input.base);
  const journal = new Map<string, Row>();
  const locations = new Map<string, { section: TodoSection; item: TodoItem }>();
  for (const [day, entry] of Object.entries(store.entries)) {
    if (day < input.start || !entry?.todos) continue;
    for (const section of entry.todos.map(flatTodoSection)) {
      for (const item of section.items) {
        if (item.movedDirection || !item.text.trim()) continue;
        if (journal.has(item.id)) throw Error('Duplicate journal ID');
        journal.set(item.id, { id: item.id, day, title: item.text, done: item.done, plainTitle: true });
        locations.set(item.id, { section, item });
      }
    }
  }
  const touched = new Set<string>();
  const writes: Row[] = [], conflicts: string[] = [];
  let imported = 0;
  function edit(day: string) {
    const entry = store.entries[day] ??= createEmptyEntry(day, store.defaultMedLabels ?? INITIAL_MED_LABELS);
    if (!touched.has(day)) {
      entry.todos = dailySections(store, day).map(flatTodoSection);
      touched.add(day);
    }
    return entry.todos!;
  }
  for (const id of new Set([...journal.keys(), ...apple.keys()])) {
    const j = journal.get(id), raw = apple.get(id), previous = base.get(id);
    // Only old snapshots used a generated prefix. Compare both sides without it
    // so an Apple edit during the upgrade is preserved.
    const prefix = previous && !previous.plainTitle ? /^\[[^\]]*\] /.exec(previous.title)?.[0] : undefined;
    const b = previous && prefix ? { ...previous, title: previous.title.slice(prefix.length) } : previous;
    const a = raw && prefix && raw.title.startsWith(prefix) ? { ...raw, title: raw.title.slice(prefix.length) } : raw;
    if (b && (!a || !j)) continue; // A deletion never propagates or resurrects a task.
    if (!a && j) { writes.push(j); base.set(id, j); continue; }
    if (!a) continue;
    if (!validDay(a.day) || a.day < input.start || !a.title.trim() || typeof a.done !== 'boolean') continue;
    if (j && same(j, a)) {
      if (raw !== a) writes.push(j);
      base.set(id, j);
      continue;
    }
    if (j && b && same(a, b)) { writes.push(j); base.set(id, j); continue; }
    if (j && (!b || !same(j, b))) { conflicts.push(j.title); continue; }
    const old = locations.get(id);
    const match = !old ? /^\[([^\]]+)\]\s*([\s\S]*)$/.exec(a.title) : null;
    const title = match?.[1].trim() || old?.section.title || 'LIFE';
    const text = match?.[2] ?? a.title;
    if (!text.trim()) continue;
    const changedGroup = !old || old.section.title !== title || j?.day !== a.day;
    if (old && j && changedGroup) {
      const source = edit(j.day).find(s => s.id === old.section.id)!;
      source.items = source.items.filter(i => i.id !== id);
      if (j.day !== a.day) source.items.push({ ...old.item, id: crypto.randomUUID(),
        movedDirection: a.day > j.day ? 'next' : 'previous' });
    }
    const sections = edit(a.day);
    let target = sections.find(s => s.title.trim().toUpperCase() === title.toUpperCase());
    if (!target) {
      target = { id: crypto.randomUUID(), title, items: [] };
      sections.push(target);
    }
    if (changedGroup) target.items.push({ id, text, done: a.done });
    else Object.assign(target.items.find(i => i.id === id)!, { text, done: a.done });
    imported++;
    const normalized: Row = { id, title: text, day: a.day, done: a.done, plainTitle: true };
    if (raw !== a || !same(normalized, a) || !b) writes.push(normalized);
    base.set(id, normalized);
  }
  return { entries: Object.fromEntries([...touched].map(d => [d, store.entries[d]])),
    result: { writes, imported, conflicts, base: [...base.values()] } };
}

export function installAppleSync(owner?: string) {
  const bridge = {
    owner: owner ?? '',
    async run(input: Input) {
      if (!owner || input.owner !== owner) throw Error('Account changed');
      const { data } = await cloud!.rpc('sync_days', { account: owner, since_rev: 0 }).throwOnError();
      const { entries, result } = plan({ entries: data.entries, defaultMedLabels: data.labels }, input);
      if (Object.keys(entries).length) {
        const { data: ack } = await cloud!.rpc('sync_days', {
          account: owner, since_rev: data.revision, changes: { entries },
        }).throwOnError();
        if (ack.revision !== data.revision + 1) throw Error('Journal changed');
      }
      return result;
    },
  };
  const host = window as Window & { journalReminders?: typeof bridge };
  host.journalReminders = bridge;
  return () => { delete host.journalReminders; };
}
