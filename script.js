// ==========================================
// 1. USER LOGIN & SESSION STORAGE
// ==========================================

let currentUser = localStorage.getItem("focusCurrentUser") || "";

function userKey(key) {
  return `${currentUser}_${key}`;
}

function getFutureDateStr(daysFromNow) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split("T")[0];
}

function initUserSession() {
  const overlay = document.getElementById("login-overlay");
  if (!currentUser) {
    overlay.classList.remove("hidden");
    return;
  }

  overlay.classList.add("hidden");
  document.getElementById("user-display-name").textContent = currentUser;
  document.getElementById("user-avatar").textContent = currentUser.charAt(0).toUpperCase();

  updateGreetingAndScenery();
  loadUserData();
  renderAll();
}

document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const username = document.getElementById("login-username").value.trim();
  if (!username) return;

  currentUser = username;
  localStorage.setItem("focusCurrentUser", currentUser);
  initUserSession();
});

document.getElementById("logout-btn").addEventListener("click", () => {
  localStorage.removeItem("focusCurrentUser");
  currentUser = "";
  document.getElementById("login-username").value = "";
  document.getElementById("login-password").value = "";
  document.getElementById("login-overlay").classList.remove("hidden");
});

// ==========================================
// 2. 3-TIME SCENERY & GREETING (DAY / EVENING / NIGHT)
// ==========================================

function updateGreetingAndScenery() {
  const hour = new Date().getHours();
  const heroCard = document.getElementById("hero-card");
  const subtitle = document.getElementById("hero-subtitle");

  heroCard.classList.remove("scenery-morning", "scenery-evening", "scenery-night");

  let greeting = "Good evening";
  if (hour >= 5 && hour < 16) {
    greeting = hour < 12 ? "Good morning" : "Good afternoon";
    heroCard.classList.add("scenery-morning");
    subtitle.textContent = "Bright daytime energy — let's crush today's study goals.";
  } else if (hour >= 16 && hour < 20) {
    greeting = "Good evening";
    heroCard.classList.add("scenery-evening");
    subtitle.textContent = "Golden hour revision — wrap up your key tasks strong.";
  } else {
    greeting = "Good night";
    heroCard.classList.add("scenery-night");
    subtitle.textContent = "Calm night focus — steady progress under the stars.";
  }

  document.getElementById("greeting-text").textContent = `${greeting}, ${currentUser}!`;
}

// ==========================================
// 3. USER DATA STATE & DYNAMIC STREAK
// ==========================================

let exams = [];
let tasks = [];
let weeklyGoals = [];
let monthlyGoals = [];
let savedNotes = [];
let dailyHistory = {};
let todaySubjectMins = {};
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth();

function loadUserData() {
  exams = JSON.parse(localStorage.getItem(userKey("exams"))) || [
    { id: 1, title: "Data Structures Mid-Term", date: getFutureDateStr(3) },
    { id: 2, title: "Orientation to Computing (CSE111)", date: getFutureDateStr(6) },
    { id: 3, title: "Engineering Mathematics", date: getFutureDateStr(10) }
  ];

  tasks = JSON.parse(localStorage.getItem(userKey("tasks"))) || [
    { id: 1, text: "Revise Binary Trees", subject: "DSA", priority: "High", done: false },
    { id: 2, text: "Finish FocusMate Features", subject: "Web", priority: "Medium", done: true }
  ];

  weeklyGoals = JSON.parse(localStorage.getItem(userKey("weeklyGoals"))) || [
    { id: 101, title: "Solve 15 Graph Problems", dailyTime: "45 mins/day", frequency: "Every Day", done: false }
  ];

  monthlyGoals = JSON.parse(localStorage.getItem(userKey("monthlyGoals"))) || [
    { id: 201, title: "Build Full-Stack Portfolio Project", dailyTime: "1 hr/day", frequency: "Once a Week", done: false }
  ];

  savedNotes = JSON.parse(localStorage.getItem(userKey("savedNotes"))) || [
    {
      id: 1,
      title: "DSA Quick Tip",
      content: "Binary Search time complexity is O(log n) — always check mid = low + (high - low) / 2!",
      date: getFutureDateStr(0)
    },
    {
      id: 2,
      title: "Pomodoro Rule",
      content: "25 mins deep focus + 5 mins walk away from screens.",
      date: getFutureDateStr(0)
    }
  ];

  const todayKey = getFutureDateStr(0);
  dailyHistory = JSON.parse(localStorage.getItem(userKey("dailyHistory"))) || {
    [getFutureDateStr(-6)]: 45,
    [getFutureDateStr(-5)]: 70,
    [getFutureDateStr(-4)]: 30,
    [getFutureDateStr(-3)]: 90,
    [getFutureDateStr(-2)]: 60,
    [getFutureDateStr(-1)]: 80,
    [todayKey]: 50
  };

  todaySubjectMins = JSON.parse(localStorage.getItem(userKey("todaySubjectMins"))) || { DSA: 50 };

  document.getElementById("scratchpad-input").value = localStorage.getItem(userKey("scratchpad")) || "";
  applyPaperStyle();
}

