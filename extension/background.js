/* global SNOOZE_OPTIONS, wakeTime */
const api = globalThis.browser ?? globalThis.chrome;

const PARENT_ID = "snooze";
const ALARM_PREFIX = "wake:";
const DIAG_LIMIT = 20;

// Runs storage read-modify-write tasks one at a time. Without this, an alarm
// that wakes the background page triggers both the load-time and the alarm
// wakeDue calls, each reads the same list, and the tab opens twice.
let queue = Promise.resolve();
function serial(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

async function getSnoozed() {
  const { snoozed = [] } = await api.storage.local.get("snoozed");
  return snoozed;
}

async function setSnoozed(snoozed) {
  await api.storage.local.set({ snoozed });
}

// Spike diagnostics: records what Safari reports on each right-click.
async function logDiag(entry) {
  const { diag = [] } = await api.storage.local.get("diag");
  diag.unshift({ at: new Date().toISOString(), ...entry });
  await api.storage.local.set({ diag: diag.slice(0, DIAG_LIMIT) });
}

// Menu rebuilds get their own queue so a snooze never waits behind them.
let menuQueue = Promise.resolve();
function rebuildMenus() {
  menuQueue = menuQueue.then(buildMenus, buildMenus).catch(() => {});
}

async function buildMenus() {
  await api.contextMenus.removeAll();
  // Safari: child items do not inherit contexts from their parent.
  api.contextMenus.create({ id: PARENT_ID, title: "Snooze", contexts: ["tab"] });
  for (const opt of SNOOZE_OPTIONS) {
    api.contextMenus.create({ id: opt.id, parentId: PARENT_ID, title: opt.title, contexts: ["tab"] });
  }
}

// Saves an already-closed tab to the snooze list. If the save fails, reopens
// the tab rather than lose it.
async function saveSnooze(item, closed, pageAgeMs) {
  try {
    const snoozed = await getSnoozed();
    snoozed.push(item);
    await setSnoozed(snoozed);
  } catch (err) {
    await closed.catch(() => {});
    await api.tabs.create({ url: item.url, active: true });
    throw err;
  }
  api.alarms.create(ALARM_PREFIX + item.id, { when: item.wake });
  const closeMs = await closed.catch(() => null);
  // page_age_ms near zero means the click had to start the background page.
  await logDiag({ event: "snooze", close_ms: closeMs, save_ms: Date.now() - item.snoozedAt, page_age_ms: pageAgeMs });
}

// Opens every due tab. Runs on each alarm and on startup, so tabs that fell
// due while Safari was closed reopen without relying on missed alarms firing.
async function wakeDue(reason) {
  const now = Date.now();
  const snoozed = await getSnoozed();
  const due = snoozed.filter((s) => s.wake <= now);
  if (due.length === 0) return;
  await setSnoozed(snoozed.filter((s) => s.wake > now));
  for (const s of due) {
    await api.tabs.create({ url: s.url, active: false });
    api.alarms.clear(ALARM_PREFIX + s.id);
  }
  await logDiag({ event: "wake", reason, count: due.length, late_ms: due.map((s) => now - s.wake) });
}

// Re-registers alarms for future items in case Safari dropped them.
async function rearm() {
  const snoozed = await getSnoozed();
  for (const s of snoozed) {
    if (s.wake > Date.now()) api.alarms.create(ALARM_PREFIX + s.id, { when: s.wake });
  }
}

api.contextMenus.onClicked.addListener((info, tab) => {
  if (!SNOOZE_OPTIONS.some((o) => o.id === info.menuItemId)) return;
  // A blank or start-page tab reports no URL; there is nothing to reopen.
  if (!tab?.url) return;
  const pageAgeMs = Math.round(performance.now());
  const item = {
    id: crypto.randomUUID(),
    url: tab.url,
    title: tab.title || tab.url,
    wake: wakeTime(info.menuItemId),
    snoozedAt: Date.now(),
  };
  // Close the tab before saving, outside the queue, so it goes at once even
  // while start-up work is still queued.
  const closed = api.tabs.remove(tab.id).then(() => Date.now() - item.snoozedAt);
  serial(() => saveSnooze(item, closed, pageAgeMs));
});

api.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith(ALARM_PREFIX)) serial(() => wakeDue("alarm"));
});

api.action.onClicked.addListener(() => {
  api.tabs.create({ url: api.runtime.getURL("list.html") });
});

api.runtime.onStartup.addListener(() =>
  serial(async () => {
    await logDiag({ event: "startup" });
    await wakeDue("startup");
    await rearm();
  }),
);

// Safari drops the menu on an extension update after the load-time build has
// run, so rebuild it here too.
api.runtime.onInstalled.addListener(() => {
  rebuildMenus();
  serial(() => logDiag({ event: "installed" }));
});

rebuildMenus();
serial(() => wakeDue("load"));
