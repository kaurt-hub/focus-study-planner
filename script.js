// ==========================================
// 1. SUPABASE CLOUD CLIENT & PWA INSTALL PROMPT
// ==========================================

const SUPABASE_URL = "https://bttrhyfntdyjpmahrvzw.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_qqs4yJt8dhlEi3ZMEoR7Hg_erGuMnlT";
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

let deferredInstallPrompt = null;
const installBtn = document.getElementById("install-app-btn");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBtn.classList.remove("hidden");
});

installBtn.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.classList.add("hidden");
});

// ==========================================
// 2. REAL USER AUTHENTICATION (SUPABASE)
// ==========================================

let currentUserObj = null;
let currentUser = "";

function getFutureDateStr(daysFromNow) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().split("T")[0];
}

async function initUserSession() {
  const { data: { session } } = await sb.auth.getSession();
  const overlay = document.getElementById("login-overlay");

  if (!session) {
    overlay.classList.remove("hidden");
    return;
  }

  currentUserObj = session.user;
  currentUser = currentUserObj.user_metadata?.full_name || currentUserObj.email.split("@")[0];

  overlay.classList.add("hidden");
  document.getElementById("user-display-name").textContent = currentUser;
  document.getElementById("user-avatar").textContent = currentUser.charAt(0).toUpperCase();

  // Record active user timestamp for Admin Console
  await sb.from("profiles").upsert({
    id: currentUserObj.id,
    email: currentUserObj.email,
    full_name: currentUser,
    last_active: new Date().toISOString()
  });

  updateGreetingAndScenery();
  await loadUserData();
  renderAll();
}

const APP_URL = "https://kaurt-hub.github.io/focus-study-planner/";

// Show / Hide Password Toggle
document.getElementById("toggle-password-btn").addEventListener("click", () => {
  const passInput = document.getElementById("login-password");
  const toggleBtn = document.getElementById("toggle-password-btn");
  const isHidden = passInput.type === "password";
  passInput.type = isHidden ? "text" : "password";
  toggleBtn.textContent = isHidden ? "🙈" : "👁️";
});

// Sign In + Sign Up with Email Confirmation
document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fullName = document.getElementById("login-username").value.trim();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const { error } = await sb.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.message.toLowerCase().includes("invalid login credentials")) {
      const signUpRes = await sb.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: APP_URL
        }
      });

      if (signUpRes.error) {
        alert(signUpRes.error.message);
        return;
      }

      if (!signUpRes.data.session) {
        alert("Verification email sent! Please check your inbox (and spam folder) and click the confirmation link before logging in.");
        return;
      }
    } else {
      alert(error.message);
      return;
    }
  }

  initUserSession();
});

// Forgot Password Link Handler
document.getElementById("forgot-password-btn").addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim();
  if (!email) {
    alert("Enter your email address in the email box first, then click Forgot Password.");
    return;
  }

  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: APP_URL
  });

  if (error) {
    alert(error.message);
  } else {
    alert("Password reset link sent! Check your email inbox.");
  }
});

// Handle Return from Password Reset Email Link
sb.auth.onAuthStateChange(async (event) => {
  if (event === "PASSWORD_RECOVERY") {
    const newPassword = prompt("Enter your new password (at least 6 characters):");
    if (newPassword && newPassword.length >= 6) {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) {
        alert(error.message);
      } else {
        alert("Password updated! You are now signed in.");
        initUserSession();
      }
    } else if (newPassword) {
      alert("Password must be at least 6 characters.");
    }
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await sb.auth.signOut();
  location.reload();
});

// ==========================================
// 3. 3-TIME SCENERY & GREETING (DAY / EVENING / NIGHT)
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
// 4. CLEAN EMPTY STATE (NO DEMO DATA) & CLOUD SYNC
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

async function loadUserData() {
  const { data } = await sb
    .from("user_workspace")
    .select("*")
    .eq("user_id", currentUserObj.id)
    .single();

  exams = data?.exams || [];
  tasks = data?.tasks || [];
  weeklyGoals = data?.weekly_goals || [];
  monthlyGoals = data?.monthly_goals || [];
  savedNotes = data?.saved_notes || [];
  dailyHistory = data?.daily_history || {};
  todaySubjectMins = data?.today_subject_mins || {};
  document.getElementById("scratchpad-input").value = data?.scratchpad || "";
  applyPaperStyle();
}

