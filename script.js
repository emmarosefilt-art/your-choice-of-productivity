const STORAGE_KEYS = {
  user: 'autumnInkUser',
  tasks: 'autumnInkTasks',
  memories: 'autumnInkMemories'
};

const DEFAULT_REMINDERS = {
  day: true,
  hours2: true,
  minutes30: true
};

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getCurrentUser() {
  const stored = localStorage.getItem(STORAGE_KEYS.user);
  return stored ? JSON.parse(stored) : null;
}

function setCurrentUser(user) {
  if (!user) {
    localStorage.removeItem(STORAGE_KEYS.user);
    return;
  }

  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
}

function getTasks() {
  const tasks = localStorage.getItem(STORAGE_KEYS.tasks);
  return tasks ? JSON.parse(tasks) : [];
}

function setTasks(tasks) {
  localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
}

function getMemories() {
  const memories = localStorage.getItem(STORAGE_KEYS.memories);
  return memories ? JSON.parse(memories) : {};
}

function setMemories(memories) {
  localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
}

function showToast(title, message) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<strong>${title}</strong><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 5000);
}

function requestNotificationPermission() {
  if (!('Notification' in window)) {
    return Promise.resolve('unsupported');
  }

  if (Notification.permission === 'granted') {
    return Promise.resolve('granted');
  }

  return Notification.requestPermission();
}

function triggerBrowserNotification(title, body) {
  if (!('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    new Notification(title, { body, icon: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=200&q=80' });
  }
}

function formatDateTime(dateString) {
  const value = new Date(dateString);
  const date = value.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const time = value.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit'
  });
  return `${date} at ${time}`;
}

function getReminderLabels(task) {
  const labels = [];
  if (task.reminders.day) labels.push('1 day');
  if (task.reminders.hours2) labels.push('2 hours');
  if (task.reminders.minutes30) labels.push('30 mins');
  return labels;
}

function renderTasks() {
  const list = document.getElementById('taskList');
  if (!list) return;

  const tasks = getTasks().sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

  if (!tasks.length) {
    list.innerHTML = '<div class="empty-state">Your schedule is empty for now. Add a cozy plan to begin.</div>';
    return;
  }

  list.innerHTML = tasks
    .map((task) => {
      const labels = getReminderLabels(task);
      return `
        <article class="task-item">
          <div class="task-main">
            <h4>${task.title}</h4>
            <div class="task-meta">
              <span>${formatDateTime(task.dateTime)}</span>
            </div>
            ${task.notes ? `<p class="task-notes">${task.notes}</p>` : ''}
            <div class="reminder-tags">
              ${labels.map((label) => `<span class="reminder-tag">${label}</span>`).join('')}
            </div>
          </div>

          <div class="task-actions">
            <button class="delete-btn" data-id="${task.id}" type="button">Delete</button>
          </div>
        </article>
      `;
    })
    .join('');

  list.querySelectorAll('.delete-btn').forEach((button) => {
    button.addEventListener('click', (event) => {
      const id = event.currentTarget.dataset.id;
      const tasks = getTasks().filter((task) => task.id !== id);
      setTasks(tasks);
      renderTasks();
    });
  });
}

function renderMemories() {
  const memoryList = document.getElementById('memoryList');
  if (!memoryList) return;

  const memories = getMemories();
  const entries = Object.entries(memories).sort((a, b) => new Date(b[0]) - new Date(a[0]));

  if (!entries.length) {
    memoryList.innerHTML = '<div class="empty-state">No memories saved yet. Write one for today’s cozy moment.</div>';
    return;
  }

  memoryList.innerHTML = entries
    .map(([date, text]) => {
      const [year, month, day] = date.split('-');
      const displayDate = `${monthNames[Number(month) - 1]} ${day}, ${year}`;
      return `
        <article class="memory-card">
          <h4>${displayDate}</h4>
          <p>${text}</p>
        </article>
      `;
    })
    .join('');
}

function addTask(event) {
  event.preventDefault();

  const user = getCurrentUser();
  if (!user) {
    showToast('Account required', 'Please sign up or log in to save a plan.');
    return;
  }

  const title = document.getElementById('titleInput').value.trim();
  const date = document.getElementById('dateInput').value;
  const time = document.getElementById('timeInput').value;
  const notes = document.getElementById('notesInput').value.trim();

  if (!title || !date || !time) {
    showToast('Missing details', 'Please fill out the plan title, date and time.');
    return;
  }

  const reminderInputs = document.querySelectorAll('[data-reminder]');
  const reminders = { day: false, hours2: false, minutes30: false };

  reminderInputs.forEach((input) => {
    reminders[input.dataset.reminder] = input.checked;
  });

  const plan = {
    id: crypto.randomUUID(),
    title,
    dateTime: new Date(`${date}T${time}`).toISOString(),
    notes,
    reminders,
    notified: {
      day: false,
      hours2: false,
      minutes30: false
    }
  };

  const tasks = getTasks();
  tasks.push(plan);
  setTasks(tasks);
  event.target.reset();
  renderTasks();
  showToast('Plan saved', `${title} is now in your schedule.`);
}