function updateStreakBadge() {
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const key = getFutureDateStr(-i);
    if ((dailyHistory[key] || 0) > 0) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }
  document.getElementById("streak-badge").textContent = `🔥 ${streak}-Day Streak`;
}

function renderAll() {
  renderDatesheet();
  renderMiniCalendar();
  renderTasks();
  renderGoals();
  renderStickyNotes();
  renderTodaySummary();
  renderWeeklyChart();
  updateStreakBadge();
}

// ==========================================
// 4. DATESHEET QUEUE + MINI EXAM CALENDAR
// ==========================================

function saveExams() {
  localStorage.setItem(userKey("exams"), JSON.stringify(exams));
}

function renderDatesheet() {
  const container = document.getElementById("datesheet-list");
  container.innerHTML = "";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingExams = exams
    .map(exam => {
      const target = new Date(exam.date + "T00:00:00");
      const diffDays = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
      return { ...exam, diffDays };
    })
    .filter(exam => exam.diffDays >= 0)
    .sort((a, b) => a.diffDays - b.diffDays);

  if (upcomingExams.length === 0) {
    container.innerHTML = `<div class="exam-row nearest"><span>🎉 No upcoming exams! Click "+ Add Paper" to add your datesheet.</span></div>`;
    return;
  }

  upcomingExams.forEach((exam, index) => {
    const isNearest = index === 0;
    const row = document.createElement("div");
    row.className = `exam-row ${isNearest ? "nearest" : "upcoming"}`;

    let badgeText = `${exam.diffDays} Days Left`;
    if (exam.diffDays === 1) badgeText = "Tomorrow!";
    if (exam.diffDays === 0) badgeText = "Today!";

    row.innerHTML = `
      <span>${isNearest ? "🎯" : "•"} ${exam.title} <small style="opacity:0.7;">(${exam.date})</small></span>
      <div class="exam-row-right">
        <span class="days-badge ${isNearest ? "" : "secondary"}">${badgeText}</span>
        <button class="remove-exam-btn" onclick="deleteExam(${exam.id})" title="Remove">×</button>
      </div>
    `;
    container.appendChild(row);
  });
}

function deleteExam(id) {
  exams = exams.filter(e => e.id !== id);
  saveExams();
  renderDatesheet();
  renderMiniCalendar();
}

document.getElementById("add-exam-btn").addEventListener("click", () => {
  const title = prompt("Enter subject / paper name:");
  if (!title) return;

  const date = prompt("Enter exam date (YYYY-MM-DD):", getFutureDateStr(5));
  if (!date || isNaN(Date.parse(date))) {
    alert("Please enter a valid date in YYYY-MM-DD format.");
    return;
  }

  exams.push({ id: Date.now(), title: title.trim(), date: date.trim() });
  saveExams();
  renderDatesheet();
  renderMiniCalendar();
});

function renderMiniCalendar() {
  const grid = document.getElementById("cal-days-grid");
  const label = document.getElementById("cal-month-year");
  grid.innerHTML = "";

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  label.textContent = `${months[calMonth]} ${calYear}`;

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const todayStr = getFutureDateStr(0);

  const examMap = {};
  exams.forEach(ex => {
    examMap[ex.date] = examMap[ex.date] ? `${examMap[ex.date]}, ${ex.title}` : ex.title;
  });

  for (let i = 0; i < firstDay; i++) {
    grid.appendChild(document.createElement("span"));
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement("span");
    cell.className = "cal-day";
    cell.textContent = day;

    const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (dateStr === todayStr) cell.classList.add("today");
    if (examMap[dateStr]) {
      cell.classList.add("exam-day");
      cell.title = `Exam: ${examMap[dateStr]}`;
    }
    grid.appendChild(cell);
  }
}

