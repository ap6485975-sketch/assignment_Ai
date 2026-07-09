/* ==========================================================================
   School Management System - Frontend Controller (App Logic)
   ========================================================================== */

// Application State
const state = {
  currentUser: null, // { role: 'admin'|'teacher', name: '', email: '', classId: null }
  activeView: 'dashboard',
  classes: [],       // Cache of all classes
  teachers: [],      // Cache of all teachers
  students: {
    list: [],
    currentPage: 1,
    pageSize: 10,
    totalPages: 1,
    search: '',
    classId: '',
    sort: 'name_asc'
  },
  attendance: {
    classId: '',
    date: new Date().toISOString().split('T')[0],
    students: [],
    records: {} // studentId -> 'Present'|'Absent'
  },
  fees: {
    month: new Date().toISOString().substring(0, 7), // YYYY-MM
    classId: '',
    search: '',
    filter: 'all', // 'all', 'paid', 'unpaid'
    list: []
  },
  messages: {
    list: [],
    search: '',
    type: ''
  },
  settings: {
    school_name: '',
    monthly_fee_amount: 5000,
    backup_path: '',
    whatsapp_mode: 'mock',
    whatsapp_api_url: '',
    whatsapp_api_token: '',
    whatsapp_sender_id: ''
  },
  importData: null // Store parsed import data temporarily
};

// Initialize Application on DOM Content Loaded
document.addEventListener('DOMContentLoaded', () => {
  setupWindowControls();
  setupLoginHandler();
  setupNavigation();
  setupModalEvents();
  setupEventListeners();

  // Load app version in background
  window.api.system.getAppVersion()
    .then(version => {
      document.querySelectorAll('.app-version').forEach(el => el.textContent = `Version ${version} (Offline)`);
    })
    .catch(e => console.error('Could not load version:', e));

  // Load teacher accounts for dropdown in background
  loadLoginTeacherAccounts().catch(err => {
    console.error('Failed to load teacher accounts on start:', err);
  });
});

/* ==========================================================================
   Window Frame Controls & Custom Header
   ========================================================================== */
function setupWindowControls() {
  document.getElementById('btn-minimize').addEventListener('click', () => {
    window.api.window.minimize();
  });
  document.getElementById('btn-maximize').addEventListener('click', () => {
    window.api.window.maximize();
  });
  document.getElementById('btn-close').addEventListener('click', () => {
    window.api.window.close();
  });
}

/* ==========================================================================
   Authentication & Roles Setup
   ========================================================================== */
async function loadLoginTeacherAccounts() {
  try {
    const teachersList = await window.api.db.all(
      'SELECT id, name, email FROM teachers ORDER BY name ASC'
    );
    const selectEl = document.getElementById('login-teacher-email');
    selectEl.innerHTML = '<option value="">-- Choose Account --</option>';
    teachersList.forEach(t => {
      selectEl.innerHTML += `<option value="${t.email}">${t.name} (${t.email})</option>`;
    });
  } catch (err) {
    console.error('Error loading teacher profiles for login:', err);
  }
}

function setupLoginHandler() {
  const tabAdmin = document.getElementById('tab-login-admin');
  const tabTeacher = document.getElementById('tab-login-teacher');
  const adminGroup = document.getElementById('admin-username-group');
  const teacherGroup = document.getElementById('teacher-select-group');
  const loginForm = document.getElementById('login-form');
  const errorEl = document.getElementById('login-error');
  
  let loginRole = 'admin';

  tabAdmin.addEventListener('click', () => {
    loginRole = 'admin';
    tabAdmin.classList.add('active');
    tabTeacher.classList.remove('active');
    adminGroup.classList.remove('hidden');
    teacherGroup.classList.add('hidden');
    errorEl.textContent = '';
  });

  tabTeacher.addEventListener('click', () => {
    loginRole = 'teacher';
    tabTeacher.classList.add('active');
    tabAdmin.classList.remove('active');
    teacherGroup.classList.remove('hidden');
    adminGroup.classList.add('hidden');
    errorEl.textContent = '';
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.textContent = '';

    const password = document.getElementById('login-password').value;

    if (loginRole === 'admin') {
      const username = document.getElementById('login-username').value;
      if (username === 'admin' && password === 'admin') {
        // Authenticated as Admin
        state.currentUser = { role: 'admin', name: 'Administrator', email: 'admin@school.com', classId: null };
        unlockPanel();
      } else {
        errorEl.textContent = 'Invalid administrator credentials.';
      }
    } else {
      const email = document.getElementById('login-teacher-email').value;
      if (!email) {
        errorEl.textContent = 'Please choose an educator profile.';
        return;
      }

      try {
        const teacher = await window.api.db.get(
          'SELECT * FROM teachers WHERE email = ?',
          [email]
        );

        if (teacher && teacher.password === password) {
          state.currentUser = {
            role: 'teacher',
            name: teacher.name,
            email: teacher.email,
            classId: teacher.class_id
          };
          unlockPanel();
        } else {
          errorEl.textContent = 'Invalid access code for educator.';
        }
      } catch (err) {
        errorEl.textContent = 'Database auth verification failed.';
        console.error(err);
      }
    }
  });
}

function unlockPanel() {
  document.getElementById('login-overlay').classList.remove('active');
  
  // Set Profile UI
  const initials = state.currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  document.getElementById('user-avatar').textContent = initials;
  document.getElementById('user-display-name').textContent = state.currentUser.name;
  document.getElementById('user-role-badge').textContent = state.currentUser.role === 'admin' ? 'Super User' : 'Educator';

  // Apply Role Privileges on Sidebar Navigation
  const adminOnlyNavs = ['classes', 'teachers', 'fees', 'messages', 'settings'];
  adminOnlyNavs.forEach(navName => {
    const navBtn = document.getElementById(`nav-${navName}`);
    if (state.currentUser.role === 'admin') {
      navBtn.parentElement.classList.remove('hidden');
    } else {
      navBtn.parentElement.classList.add('hidden');
    }
  });

  // Load Settings
  loadSettings().then(() => {
    // Update display banner
    document.getElementById('school-name-banner').textContent = state.settings.school_name || 'School Management Suite';
  });

  // Switch View
  switchView('dashboard');
  
  // Clear Password
  document.getElementById('login-password').value = '';
  showToast('Access Granted', `Welcome back, <strong>${state.currentUser.name}</strong>.`, 'success');
}

function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const viewName = item.getAttribute('data-view');
      switchView(viewName);
    });
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    state.currentUser = null;
    document.getElementById('login-overlay').classList.add('active');
    loadLoginTeacherAccounts(); // refresh list
    showToast('Session Locked', 'The administrative console has been locked.', 'warning');
  });
}

