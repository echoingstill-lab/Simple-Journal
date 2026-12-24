import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

test('WebView gets primitive immediate results and async string callbacks', async () => {
  const AsyncFunction = (async () => {}).constructor
  const script = new AsyncFunction('WebView', 'FileManager', 'Calendar', 'Reminder', 'Script', 'config',
    readFileSync(new URL('../public/Journal.js', import.meta.url), 'utf8'))
  const owner = crypto.randomUUID()
  const bridge = { owner: '', async run(input) {
    assert.equal(input.owner, owner)
    return { writes: [], base: [], imported: 0, conflicts: [] }
  } }
  let calls = 0
  class WebView {
    async loadURL() {}
    async present() { bridge.owner = owner }
    evaluateJavaScript(code, callback) {
      assert.equal(callback, true)
      calls++
      const { promise, resolve } = Promise.withResolvers()
      const immediate = runInNewContext(code, { window: { journalReminders: bridge }, completion: resolve })
      assert.ok(immediate === undefined || typeof immediate === 'string', 'Unsupported WebView result')
      return promise.then(value => { assert.equal(typeof value, 'string'); return value })
    }
  }
  const fm = { libraryDirectory() {}, joinPath() {}, fileExists: () => true, writeString() {},
    readString: () => JSON.stringify({ list: 'one', start: '2026-12-24', links: {}, base: [] }) }
  await script(WebView, { local: () => fm }, { forReminders: () => [
    { identifier: 'one', allowsContentModifications: true },
  ] }, { all: () => [] }, { setShortcutOutput() {}, complete() {} }, {})
  assert.equal(calls, 3)
})