async function syncWorkspaceToCloud() {
  if (!currentUserObj) return;
  await sb.from("user_workspace").upsert({
    user_id: currentUserObj.id,
    exams,
    tasks,
    weekly_goals: weeklyGoals,
    monthly_goals: monthlyGoals,
    saved_notes: savedNotes,
    daily_history: dailyHistory,
    today_subject_mins: todaySubjectMins,
    scratchpad: document.getElementById("scratchpad-input").value
  });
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
// 5. DATESHEET QUEUE + MINI EXAM CALENDAR
// ==========================================

function saveExams() {
  syncWorkspaceToCloud();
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
    container.innerHTML = `<div class="exam-row nearest"><span>📅 No upcoming exams yet — click "+ Add Paper" to add your datesheet.</span></div>`;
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
// 6. TODAY'S TASKS & PERFORMANCE RING
// ==========================================

function saveTasks() {
  syncWorkspaceToCloud();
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

  if (tasks.length === 0) {
    list1.innerHTML = `<li class="hub-hint">No tasks added for today yet. Add your first study task below!</li>`;
  }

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
// 7. WEEKLY & MONTHLY GOALS + REMINDERS
// ==========================================

function saveGoals() {
  syncWorkspaceToCloud();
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
// 8. 3-TUNE MUSICAL ALARM, POMODORO & 7-DAY GRAPH
// ==========================================

let soundEnabled = localStorage.getItem("planoraSoundAlarm") !== "false";
let selectedTune = localStorage.getItem("planoraSelectedTune") || "chime";

const tuneSelectEl = document.getElementById("alarm-tune-select");
tuneSelectEl.value = selectedTune;

tuneSelectEl.addEventListener("change", () => {
  selectedTune = tuneSelectEl.value;
  localStorage.setItem("planoraSelectedTune", selectedTune);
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
  localStorage.setItem("planoraSoundAlarm", soundEnabled);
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
  } else {
    document.getElementById("today-top-subject").textContent =
      "Start a Pomodoro session or log focus time";
  }
}

function logStudyMinutes(subject, minsToAdd) {
  const todayKey = getFutureDateStr(0);
  dailyHistory[todayKey] = (dailyHistory[todayKey] || 0) + minsToAdd;
  todaySubjectMins[subject] = (todaySubjectMins[subject] || 0) + minsToAdd;

  syncWorkspaceToCloud();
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
// 9. LINED / PLAIN WHITE NOTEPAD + STICKY NOTES WALL
// ==========================================

const scratchpad = document.getElementById("scratchpad-input");
const noteTitleInput = document.getElementById("note-title-input");
const notepadCard = document.getElementById("notepad-card");
const paperStyleBtn = document.getElementById("paper-style-btn");

let paperStyle = localStorage.getItem("planoraPaperStyle") || "lined";
let scratchpadSaveTimeout = null;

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
  localStorage.setItem("planoraPaperStyle", paperStyle);
  applyPaperStyle();
});

scratchpad.addEventListener("input", () => {
  clearTimeout(scratchpadSaveTimeout);
  scratchpadSaveTimeout = setTimeout(() => syncWorkspaceToCloud(), 800);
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

  noteTitleInput.value = "";
  scratchpad.value = "";
  syncWorkspaceToCloud();
  renderStickyNotes();
  switchView("notes");
});

function loadSavedNote(id) {
  const found = savedNotes.find(n => n.id === id);
  if (!found) return;
  noteTitleInput.value = found.title;
  scratchpad.value = found.content;
  syncWorkspaceToCloud();
  switchView("dashboard");
}

function deleteSavedNote(id) {
  savedNotes = savedNotes.filter(n => n.id !== id);
  syncWorkspaceToCloud();
  renderStickyNotes();
}

// ==========================================
// 10. SIDEBAR NAVIGATION & DARK MODE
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
if (localStorage.getItem("planoraDarkMode") === "true") {
  document.body.classList.add("dark-mode");
  themeToggleBtn.textContent = "☀️";
}

themeToggleBtn.addEventListener("click", () => {
  document.body.classList.toggle("dark-mode");
  const isDark = document.body.classList.contains("dark-mode");
  localStorage.setItem("planoraDarkMode", isDark);
  themeToggleBtn.textContent = isDark ? "☀️" : "🌙";
});

updateTimerDisplay();
initUserSession();
// =========================================================
// MOBILE SWIPE-RIGHT & BACK-TO-OVERVIEW NAVIGATION
// =========================================================
function returnToOverview() {
  const homeNavBtn =
    document.querySelector('.nav-btn[data-view="overview"]') ||
    document.querySelector('.nav-btn[data-target="overview"]') ||
    document.querySelector('.brand-logo');

  if (homeNavBtn) {
    homeNavBtn.click();
    return;
  }

  const overview = document.querySelector('.bento-grid');
  const subViews = document.querySelectorAll('.notes-wall-view, .tasks-hub-view, .analytics-view');
  const pageTitle = document.getElementById('page-title');

  if (overview) overview.classList.remove('hidden');
  subViews.forEach((view) => view.classList.add('hidden'));
  if (pageTitle) pageTitle.textContent = 'Overview';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.addEventListener('click', (e) => {
  if (e.target.closest('.back-to-overview-btn') || e.target.closest('.brand-logo')) {
    returnToOverview();
  }
});

let touchStartX = 0;
let touchStartY = 0;

document.addEventListener('touchstart', (e) => {
  if (e.changedTouches && e.changedTouches.length > 0) {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
  }
}, { passive: true });

document.addEventListener('touchend', (e) => {
  if (!e.changedTouches || e.changedTouches.length === 0) return;

  const deltaX = e.changedTouches[0].screenX - touchStartX;
  const deltaY = Math.abs(e.changedTouches[0].screenY - touchStartY);

  if (deltaX > 75 && deltaY < 50) {
    const overview = document.querySelector('.bento-grid');
    if (overview && overview.classList.contains('hidden')) {
      returnToOverview();
    }
  }
}, { passive: true });
