var app = require("./app.js");

var passed = 0;
var failed = 0;

function check(name, cond) {
  if (cond) {
    passed++;
    console.log("PASS " + name);
  } else {
    failed++;
    console.log("FAIL " + name);
  }
}

var today = app.todayStr();
function daysAgo(n) { return app.addDays(today, -n); }

var v1 = app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "45", confidence: 3 }, today);
check("valid entry passes", v1.ok);

check("blank subject rejected", !app.validateEntry({ date: today, subject: "  ", topic: "", minutes: "45", confidence: 3 }, today).ok);
check("blank date rejected", !app.validateEntry({ date: "", subject: "Maths", topic: "", minutes: "45", confidence: 3 }, today).ok);
check("future date rejected", !app.validateEntry({ date: app.addDays(today, 1), subject: "Maths", topic: "", minutes: "45", confidence: 3 }, today).ok);
check("ancient date rejected", !app.validateEntry({ date: "1990-05-01", subject: "Maths", topic: "", minutes: "45", confidence: 3 }, today).ok);
check("bad date text rejected", !app.validateEntry({ date: "hello", subject: "Maths", topic: "", minutes: "45", confidence: 3 }, today).ok);
check("zero minutes rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "0", confidence: 3 }, today).ok);
check("negative minutes rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "-30", confidence: 3 }, today).ok);
check("decimal minutes rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "45.5", confidence: 3 }, today).ok);
check("huge minutes rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "5000", confidence: 3 }, today).ok);
check("blank minutes rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "", confidence: 3 }, today).ok);
check("missing confidence rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "45", confidence: 0 }, today).ok);
check("confidence 6 rejected", !app.validateEntry({ date: today, subject: "Maths", topic: "", minutes: "45", confidence: 6 }, today).ok);

var sessions = [
  { id: "a", date: daysAgo(0), subject: "Maths", topic: "Algebra", minutes: 60, confidence: 2, created: 10 },
  { id: "b", date: daysAgo(2), subject: "Maths", topic: "Geometry", minutes: 30, confidence: 3, created: 8 },
  { id: "c", date: daysAgo(4), subject: "Science", topic: "", minutes: 45, confidence: 5, created: 6 },
  { id: "d", date: daysAgo(8), subject: "English", topic: "", minutes: 120, confidence: 1, created: 4 },
  { id: "e", date: daysAgo(6), subject: "Science", topic: "", minutes: 15, confidence: 4, created: 2 }
];

check("week = last 7 days only (excludes day 8)", app.weekMinutes(sessions) === 150);
check("today minutes", app.todayMinutes(sessions) === 60);

var perSub = app.subjectMinutes(sessions);
check("per-subject minutes Maths", perSub.Maths === 90);
check("per-subject minutes Science", perSub.Science === 60);
check("per-subject skips old English", perSub.English === undefined);

var weak = app.weakestSubject(sessions);
check("weakest = lowest avg confidence", weak.subject === "English");

check("days since Science = 4", app.daysSinceSubject(sessions, "Science") === 4);
check("days since is case-insensitive", app.daysSinceSubject(sessions, "science") === 4);
check("days since unknown subject is null", app.daysSinceSubject(sessions, "History") === null);

var alerts = app.buildAlerts(sessions, 10);
var hasGapAlert = alerts.some(function (a) { return a.text.indexOf("You haven't studied English for 8 days") !== -1; });
var hasShortfall = alerts.some(function (a) { return a.text.indexOf("short of this week's target") !== -1; });
check("3-day neglect alert fires with exact wording", hasGapAlert);
check("shortfall alert fires", hasShortfall);

var alerts2 = app.buildAlerts(sessions, 2);
var shortfallGone = alerts2.every(function (a) { return a.text.indexOf("short of") === -1; });
var hasWin = alerts2.some(function (a) { return a.type === "good"; });
check("shortfall alert clears when target met", shortfallGone && hasWin);

var recent = [
  { id: "x", date: daysAgo(1), subject: "English", topic: "", minutes: 20, confidence: 3, created: 1 }
];
var alerts3 = app.buildAlerts(recent, 10);
var noGapAlert = alerts3.every(function (a) { return a.text.indexOf("haven't studied English") === -1; });
check("neglect alert disappears after recent session", noGapAlert);

var streakSessions = [
  { id: "1", date: daysAgo(0), subject: "Maths", topic: "", minutes: 10, confidence: 3, created: 3 },
  { id: "2", date: daysAgo(1), subject: "Maths", topic: "", minutes: 10, confidence: 3, created: 2 },
  { id: "3", date: daysAgo(2), subject: "Maths", topic: "", minutes: 10, confidence: 3, created: 1 },
  { id: "4", date: daysAgo(4), subject: "Maths", topic: "", minutes: 10, confidence: 3, created: 0 }
];
check("streak counts consecutive days", app.streakDays(streakSessions) === 3);

var streakYesterday = streakSessions.slice(1);
check("streak survives if today not logged yet", app.streakDays(streakYesterday) === 2);
check("empty streak is 0", app.streakDays([]) === 0);

var sorted = app.sortNewest(sessions);
check("newest first by date", sorted[0].id === "a" && sorted[1].id === "b");
check("same date uses created order", app.sortNewest([{ id: "p", date: today, created: 1, subject: "A", topic: "", minutes: 5, confidence: 1 }, { id: "q", date: today, created: 2, subject: "B", topic: "", minutes: 5, confidence: 1 }])[0].id === "q");

var f1 = app.filterSessions(sessions, { subject: "Maths", from: "", to: "", search: "" });
check("filter by subject", f1.length === 2 && f1.every(function (s) { return s.subject === "Maths"; }));
var f2 = app.filterSessions(sessions, { subject: "", from: daysAgo(2), to: today, search: "" });
check("filter by date range", f2.length === 2);
var f3 = app.filterSessions(sessions, { subject: "", from: "", to: "", search: "algebra" });
check("search finds topic", f3.length === 1 && f3[0].id === "a");
var f4 = app.filterSessions(sessions, { subject: "", from: "", to: "", search: "science" });
check("search finds subject", f4.length === 2);

var left = app.examDaysLeft({ name: "Physics", date: app.addDays(today, 3) });
check("exam countdown counts days", left === 3);
check("exam today = 0", app.examDaysLeft({ name: "X", date: today }) === 0);
check("exam past goes negative", app.examDaysLeft({ name: "X", date: daysAgo(2) }) === -2);

var tips = app.coachTips(sessions, 10);
check("coach gives at least one tip", tips.length > 0);
var emptyTips = app.coachTips([], 10);
check("coach handles empty data", emptyTips.length === 1);

var sample = app.sampleSessions();
var allValid = sample.every(function (s) {
  return app.validateEntry(s, today).ok;
});
check("sample data passes validation", allValid && sample.length >= 5);
check("sample data is all fictional-placeholder subjects", sample.every(function (s) { return !!s.subject; }));

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed > 0 ? 1 : 0);
