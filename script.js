// ==========================================
// SLICE 2: Greeting & Live Exam Countdown
// ==========================================

function updateGreetingAndDate() {
  const now = new Date();
  const hour = now.getHours();

  let greeting = "Good evening";
  if (hour < 12) {
    greeting = "Good morning";
  } else if (hour < 18) {
    greeting = "Good afternoon";
  }

  document.getElementById("greeting-text").textContent = `${greeting}, Taranpreet!`;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  document.getElementById("today-day").textContent = now.getDate();
  document.getElementById("today-month").textContent = months[now.getMonth()];
}

function loadExamCountdown() {
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 6);

  const savedTitle = localStorage.getItem("examTitle") || "Data Structures Mid-Term";
  const savedDateStr = localStorage.getItem("examDate") || defaultDate.toISOString().split("T")[0];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const targetDate = new Date(savedDateStr + "T00:00:00");

  const diffTime = targetDate - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  document.getElementById("exam-title").textContent = savedTitle;

  const badge = document.getElementById("exam-days-left");
  if (diffDays > 1) {
    badge.textContent = `${diffDays} Days Left`;
  } else if (diffDays === 1) {
    badge.textContent = "Tomorrow!";
  } else if (diffDays === 0) {
    badge.textContent = "Exam Day!";
  } else {
    badge.textContent = "Completed";
  }
}

document.getElementById("edit-exam-btn").addEventListener("click", () => {
  const currentTitle = document.getElementById("exam-title").textContent;
  const newTitle = prompt("Enter your upcoming exam or deadline name:", currentTitle);
  if (!newTitle) return;

  const newDate = prompt("Enter exam date (YYYY-MM-DD):", "2026-12-05");
  if (!newDate || isNaN(Date.parse(newDate))) {
    alert("Please enter a valid date in YYYY-MM-DD format.");
    return;
  }

  localStorage.setItem("examTitle", newTitle.trim());
  localStorage.setItem("examDate", newDate.trim());
  loadExamCountdown();
});

updateGreetingAndDate();
loadExamCountdown();

// ==========================================
// SLICE 3: Today's Tasks & Performance Ring
// ==========================================

let tasks = JSON.parse(localStorage.getItem("focusTasks")) || [
  { id: 1, text: "Revise Binary Trees", priority: "High", subject: "DSA", done: false },
  { id: 2, text: "Build FocusMate Slice 3", priority: "Medium", subject: "Web", done: true }
];

function saveTasks() {
  localStorage.setItem("focusTasks", JSON.stringify(tasks));
}

function updatePerformanceRing() {
  const total = tasks.length;
  const completed = tasks.filter(task => task.done).length;
  const pending = total - completed;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  const degrees = (percent / 100) * 360;

  document.getElementById("progress-percent").textContent = `${percent}%`;
  document.getElementById("completed-tasks").textContent = completed;
  document.getElementById("total-tasks").textContent = total;
  document.getElementById("pending-badge").textContent = `${pending} Pending`;

  const ring = document.getElementById("progress-ring");
  ring.style.background = `conic-gradient(var(--accent-orange) ${degrees}deg, #f0eae4 ${degrees}deg)`;
}

function renderTasks() {
  const taskList = document.getElementById("task-list");
  taskList.innerHTML = "";

  tasks.forEach(task => {
    const li = document.createElement("li");
    li.className = `task-item ${task.done ? "done" : ""}`;

    li.innerHTML = `
      <div class="task-left">
        <input type="checkbox" ${task.done ? "checked" : ""} onchange="toggleTask(${task.id})" />
        <span class="task-text">${task.text}</span>
      </div>
      <div class="task-tags">
        <span class="pill priority-${task.priority}">${task.priority}</span>
        <span class="pill subject-tag">#${task.subject}</span>
        <button class="delete-task-btn" onclick="deleteTask(${task.id})" title="Delete">✕</button>
      </div>
    `;
    taskList.appendChild(li);
  });

  updatePerformanceRing();
}

function toggleTask(id) {
  tasks = tasks.map(task => (task.id === id ? { ...task, done: !task.done } : task));
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(task => task.id !== id);
  saveTasks();
  renderTasks();
}