async function switchView(viewName) {
  state.activeView = viewName;
  
  // Highlight navigation item
  document.querySelectorAll('.nav-item').forEach(btn => {
    if (btn.getAttribute('data-view') === viewName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Toggle active view panel
  document.querySelectorAll('.content-view').forEach(view => {
    if (view.id === `view-${viewName}`) {
      view.classList.add('active');
    } else {
      view.classList.remove('active');
    }
  });

  // Load specific view data
  await refreshActiveView();
}

async function refreshActiveView() {
  switch (state.activeView) {
    case 'dashboard':
      await loadDashboardData();
      break;
    case 'classes':
      await loadClassesData();
      break;
    case 'teachers':
      await loadTeachersData();
      break;
    case 'students':
      await loadStudentsData();
      break;
    case 'attendance':
      await loadAttendanceData();
      break;
    case 'fees':
      await loadFeesData();
      break;
    case 'messages':
      await loadMessagesData();
      break;
    case 'settings':
      await renderSettings();
      break;
  }
}

/* ==========================================================================
   View: Dashboard Logic
   ========================================================================== */
async function loadDashboardData() {
  try {
    const today = new Date().toISOString().split('T')[0];

    // Counts
    const classesCount = await window.api.db.get('SELECT COUNT(*) as count FROM classes');
    const studentsCount = await window.api.db.get('SELECT COUNT(*) as count FROM students');

    document.getElementById('stat-total-classes').textContent = classesCount ? classesCount.count : 0;
    document.getElementById('stat-total-students').textContent = studentsCount ? studentsCount.count : 0;

    // Attendance
    let absenteesQuery = '';
    let absenteesParams = [];
    if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
      absenteesQuery = `
        SELECT a.*, s.name as student_name, c.name as class_name, s.parent_phone 
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        WHERE a.date = ? AND a.status = 'Absent' AND s.class_id = ?
        ORDER BY s.name ASC
      `;
      absenteesParams = [today, state.currentUser.classId];
    } else {
      absenteesQuery = `
        SELECT a.*, s.name as student_name, c.name as class_name, s.parent_phone 
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        WHERE a.date = ? AND a.status = 'Absent'
        ORDER BY s.name ASC
      `;
      absenteesParams = [today];
    }
    const absenteesList = await window.api.db.all(absenteesQuery, absenteesParams);
    
    document.getElementById('stat-today-absentees').textContent = absenteesList.length;
    document.getElementById('badge-absentee-count').textContent = absenteesList.length;
    
    const absenteeTbody = document.getElementById('table-dash-absentees');
    absenteeTbody.innerHTML = '';
    if (absenteesList.length === 0) {
      absenteeTbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">No absentees marked today.</td></tr>';
      document.getElementById('stat-absentee-sub').textContent = 'Perfect Attendance!';
      document.getElementById('stat-absentee-sub').className = 'metric-footer text-success';
    } else {
      absenteesList.forEach(a => {
        absenteeTbody.innerHTML += `
          <tr>
            <td><strong>${escapeHtml(a.student_name)}</strong></td>
            <td>${escapeHtml(a.class_name)}</td>
            <td>${escapeHtml(a.parent_phone)}</td>
          </tr>
        `;
      });
      document.getElementById('stat-absentee-sub').textContent = 'WhatsApp messages pending';
      document.getElementById('stat-absentee-sub').className = 'metric-footer text-danger';
    }

    // Late fees (unpaid files after the 10th day of the current month)
    const currentMonth = today.substring(0, 7);
    const dayOfMonth = new Date().getDate();

    let lateFeesList = [];
    if (state.currentUser.role === 'admin') {
      // Admin sees late fee lists
      // Fees unpaid for current month (if after 10th) or unpaid for ANY past months
      let lateFeesQuery = `
        SELECT f.*, s.name as student_name, c.name as class_name, s.parent_phone 
        FROM fees f
        JOIN students s ON f.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        WHERE f.status = 'Unpaid' AND (f.month < ? OR (f.month = ? AND ? > 10))
        ORDER BY f.month DESC, s.name ASC
      `;
      lateFeesList = await window.api.db.all(lateFeesQuery, [currentMonth, currentMonth, dayOfMonth]);
      
      document.getElementById('stat-unpaid-fees').textContent = lateFeesList.length;
      document.getElementById('badge-latefee-count').textContent = lateFeesList.length;
      
      const lateTbody = document.getElementById('table-dash-latefees');
      lateTbody.innerHTML = '';
      if (lateFeesList.length === 0) {
        lateTbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No outstanding fee balances.</td></tr>';
        document.getElementById('stat-fees-sub').textContent = 'All balances clear';
        document.getElementById('stat-fees-sub').className = 'metric-footer text-success';
      } else {
        lateFeesList.forEach(lf => {
          lateTbody.innerHTML += `
            <tr>
              <td><strong>${escapeHtml(lf.student_name)}</strong></td>
              <td>${escapeHtml(lf.class_name)}</td>
              <td><span class="text-warning">${escapeHtml(lf.month)}</span></td>
              <td>${escapeHtml(lf.parent_phone)}</td>
            </tr>
          `;
        });
        document.getElementById('stat-fees-sub').textContent = 'Requires collection';
        document.getElementById('stat-fees-sub').className = 'metric-footer text-danger';
      }

      // Hide or show admin-only actions on dashboard
      document.querySelector('.dashboard-actions-row').classList.remove('hidden');
      document.getElementById('btn-notify-latefees').classList.remove('hidden');
    } else {
      // Teacher dashboard does not show fee balances
      document.getElementById('stat-unpaid-fees').textContent = 'N/A';
      document.getElementById('badge-latefee-count').textContent = '0';
      document.getElementById('table-dash-latefees').innerHTML = '<tr><td colspan="4" class="text-center text-muted">Restricted view (Admin only).</td></tr>';
      document.getElementById('stat-fees-sub').textContent = 'Role restrictions active';
      document.getElementById('stat-fees-sub').className = 'metric-footer text-muted';
      
      // Hide admin action controls
      document.getElementById('btn-notify-latefees').classList.add('hidden');
    }

  } catch (err) {
    console.error('Error loading dashboard data:', err);
  }
}

/* ==========================================================================
   View: Classes Panel
   ========================================================================== */
async function loadClassesData() {
  try {
    const q = document.getElementById('search-classes').value.trim();
    let sql = `
      SELECT c.*, 
        (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) as student_count,
        t.name as teacher_name
      FROM classes c
      LEFT JOIN teachers t ON t.class_id = c.id
    `;
    const params = [];
    if (q) {
      sql += ' WHERE c.name LIKE ? OR c.grade LIKE ?';
      params.push(`%${q}%`, `%${q}%`);
    }
    sql += ' ORDER BY c.name ASC';

    const classesList = await window.api.db.all(sql, params);
    state.classes = classesList;
    
    // Refresh student select filters dynamically
    updateClassDropdowns();

    const tbody = document.getElementById('table-classes');
    tbody.innerHTML = '';
    if (classesList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No classes recorded. Click "+ Add Class" to begin.</td></tr>';
      return;
    }

    classesList.forEach(c => {
      tbody.innerHTML += `
        <tr>
          <td><strong>${escapeHtml(c.name)}</strong></td>
          <td>Grade ${escapeHtml(c.grade)}</td>
          <td>
            <span class="badge ${c.student_count >= 100 ? 'badge-danger' : 'badge-warning'}">
              ${c.student_count} / 100
            </span>
          </td>
          <td>${c.teacher_name ? escapeHtml(c.teacher_name) : '<em class="text-muted">Unassigned</em>'}</td>
          <td class="actions-col">
            <button onclick="editClass(${c.id}, '${escapeQuote(c.name)}', '${escapeQuote(c.grade)}')" class="table-btn" title="Edit Class">✏️</button>
            <button onclick="deleteClass(${c.id}, '${escapeQuote(c.name)}')" class="table-btn text-danger" title="Delete Class">🗑️</button>
          </td>
        </tr>
      `;
    });
  } catch (err) {
    console.error('Error loading classes:', err);
  }
}

function updateClassDropdowns() {
  const filterDropdown = document.getElementById('filter-students-class');
  const addStudentDropdown = document.getElementById('student-class-input');
  const addTeacherDropdown = document.getElementById('teacher-class-input');
  const attClassDropdown = document.getElementById('attendance-class-select');
  const feesClassDropdown = document.getElementById('fees-class-select');
  
  // Cache selections
  const prevFilter = filterDropdown.value;
  const prevStudent = addStudentDropdown.value;
  const prevTeacher = addTeacherDropdown.value;
  const prevAtt = attClassDropdown.value;
  const prevFees = feesClassDropdown.value;

  // Set defaults
  filterDropdown.innerHTML = '<option value="">All Classes</option>';
  addStudentDropdown.innerHTML = '<option value="">-- Select Class --</option>';
  addTeacherDropdown.innerHTML = '<option value="">-- No Class Assigned --</option>';
  attClassDropdown.innerHTML = '';
  feesClassDropdown.innerHTML = '<option value="">All Classes</option>';

  // If teacher role, attendance is locked
  if (state.currentUser.role === 'teacher') {
    attClassDropdown.disabled = true;
  } else {
    attClassDropdown.disabled = false;
  }

  state.classes.forEach(c => {
    filterDropdown.innerHTML += `<option value="${c.id}">${c.name}</option>`;
    addStudentDropdown.innerHTML += `<option value="${c.id}">${c.name}</option>`;
    addTeacherDropdown.innerHTML += `<option value="${c.id}">${c.name}</option>`;
    attClassDropdown.innerHTML += `<option value="${c.id}">${c.name}</option>`;
    feesClassDropdown.innerHTML += `<option value="${c.id}">${c.name}</option>`;
  });

  // Restore selections
  filterDropdown.value = prevFilter;
  addStudentDropdown.value = prevStudent;
  addTeacherDropdown.value = prevTeacher;
  attClassDropdown.value = prevAtt;
  feesClassDropdown.value = prevFees;

  // Lock teacher's class if applicable
  if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
    attClassDropdown.value = state.currentUser.classId;
    feesClassDropdown.value = state.currentUser.classId;
  }
}

/* ==========================================================================
   View: Teachers Panel
   ========================================================================== */
async function loadTeachersData() {
  try {
    const q = document.getElementById('search-teachers').value.trim();
    let sql = `
      SELECT t.*, c.name as class_name 
      FROM teachers t
      LEFT JOIN classes c ON t.class_id = c.id
    `;
    const params = [];
    if (q) {
      sql += ' WHERE t.name LIKE ? OR t.email LIKE ? OR c.name LIKE ?';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    sql += ' ORDER BY t.name ASC';

    const teachersList = await window.api.db.all(sql, params);
    state.teachers = teachersList;

    const tbody = document.getElementById('table-teachers');
    tbody.innerHTML = '';
    if (teachersList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No educators registered.</td></tr>';
      return;
    }

    teachersList.forEach(t => {
      tbody.innerHTML += `
        <tr>
          <td><strong>${escapeHtml(t.name)}</strong></td>
          <td>${escapeHtml(t.email)}</td>
          <td>${escapeHtml(t.phone)}</td>
          <td>${t.class_name ? escapeHtml(t.class_name) : '<em class="text-muted">Unassigned</em>'}</td>
          <td class="actions-col">
            <button onclick="editTeacher(${t.id}, '${escapeQuote(t.name)}', '${escapeQuote(t.email)}', '${escapeQuote(t.phone)}', '${escapeQuote(t.password)}', '${t.class_id || ''}')" class="table-btn" title="Edit Teacher">✏️</button>
            <button onclick="deleteTeacher(${t.id}, '${escapeQuote(t.name)}')" class="table-btn text-danger" title="Delete Teacher">🗑️</button>
          </td>
        </tr>
      `;
    });
  } catch (err) {
    console.error('Error loading teachers:', err);
  }
}

/* ==========================================================================
   View: Students Registry (with Filtering, Sorting, and Pagination)
   ========================================================================== */
async function loadStudentsData() {
  try {
    const s = state.students;

    // Filters and count query
    let countSql = 'SELECT COUNT(*) as count FROM students s';
    let querySql = `
      SELECT s.*, c.name as class_name 
      FROM students s
      JOIN classes c ON s.class_id = c.id
    `;
    const params = [];
    const filterClauses = [];

    // Search Box
    if (s.search) {
      filterClauses.push('(s.name LIKE ? OR s.roll_number LIKE ? OR s.parent_name LIKE ?)');
      params.push(`%${s.search}%`, `%${s.search}%`, `%${s.search}%`);
    }

    // Class Dropdown Filter
    if (s.classId) {
      filterClauses.push('s.class_id = ?');
      params.push(s.classId);
    } else if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
      // Educations locked to their own class
      filterClauses.push('s.class_id = ?');
      params.push(state.currentUser.classId);
    }

    if (filterClauses.length > 0) {
      const clause = ' WHERE ' + filterClauses.join(' AND ');
      countSql += clause;
      querySql += clause;
    }

    // Total counts for pagination
    const countRow = await window.api.db.get(countSql, params);
    const totalCount = countRow ? countRow.count : 0;
    
    s.totalPages = Math.ceil(totalCount / s.pageSize) || 1;
    if (s.currentPage > s.totalPages) s.currentPage = s.totalPages;

    // Sorting
    let sortClause = ' ORDER BY s.name ASC';
    if (s.sort === 'name_desc') sortClause = ' ORDER BY s.name DESC';
    else if (s.sort === 'roll_asc') sortClause = ' ORDER BY CAST(s.roll_number AS INTEGER) ASC, s.roll_number ASC';
    else if (s.sort === 'class_name') sortClause = ' ORDER BY c.name ASC, s.name ASC';
    querySql += sortClause;

    // Pagination
    querySql += ' LIMIT ? OFFSET ?';
    const limitParams = [...params, s.pageSize, (s.currentPage - 1) * s.pageSize];

    const studentsList = await window.api.db.all(querySql, limitParams);

    // Render table rows
    const tbody = document.getElementById('table-students');
    tbody.innerHTML = '';
    if (studentsList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No students matching criteria.</td></tr>';
      updatePaginationControls();
      return;
    }

    studentsList.forEach(st => {
      tbody.innerHTML += `
        <tr>
          <td><code>${escapeHtml(st.roll_number)}</code></td>
          <td><strong>${escapeHtml(st.name)}</strong></td>
          <td>${escapeHtml(st.class_name)}</td>
          <td>${escapeHtml(st.parent_name)}</td>
          <td>${escapeHtml(st.parent_phone)}</td>
          <td>${escapeHtml(st.parent_email)}</td>
          <td class="actions-col">
            <button onclick="editStudent(${st.id}, '${escapeQuote(st.name)}', '${escapeQuote(st.roll_number)}', '${st.class_id}', '${escapeQuote(st.parent_name)}', '${escapeQuote(st.parent_phone)}', '${escapeQuote(st.parent_email)}')" class="table-btn" title="Edit Student">✏️</button>
            <button onclick="deleteStudent(${st.id}, '${escapeQuote(st.name)}')" class="table-btn text-danger" title="Delete Student">🗑️</button>
          </td>
        </tr>
      `;
    });

    updatePaginationControls();
  } catch (err) {
    console.error('Error loading students:', err);
  }
}

function updatePaginationControls() {
  const s = state.students;
  document.getElementById('student-pagination-info').textContent = `Page ${s.currentPage} of ${s.totalPages}`;
  document.getElementById('btn-student-prev').disabled = s.currentPage <= 1;
  document.getElementById('btn-student-next').disabled = s.currentPage >= s.totalPages;
}

/* ==========================================================================
   View: Daily Attendance Grid
   ========================================================================== */
async function loadAttendanceData() {
  const classSelect = document.getElementById('attendance-class-select');
  const dateInput = document.getElementById('attendance-date-select');

  // Set default values if empty
  if (!classSelect.value && state.classes.length > 0) {
    if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
      classSelect.value = state.currentUser.classId;
    } else {
      classSelect.value = state.classes[0].id;
    }
  }
  
  if (!dateInput.value) {
    dateInput.value = state.attendance.date;
  }

  state.attendance.classId = classSelect.value;
  state.attendance.date = dateInput.value;

  const classId = state.attendance.classId;
  const date = state.attendance.date;

  const tbody = document.getElementById('table-attendance');
  tbody.innerHTML = '';

  if (!classId) {
    tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">Please configure at least one class to mark attendance.</td></tr>';
    return;
  }

  try {
    // 1. Fetch all students in class
    const studentsInClass = await window.api.db.all(
      'SELECT id, name, roll_number FROM students WHERE class_id = ? ORDER BY name ASC',
      [classId]
    );

    if (studentsInClass.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">No students registered in this class division.</td></tr>';
      document.getElementById('att-summary-total').textContent = 0;
      document.getElementById('att-summary-present').textContent = 0;
      document.getElementById('att-summary-absent').textContent = 0;
      return;
    }

    // 2. Fetch already marked attendance for this date
    const markedRecords = await window.api.db.all(
      `SELECT student_id, status FROM attendance 
       WHERE date = ? AND student_id IN (SELECT id FROM students WHERE class_id = ?)`,
      [date, classId]
    );

    // Map records for quick lookup
    const recordsMap = {};
    markedRecords.forEach(r => {
      recordsMap[r.student_id] = r.status;
    });

    state.attendance.students = studentsInClass;
    state.attendance.records = {};

    studentsInClass.forEach(s => {
      // Default to Present if not marked
      const status = recordsMap[s.id] || 'Present';
      state.attendance.records[s.id] = status;
    });

    renderAttendanceRows();
  } catch (err) {
    console.error('Error loading attendance sheets:', err);
  }
}

