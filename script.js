// 1. Update Greeting & Today's Date Automatically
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

  // Set Day Number and Short Month Name (e.g., 26 Nov)
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  document.getElementById("today-day").textContent = now.getDate();
  document.getElementById("today-month").textContent = months[now.getMonth()];
}

// 2. Exam Countdown Logic (Saved in localStorage)
function loadExamCountdown() {
  // Default exam is 6 days from today if user hasn't set a custom one yet
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 6);

  const savedTitle = localStorage.getItem("examTitle") || "Data Structures Mid-Term";
  const savedDateStr = localStorage.getItem("examDate") || defaultDate.toISOString().split("T")[0];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const targetDate = new Date(savedDateStr + "T00:00:00");

  // Calculate difference in milliseconds and convert to days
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

// 3. Allow User to Edit Exam Name & Date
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

// Run both functions when page loads
updateGreetingAndDate();
loadExamCountdown();