import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile } from '../src/sync.ts';
import type { AuroraStoreData, DailyJournalEntry } from '../src/types/journal.ts';

function day(notes: string, happyMoment = ''): AuroraStoreData {
  return { entries: { '2026-12-18': { notes, happyMoment, gratitude: ['', '', '', '', 'old'] } as DailyJournalEntry } };
}
const base = { revision: 1, content: day('old') };
const local = day('phone');
test('separate edits survive', () => {
  const result = reconcile({base, local}, {revision: 2, content: day('old', 'tablet')});
  assert.equal(result.conflicts.length, 0);
  assert.equal(result.content.entries['2026-12-18'].notes, 'phone');
  assert.equal(result.content.entries['2026-12-18'].happyMoment, 'tablet');
  assert.equal(result.content.entries['2026-12-18'].gratitude[4], 'old');
});
test('conflicting edits require resolution', () => {
  const remote = {revision: 2, content: day('tablet')};
  assert.deepEqual(reconcile({base, local}, remote).conflicts, ['entries.2026-12-18.notes']);
  assert.equal(reconcile({base, local}, remote, 'remote').changed, false);
  assert.equal(reconcile({base, local}, remote, 'local').content.entries['2026-12-18'].notes, 'phone');
});
test('offline delete conflicts with edit, and clean devices follow cloud deletion', () => {
  const remote = {revision: 2, content: {entries:{}}};
  assert.equal(reconcile({base, local}, remote).conflicts.length, 1);
  assert.equal(reconcile({base, local:base.content}, remote).changed, false);
});
test('retry after lost write acknowledgement is idempotent', () => {
  assert.equal(reconcile({base, local}, {revision: 2, content: local}).changed, false);
});
