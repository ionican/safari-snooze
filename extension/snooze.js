// Wake-time rules, shared by the background script and the tests.

const SNOOZE_OPTIONS = [
  { id: "evening", title: "This evening (18:00)" },
  { id: "tomorrow", title: "Tomorrow morning (08:00)" },
  { id: "nextweek", title: "Next week (Monday 08:00)" },
  // Spike only: proves the alarm path without waiting hours.
  { id: "test1min", title: "In 1 minute (test)" },
];

// Returns the wake time in ms since the epoch, in the Mac's local time zone.
function wakeTime(optionId, now = new Date()) {
  const d = new Date(now.getTime());
  switch (optionId) {
    case "evening":
      d.setHours(18, 0, 0, 0);
      if (d <= now) d.setDate(d.getDate() + 1);
      break;
    case "tomorrow":
      d.setDate(d.getDate() + 1);
      d.setHours(8, 0, 0, 0);
      break;
    case "nextweek": {
      const daysToMonday = (1 - d.getDay() + 7) % 7 || 7;
      d.setDate(d.getDate() + daysToMonday);
      d.setHours(8, 0, 0, 0);
      break;
    }
    case "test1min":
      return now.getTime() + 60_000;
    default:
      throw new Error(`Unknown snooze option: ${optionId}`);
  }
  return d.getTime();
}

if (typeof module !== "undefined") module.exports = { SNOOZE_OPTIONS, wakeTime };