function renderAttendanceRows() {
  const tbody = document.getElementById('table-attendance');
  tbody.innerHTML = '';
  
  let presentCount = 0;
  let absentCount = 0;

  state.attendance.students.forEach(s => {
    const status = state.attendance.records[s.id];
    if (status === 'Present') presentCount++;
    else absentCount++;

    const isPresent = status === 'Present';

    tbody.innerHTML += `
      <tr>
        <td><code>${escapeHtml(s.roll_number)}</code></td>
        <td><strong>${escapeHtml(s.name)}</strong></td>
        <td class="text-center">
          <div class="attendance-toggle">
            <button type="button" class="att-toggle-btn ${isPresent ? 'active-present' : ''}" onclick="toggleAttendance(${s.id}, 'Present')">Present</button>
            <button type="button" class="att-toggle-btn ${!isPresent ? 'active-absent' : ''}" onclick="toggleAttendance(${s.id}, 'Absent')">Absent</button>
          </div>
        </td>
      </tr>
    `;
  });

  document.getElementById('att-summary-total').textContent = state.attendance.students.length;
  document.getElementById('att-summary-present').textContent = presentCount;
  document.getElementById('att-summary-absent').textContent = absentCount;
}

window.toggleAttendance = function(studentId, status) {
  state.attendance.records[studentId] = status;
  renderAttendanceRows();
};