document.getElementById("cal-prev").addEventListener("click", () => {
  calMonth--;
  if (calMonth < 0) { calMonth = 11; calYear--; }
  renderMiniCalendar();
});

document.getElementById("cal-next").addEventListener("click", () => {
  calMonth++;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  renderMiniCalendar();
});

// ==========================================
// 5. TODAY'S TASKS (FREE-TEXT SUBJECT) & RING
// ==========================================

function saveTasks() {
  localStorage.setItem(userKey("tasks"), JSON.stringify(tasks));
}

function updatePerformanceRing() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.done).length;
  const pending = total - completed;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const degrees = (percent / 100) * 360;

  document.getElementById("progress-percent").textContent = `${percent}%`;
  document.getElementById("completed-tasks").textContent = completed;
  document.getElementById("total-tasks").textContent = total;
  document.getElementById("pending-badge").textContent = `${pending} Pending`;
  document.getElementById("hub-today-count").textContent = `${total} Tasks`;

  document.getElementById("progress-ring").style.background =
    `conic-gradient(var(--accent-primary) ${degrees}deg, #ffedd5 ${degrees}deg)`;
}

function renderTasks() {
  const list1 = document.getElementById("task-list");
  const list2 = document.getElementById("hub-today-list");
  list1.innerHTML = "";
  list2.innerHTML = "";

  tasks.forEach(task => {
    const html = `
      <div class="task-left">
        <input type="checkbox" ${task.done ? "checked" : ""} onchange="toggleTask(${task.id})" />
        <span class="task-text">${task.text}</span>
      </div>
      <div class="task-tags">
        <span class="pill subject-tag">#${task.subject}</span>
        <span class="pill priority-${task.priority}">${task.priority}</span>
        <button class="delete-task-btn" onclick="deleteTask(${task.id})">✕</button>
      </div>
    `;

    const li1 = document.createElement("li");
    li1.className = `task-item ${task.done ? "done" : ""}`;
    li1.innerHTML = html;
    list1.appendChild(li1);

    const li2 = document.createElement("li");
    li2.className = `task-item ${task.done ? "done" : ""}`;
    li2.innerHTML = html;
    list2.appendChild(li2);
  });

  updatePerformanceRing();
}

function toggleTask(id) {
  tasks = tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t));
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasks();
  renderTasks();
}

document.getElementById("add-task-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = document.getElementById("task-input").value.trim();
  const subject = document.getElementById("task-subject").value.trim() || "General";
  const priority = document.getElementById("task-priority").value;
  if (!text) return;

  tasks.push({ id: Date.now(), text, subject, priority, done: false });
  document.getElementById("task-input").value = "";
  document.getElementById("task-subject").value = "";
  saveTasks();
  renderTasks();
});

// ==========================================
// 6. WEEKLY & MONTHLY GOALS + REMINDERS
// ==========================================

function saveGoals() {
  localStorage.setItem(userKey("weeklyGoals"), JSON.stringify(weeklyGoals));
  localStorage.setItem(userKey("monthlyGoals"), JSON.stringify(monthlyGoals));
}

function renderGoals() {
  renderGoalList("weekly", weeklyGoals, document.getElementById("weekly-goal-list"));
  renderGoalList("monthly", monthlyGoals, document.getElementById("monthly-goal-list"));
  updateGoalReminders();
}

function renderGoalList(type, list, container) {
  container.innerHTML = "";
  list.forEach(goal => {
    const li = document.createElement("li");
    li.className = `goal-item ${goal.done ? "done" : ""}`;
    li.innerHTML = `
      <div class="goal-item-top">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" ${goal.done ? "checked" : ""} onchange="toggleGoal('${type}', ${goal.id})" />
          <span class="goal-title">${goal.title}</span>
        </label>
        <button class="delete-task-btn" onclick="deleteGoal('${type}', ${goal.id})">✕</button>
      </div>
      <div class="goal-meta">
        <span class="goal-chip">⏱ ${goal.dailyTime}</span>
        <span class="goal-chip">🔔 ${goal.frequency}</span>
      </div>
    `;
    container.appendChild(li);
  });
}

function toggleGoal(type, id) {
  if (type === "weekly") weeklyGoals = weeklyGoals.map(g => g.id === id ? { ...g, done: !g.done } : g);
  else monthlyGoals = monthlyGoals.map(g => g.id === id ? { ...g, done: !g.done } : g);
  saveGoals();
  renderGoals();
}

