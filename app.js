var STORE_KEY = "studysprint.sessions";
var GOAL_KEY = "studysprint.goalHours";
var EXAM_KEY = "studysprint.exam";
var DEFAULT_GOAL = 10;

function pad2(n) {
  return (n < 10 ? "0" : "") + n;
}

function dateStr(d) {
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

function todayStr() {
  return dateStr(new Date());
}

function parseDay(s) {
  var parts = s.split("-");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function addDays(s, n) {
  var d = parseDay(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
}

function last7Days() {
  var days = [];
  for (var i = 6; i >= 0; i--) {
    days.push(addDays(todayStr(), -i));
  }
  return days;
}

function prettyDate(s) {
  var d = parseDay(s);
  var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return names[d.getDay()] + ", " + d.getDate() + " " + months[d.getMonth()];
}

function fmtMinutes(mins) {
  if (mins < 60) return mins + " min";
  var h = Math.floor(mins / 60);
  var m = mins % 60;
  if (m === 0) return h + " h";
  return h + " h " + m + " min";
}

function fmtHours(mins) {
  var h = mins / 60;
  return (Math.round(h * 10) / 10) + "";
}

function cleanText(s) {
  return (s || "").trim().replace(/\s+/g, " ");
}

function validateEntry(entry, today) {
  var errors = {};
  var date = cleanText(entry.date);
  var subject = cleanText(entry.subject);
  var topic = cleanText(entry.topic);
  var minutes = Number(entry.minutes);
  var confidence = Number(entry.confidence);

  if (!date) {
    errors.date = "Please pick a date.";
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(parseDay(date).getTime())) {
    errors.date = "That date does not look right.";
  } else if (date > today) {
    errors.date = "Date cannot be in the future.";
  } else if (date < "2000-01-01") {
    errors.date = "That date is too old to be real.";
  }

  if (!subject) {
    errors.subject = "Please write the subject.";
  } else if (subject.length > 40) {
    errors.subject = "Subject name is too long.";
  }

  if (topic.length > 60) {
    errors.topic = "Topic is too long.";
  }

  if (entry.minutes === "" || entry.minutes === null || entry.minutes === undefined) {
    errors.minutes = "Please enter the minutes.";
  } else if (isNaN(minutes) || !isFinite(minutes)) {
    errors.minutes = "Minutes must be a number.";
  } else if (minutes <= 0) {
    errors.minutes = "Minutes must be more than 0.";
  } else if (minutes > 1440) {
    errors.minutes = "A day only has 1440 minutes.";
  } else if (Math.floor(minutes) !== minutes) {
    errors.minutes = "Use whole minutes only.";
  }

  if (!confidence || isNaN(confidence) || confidence < 1 || confidence > 5) {
    errors.confidence = "Pick a confidence from 1 to 5.";
  }

  return { ok: Object.keys(errors).length === 0, errors: errors };
}

function weekSessions(sessions) {
  var days = last7Days();
  return sessions.filter(function (s) {
    return days.indexOf(s.date) !== -1;
  });
}

function weekMinutes(sessions) {
  return weekSessions(sessions).reduce(function (sum, s) {
    return sum + s.minutes;
  }, 0);
}

function todayMinutes(sessions) {
  var t = todayStr();
  return sessions.filter(function (s) {
    return s.date === t;
  }).reduce(function (sum, s) {
    return sum + s.minutes;
  }, 0);
}

function subjectMinutes(sessions) {
  var map = {};
  weekSessions(sessions).forEach(function (s) {
    map[s.subject] = (map[s.subject] || 0) + s.minutes;
  });
  return map;
}

function weakestSubject(sessions) {
  var stats = {};
  sessions.forEach(function (s) {
    if (!stats[s.subject]) stats[s.subject] = { total: 0, count: 0, minutes: 0 };
    stats[s.subject].total += s.confidence;
    stats[s.subject].count += 1;
    stats[s.subject].minutes += s.minutes;
  });
  var weakest = null;
  Object.keys(stats).forEach(function (name) {
    var avg = stats[name].total / stats[name].count;
    if (!weakest || avg < weakest.avg || (avg === weakest.avg && stats[name].minutes < weakest.minutes)) {
      weakest = { subject: name, avg: avg, minutes: stats[name].minutes };
    }
  });
  return weakest;
}

function daysSinceSubject(sessions, subject) {
  var best = null;
  sessions.forEach(function (s) {
    if (s.subject.toLowerCase() === subject.toLowerCase()) {
      if (!best || s.date > best) best = s.date;
    }
  });
  if (!best) return null;
  var diff = parseDay(todayStr()) - parseDay(best);
  return Math.round(diff / 86400000);
}

function allSubjects(sessions) {
  var seen = {};
  var list = [];
  sessions.forEach(function (s) {
    var key = s.subject.toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      list.push(s.subject);
    }
  });
  return list.sort(function (a, b) {
    return a.toLowerCase() < b.toLowerCase() ? -1 : 1;
  });
}

function buildAlerts(sessions, goalHours) {
  var alerts = [];
  var subjects = allSubjects(sessions);

  subjects.forEach(function (subject) {
    var gap = daysSinceSubject(sessions, subject);
    if (gap !== null && gap >= 3) {
      alerts.push({
        type: "warn",
        icon: "⏰",
        text: "You haven't studied " + subject + " for " + gap + " day" + (gap === 1 ? "" : "s") + ". Time to revise it!"
      });
    }
  });

  var goalMins = goalHours * 60;
  var done = weekMinutes(sessions);
  if (done < goalMins) {
    var left = goalMins - done;
    alerts.push({
      type: "info",
      icon: "🎯",
      text: "You're " + fmtHours(left) + " hour" + (left === 60 ? "" : "s") + " short of this week's target."
    });
  } else if (goalMins > 0) {
    alerts.push({
      type: "good",
      icon: "🎉",
      text: "Weekly target reached! You studied " + fmtHours(done) + " hours in the last 7 days."
    });
  }

  if (sessions.length > 0 && todayMinutes(sessions) === 0) {
    alerts.push({
      type: "info",
      icon: "📖",
      text: "No study logged today yet. Even 20 minutes keeps the streak alive."
    });
  }

  return alerts;
}

function streakDays(sessions) {
  var daysWithStudy = {};
  sessions.forEach(function (s) {
    daysWithStudy[s.date] = true;
  });
  var cursor = todayStr();
  if (!daysWithStudy[cursor]) cursor = addDays(cursor, -1);
  var streak = 0;
  while (daysWithStudy[cursor]) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function coachTips(sessions, goalHours) {
  var tips = [];
  if (sessions.length === 0) {
    tips.push("Add your first study session and the coach will start giving tips from your own data.");
    return tips;
  }

  var weak = weakestSubject(sessions);
  if (weak && weak.avg <= 3) {
    tips.push(weak.subject + " has your lowest confidence (" + (Math.round(weak.avg * 10) / 10) + "/5). Revise its basics before new topics.");
  }

  var perSubject = subjectMinutes(sessions);
  var names = Object.keys(perSubject);
  if (names.length >= 2) {
    var top = names[0];
    names.forEach(function (n) {
      if (perSubject[n] > perSubject[top]) top = n;
    });
    var share = Math.round((perSubject[top] / weekMinutes(sessions)) * 100);
    if (share >= 60) {
      tips.push(share + "% of this week's time went to " + top + ". Spread some time to other subjects too.");
    }
  }

  var goalMins = goalHours * 60;
  var done = weekMinutes(sessions);
  if (done < goalMins) {
    var daysLeft = 0;
    var t = todayStr();
    last7Days().forEach(function (d) {
      if (d >= t) daysLeft += 1;
    });
    var perDay = Math.ceil((goalMins - done) / daysLeft);
    tips.push("To hit this week's target, study about " + fmtMinutes(perDay) + " per day for the rest of the week.");
  }

  var best = null;
  sessions.forEach(function (s) {
    if (!best || s.minutes > best.minutes) best = s;
  });
  if (best && best.minutes >= 90) {
    tips.push("Your longest session was " + fmtMinutes(best.minutes) + " of " + best.subject + ". Long blocks work for you, keep one daily.");
  }

  if (tips.length === 0) {
    tips.push("Good balance this week. Keep the streak going and raise your goal when it feels easy.");
  }
  return tips;
}

function examDaysLeft(exam) {
  if (!exam || !exam.date) return null;
  var diff = parseDay(exam.date) - parseDay(todayStr());
  return Math.round(diff / 86400000);
}

function sortNewest(sessions) {
  return sessions.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.created - a.created;
  });
}

function filterSessions(sessions, filters) {
  var q = cleanText(filters.search).toLowerCase();
  return sortNewest(sessions).filter(function (s) {
    if (filters.subject && s.subject !== filters.subject) return false;
    if (filters.from && s.date < filters.from) return false;
    if (filters.to && s.date > filters.to) return false;
    if (q) {
      var hay = (s.subject + " " + (s.topic || "")).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
}

function loadSessions() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    var data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (e) {
    return [];
  }
}

function saveSessions(sessions) {
  localStorage.setItem(STORE_KEY, JSON.stringify(sessions));
}

function loadGoal() {
  var g = Number(localStorage.getItem(GOAL_KEY));
  return g > 0 ? g : DEFAULT_GOAL;
}

function loadExam() {
  try {
    return JSON.parse(localStorage.getItem(EXAM_KEY)) || null;
  } catch (e) {
    return null;
  }
}

function sampleSessions() {
  var t = todayStr();
  return [
    { id: "s1", date: addDays(t, -6), subject: "Maths", topic: "Algebra", minutes: 45, confidence: 3, created: 1 },
    { id: "s2", date: addDays(t, -6), subject: "Science", topic: "Chemical reactions", minutes: 30, confidence: 4, created: 2 },
    { id: "s3", date: addDays(t, -5), subject: "Maths", topic: "Geometry", minutes: 60, confidence: 2, created: 3 },
    { id: "s4", date: addDays(t, -4), subject: "English", topic: "Essay writing", minutes: 40, confidence: 4, created: 4 },
    { id: "s5", date: addDays(t, -3), subject: "Maths", topic: "Trigonometry", minutes: 50, confidence: 3, created: 5 },
    { id: "s6", date: addDays(t, -2), subject: "Science", topic: "Light - reflection", minutes: 35, confidence: 2, created: 6 },
    { id: "s7", date: addDays(t, -2), subject: "Hindi", topic: "Vyakaran", minutes: 25, confidence: 5, created: 7 },
    { id: "s8", date: addDays(t, -1), subject: "Science", topic: "Acids and bases", minutes: 55, confidence: 3, created: 8 },
    { id: "s9", date: addDays(t, -1), subject: "Maths", topic: "Statistics", minutes: 40, confidence: 2, created: 9 },
    { id: "s10", date: t, subject: "English", topic: "Reading comprehension", minutes: 30, confidence: 4, created: 10 }
  ];
}

var state = {
  sessions: [],
  goalHours: DEFAULT_GOAL,
  exam: null,
  view: "dashboard",
  editId: null,
  confidence: 0,
  filters: { subject: "", from: "", to: "", search: "" },
  timer: { total: 25 * 60, left: 25 * 60, running: false, tick: null, choice: 25 }
};

function $(id) {
  return document.getElementById(id);
}

function esc(s) {
  var div = document.createElement("div");
  div.textContent = s == null ? "" : String(s);
  return div.innerHTML;
}

function toast(msg) {
  var el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(function () {
    el.classList.add("hidden");
  }, 2600);
}

function renderDashboard() {
  var weekMins = weekMinutes(state.sessions);
  var goalMins = state.goalHours * 60;
  var pct = goalMins > 0 ? Math.min(100, Math.round((weekMins / goalMins) * 100)) : 0;

  $("weekHours").textContent = fmtHours(weekMins);
  $("goalHoursLabel").textContent = state.goalHours;
  $("goalProgress").style.width = pct + "%";
  $("goalProgress").classList.toggle("done", pct >= 100);
  $("goalSubText").textContent = pct + "% of weekly target";

  var weak = weakestSubject(state.sessions);
  if (weak) {
    $("weakestSubject").textContent = weak.subject;
    $("weakestSubText").textContent = "avg confidence " + (Math.round(weak.avg * 10) / 10) + "/5";
  } else {
    $("weakestSubject").textContent = "-";
    $("weakestSubText").textContent = "log a session to see";
  }

  var todayM = todayMinutes(state.sessions);
  $("todayMinutes").innerHTML = todayM + "<small> min</small>";
  $("todaySubText").textContent = todayM > 0 ? "logged today, nice" : "nothing logged yet";

  var left = examDaysLeft(state.exam);
  if (left === null) {
    $("examDays").textContent = "-";
    $("examSubText").textContent = "set an exam below";
  } else if (left < 0) {
    $("examDays").textContent = "done";
    $("examSubText").textContent = state.exam.name + " was " + Math.abs(left) + " days ago";
  } else if (left === 0) {
    $("examDays").textContent = "today!";
    $("examSubText").textContent = state.exam.name + " - all the best";
  } else {
    $("examDays").textContent = left + " day" + (left === 1 ? "" : "s");
    $("examSubText").textContent = "left for " + state.exam.name;
  }

  $("streakCount").textContent = streakDays(state.sessions);

  renderChart();
  renderAlerts();
  renderCoach();
  renderSettings();
  renderSubjects();
  $("sampleCard").classList.toggle("hidden", state.sessions.length > 0);
}

function renderChart() {
  var perSubject = subjectMinutes(state.sessions);
  var names = Object.keys(perSubject).sort(function (a, b) {
    return perSubject[b] - perSubject[a];
  });
  var box = $("subjectChart");
  box.innerHTML = "";
  $("chartEmpty").classList.toggle("hidden", names.length > 0);
  if (names.length === 0) return;

  var max = perSubject[names[0]];
  names.forEach(function (name) {
    var row = document.createElement("div");
    row.className = "bar-row";
    var width = Math.max(4, Math.round((perSubject[name] / max) * 100));
    row.innerHTML =
      '<span class="bar-name" title="' + esc(name) + '">' + esc(name) + "</span>" +
      '<span class="bar-track"><span class="bar-fill" data-w="' + width + '"></span></span>' +
      '<span class="bar-value">' + fmtMinutes(perSubject[name]) + "</span>";
    box.appendChild(row);
  });
  requestAnimationFrame(function () {
    box.querySelectorAll(".bar-fill").forEach(function (bar) {
      bar.style.width = bar.getAttribute("data-w") + "%";
    });
  });
}

function renderAlerts() {
  var alerts = buildAlerts(state.sessions, state.goalHours);
  var box = $("alerts");
  box.innerHTML = "";
  alerts.forEach(function (a) {
    var el = document.createElement("div");
    el.className = "alert " + a.type;
    el.innerHTML = '<span class="alert-icon">' + a.icon + "</span><span>" + esc(a.text) + "</span>";
    box.appendChild(el);
  });
}

function renderCoach() {
  var tips = coachTips(state.sessions, state.goalHours);
  var list = $("coachTips");
  list.innerHTML = "";
  tips.forEach(function (tip) {
    var li = document.createElement("li");
    li.textContent = tip;
    list.appendChild(li);
  });
}

function renderSettings() {
  $("goalInput").value = state.goalHours;
  if (state.exam) {
    $("examNameInput").value = state.exam.name;
    $("examDateInput").value = state.exam.date;
    $("clearExamBtn").classList.remove("hidden");
  } else {
    $("examNameInput").value = "";
    $("examDateInput").value = "";
    $("clearExamBtn").classList.add("hidden");
  }
}

function renderSubjects() {
  var subjects = allSubjects(state.sessions);
  var dl = $("subjectList");
  dl.innerHTML = "";
  subjects.forEach(function (s) {
    var opt = document.createElement("option");
    opt.value = s;
    dl.appendChild(opt);
  });
  var sel = $("filterSubject");
  var current = sel.value;
  sel.innerHTML = '<option value="">All subjects</option>';
  subjects.forEach(function (s) {
    var opt = document.createElement("option");
    opt.value = s;
    opt.textContent = s;
    sel.appendChild(opt);
  });
  sel.value = current;
}

function renderHistory() {
  var list = filterSessions(state.sessions, state.filters);
  var box = $("historyList");
  box.innerHTML = "";
  $("historyEmpty").classList.toggle("hidden", list.length > 0);

  var total = list.reduce(function (sum, s) {
    return sum + s.minutes;
  }, 0);
  $("historySummary").textContent = list.length + " session" + (list.length === 1 ? "" : "s") + " · " + fmtMinutes(total) + " total";

  list.forEach(function (s) {
    var item = document.createElement("div");
    item.className = "history-item";
    var title = s.subject + (s.topic ? " · " + s.topic : "");
    item.innerHTML =
      '<div class="history-main">' +
        '<p class="history-title">' + esc(title) + "</p>" +
        '<p class="history-meta">' + prettyDate(s.date) + "</p>" +
      "</div>" +
      '<div class="history-side">' +
        '<p class="history-mins">' + fmtMinutes(s.minutes) + "</p>" +
        '<p class="history-stars">' + "★".repeat(s.confidence) + "☆".repeat(5 - s.confidence) + "</p>" +
        '<div class="history-actions">' +
          '<button class="icon-btn" data-edit="' + s.id + '">Edit</button>' +
          '<button class="icon-btn danger" data-del="' + s.id + '">Delete</button>' +
        "</div>" +
      "</div>";
    box.appendChild(item);
  });
}

function renderAll() {
  renderDashboard();
  renderHistory();
}

function showView(name) {
  state.view = name;
  document.querySelectorAll(".view").forEach(function (v) {
    v.classList.toggle("active", v.id === "view-" + name);
  });
  document.querySelectorAll(".nav-btn").forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-view") === name);
  });
  if (name === "add" && !state.editId) resetForm();
  window.scrollTo(0, 0);
}

function drawStars() {
  var box = $("confidenceStars");
  box.innerHTML = "";
  for (var i = 1; i <= 5; i++) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "star" + (i <= state.confidence ? " on" : "");
    b.textContent = "★";
    b.setAttribute("data-val", i);
    box.appendChild(b);
  }
}