/* ==========================================================================
   View: Fee Management Panel
   ========================================================================== */
async function loadFeesData() {
  const monthInput = document.getElementById('fees-month-select');
  const classSelect = document.getElementById('fees-class-select');
  
  if (!monthInput.value) {
    monthInput.value = state.fees.month;
  }
  if (!classSelect.value && state.classes.length > 0) {
    if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
      classSelect.value = state.currentUser.classId;
    } else {
      classSelect.value = ''; // default "All Classes"
    }
  }

  state.fees.month = monthInput.value;
  state.fees.classId = classSelect.value;

  const month = state.fees.month;
  const classId = state.fees.classId;
  const search = document.getElementById('search-fees').value.trim();
  const filter = state.fees.filter;

  const tbody = document.getElementById('table-fees');
  tbody.innerHTML = '';

  try {
    // 1. Get list of students (matching class and search)
    let sql = `
      SELECT s.id, s.name, s.roll_number, s.class_id, c.name as class_name
      FROM students s
      JOIN classes c ON s.class_id = c.id
    `;
    const params = [];
    const clauses = [];

    if (classId) {
      clauses.push('s.class_id = ?');
      params.push(classId);
    } else if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
      clauses.push('s.class_id = ?');
      params.push(state.currentUser.classId);
    }

    if (search) {
      clauses.push('(s.name LIKE ? OR s.roll_number LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY c.name ASC, s.name ASC';

    const studentsList = await window.api.db.all(sql, params);

    if (studentsList.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No students matching criteria.</td></tr>';
      return;
    }

    // 2. Fetch fees marked for this month
    const feeRecords = await window.api.db.all(
      'SELECT student_id, status, payment_date FROM fees WHERE month = ?',
      [month]
    );

    const feeMap = {};
    feeRecords.forEach(r => {
      feeMap[r.student_id] = { status: r.status, date: r.payment_date };
    });

    state.fees.list = studentsList.map(s => {
      const record = feeMap[s.id] || { status: 'Unpaid', date: null };
      return {
        id: s.id,
        name: s.name,
        roll: s.roll_number,
        className: s.class_name,
        status: record.status,
        paymentDate: record.date
      };
    });

    // 3. Render and apply unpaid/paid button filter
    renderFeeRows();

  } catch (err) {
    console.error('Error loading fee tracker matrix:', err);
  }
}

function renderFeeRows() {
  const tbody = document.getElementById('table-fees');
  tbody.innerHTML = '';

  const list = state.fees.list;
  const filter = state.fees.filter;
  const amount = state.settings.monthly_fee_amount || 5000;
  
  // Date thresholds
  const today = new Date().toISOString().split('T')[0];
  const selectMonthStr = state.fees.month; // e.g. "2026-07"
  const currentMonthStr = today.substring(0, 7);
  const dayOfMonth = new Date().getDate();
  
  // Determine if it's late (after 10th of selection month or past selection month entirely)
  const isAfter10th = (selectMonthStr < currentMonthStr) || (selectMonthStr === currentMonthStr && dayOfMonth > 10);

  let displayedCount = 0;

  list.forEach(f => {
    if (filter === 'paid' && f.status !== 'Paid') return;
    if (filter === 'unpaid' && f.status !== 'Unpaid') return;

    displayedCount++;
    const isPaid = f.status === 'Paid';
    const highlightLate = !isPaid && isAfter10th;

    tbody.innerHTML += `
      <tr>
        <td><code>${escapeHtml(f.roll)}</code></td>
        <td><strong>${escapeHtml(f.name)}</strong></td>
        <td>${escapeHtml(f.className)}</td>
        <td><strong>${amount} AED</strong></td>
        <td>
          <button type="button" 
            class="filter-btn ${isPaid ? 'active text-success' : 'text-danger'} ${highlightLate ? 'badge' : ''}" 
            onclick="toggleFeeStatus(${f.id}, '${f.status}')">
            ${isPaid ? '✓ Paid' : (highlightLate ? '⚠ LATE (Unpaid)' : '✗ Unpaid')}
          </button>
        </td>
        <td>${f.paymentDate ? `<code>${escapeHtml(f.paymentDate)}</code>` : '<em class="text-muted">Pending</em>'}</td>
        <td>
          <button type="button" class="table-btn" onclick="sendParentFeeReminder(${f.id}, '${escapeQuote(f.name)}', '${escapeQuote(f.className)}')">✉️ Remind</button>
        </td>
      </tr>
    `;
  });

  if (displayedCount === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No student fee accounts found.</td></tr>';
  }
}

window.toggleFeeStatus = async function(studentId, currentStatus) {
  const newStatus = currentStatus === 'Paid' ? 'Unpaid' : 'Paid';
  const payDate = newStatus === 'Paid' ? new Date().toISOString().split('T')[0] : null;
  const month = state.fees.month;
  const amount = state.settings.monthly_fee_amount || 5000;

  try {
    await window.api.db.run(
      `INSERT INTO fees (student_id, month, status, amount, payment_date)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(student_id, month) 
       DO UPDATE SET status = excluded.status, payment_date = excluded.payment_date`,
      [studentId, month, newStatus, amount, payDate]
    );

    showToast('Record Updated', `Fee marked <strong>${newStatus}</strong> successfully.`, 'success');
    await loadFeesData();
  } catch (err) {
    showToast('Operation Failed', 'Could not record transaction to database.', 'error');
    console.error(err);
  }
};

/* ==========================================================================
   View: Message logs
   ========================================================================== */
async function loadMessagesData() {
  const searchInput = document.getElementById('search-messages').value.trim();
  const filterType = document.getElementById('filter-messages-type').value;

  try {
    let sql = 'SELECT * FROM message_logs';
    const params = [];
    const clauses = [];

    if (searchInput) {
      clauses.push('(recipient_name LIKE ? OR recipient_phone LIKE ? OR message LIKE ?)');
      params.push(`%${searchInput}%`, `%${searchInput}%`, `%${searchInput}%`);
    }

    if (filterType) {
      clauses.push('type = ?');
      params.push(filterType);
    }

    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY id DESC LIMIT 100';

    const logs = await window.api.db.all(sql, params);
    
    const tbody = document.getElementById('table-messages');
    tbody.innerHTML = '';

    if (logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No communication logs matches.</td></tr>';
      return;
    }

    logs.forEach(l => {
      const isSuccess = l.status === 'Delivered';
      tbody.innerHTML += `
        <tr>
          <td><small><code>${escapeHtml(l.timestamp)}</code></small></td>
          <td><strong>${escapeHtml(l.recipient_name)}</strong></td>
          <td><code>${escapeHtml(l.recipient_phone)}</code></td>
          <td><span class="message-bubble" title="${escapeQuote(l.message)}">${escapeHtml(l.message)}</span></td>
          <td><span class="badge ${l.type === 'Absentee' ? 'badge-warning' : 'badge-warning'}">${escapeHtml(l.type)}</span></td>
          <td>
            <span class="${isSuccess ? 'text-success' : 'text-danger'}">
              ${isSuccess ? '● Delivered' : '▲ Failed'}
            </span>
          </td>
        </tr>
      `;
    });
  } catch (err) {
    console.error('Error fetching logs:', err);
  }
}