function deleteGoal(type, id) {
  if (type === "weekly") weeklyGoals = weeklyGoals.filter(g => g.id !== id);
  else monthlyGoals = monthlyGoals.filter(g => g.id !== id);
  saveGoals();
  renderGoals();
}

document.getElementById("weekly-goal-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("weekly-goal-title").value.trim();
  const dailyTime = document.getElementById("weekly-daily-time").value.trim();
  const frequency = document.getElementById("weekly-reminder-freq").value;
  if (!title) return;

  weeklyGoals.push({ id: Date.now(), title, dailyTime, frequency, done: false });
  e.target.reset();
  saveGoals();
  renderGoals();
});

document.getElementById("monthly-goal-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("monthly-goal-title").value.trim();
  const dailyTime = document.getElementById("monthly-daily-time").value.trim();
  const frequency = document.getElementById("monthly-reminder-freq").value;
  if (!title) return;

  monthlyGoals.push({ id: Date.now(), title, dailyTime, frequency, done: false });
  e.target.reset();
  saveGoals();
  renderGoals();
});

function updateGoalReminders() {
  const banner = document.getElementById("goal-reminder-banner");
  const isSunday = new Date().getDay() === 0;
  const activeGoals = [...weeklyGoals, ...monthlyGoals].filter(g => !g.done);

  const dueToday = activeGoals.filter(g => g.frequency === "Every Day" || (g.frequency === "Once a Week" && isSunday));
  const targetList = dueToday.length > 0 ? dueToday : activeGoals;

  if (targetList.length === 0) {
    banner.classList.add("hidden");
    return;
  }

  const nextGoal = targetList[0];
  banner.classList.remove("hidden");
  banner.innerHTML = `
    <span>🔔 <strong>Goal Reminder (${nextGoal.frequency}):</strong> "${nextGoal.title}" — Commit <strong>${nextGoal.dailyTime}</strong> to complete your task!</span>
    <span style="font-weight:700;">${targetList.length} Active Goal(s)</span>
  `;
}

// ==========================================
// 7. 3-TUNE MUSICAL ALARM, POMODORO & 7-DAY GRAPH
// ==========================================

let soundEnabled = localStorage.getItem("focusSoundAlarm") !== "false";
let selectedTune = localStorage.getItem("focusSelectedTune") || "chime";

const tuneSelectEl = document.getElementById("alarm-tune-select");
tuneSelectEl.value = selectedTune;

tuneSelectEl.addEventListener("change", () => {
  selectedTune = tuneSelectEl.value;
  localStorage.setItem("focusSelectedTune", selectedTune);
});

function updateSoundButton() {
  document.getElementById("sound-toggle-btn").textContent = soundEnabled ? "🔊" : "🔇";
}

function playSelectedTune(forcePlay = false) {
  if (!soundEnabled && !forcePlay) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();

  if (selectedTune === "chime") {
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 1.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 1.2);
    });
  } else if (selectedTune === "beep") {
    [0, 0.25, 0.5].forEach(offset => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.18);
    });
  } else if (selectedTune === "zen") {
    [432, 648].forEach(freq => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 2.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 2.4);
    });
  }
}

document.getElementById("sound-toggle-btn").addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  localStorage.setItem("focusSoundAlarm", soundEnabled);
  updateSoundButton();
});

document.getElementById("test-sound-btn").addEventListener("click", () => {
  playSelectedTune(true);
});

updateSoundButton();

function renderTodaySummary() {
  const todayKey = getFutureDateStr(0);
  const mins = dailyHistory[todayKey] || 0;
  document.getElementById("today-total-mins").textContent = `${mins} mins`;

  const entries = Object.entries(todaySubjectMins);
  if (entries.length > 0) {
    entries.sort((a, b) => b[1] - a[1]);
    document.getElementById("today-top-subject").textContent =
      `Top focus today: ${entries[0][0]} (${entries[0][1]} mins)`;
  }
}

function logStudyMinutes(subject, minsToAdd) {
  const todayKey = getFutureDateStr(0);
  dailyHistory[todayKey] = (dailyHistory[todayKey] || 0) + minsToAdd;
  todaySubjectMins[subject] = (todaySubjectMins[subject] || 0) + minsToAdd;

  localStorage.setItem(userKey("dailyHistory"), JSON.stringify(dailyHistory));
  localStorage.setItem(userKey("todaySubjectMins"), JSON.stringify(todaySubjectMins));

  renderTodaySummary();
  renderWeeklyChart();
  updateStreakBadge();
}