function showErrors(errors) {
  ["date", "subject", "topic", "minutes", "confidence"].forEach(function (k) {
    $("err-" + k).textContent = errors[k] || "";
  });
}

function resetForm() {
  state.editId = null;
  state.confidence = 0;
  $("formTitle").textContent = "Add study session";
  $("submitBtn").textContent = "Add session";
  $("cancelEditBtn").classList.add("hidden");
  $("dateInput").value = todayStr();
  $("subjectInput").value = "";
  $("topicInput").value = "";
  $("minutesInput").value = "";
  drawStars();
  showErrors({});
}

function startEdit(id) {
  var s = state.sessions.find(function (x) {
    return x.id === id;
  });
  if (!s) return;
  state.editId = id;
  $("formTitle").textContent = "Edit study session";
  $("submitBtn").textContent = "Save changes";
  $("cancelEditBtn").classList.remove("hidden");
  $("dateInput").value = s.date;
  $("subjectInput").value = s.subject;
  $("topicInput").value = s.topic || "";
  $("minutesInput").value = s.minutes;
  state.confidence = s.confidence;
  drawStars();
  showErrors({});
  showView("add");
}

function submitForm() {
  var entry = {
    date: $("dateInput").value,
    subject: cleanText($("subjectInput").value),
    topic: cleanText($("topicInput").value),
    minutes: $("minutesInput").value,
    confidence: state.confidence
  };
  var result = validateEntry(entry, todayStr());
  if (!result.ok) {
    showErrors(result.errors);
    return;
  }
  entry.minutes = Number(entry.minutes);

  if (state.editId) {
    var old = state.sessions.find(function (x) {
      return x.id === state.editId;
    });
    if (old) {
      old.date = entry.date;
      old.subject = entry.subject;
      old.topic = entry.topic;
      old.minutes = entry.minutes;
      old.confidence = entry.confidence;
    }
    toast("Session updated");
  } else {
    state.sessions.push({
      id: "s" + Date.now() + Math.floor(Math.random() * 1000),
      date: entry.date,
      subject: entry.subject,
      topic: entry.topic,
      minutes: entry.minutes,
      confidence: entry.confidence,
      created: Date.now()
    });
    toast("Session added, keep going!");
  }
  saveSessions(state.sessions);
  renderAll();
  resetForm();
  showView("history");
}