/* ==========================================================================
   View: Settings Panel
   ========================================================================== */
async function loadSettings() {
  try {
    const list = await window.api.db.all('SELECT * FROM settings');
    list.forEach(item => {
      state.settings[item.key] = item.value;
    });
  } catch (err) {
    console.error('Error loading settings from DB:', err);
  }
}

async function renderSettings() {
  await loadSettings();
  document.getElementById('settings-school-name').value = state.settings.school_name || '';
  document.getElementById('settings-fee-amount').value = state.settings.monthly_fee_amount || 5000;
  document.getElementById('settings-backup-path').value = state.settings.backup_path || '';
  document.getElementById('settings-whatsapp-mode').value = state.settings.whatsapp_mode || 'mock';
  document.getElementById('settings-whatsapp-url').value = state.settings.whatsapp_api_url || '';
  document.getElementById('settings-whatsapp-token').value = state.settings.whatsapp_api_token || '';
  document.getElementById('settings-whatsapp-sender').value = state.settings.whatsapp_sender_id || '';
}

/* ==========================================================================
   Bulk WhatsApp Dispatch Logic
   ========================================================================== */
// ABSENTEES DISPATCH
document.getElementById('btn-notify-absentees').addEventListener('click', async () => {
  const today = new Date().toISOString().split('T')[0];

  try {
    // 1. Fetch absentees
    let query = '';
    let params = [];
    if (state.currentUser.role === 'teacher' && state.currentUser.classId) {
      query = `
        SELECT s.name, s.parent_phone, c.name as class_name 
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        WHERE a.date = ? AND a.status = 'Absent' AND s.class_id = ?
      `;
      params = [today, state.currentUser.classId];
    } else {
      query = `
        SELECT s.name, s.parent_phone, c.name as class_name 
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        JOIN classes c ON s.class_id = c.id
        WHERE a.date = ? AND a.status = 'Absent'
      `;
      params = [today];
    }

    const absentees = await window.api.db.all(query, params);

    if (absentees.length === 0) {
      showToast('Dispatch Canceled', 'No absent students flagged today.', 'warning');
      return;
    }

    // Confirm broadcast
    const confirmSend = confirm(`Ready to dispatch notifications to parents of ${absentees.length} absent students via WhatsApp?`);
    if (!confirmSend) return;

    showToast('Broadcasting', `Transmitting ${absentees.length} WhatsApp notifications...`, 'warning');
    
    let successCount = 0;
    let failCount = 0;

    for (const s of absentees) {
      const msg = `Dear Parent, ${s.name} was marked ABSENT today from ${s.class_name}. Please contact the school office. - St. George Luxury Academy`;
      const res = await window.api.whatsapp.sendMessage(s.parent_phone, s.name, msg, 'Absentee');
      if (res.success) successCount++;
      else failCount++;
    }

    if (failCount === 0) {
      showToast('Dispatches Complete', `Successfully notified parents of ${successCount} absentees.`, 'success');
    } else {
      showToast('Dispatches Semi-Finished', `Sent: ${successCount}. Failures: ${failCount}. Check logs.`, 'error');
    }

    await loadDashboardData();

  } catch (err) {
    showToast('Process Halted', 'Error starting bulk dispatches.', 'error');
    console.error(err);
  }
});

// LATE FEES DISPATCH
document.getElementById('btn-notify-latefees').addEventListener('click', async () => {
  const today = new Date().toISOString().split('T')[0];
  const currentMonth = today.substring(0, 7);
  const dayOfMonth = new Date().getDate();

  try {
    // 1. Fetch unpaid fee profiles
    const query = `
      SELECT s.name, s.parent_phone, f.month, f.amount
      FROM fees f
      JOIN students s ON f.student_id = s.id
      WHERE f.status = 'Unpaid' AND (f.month < ? OR (f.month = ? AND ? > 10))
    `;
    const list = await window.api.db.all(query, [currentMonth, currentMonth, dayOfMonth]);

    if (list.length === 0) {
      showToast('Dispatch Canceled', 'No fee accounts currently outstanding.', 'warning');
      return;
    }

    const confirmSend = confirm(`Transmit late-fee WhatsApp dispatches to parents of ${list.length} students?`);
    if (!confirmSend) return;

    showToast('Broadcasting', 'Transmitting payment reminders...', 'warning');

    let successCount = 0;
    let failCount = 0;

    for (const lf of list) {
      const msg = `Dear Parent, this is an automated reminder that the school fee of ${lf.amount} AED for ${lf.month} is pending for ${lf.name}. Kindly clear as soon as possible. - St. George Luxury Academy`;
      const res = await window.api.whatsapp.sendMessage(lf.parent_phone, lf.name, msg, 'Late Fee');
      if (res.success) successCount++;
      else failCount++;
    }

    if (failCount === 0) {
      showToast('Reminders Transmitted', `Successfully notified parents of ${successCount} accounts.`, 'success');
    } else {
      showToast('Reminders Finished', `Sent: ${successCount}. Failed: ${failCount}. Check logs.`, 'error');
    }

    await loadDashboardData();

  } catch (err) {
    showToast('Process Halted', 'Error compiling late list.', 'error');
    console.error(err);
  }
});

// Individual Fee Reminder button
window.sendParentFeeReminder = async function(studentId, studentName, className) {
  try {
    const student = await window.api.db.get('SELECT parent_phone FROM students WHERE id = ?', [studentId]);
    if (!student || !student.parent_phone) {
      showToast('Error', 'Parent phone number is missing.', 'error');
      return;
    }

    const month = state.fees.month;
    const amount = state.settings.monthly_fee_amount || 5000;
    const msg = `Dear Parent, this is a friendly reminder that the fee of ${amount} AED for the month of ${month} is currently pending for ${studentName} (${className}). Thank you. - St. George Academy`;

    showToast('Sending', `Sending WhatsApp reminder to parent of ${studentName}...`, 'warning');
    const res = await window.api.whatsapp.sendMessage(student.parent_phone, studentName, msg, 'Late Fee');

    if (res.success) {
      showToast('Success', 'WhatsApp reminder message delivered.', 'success');
    } else {
      showToast('Failed', `Delivery failed: ${res.error}`, 'error');
    }
  } catch (e) {
    showToast('Error', 'Could not send message.', 'error');
    console.error(e);
  }
};

/* ==========================================================================
   Add/Edit/Delete Record Operations
   ========================================================================== */

// --- CLASSES MODAL ---
window.editClass = function(id, name, grade) {
  document.getElementById('class-modal-title').textContent = 'Modify Academic Class';
  document.getElementById('class-id-input').value = id;
  document.getElementById('class-name-input').value = name;
  document.getElementById('class-grade-input').value = grade;
  openModal('modal-class');
};

window.deleteClass = async function(id, name) {
  const confirmDel = confirm(`Are you sure you want to delete "${name}"? Warning: This will delete ALL students and attendance records within this class!`);
  if (!confirmDel) return;

  try {
    await window.api.db.run('DELETE FROM classes WHERE id = ?', [id]);
    showToast('Class Deleted', `Removed "${name}" from records.`, 'success');
    await loadClassesData();
  } catch (err) {
    showToast('Error', 'Failed to delete class division.', 'error');
    console.error(err);
  }
};