function handleAuth(event) {
  event.preventDefault();

  const email = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value.trim();
  const message = document.getElementById('accountMessage');

  if (!email || !password) {
    message.textContent = 'Email and password are required.';
    return;
  }

  const existingUser = getCurrentUser();
  if (existingUser && existingUser.email === email) {
    setCurrentUser(existingUser);
    message.textContent = `Welcome back, ${email}!`;
    renderAccountState();
    return;
  }

  const user = { email, password };
  setCurrentUser(user);
  message.textContent = `Account created for ${email}.`;
  renderAccountState();
  requestNotificationPermission();
}

function loginUser(event) {
  event.preventDefault();

  const email = document.getElementById('emailInput').value.trim();
  const password = document.getElementById('passwordInput').value.trim();
  const message = document.getElementById('accountMessage');

  const existingUser = getCurrentUser();
  if (!existingUser || existingUser.email !== email || existingUser.password !== password) {
    message.textContent = 'No matching account found. Please create one first.';
    return;
  }

  setCurrentUser(existingUser);
  message.textContent = `Logged in as ${email}.`;
  renderAccountState();
  requestNotificationPermission();
}

function logoutUser() {
  setCurrentUser(null);
  renderAccountState();
  showToast('Logged out', 'You have been signed out.');
}

function renderAccountState() {
  const user = getCurrentUser();
  const authForm = document.getElementById('authForm');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const welcomeText = document.getElementById('welcomeText');
  const journalWelcome = document.getElementById('journalWelcome');
  const accountMessage = document.getElementById('accountMessage');

  if (!user) {
    authForm?.classList.remove('hidden');
    loginBtn?.classList.remove('hidden');
    logoutBtn?.classList.add('hidden');
    welcomeText && (welcomeText.textContent = 'Welcome, friend');
    journalWelcome && (journalWelcome.textContent = 'Welcome back');
    accountMessage && (accountMessage.textContent = 'Create an account to save your plans.');
    return;
  }

  const email = user.email;
  authForm?.classList.add('hidden');
  loginBtn?.classList.add('hidden');
  logoutBtn?.classList.remove('hidden');
  welcomeText && (welcomeText.textContent = `Hello, ${email}`);
  journalWelcome && (journalWelcome.textContent = `Hello, ${email}`);
  accountMessage && (accountMessage.textContent = `Signed in as ${email}.`);
}

function saveMemory(event) {
  event.preventDefault();

  const date = document.getElementById('memoryDate').value;
  const text = document.getElementById('memoryText').value.trim();

  if (!date || !text) {
    showToast('Missing memory', 'Select a date and write your memory.');
    return;
  }

  const memories = getMemories();
  memories[date] = text;
  setMemories(memories);
  renderMemories();
  event.target.reset();
  showToast('Memory saved', 'Your daily memory has been saved.');
}

function checkReminders() {
  const tasks = getTasks();
  const now = Date.now();

  tasks.forEach((task) => {
    const date = new Date(task.dateTime).getTime();
    const diff = date - now;
    const oneDay = 24 * 60 * 60 * 1000;
    const twoHours = 2 * 60 * 60 * 1000;
    const thirtyMinutes = 30 * 60 * 1000;

    if (diff <= oneDay && diff > 0 && task.reminders.day && !task.notified.day) {
      task.notified.day = true;
      showToast(`Reminder: ${task.title}`, `Your plan starts in 1 day.`);
      triggerBrowserNotification('1 day reminder', `${task.title} is coming up in 1 day.`);
    }

    if (diff <= twoHours && diff > 0 && task.reminders.hours2 && !task.notified.hours2) {
      task.notified.hours2 = true;
      showToast(`Reminder: ${task.title}`, `Your plan begins in 2 hours.`);
      triggerBrowserNotification('2 hour reminder', `${task.title} starts in 2 hours.`);
    }

    if (diff <= thirtyMinutes && diff > 0 && task.reminders.minutes30 && !task.notified.minutes30) {
      task.notified.minutes30 = true;
      showToast(`Reminder: ${task.title}`, `Your plan starts in 30 minutes.`);
      triggerBrowserNotification('30 minute reminder', `${task.title} starts in 30 minutes.`);
    }
  });

  setTasks(tasks);
  renderTasks();
}

function initPlannerPage() {
  const planForm = document.getElementById('planForm');

  if (planForm) {
    planForm.addEventListener('submit', addTask);
  }

  renderTasks();
  setInterval(checkReminders, 30000);
  checkReminders();
}

function initLoginPage() {
  const authForm = document.getElementById('authForm');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');

  if (authForm) {
    authForm.addEventListener('submit', handleAuth);
  }

  if (loginBtn) {
    loginBtn.addEventListener('click', loginUser);
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', logoutUser);
  }

  renderAccountState();
}

function initJournalPage() {
  const memoryForm = document.getElementById('memoryForm');
  if (memoryForm) {
    memoryForm.addEventListener('submit', saveMemory);
  }

  const memoryDate = document.getElementById('memoryDate');
  if (memoryDate) {
    memoryDate.valueAsDate = new Date();
  }

  renderMemories();
}

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;

  if (page === 'planner') {
    initPlannerPage();
  }

  if (page === 'journal') {
    initJournalPage();
  }

  if (page === 'login') {
    initLoginPage();
  }
});