function deleteSession(id) {
  var s = state.sessions.find(function (x) {
    return x.id === id;
  });
  if (!s) return;
  var ok = confirm("Delete this session? " + s.subject + " · " + fmtMinutes(s.minutes) + " on " + prettyDate(s.date));
  if (!ok) return;
  state.sessions = state.sessions.filter(function (x) {
    return x.id !== id;
  });
  saveSessions(state.sessions);
  renderAll();
  toast("Session deleted");
}

function fmtClock(secs) {
  var m = Math.floor(secs / 60);
  var s = secs % 60;
  return pad2(m) + ":" + pad2(s);
}

function drawTimer() {
  $("timerDisplay").textContent = fmtClock(state.timer.left);
  $("timerDisplay").classList.toggle("running", state.timer.running);
  $("timerStartBtn").textContent = state.timer.running ? "Pause" : "Start";
}

function pickTimerMinutes() {
  if (state.timer.choice === "custom") {
    var n = Number($("customMinutes").value);
    if (!n || n < 1) n = 1;
    if (n > 240) n = 240;
    return n;
  }
  return state.timer.choice;
}

function resetTimer() {
  clearInterval(state.timer.tick);
  state.timer.running = false;
  state.timer.total = pickTimerMinutes() * 60;
  state.timer.left = state.timer.total;
  drawTimer();
}