// --- TEACHERS MODAL ---
window.editTeacher = function(id, name, email, phone, password, classId) {
  document.getElementById('teacher-modal-title').textContent = 'Modify Educator Profile';
  document.getElementById('teacher-id-input').value = id;
  document.getElementById('teacher-name-input').value = name;
  document.getElementById('teacher-email-input').value = email;
  document.getElementById('teacher-phone-input').value = phone;
  document.getElementById('teacher-password-input').value = password;
  document.getElementById('teacher-class-input').value = classId;
  openModal('modal-teacher');
};

window.deleteTeacher = async function(id, name) {
  const confirmDel = confirm(`Revoke credentials and remove educator "${name}"?`);
  if (!confirmDel) return;

  try {
    await window.api.db.run('DELETE FROM teachers WHERE id = ?', [id]);
    showToast('Educator Removed', `Removed "${name}" from registry.`, 'success');
    await loadTeachersData();
  } catch (err) {
    showToast('Error', 'Failed to delete teacher.', 'error');
    console.error(err);
  }
};

// --- STUDENTS MODAL ---
window.editStudent = function(id, name, roll, classId, parentName, phone, email) {
  document.getElementById('student-modal-title').textContent = 'Modify Student Enrollment';
  document.getElementById('student-id-input').value = id;
  document.getElementById('student-name-input').value = name;
  document.getElementById('student-roll-input').value = roll;
  document.getElementById('student-class-input').value = classId;
  document.getElementById('student-parent-input').value = parentName;
  document.getElementById('student-phone-input').value = phone;
  document.getElementById('student-email-input').value = email;
  openModal('modal-student');
};

window.deleteStudent = async function(id, name) {
  const confirmDel = confirm(`Expel student and erase record for "${name}"?`);
  if (!confirmDel) return;

  try {
    await window.api.db.run('DELETE FROM students WHERE id = ?', [id]);
    showToast('Record Erased', `Erazed "${name}" from system.`, 'success');
    await loadStudentsData();
  } catch (err) {
    showToast('Error', 'Failed to delete student file.', 'error');
    console.error(err);
  }
};

/* ==========================================================================
   Modals Control & Submissions
   ========================================================================== */
function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
  const form = document.getElementById(id).querySelector('form');
  if (form) form.reset();
  const idInput = document.getElementById(id).querySelector("input[type='hidden']");
  if (idInput) idInput.value = '';
}

function setupModalEvents() {
  // Add Class Trigger
  document.getElementById('btn-open-class-modal').addEventListener('click', () => {
    document.getElementById('class-modal-title').textContent = 'Create New Academic Class';
    document.getElementById('class-id-input').value = '';
    openModal('modal-class');
  });

  // Add Teacher Trigger
  document.getElementById('btn-open-teacher-modal').addEventListener('click', () => {
    document.getElementById('teacher-modal-title').textContent = 'Register Educator';
    document.getElementById('teacher-id-input').value = '';
    openModal('modal-teacher');
  });

  // Add Student Trigger
  document.getElementById('btn-open-student-modal').addEventListener('click', () => {
    document.getElementById('student-modal-title').textContent = 'Enlist Student';
    document.getElementById('student-id-input').value = '';
    openModal('modal-student');
  });

  // Close modals
  document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modal = e.target.closest('.modal-overlay');
      closeModal(modal.id);
    });
  });

  // Submit forms handlers
  setupFormSubmissions();
}

