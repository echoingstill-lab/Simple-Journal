import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('Reminders sync is scoped, repeatable and conflict safe', async () => {
  const server = await createServer({
    configFile: false, optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false },
    plugins: [{ name: 'fixture', resolveId(id) { if (id === '../firebase') return 'virtual:db'; },
      load(id) { if (id === 'virtual:db') return 'export const db={}, OperationType={},handleFirestoreError=()=>{}'; } }],
  });
  try {
    const { plan } = await server.ssrLoadModule('/src/appleSync.ts');
    const start = '2026-12-24', next = '2026-12-25';
    const item = { id: 'a', text: 'walk', done: false };
    const entry = { dateKey: start, notes: 'PRIVATE', feelings: 'PRIVATE', todos: [
      { id: 's', title: 'LIFE', items: [item, { ...item, id: 'old', movedDirection: 'next' }] },
    ] };
    const store = { entries: { [start]: entry, '2026-12-21': { ...entry } } };
    const input = { start, rows: [], base: [] };
    const first = plan(store, input).result;
    assert.equal(first.writes.length, 1);
    assert.ok(!JSON.stringify(first).includes('PRIVATE'));
    const baseline = { start, rows: first.writes, base: first.base };
    assert.equal(first.writes[0].title, 'walk');
    const legacy = [{ id: 'a', title: '[LIFE] walk', day: start, done: false }];
    const upgrade = plan(structuredClone(store), { start, rows: legacy, base: legacy });
    assert.deepEqual(upgrade.entries, {});
    assert.deepEqual(upgrade.result.writes, first.writes);
    const edited = plan(structuredClone(store), { start, base: legacy,
      rows: [{ ...legacy[0], title: '[LIFE] run', done: true }] });
    assert.equal(edited.result.writes[0].title, 'run');
    assert.equal(edited.entries[start].todos[0].items[0].done, true);
    const work = structuredClone(store);
    work.entries[start].todos[0].title = 'WORK & STUDY';
    const checked = plan(work, { ...baseline, rows: [{ ...first.writes[0], done: true }] });
    const original = checked.entries[start].todos.find((section: { id: string }) => section.id === 's');
    assert.equal(original.title, 'WORK & STUDY');
    assert.equal(original.items[0].done, true);
    assert.equal(plan(store, baseline).result.writes.length, 0);
    assert.equal(plan(store, { ...baseline, rows: [] }).result.writes.length, 0);
    item.text = 'edited';
    assert.equal(plan(store, baseline).result.writes[0].title, 'edited');
    const change = { ...baseline, rows: [{ ...first.writes[0], day: next, done: true }] };
    assert.equal(plan(store, change).result.conflicts.length, 1);
    item.text = 'walk';
    const moved = plan(store, change);
    assert.equal(moved.entries[start].notes, 'PRIVATE');
    assert.equal(moved.entries[start].todos[0].items.at(-1).movedDirection, 'next');
    assert.equal(moved.entries[next].todos[0].items[0].done, true);
    assert.equal(plan(store, { ...change, base: moved.result.base }).result.imported, 0);
    const added = plan(store, { ...input, rows: [{ id: 'b', title: 'read', day: start, done: false }] });
    assert.equal(added.entries[start].todos[0].items.at(-1).text, 'read');
    assert.equal(added.entries[start].feelings, 'PRIVATE');
  } finally { await server.close(); }
});