function timerDone() {
  clearInterval(state.timer.tick);
  state.timer.running = false;
  state.timer.left = 0;
  drawTimer();
  var subject = cleanText($("timerSubject").value);
  resetForm();
  $("dateInput").value = todayStr();
  if (subject) $("subjectInput").value = subject;
  $("minutesInput").value = Math.round(state.timer.total / 60);
  toast("Time up! Save your session.");
  showView("add");
}

function toggleTimer() {
  if (state.timer.running) {
    clearInterval(state.timer.tick);
    state.timer.running = false;
    drawTimer();
    return;
  }
  if (state.timer.left <= 0) resetTimer();
  state.timer.running = true;
  drawTimer();
  state.timer.tick = setInterval(function () {
    state.timer.left -= 1;
    if (state.timer.left <= 0) {
      timerDone();
    } else {
      drawTimer();
    }
  }, 1000);
}

function init() {
  state.sessions = loadSessions();
  state.goalHours = loadGoal();
  state.exam = loadExam();

  $("dateInput").max = todayStr();
  $("dateInput").value = todayStr();
  drawStars();

  document.querySelectorAll(".nav-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      showView(b.getAttribute("data-view"));
    });
  });

  $("sessionForm").addEventListener("submit", function (e) {
    e.preventDefault();
    submitForm();
  });

  $("confidenceStars").addEventListener("click", function (e) {
    var val = e.target.getAttribute("data-val");
    if (!val) return;
    state.confidence = Number(val);
    drawStars();
    $("err-confidence").textContent = "";
  });

  $("cancelEditBtn").addEventListener("click", function () {
    resetForm();
    showView("history");
  });

  $("historyList").addEventListener("click", function (e) {
    var editId = e.target.getAttribute("data-edit");
    var delId = e.target.getAttribute("data-del");
    if (editId) startEdit(editId);
    if (delId) deleteSession(delId);
  });

  ["filterSubject", "filterFrom", "filterTo", "filterSearch"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      state.filters.subject = $("filterSubject").value;
      state.filters.from = $("filterFrom").value;
      state.filters.to = $("filterTo").value;
      state.filters.search = $("filterSearch").value;
      renderHistory();
    });
  });

  $("clearFiltersBtn").addEventListener("click", function () {
    state.filters = { subject: "", from: "", to: "", search: "" };
    $("filterSubject").value = "";
    $("filterFrom").value = "";
    $("filterTo").value = "";
    $("filterSearch").value = "";
    renderHistory();
  });

  $("saveGoalBtn").addEventListener("click", function () {
    var g = Number($("goalInput").value);
    if (!g || g < 1 || g > 100 || Math.floor(g) !== g) {
      toast("Goal must be a whole number from 1 to 100 hours.");
      return;
    }
    state.goalHours = g;
    localStorage.setItem(GOAL_KEY, String(g));
    renderDashboard();
    toast("Weekly goal saved");
  });

  $("saveExamBtn").addEventListener("click", function () {
    var name = cleanText($("examNameInput").value);
    var date = $("examDateInput").value;
    if (!name || !date) {
      toast("Write the exam name and pick its date.");
      return;
    }
    state.exam = { name: name, date: date };
    localStorage.setItem(EXAM_KEY, JSON.stringify(state.exam));
    renderDashboard();
    toast("Exam countdown saved");
  });

  $("clearExamBtn").addEventListener("click", function () {
    state.exam = null;
    localStorage.removeItem(EXAM_KEY);
    renderDashboard();
    toast("Exam removed");
  });

  $("sampleBtn").addEventListener("click", function () {
    state.sessions = sampleSessions();
    saveSessions(state.sessions);
    renderAll();
    toast("Sample data loaded. Delete it anytime from History.");
  });

  $("timerChips").addEventListener("click", function (e) {
    var min = e.target.getAttribute("data-min");
    if (!min) return;
    document.querySelectorAll("#timerChips .chip").forEach(function (c) {
      c.classList.toggle("active", c === e.target);
    });
    if (min === "custom") {
      state.timer.choice = "custom";
      $("customMinutesField").classList.remove("hidden");
    } else {
      state.timer.choice = Number(min);
      $("customMinutesField").classList.add("hidden");
    }
    resetTimer();
  });

  $("customMinutes").addEventListener("input", function () {
    if (state.timer.choice === "custom") resetTimer();
  });

  $("timerStartBtn").addEventListener("click", toggleTimer);
  $("timerResetBtn").addEventListener("click", resetTimer);

  resetTimer();
  renderAll();
}

if (typeof document !== "undefined") {
  init();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    validateEntry: validateEntry,
    weekMinutes: weekMinutes,
    todayMinutes: todayMinutes,
    subjectMinutes: subjectMinutes,
    weakestSubject: weakestSubject,
    daysSinceSubject: daysSinceSubject,
    buildAlerts: buildAlerts,
    streakDays: streakDays,
    coachTips: coachTips,
    filterSessions: filterSessions,
    sortNewest: sortNewest,
    examDaysLeft: examDaysLeft,
    fmtMinutes: fmtMinutes,
    fmtHours: fmtHours,
    addDays: addDays,
    todayStr: todayStr,
    sampleSessions: sampleSessions
  };
}