document.getElementById("add-task-form").addEventListener("submit", (e) => {
  e.preventDefault();

  const input = document.getElementById("task-input");
  const priority = document.getElementById("task-priority").value;
  const subject = document.getElementById("task-subject").value;

  const text = input.value.trim();
  if (!text) return;

  tasks.push({
    id: Date.now(),
    text: text,
    priority: priority,
    subject: subject,
    done: false
  });

  input.value = "";
  saveTasks();
  renderTasks();
});

renderTasks();


// ==========================================
// SLICE 4: Subject Study Chart & Pomodoro Timer
// ==========================================

// 1. Subject Study Minutes Data (Saved in localStorage)
let studyMins = JSON.parse(localStorage.getItem("focusStudyMins")) || {
  DSA: 45,
  Web: 60,
  Math: 25,
  Core: 35
};

const barColors = {
  DSA: "#ff9a8b",
  Web: "#ffcc70",
  Math: "#84fab0",
  Core: "#8fd3f4"
};

function renderSubjectChart() {
  const chart = document.getElementById("subject-chart");
  chart.innerHTML = "";

  // Find the highest minutes so bars scale proportionally
  const maxMins = Math.max(...Object.values(studyMins), 60);

  Object.keys(studyMins).forEach(subject => {
    const mins = studyMins[subject];
    const heightPercent = Math.round((mins / maxMins) * 100);

    const col = document.createElement("div");
    col.className = "bar-col";
    col.innerHTML = `
      <span class="bar-value">${mins}m</span>
      <div class="bar-fill" style="height: ${heightPercent}%; background: ${barColors[subject]};"></div>
      <span class="bar-label">${subject}</span>
    `;
    chart.appendChild(col);
  });
}

function logStudyMinutes(subject, minsToAdd) {
  studyMins[subject] = (studyMins[subject] || 0) + minsToAdd;
  localStorage.setItem("focusStudyMins", JSON.stringify(studyMins));
  renderSubjectChart();
}

// 2. Pomodoro Countdown Timer Logic
let sessionMinutes = 25;
let secondsRemaining = sessionMinutes * 60;
let timerInterval = null;

function updateTimerDisplay() {
  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  document.getElementById("timer-display").textContent = formatted;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  document.getElementById("start-btn").textContent = "Start";
}

document.getElementById("start-btn").addEventListener("click", () => {
  const statusEl = document.getElementById("pomo-status");

  if (timerInterval) {
    // Pause if already running
    stopTimer();
    statusEl.textContent = "Paused";
  } else {
    // Start countdown every 1000ms (1 second)
    document.getElementById("start-btn").textContent = "Pause";
    statusEl.textContent = "Focusing...";

    timerInterval = setInterval(() => {
      if (secondsRemaining > 0) {
        secondsRemaining--;
        updateTimerDisplay();
      } else {
        stopTimer();
        statusEl.textContent = "Session Complete!";
        const selectedSubject = document.getElementById("pomo-subject").value;
        logStudyMinutes(selectedSubject, sessionMinutes);
        alert(`Great job! Logged ${sessionMinutes} mins to ${selectedSubject}.`);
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

// Quick Log button to test chart updates immediately
document.getElementById("quick-log-btn").addEventListener("click", () => {
  const selectedSubject = document.getElementById("pomo-subject").value;
  logStudyMinutes(selectedSubject, 5);
});

// Initial render
updateTimerDisplay();
renderSubjectChart();

// ==========================================
// SLICE 5: Quick Scratchpad & Dark Mode Toggle
// ==========================================

// 1. Auto-Saving Scratchpad
const scratchpad = document.getElementById("scratchpad-input");
const noteStatus = document.getElementById("note-status");

scratchpad.value = localStorage.getItem("focusScratchpad") || "";

scratchpad.addEventListener("input", () => {
  localStorage.setItem("focusScratchpad", scratchpad.value);
  noteStatus.textContent = "Saved ✓";
});

// 2. Dark Mode Toggle (Saved in localStorage)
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