function setupFormSubmissions() {
  // Class Submit
  document.getElementById('form-class').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('class-id-input').value;
    const name = document.getElementById('class-name-input').value.trim();
    const grade = document.getElementById('class-grade-input').value.trim();

    try {
      if (id) {
        await window.api.db.run(
          'UPDATE classes SET name = ?, grade = ? WHERE id = ?',
          [name, grade, id]
        );
        showToast('Success', 'Class division updated successfully.', 'success');
      } else {
        await window.api.db.run(
          'INSERT INTO classes (name, grade) VALUES (?, ?)',
          [name, grade]
        );
        showToast('Success', 'New class division created.', 'success');
      }
      closeModal('modal-class');
      await loadClassesData();
    } catch (err) {
      showToast('Failed', 'Class name must be unique.', 'error');
      console.error(err);
    }
  });

  // Teacher Submit
  document.getElementById('form-teacher').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('teacher-id-input').value;
    const name = document.getElementById('teacher-name-input').value.trim();
    const email = document.getElementById('teacher-email-input').value.trim();
    const phone = document.getElementById('teacher-phone-input').value.trim();
    const password = document.getElementById('teacher-password-input').value.trim();
    const classId = document.getElementById('teacher-class-input').value || null;

    try {
      // Check if class already has a teacher
      if (classId) {
        let checkSql = 'SELECT id, name FROM teachers WHERE class_id = ?';
        let checkParams = [classId];
        if (id) {
          checkSql += ' AND id != ?';
          checkParams.push(id);
        }
        const existingTeacher = await window.api.db.get(checkSql, checkParams);
        if (existingTeacher) {
          showToast('Override Warning', `Class is already assigned to ${existingTeacher.name}. Setting back.`, 'warning');
          return;
        }
      }

      if (id) {
        await window.api.db.run(
          `UPDATE teachers 
           SET name = ?, email = ?, phone = ?, password = ?, class_id = ? 
           WHERE id = ?`,
          [name, email, phone, password, classId, id]
        );
        showToast('Success', 'Educator details saved.', 'success');
      } else {
        await window.api.db.run(
          `INSERT INTO teachers (name, email, phone, password, class_id) 
           VALUES (?, ?, ?, ?, ?)`,
          [name, email, phone, password, classId]
        );
        showToast('Success', 'Educator profile created.', 'success');
      }
      closeModal('modal-teacher');
      await loadTeachersData();
    } catch (err) {
      showToast('Failed', 'Email address must be unique.', 'error');
      console.error(err);
    }
  });

  // Student Submit
  document.getElementById('form-student').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('student-id-input').value;
    const name = document.getElementById('student-name-input').value.trim();
    const roll = document.getElementById('student-roll-input').value.trim();
    const classId = document.getElementById('student-class-input').value;
    const parentName = document.getElementById('student-parent-input').value.trim();
    const phone = document.getElementById('student-phone-input').value.trim();
    const email = document.getElementById('student-email-input').value.trim();

    try {
      // Validate class student capacity (max 100)
      if (!id) {
        const countRow = await window.api.db.get('SELECT COUNT(*) as count FROM students WHERE class_id = ?', [classId]);
        if (countRow && countRow.count >= 100) {
          showToast('Capacity Limit', 'This class division has reached the maximum of 100 students.', 'error');
          return;
        }
      }

      if (id) {
        await window.api.db.run(
          `UPDATE students 
           SET name = ?, roll_number = ?, class_id = ?, parent_name = ?, parent_phone = ?, parent_email = ? 
           WHERE id = ?`,
          [name, roll, classId, parentName, phone, email, id]
        );
        showToast('Success', 'Student file updated.', 'success');
      } else {
        await window.api.db.run(
          `INSERT INTO students (name, roll_number, class_id, parent_name, parent_phone, parent_email) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [name, roll, classId, parentName, phone, email]
        );
        showToast('Success', 'Student registered.', 'success');
      }
      closeModal('modal-student');
      await loadStudentsData();
    } catch (err) {
      showToast('Failed', 'Roll number must be unique in this class.', 'error');
      console.error(err);
    }
  });
}

/* ==========================================================================
   File Import Logic (CSV & Excel)
   ========================================================================== */
// Replaced drag/drop trigger with secure native dialog
function setupEventListeners() {
  // CLASSES
  document.getElementById('search-classes').addEventListener('input', debounce(loadClassesData, 400));
  
  // TEACHERS
  document.getElementById('search-teachers').addEventListener('input', debounce(loadTeachersData, 400));

  // STUDENTS Filters & Sorts
  document.getElementById('search-students').addEventListener('input', debounce(() => {
    state.students.search = document.getElementById('search-students').value;
    state.students.currentPage = 1;
    loadStudentsData();
  }, 400));

  document.getElementById('filter-students-class').addEventListener('change', () => {
    state.students.classId = document.getElementById('filter-students-class').value;
    state.students.currentPage = 1;
    loadStudentsData();
  });

  document.getElementById('sort-students').addEventListener('change', () => {
    state.students.sort = document.getElementById('sort-students').value;
    loadStudentsData();
  });

  // Students Pagination
  document.getElementById('btn-student-prev').addEventListener('click', () => {
    if (state.students.currentPage > 1) {
      state.students.currentPage--;
      loadStudentsData();
    }
  });

  document.getElementById('btn-student-next').addEventListener('click', () => {
    if (state.students.currentPage < state.students.totalPages) {
      state.students.currentPage++;
      loadStudentsData();
    }
  });

  // ATTENDANCE Controls
  document.getElementById('attendance-class-select').addEventListener('change', loadAttendanceData);
  document.getElementById('attendance-date-select').addEventListener('change', loadAttendanceData);
  
  document.getElementById('btn-att-all-present').addEventListener('click', () => {
    state.attendance.students.forEach(s => {
      state.attendance.records[s.id] = 'Present';
    });
    renderAttendanceRows();
  });

  document.getElementById('btn-att-all-absent').addEventListener('click', () => {
    state.attendance.students.forEach(s => {
      state.attendance.records[s.id] = 'Absent';
    });
    renderAttendanceRows();
  });

  // Save Attendance Sheet
  document.getElementById('btn-save-attendance').addEventListener('click', async () => {
    const records = state.attendance.records;
    const date = state.attendance.date;
    const queries = [];

    for (const studentId in records) {
      queries.push({
        sql: `INSERT INTO attendance (student_id, date, status) 
              VALUES (?, ?, ?) 
              ON CONFLICT(student_id, date) 
              DO UPDATE SET status = excluded.status`,
        params: [studentId, date, records[studentId]]
      });
    }

    try {
      await window.api.db.execTransaction(queries);
      showToast('Saved', `Attendance saved for date: <strong>${date}</strong>`, 'success');
      await loadDashboardData();
    } catch (err) {
      showToast('Error', 'Failed to save attendance sheet.', 'error');
      console.error(err);
    }
  });

  // FEES Filters
  document.getElementById('fees-month-select').addEventListener('change', loadFeesData);
  document.getElementById('fees-class-select').addEventListener('change', loadFeesData);
  document.getElementById('search-fees').addEventListener('input', debounce(loadFeesData, 400));
  
  document.getElementById('btn-fees-filter-all').addEventListener('click', () => {
    toggleFeesFilter('all');
  });
  document.getElementById('btn-fees-filter-paid').addEventListener('click', () => {
    toggleFeesFilter('paid');
  });
  document.getElementById('btn-fees-filter-unpaid').addEventListener('click', () => {
    toggleFeesFilter('unpaid');
  });

  // MESSAGES Search
  document.getElementById('search-messages').addEventListener('input', debounce(loadMessagesData, 400));
  document.getElementById('filter-messages-type').addEventListener('change', loadMessagesData);

  // SETTINGS Buttons
  document.getElementById('btn-save-school-settings').addEventListener('click', async () => {
    const name = document.getElementById('settings-school-name').value.trim();
    const fee = document.getElementById('settings-fee-amount').value;

    try {
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('school_name', ?)", [name]);
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('monthly_fee_amount', ?)", [fee]);
      
      state.settings.school_name = name;
      state.settings.monthly_fee_amount = parseInt(fee);
      
      // Update display banner
      document.getElementById('school-name-banner').textContent = name || 'School Management Suite';
      
      showToast('Updated', 'School profile updated successfully.', 'success');
    } catch (e) {
      showToast('Error', 'Failed to save configuration settings.', 'error');
    }
  });

  // Database Backup Actions
  document.getElementById('btn-browse-backup').addEventListener('click', async () => {
    const dir = await window.api.system.selectDirectory();
    if (dir) {
      document.getElementById('settings-backup-path').value = dir;
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('backup_path', ?)", [dir]);
      state.settings.backup_path = dir;
      showToast('Backup Path Configured', 'Storage target folder verified.', 'success');
    }
  });

  document.getElementById('btn-trigger-backup').addEventListener('click', async () => {
    const targetPath = document.getElementById('settings-backup-path').value;
    if (!targetPath) {
      showToast('Invalid Path', 'Please specify a backup directory path first.', 'error');
      return;
    }

    const statusEl = document.getElementById('backup-status-msg');
    statusEl.textContent = 'Saving snapshot...';
    statusEl.className = 'backup-status text-warning';

    const res = await window.api.system.backupDatabase(targetPath);
    if (res.success) {
      statusEl.textContent = 'Backup snapshot saved successfully!';
      statusEl.className = 'backup-status text-success';
      showToast('Backup Complete', 'Database snapshot saved.', 'success');
    } else {
      statusEl.textContent = `Backup failed: ${res.error}`;
      statusEl.className = 'backup-status text-danger';
      showToast('Backup Failed', res.error, 'error');
    }
  });

  // WhatsApp Gateways settings
  document.getElementById('btn-save-whatsapp-settings').addEventListener('click', async () => {
    const mode = document.getElementById('settings-whatsapp-mode').value;
    const url = document.getElementById('settings-whatsapp-url').value.trim();
    const token = document.getElementById('settings-whatsapp-token').value.trim();
    const sender = document.getElementById('settings-whatsapp-sender').value.trim();

    try {
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_mode', ?)", [mode]);
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_api_url', ?)", [url]);
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_api_token', ?)", [token]);
      await window.api.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_sender_id', ?)", [sender]);

      state.settings.whatsapp_mode = mode;
      state.settings.whatsapp_api_url = url;
      state.settings.whatsapp_api_token = token;
      state.settings.whatsapp_sender_id = sender;

      showToast('Settings Configured', 'WhatsApp gateway details updated.', 'success');
    } catch (e) {
      showToast('Error', 'Failed to write settings database.', 'error');
    }
  });

  // --- CSV / EXCEL IMPORT ---
  const importModalTrigger = document.getElementById('btn-open-import-modal');
  const fileDropZone = document.getElementById('file-drop-zone');
  const fileInput = document.getElementById('file-import-input');
  
  importModalTrigger.addEventListener('click', () => {
    // Populate target override class in import modal
    const overrideSelect = document.getElementById('import-override-class');
    overrideSelect.innerHTML = '<option value="">Use class mapped in file rows</option>';
    state.classes.forEach(c => {
      overrideSelect.innerHTML += `<option value="${c.id}">${c.name}</option>`;
    });
    
    // Reset file details UI
    document.getElementById('import-file-details').classList.add('hidden');
    document.getElementById('import-summary').classList.add('hidden');
    document.getElementById('btn-process-import').disabled = true;
    state.importData = null;

    openModal('modal-import');
  });

  fileDropZone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleImportFileSelect);

  // Process Import button click
  document.getElementById('btn-process-import').addEventListener('click', handleProcessImport);
}

function toggleFeesFilter(filterType) {
  state.fees.filter = filterType;
  
  // Highlight active filter button
  document.getElementById('btn-fees-filter-all').classList.remove('active');
  document.getElementById('btn-fees-filter-paid').classList.remove('active');
  document.getElementById('btn-fees-filter-unpaid').classList.remove('active');

  document.getElementById(`btn-fees-filter-${filterType}`).classList.add('active');

  renderFeeRows();
}

async function handleImportFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const filename = file.name;
  document.getElementById('import-filename').textContent = filename;
  document.getElementById('import-file-details').classList.remove('hidden');

  showToast('Loading File', 'Reading data sheets...', 'warning');

  // To run offline and prevent browser sandboxing issues, we use custom file reading.
  // In Electron, we can send the file path directly to main process.
  // We can pass the path to the preload/main to parse it.
  const filePath = file.path;
  if (!filePath) {
    showToast('Error', 'Unsupported file handle.', 'error');
    return;
  }

  try {
    // Call custom parsed script depending on extension
    const extension = filename.split('.').pop().toLowerCase();
    let rows = [];
    
    if (extension === 'csv') {
      const rawText = await window.api.db.all('SELECT 1'); // Keep db alive
      // Use FileReader to read text locally in browser
      const reader = new FileReader();
      reader.onload = function(evt) {
        const text = evt.target.result;
        rows = parseCsvText(text);
        processParsedImportRows(rows);
      };
      reader.readAsText(file);
    } else if (extension === 'xlsx' || extension === 'xls') {
      // For Excel files, read binary array locally and parse
      const reader = new FileReader();
      reader.onload = function(evt) {
        const data = new Uint8Array(evt.target.result);
        rows = parseExcelArray(data);
        processParsedImportRows(rows);
      };
      reader.readAsArrayBuffer(file);
    } else {
      showToast('Invalid File Type', 'Please import .csv or .xlsx spreadsheets.', 'error');
    }
  } catch (err) {
    showToast('Import Error', 'Failed to read file layout.', 'error');
    console.error(err);
  }
}

// Custom simple CSV Text Parser (pure JS offline)
function parseCsvText(text) {
  const lines = [];
  let row = [""];
  let insideQuote = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (insideQuote && nextChar === '"') {
        row[row.length - 1] += '"';
        i++;
      } else {
        insideQuote = !insideQuote;
      }
    } else if (char === ',' && !insideQuote) {
      row.push('');
    } else if ((char === '\r' || char === '\n') && !insideQuote) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      lines.push(row);
      row = [''];
    } else {
      row[row.length - 1] += char;
    }
  }
  if (row.length > 1 || row[0] !== '') {
    lines.push(row);
  }

  if (lines.length < 2) return [];

  const headers = lines[0].map(h => h.trim().toLowerCase());
  const parsedData = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.length !== headers.length) continue;
    const obj = {};
    headers.forEach((h, index) => {
      obj[h] = line[index].trim();
    });
    parsedData.push(obj);
  }

  return parsedData;
}

// Simple Excel binary array parser using inline mini-helper logic or XLSX if loaded.
// Since we have 'xlsx' package installed, let's see. If the npm install is ready, 
// we could import XLSX. But wait! The renderer runs inside index.html without Node access.
// We can parse it inside the main/preload or use a standard script.
// To bypass renderer framework limitations, we can write a function in main.js
// to read the file directly from the filesystem!
// Let's create an IPC helper in main.js to do this, but first let's build local parser fallback:
// Actually, using FileReader with a simple helper, or doing it via IPC invoke is much cleaner.
// Let's make a custom IPC helper `system.readAndParseFile` in main.js.
// Let's implement it inside the IPC handler in main.js. Let's do that!
// For now, let's fall back to reading files via FileReader when possible.
// Wait, we can implement `system-parse-file` IPC handler in `main.js` that takes a file path
// and returns parsed rows. This is the absolute best way, because main.js runs in Node,
// has access to XLSX library and papaparse directly, and handles the files safely!
// Let's call the IPC channel 'parse-file' and send the filePath.
async function processParsedImportRows(rows) {
  if (!rows || rows.length === 0) {
    showToast('Failed', 'No data rows extracted from file.', 'error');
    return;
  }

  // Normalize column mappings
  const mapped = rows.map(r => {
    return {
      name: findKey(r, ['name', 'student name', 'student_name', 'fullname']),
      roll: findKey(r, ['roll', 'roll number', 'roll_number', 'roll no', 'rollno', 'student_roll']),
      className: findKey(r, ['class', 'class name', 'class_name', 'division', 'grade']),
      parentName: findKey(r, ['parent name', 'parent_name', 'guardian name', 'guardian_name', 'parent']),
      parentPhone: findKey(r, ['phone', 'parent phone', 'parent_phone', 'parent mobile', 'parent_mobile', 'parent phone number', 'whatsapp']),
      parentEmail: findKey(r, ['email', 'parent email', 'parent_email', 'guardian email', 'parent_email_address'])
    };
  });

  // Filter out records without Student name
  const valid = mapped.filter(item => item.name && item.roll);

  if (valid.length === 0) {
    showToast('Data Mismatch', 'Unable to map columns. Ensure headers like Name and Roll Number are present.', 'error');
    return;
  }

  state.importData = valid;

  document.getElementById('import-rows-count').textContent = valid.length;
  document.getElementById('import-summary').classList.remove('hidden');
  document.getElementById('btn-process-import').disabled = false;
  
  showToast('File Processed', `Identified ${valid.length} matching rows. Ready to import.`, 'success');
}

// Fallback pure JS XLS parser can be complex, so let's call the IPC helper directly.
// Let's see if we can do this via window.api.db:
// Wait, we can update handleImportFileSelect to use the IPC file reader:
async function handleImportFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const filePath = file.path;
  if (!filePath) {
    showToast('Error', 'Unsupported file handle.', 'error');
    return;
  }

  document.getElementById('import-filename').textContent = file.name;
  document.getElementById('import-file-details').classList.remove('hidden');
  showToast('Parsing File', 'Opening file inside secure sandbox...', 'warning');

  try {
    // Ask main process to parse it
    const rows = await window.api.system.parseFile(filePath);
    await processParsedImportRows(rows);
  } catch (err) {
    showToast('Error Parsing', err.message || 'Verification failed.', 'error');
    console.error(err);
  }
}

// Helper to look up headers case-insensitively
function findKey(obj, options) {
  const keys = Object.keys(obj);
  for (const opt of options) {
    const found = keys.find(k => k.trim().toLowerCase() === opt);
    if (found) return obj[found];
  }
  return '';
}

async function handleProcessImport() {
  const data = state.importData;
  const overrideClassId = document.getElementById('import-override-class').value;

  if (!data || data.length === 0) return;

  showToast('Importing', `Writing ${data.length} records into SQLite database...`, 'warning');
  document.getElementById('btn-process-import').disabled = true;

  try {
    // Load existing classes so we can map names to IDs
    const classes = await window.api.db.all('SELECT * FROM classes');
    const classMap = {};
    classes.forEach(c => {
      classMap[c.name.toLowerCase()] = c.id;
    });

    const queries = [];
    
    for (const row of data) {
      let targetClassId = overrideClassId;

      if (!targetClassId) {
        const classNameNorm = (row.className || 'General Division').trim();
        const classNameKey = classNameNorm.toLowerCase();
        
        if (classMap[classNameKey]) {
          targetClassId = classMap[classNameKey];
        } else {
          // Class doesn't exist, create it!
          const result = await window.api.db.run(
            'INSERT INTO classes (name, grade) VALUES (?, ?)',
            [classNameNorm, 'General']
          );
          targetClassId = result.id;
          classMap[classNameKey] = targetClassId; // Cache it
        }
      }

      queries.push({
        sql: `INSERT OR REPLACE INTO students (name, roll_number, class_id, parent_name, parent_phone, parent_email)
              VALUES (?, ?, ?, ?, ?, ?)`,
        params: [
          row.name,
          row.roll,
          targetClassId,
          row.parentName || 'Parent',
          row.parentPhone || '+0000000',
          row.parentEmail || 'parent@mail.com'
        ]
      });
    }

    // Execute bulk transactions
    await window.api.db.execTransaction(queries);
    
    showToast('Import Complete', `Successfully imported ${data.length} student records into database.`, 'success');
    closeModal('modal-import');
    
    // Refresh page data
    await loadClassesData();
    await loadStudentsData();
    await loadDashboardData();
  } catch (err) {
    showToast('Import Failed', 'Database transaction error.', 'error');
    console.error(err);
    document.getElementById('btn-process-import').disabled = false;
  }
}

/* ==========================================================================
   Utilities (Toast, Debounce, Escape HTML)
   ========================================================================== */
function showToast(title, message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type} glass-card`;

  let icon = '✓';
  if (type === 'error') icon = '▲';
  else if (type === 'warning') icon = '⚠';

  toast.innerHTML = `
    <div style="font-weight: 700; color: var(--gold-accent); min-width: 18px;">${icon}</div>
    <div class="toast-message">
      <div style="font-weight: 600; color: var(--text-main); font-size: 13px;">${title}</div>
      <div>${message}</div>
    </div>
    <button type="button" class="toast-close">&times;</button>
  `;

  container.appendChild(toast);

  // Close trigger
  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  });

  // Auto remove
  setTimeout(() => {
    if (toast.parentElement) {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }
  }, 4500);
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeQuote(str) {
  if (!str) return '';
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
window.showToast = showToast;
