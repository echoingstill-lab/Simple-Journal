// Simple Journal · Scriptable for iPhone · v1.1
// Use one device only. Keep the dedicated list private.
const web = new WebView()
await web.loadURL("https://simple-journal-mocha.vercel.app/?reminders=1")
// WKWebView also inspects the immediate value, even with a completion callback.
// Discard promises and pass only strings through completion().
async function evaluate(stage, code) {
  try {
    return await web.evaluateJavaScript("void (function(){\n" + code + "\n})();", true)
  } catch (error) {
    throw Error(stage + "失败 · v1.1 · " + error.message)
  }
}
const account = () => evaluate("读取登录状态", `
  (() => {
    const end = Date.now() + 12000
    function poll() {
      if (window.journalReminders) completion(window.journalReminders.owner)
      else if (Date.now() > end) completion("")
      else setTimeout(poll, 100)
    }
    poll()
  })()
`)
let owner = await account()
if (!owner) {
  await web.present()
  owner = await account()
}
if (!/^[a-f0-9-]{36}$/i.test(owner)) throw Error("请登录 Journal，看到「已登录」后点完成。")
const fm = FileManager.local()
const path = fm.joinPath(fm.libraryDirectory(), "journal-" + owner + ".json")
const day = d => d ? [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-") : ""
const name = "Simple Journal · " + owner.slice(0,8)
let state, list
const lists = await Calendar.forReminders()
if (fm.fileExists(path)) {
  state = JSON.parse(fm.readString(path))
  list = lists.find(l => l.identifier === state.list)
  if (!list) throw Error("找不到原清单，请检查 iCloud 和提醒事项权限。")
} else {
  if (lists.some(l => l.title === name)) throw Error("已有同名清单，请使用最初绑定的设备。")
  const ask = new Alert()
  ask.title = "连接 What I Did Today"
  ask.message = "新建私密清单 " + name + "，从今天起双向同步有日期的任务。请只在这一台设备运行。"
  ask.addAction("连接")
  ask.addCancelAction("取消")
  if (await ask.presentAlert() !== 0) throw Error("已取消")
  list = await Calendar.createForReminders(name)
  state = {list:list.identifier, start:day(new Date()), base:[], links:{}}
  fm.writeString(path, JSON.stringify(state))
}
if (!list.allowsContentModifications) throw Error("清单不可写")
const byId = new Map()
const rows = []
for (const r of await Reminder.all([list])) {
  const marker = (r.notes || "").match(/^SJ-ID: (.+)$/m)
  const id = state.links[r.identifier] || (marker && marker[1]) || ("apple-" + r.identifier)
  if (byId.has(id)) throw Error("有重复的同步标识，请检查复制的提醒事项。")
  byId.set(id, r)
  rows.push({id, title:r.title || "", day:day(r.dueDate), done:r.isCompleted})
}
const payload = JSON.stringify({owner,start:state.start,base:state.base,rows})
const result = await evaluate("同步任务", "window.journalReminders.run(JSON.parse(" + JSON.stringify(payload) + ")).then(x=>completion(JSON.stringify(x))).catch(()=>completion(''))")
if (!result) throw Error("同步未完成，请检查网络和登录状态后重试。")
const {writes,base,imported,conflicts} = JSON.parse(result)
for (const row of writes) {
  const existing = byId.get(row.id)
  const r = existing || new Reminder()
  if (!existing) r.calendar = list
  r.title = row.title
  if (day(r.dueDate) !== row.day) {
    const d = new Date(row.day + "T12:00:00")
    if (r.dueDate && r.dueDateIncludesTime) d.setHours(r.dueDate.getHours(), r.dueDate.getMinutes())
    else r.dueDateIncludesTime = false
    r.dueDate = d
  }
  r.isCompleted = row.done
  if (!/^SJ-ID: /m.test(r.notes || "")) r.notes = (r.notes ? r.notes + "\n" : "") + "SJ-ID: " + row.id
  await r.save()
  state.links[r.identifier] = row.id
}
state.base = base
fm.writeString(path, JSON.stringify(state))
const message = "写入提醒事项 " + writes.length + " 条，写入 Journal " + imported + " 条。" +
  (conflicts.length ? "\n两边都改过，未覆盖。请手动统一：\n" + conflicts.join("\n") : "")
if (config.runsInApp) {
  const alert = new Alert()
  alert.title = "Simple Journal"
  alert.message = message
  alert.addAction("好")
  await alert.presentAlert()
}
Script.setShortcutOutput(message)
Script.complete()