function renderWeeklyChart() {
  const chart = document.getElementById("weekly-chart");
  chart.innerHTML = "";

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const last7Days = [];
  let weeklyTotal = 0;

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    const mins = dailyHistory[key] || 0;
    weeklyTotal += mins;
    last7Days.push({ label: i === 0 ? "Today" : dayNames[d.getDay()], mins, isToday: i === 0 });
  }

  document.getElementById("weekly-total-badge").textContent = `${weeklyTotal} mins this week`;
  const maxMins = Math.max(...last7Days.map(d => d.mins), 60);

  last7Days.forEach(day => {
    const heightPercent = Math.round((day.mins / maxMins) * 100);
    const col = document.createElement("div");
    col.className = `week-bar-col ${day.isToday ? "today" : ""}`;
    col.innerHTML = `
      <span class="bar-value">${day.mins}m</span>
      <div class="week-bar-fill" style="height: ${heightPercent}%;"></div>
      <span class="week-day-label">${day.label}</span>
    `;
    chart.appendChild(col);
  });
}

let sessionMinutes = 25;
let secondsRemaining = sessionMinutes * 60;
let timerInterval = null;

function updateTimerDisplay() {
  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  document.getElementById("timer-display").textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  document.getElementById("start-btn").textContent = "Start";
}

document.getElementById("start-btn").addEventListener("click", () => {
  const statusEl = document.getElementById("pomo-status");
  if (timerInterval) {
    stopTimer();
    statusEl.textContent = "Paused";
  } else {
    document.getElementById("start-btn").textContent = "Pause";
    statusEl.textContent = "Focusing...";
    timerInterval = setInterval(() => {
      if (secondsRemaining > 0) {
        secondsRemaining--;
        updateTimerDisplay();
      } else {
        stopTimer();
        statusEl.textContent = "Session Complete!";
        const subj = document.getElementById("pomo-subject").value.trim() || "General";
        logStudyMinutes(subj, sessionMinutes);
        playSelectedTune();
        secondsRemaining = sessionMinutes * 60;
        updateTimerDisplay();
      }
    }, 1000);
  }
});

document.getElementById("minus-btn").addEventListener("click", () => {
  if (timerInterval || sessionMinutes <= 5) return;
  sessionMinutes -= 5;
  secondsRemaining = sessionMinutes * 60;
  updateTimerDisplay();
});

document.getElementById("plus-btn").addEventListener("click", () => {
  if (timerInterval || sessionMinutes >= 90) return;
  sessionMinutes += 5;
  secondsRemaining = sessionMinutes * 60;
  updateTimerDisplay();
});

document.getElementById("reset-btn").addEventListener("click", () => {
  stopTimer();
  document.getElementById("pomo-status").textContent = "Ready";
  secondsRemaining = sessionMinutes * 60;
  updateTimerDisplay();
});

document.getElementById("quick-log-btn").addEventListener("click", () => {
  const subj = document.getElementById("pomo-subject").value.trim() || "General";
  logStudyMinutes(subj, 5);
});

// ==========================================
// 8. LINED / PLAIN WHITE NOTEPAD + STICKY NOTES WALL
// ==========================================

const scratchpad = document.getElementById("scratchpad-input");
const noteTitleInput = document.getElementById("note-title-input");
const notepadCard = document.getElementById("notepad-card");
const paperStyleBtn = document.getElementById("paper-style-btn");

let paperStyle = localStorage.getItem("focusPaperStyle") || "lined";

function applyPaperStyle() {
  if (paperStyle === "plain") {
    scratchpad.classList.remove("ruled-paper");
    scratchpad.classList.add("plain-paper");
    notepadCard.classList.add("plain-mode");
    paperStyleBtn.textContent = "📄 Plain White";
  } else {
    scratchpad.classList.remove("plain-paper");
    scratchpad.classList.add("ruled-paper");
    notepadCard.classList.remove("plain-mode");
    paperStyleBtn.textContent = "📏 Lined";
  }
}

paperStyleBtn.addEventListener("click", () => {
  paperStyle = paperStyle === "lined" ? "plain" : "lined";
  localStorage.setItem("focusPaperStyle", paperStyle);
  applyPaperStyle();
});

