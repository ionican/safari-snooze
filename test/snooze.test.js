const test = require("node:test");
const assert = require("node:assert");
const { wakeTime } = require("../extension/snooze.js");

const at = (s) => new Date(s);
const iso = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };

test("evening before 18:00 is today", () => assert.equal(iso(wakeTime("evening", at("2026-10-21T09:00:00"))), "2026-10-21 18:00"));
test("evening after 18:00 is tomorrow", () => assert.equal(iso(wakeTime("evening", at("2026-10-21T19:30:00"))), "2026-10-22 18:00"));
test("tomorrow morning", () => assert.equal(iso(wakeTime("tomorrow", at("2026-10-21T23:59:00"))), "2026-10-22 08:00"));
test("next week from Wednesday", () => assert.equal(iso(wakeTime("nextweek", at("2026-10-21T09:00:00"))), "2026-10-26 08:00"));
test("next week from Monday is the following Monday", () => assert.equal(iso(wakeTime("nextweek", at("2026-10-26T07:00:00"))), "2026-11-02 08:00"));
test("next week from Sunday", () => assert.equal(iso(wakeTime("nextweek", at("2026-10-25T12:00:00"))), "2026-10-26 08:00"));
test("tomorrow across BST end keeps 08:00 local", () => assert.equal(iso(wakeTime("tomorrow", at("2026-10-24T22:00:00"))), "2026-10-25 08:00"));
