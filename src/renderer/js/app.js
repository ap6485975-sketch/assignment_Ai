/**
 * Main Application Router and Bootstrap
 * Manages authentication, session, theme, navigation, and page rendering.
 */
(() => {
  // ─── State ──────────────────────────────────────────────
  let session = null; // { role: 'admin'|'teacher', name, email, classId }
  let currentPage = 'dashboard';
  let isDarkMode = localStorage.getItem('theme') === 'dark';

  // ─── Navigation Config ──────────────────────────────────
  const NAV_ITEMS = {
    admin: [
      { id: 'dashboard', label: 'Dashboard',  icon: homeIcon() },
      { id: 'classes',   label: 'Classes',    icon: bookIcon() },
      { id: 'teachers',  label: 'Teachers',   icon: usersIcon() },
      { id: 'students',  label: 'Students',   icon: userIcon() },
      { id: 'attendance',label: 'Attendance', icon: checkIcon() },
      { id: 'fees',      label: 'Fees Ledger',icon: dollarIcon() },
      { id: 'messages',  label: 'Messages',   icon: msgIcon() },
      { id: 'settings',  label: 'Settings',   icon: settingsIcon() }
    ],
    teacher: [
      { id: 'dashboard', label: 'Dashboard',  icon: homeIcon() },
      { id: 'students',  label: 'My Students',icon: userIcon() },
      { id: 'attendance',label: 'Attendance', icon: checkIcon() },
      { id: 'fees',      label: 'Fees',       icon: dollarIcon() },
      { id: 'messages',  label: 'Messages',   icon: msgIcon() }
    ]
  };

  // ─── Init ───────────────────────────────────────────────
  function init() {
    applyTheme();
    buildTitleBar();
    showLoginScreen();
  }

  // ─── Theme ─────────────────────────────────────────────
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
  }

  function toggleTheme() {
    isDarkMode = !isDarkMode;
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
    applyTheme();
    const icon = document.getElementById('theme-toggle-icon');
    if (icon) icon.innerHTML = isDarkMode ? moonIcon() : sunIcon();
  }

  // ─── Title Bar ─────────────────────────────────────────
  function buildTitleBar() {
    const titlebar = document.getElementById('app-titlebar');
    if (!titlebar) return;
    titlebar.innerHTML = `
      <div class="titlebar-logo">
        <svg class="school-logo-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
          <polyline points="9 22 9 12 15 12 15 22"/>
        </svg>
        <span class="school-name" id="titlebar-school-name">School Manager</span>
      </div>
      <div class="titlebar-drag"></div>
      <div class="titlebar-controls">
        <button class="control-btn" id="theme-toggle-btn" title="Toggle theme" onclick="toggleTheme()">
          <span id="theme-toggle-icon">${isDarkMode ? moonIcon() : sunIcon()}</span>
        </button>
        <button class="control-btn" onclick="window.api.window.minimize()" title="Minimize">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <button class="control-btn" onclick="window.api.window.maximize()" title="Maximize">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/></svg>
        </button>
        <button class="control-btn close-btn" onclick="window.api.window.close()" title="Close">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    `;
    window.toggleTheme = toggleTheme;
  }

  // ─── Login Screen ───────────────────────────────────────
  function showLoginScreen() {
    const overlay = document.getElementById('login-overlay');
    if (overlay) overlay.classList.add('active');

    // Bind tab switching
    document.querySelectorAll('.login-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.login-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('login-error-msg').textContent = '';
      });
    });

    // Bind login form
    document.getElementById('login-btn')?.addEventListener('click', handleLogin);
    document.getElementById('login-password')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleLogin();
    });
  }

  async function handleLogin() {
    const activeTab = document.querySelector('.login-tab.active');
    const role = activeTab?.dataset.role || 'admin';
    const email = document.getElementById('login-email')?.value.trim();
    const password = document.getElementById('login-password')?.value;
    const errEl = document.getElementById('login-error-msg');

    if (errEl) errEl.textContent = '';

    if (!email || !password) {
      if (errEl) errEl.textContent = 'Please enter both email and password.';
      return;
    }

    const btn = document.getElementById('login-btn');
    if (btn) { btn.classList.add('btn-loading'); btn.disabled = true; }

    try {
      if (role === 'admin') {
        // Admin credentials validated locally
        if (email === 'admin@school.com' && password === 'admin') {
          session = { role: 'admin', name: 'Administrator', email, classId: null };
        } else {
          // Also check if any teacher has the admin email
          const teacher = await window.apiService.teachers.getByEmail(email);
          if (teacher && teacher.password === password) {
            session = { role: 'admin', name: teacher.name, email, classId: null };
          } else {
            if (errEl) errEl.textContent = 'Invalid administrator credentials.';
            return;
          }
        }
      } else {
        // Teacher login
        const teacher = await window.apiService.teachers.getByEmail(email);
        if (!teacher) {
          if (errEl) errEl.textContent = 'No educator account found with that email.';
          return;
        }
        if (teacher.password !== password) {
          if (errEl) errEl.textContent = 'Incorrect password. Please try again.';
          return;
        }
        session = { role: 'teacher', name: teacher.name, email, classId: teacher.class_id };
      }

      // Login success
      const overlay = document.getElementById('login-overlay');
      if (overlay) overlay.classList.remove('active');
      await loadApp();
    } catch (err) {
      if (errEl) errEl.textContent = 'Login failed: ' + err.message;
    } finally {
      if (btn) { btn.classList.remove('btn-loading'); btn.disabled = false; }
    }
  }

  // ─── App Shell ─────────────────────────────────────────
  async function loadApp() {
    // Update title bar school name
    const schoolName = await window.apiService.settings.get('school_name');
    const titlebarSchoolName = document.getElementById('titlebar-school-name');
    if (titlebarSchoolName && schoolName) titlebarSchoolName.textContent = schoolName;

    const appLayout = document.getElementById('app-layout');
    if (!appLayout) return;
    appLayout.style.display = 'flex';

    buildSidebar(schoolName);
    navigateTo('dashboard');
  }

  function buildSidebar(schoolName) {
    const sidebar = document.getElementById('app-sidebar');
    if (!sidebar) return;

    const navItems = NAV_ITEMS[session.role] || NAV_ITEMS.admin;
    const initials = session.name.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();

    sidebar.innerHTML = `
      <div class="user-profile-summary">
        <div class="avatar-ring">
          <div class="avatar-initials">${initials}</div>
        </div>
        <div class="user-info">
          <div class="user-name">${session.name}</div>
          <div class="user-role">${session.role === 'admin' ? 'Administrator' : 'Educator'}</div>
        </div>
      </div>

      <nav class="sidebar-nav">
        <ul id="sidebar-nav-list">
          ${navItems.map(item => `
            <li>
              <button class="nav-item" data-page="${item.id}" id="nav-${item.id}">
                <span class="nav-icon">${item.icon}</span>
                <span class="nav-text">${item.label}</span>
              </button>
            </li>
          `).join('')}
        </ul>
      </nav>

      <div class="sidebar-footer">
        <div class="app-version" id="app-version-text">v1.0.0</div>
        <button class="logout-btn" id="logout-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          <span>Sign Out</span>
        </button>
      </div>
    `;

    // Sidebar collapse toggle button
    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
      });
    }

    // Nav click handlers
    sidebar.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.page));
    });

    document.getElementById('logout-btn')?.addEventListener('click', handleLogout);

    // Load app version
    window.apiService.system.getAppVersion().then(v => {
      const verEl = document.getElementById('app-version-text');
      if (verEl) verEl.textContent = `v${v}`;
    }).catch(() => {});
  }

  function setActiveNav(pageId) {
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === pageId);
    });
  }

  // ─── Router ─────────────────────────────────────────────
  async function navigateTo(pageId) {
    currentPage = pageId;
    setActiveNav(pageId);

    const viewport = document.getElementById('main-viewport');
    if (!viewport) return;

    // Fade out
    viewport.style.opacity = '0';
    viewport.style.transform = 'translateY(8px)';
    viewport.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    viewport.innerHTML = '';

    await new Promise(r => setTimeout(r, 200));

    // Fade in
    viewport.style.opacity = '1';
    viewport.style.transform = 'translateY(0)';

    try {
      switch (pageId) {
        case 'dashboard':  await DashboardPage.render(viewport, session); break;
        case 'classes':    await ClassesPage.render(viewport, session); break;
        case 'teachers':   await TeachersPage.render(viewport, session); break;
        case 'students':   await StudentsPage.render(viewport, session); break;
        case 'attendance': await AttendancePage.render(viewport, session); break;
        case 'fees':       await FeesPage.render(viewport, session); break;
        case 'messages':   await MessagesPage.render(viewport, session); break;
        case 'settings':   await SettingsPage.render(viewport, session); break;
        default:
          viewport.innerHTML = `<div class="card"><div class="empty-state"><div class="empty-state-title">Page Not Found</div></div></div>`;
      }
    } catch (err) {
      console.error(`[Router] Error rendering page "${pageId}":`, err);
      viewport.innerHTML = `
        <div class="card">
          <div class="empty-state">
            <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="var(--color-danger)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            <div class="empty-state-title">Rendering Error</div>
            <div class="empty-state-desc">${err.message}</div>
            <button class="btn btn-primary btn-sm" onclick="window.appNavigate('${pageId}')">Retry</button>
          </div>
        </div>
      `;
    }
  }

  // ─── Logout ─────────────────────────────────────────────
  function handleLogout() {
    session = null;
    const appLayout = document.getElementById('app-layout');
    if (appLayout) appLayout.style.display = 'none';

    const loginEmail = document.getElementById('login-email');
    const loginPass = document.getElementById('login-password');
    if (loginEmail) loginEmail.value = '';
    if (loginPass) loginPass.value = '';

    showLoginScreen();
  }

  // ─── Global Notify Helper ───────────────────────────────
  window.notifyParent = async function(phone, studentName, className, type, customMsg = null) {
    const schoolName = await window.apiService.settings.get('school_name') || 'School Management';
    const message = customMsg || (
      type === 'Absentee'
        ? `Dear Parent, your child ${studentName} (${className}) was marked ABSENT today. Please contact the school office. — ${schoolName}`
        : `Dear Parent, this is a reminder that the school fee for ${studentName} (${className}) is overdue. Kindly pay at the earliest. — ${schoolName}`
    );
    const result = await window.apiService.whatsapp.sendMessage(phone, studentName, message, type);
    if (!result.success) {
      Toast.error('Send Failed', `Could not send message to ${studentName}'s parent.`);
    }
    return result;
  };

  // ─── Global Navigation ───────────────────────────────────
  window.appNavigate = navigateTo;

  // ─── Boot ────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', init);

  // ─── SVG Icon helpers ───────────────────────────────────
  function homeIcon()     { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`; }
  function bookIcon()     { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`; }
  function usersIcon()    { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`; }
  function userIcon()     { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`; }
  function checkIcon()    { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`; }
  function dollarIcon()   { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`; }
  function msgIcon()      { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`; }
  function settingsIcon() { return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`; }
  function moonIcon()     { return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`; }
  function sunIcon()      { return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`; }
})();