scratchpad.addEventListener("input", () => {
  localStorage.setItem(userKey("scratchpad"), scratchpad.value);
});

function renderStickyNotes() {
  const grid = document.getElementById("sticky-notes-grid");
  const countEl = document.getElementById("saved-notes-count");
  grid.innerHTML = "";
  countEl.textContent = `${savedNotes.length} saved sticky note${savedNotes.length === 1 ? "" : "s"}`;

  if (savedNotes.length === 0) {
    grid.innerHTML = `<p class="hub-hint">No sticky notes yet! Write a note on Overview and click "Save Note".</p>`;
    return;
  }

  savedNotes.forEach((note, index) => {
    const colorClass = `sticky-color-${index % 5}`;
    const card = document.createElement("div");
    card.className = `sticky-note ${colorClass}`;
    card.innerHTML = `
      <div>
        <div class="sticky-note-header">
          <span class="sticky-note-title">${note.title}</span>
          <button type="button" class="sticky-delete-btn" onclick="event.stopPropagation(); deleteSavedNote(${note.id})" title="Delete sticky note">✕</button>
        </div>
        <div class="sticky-note-body">${note.content}</div>
      </div>
      <div class="sticky-note-footer">
        <span>${note.date || "Saved"}</span>
        <span>Click to edit ✎</span>
      </div>
    `;
    card.addEventListener("click", () => loadSavedNote(note.id));
    grid.appendChild(card);
  });
}

document.getElementById("save-note-btn").addEventListener("click", () => {
  const content = scratchpad.value.trim();
  if (!content) return;

  const title = noteTitleInput.value.trim() || `Sticky Note #${savedNotes.length + 1}`;
  savedNotes.unshift({
    id: Date.now(),
    title,
    content,
    date: getFutureDateStr(0)
  });
  localStorage.setItem(userKey("savedNotes"), JSON.stringify(savedNotes));

  noteTitleInput.value = "";
  scratchpad.value = "";
  localStorage.setItem(userKey("scratchpad"), "");
  renderStickyNotes();
  switchView("notes");
});

function loadSavedNote(id) {
  const found = savedNotes.find(n => n.id === id);
  if (!found) return;
  noteTitleInput.value = found.title;
  scratchpad.value = found.content;
  localStorage.setItem(userKey("scratchpad"), scratchpad.value);
  switchView("dashboard");
}

function deleteSavedNote(id) {
  savedNotes = savedNotes.filter(n => n.id !== id);
  localStorage.setItem(userKey("savedNotes"), JSON.stringify(savedNotes));
  renderStickyNotes();
}

// ==========================================
// 9. SIDEBAR NAVIGATION & DARK MODE
// ==========================================

function switchView(viewName) {
  const navButtons = document.querySelectorAll(".nav-btn");
  navButtons.forEach(b => b.classList.toggle("active", b.getAttribute("data-view") === viewName));

  document.getElementById("dashboard-view").classList.toggle("hidden", viewName !== "dashboard");
  document.getElementById("tasks-view").classList.toggle("hidden", viewName !== "tasks");
  document.getElementById("notes-view").classList.toggle("hidden", viewName !== "notes");
  document.getElementById("analytics-view").classList.toggle("hidden", viewName !== "analytics");

  const titles = {
    dashboard: "Overview",
    tasks: "Daily, Weekly & Monthly Tasks",
    notes: "Saved Sticky Notes Wall",
    analytics: "Study Analytics"
  };
  document.getElementById("page-title").textContent = titles[viewName] || "Overview";

  if (viewName === "analytics") renderWeeklyChart();
  if (viewName === "notes") renderStickyNotes();
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
});

document.getElementById("jump-analytics-btn").addEventListener("click", () => switchView("analytics"));
document.getElementById("jump-notes-btn").addEventListener("click", () => switchView("notes"));
document.getElementById("back-to-notepad-btn").addEventListener("click", () => switchView("dashboard"));

const themeToggleBtn = document.getElementById("theme-toggle");
if (localStorage.getItem("focusDarkMode") === "true") {
  document.body.classList.add("dark-mode");
  themeToggleBtn.textContent = "☀️";
}

themeToggleBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  localStorage.setItem("focusDarkMode", isDark);
  themeToggleBtn.textContent = isDark ? "☀️" : "🌙";
});

updateTimerDisplay();
initUserSession();
