/**
 * Students Page Controller
 * Paginated student management with CSV/Excel import, search, class filter, and CRUD.
 */
const StudentsPage = (() => {
  let state = {
    page: 1, pageSize: 15, total: 0,
    search: '', classId: '', sort: 'name_asc'
  };
  let allClasses = [];

  async function render(container, session) {
    allClasses = await window.apiService.classes.getAll();
    const classOptions = allClasses.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Students</h2>
          <p>Manage enrolled student profiles and parent contact details.</p>
        </div>
        ${session.role === 'admin' ? `
        <div class="flex-group">
          <button class="btn btn-outline" id="import-students-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Import CSV/Excel
          </button>
          <button class="btn btn-primary" id="add-student-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Add Student
          </button>
        </div>` : ''}
      </div>

      <div class="card" style="padding:16px 20px;">
        <div class="flex-group" style="flex-wrap:wrap;gap:12px;">
          <div style="position:relative;flex:1;min-width:220px;max-width:360px;">
            <svg style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" class="form-input" id="student-search" placeholder="Search by name, roll, or parent..." style="padding-left:36px;" />
          </div>
          <select class="form-input" id="student-class-filter" style="max-width:200px;">
            <option value="">All Classes</option>
            ${classOptions}
          </select>
          <select class="form-input" id="student-sort" style="max-width:180px;">
            <option value="name_asc">Name A→Z</option>
            <option value="name_desc">Name Z→A</option>
            <option value="roll_asc">Roll Number</option>
            <option value="class_name">Class Name</option>
          </select>
        </div>
      </div>

      <div class="table-container">
        <div class="table-scroll">
          <table>
            <thead><tr>
              <th>Student</th>
              <th>Roll No</th>
              <th>Class</th>
              <th>Parent</th>
              <th>Parent Phone</th>
              <th>Actions</th>
            </tr></thead>
            <tbody id="students-tbody"></tbody>
          </table>
        </div>
        <div class="table-pagination">
          <div class="pagination-text" id="pagination-info">Loading...</div>
          <div class="flex-group">
            <button class="btn btn-outline btn-sm" id="prev-page-btn" disabled>← Prev</button>
            <button class="btn btn-outline btn-sm" id="next-page-btn" disabled>Next →</button>
          </div>
        </div>
      </div>
    `;

    // Bind events
    document.getElementById('student-search')?.addEventListener('input', debounce(async (e) => {
      state.search = e.target.value; state.page = 1;
      await loadStudents();
    }, 350));

    document.getElementById('student-class-filter')?.addEventListener('change', async (e) => {
      state.classId = e.target.value; state.page = 1;
      await loadStudents();
    });

    document.getElementById('student-sort')?.addEventListener('change', async (e) => {
      state.sort = e.target.value;
      await loadStudents();
    });

    document.getElementById('prev-page-btn')?.addEventListener('click', async () => {
      if (state.page > 1) { state.page--; await loadStudents(); }
    });

    document.getElementById('next-page-btn')?.addEventListener('click', async () => {
      const maxPage = Math.ceil(state.total / state.pageSize);
      if (state.page < maxPage) { state.page++; await loadStudents(); }
    });

    document.getElementById('add-student-btn')?.addEventListener('click', () => openStudentModal(null));
    document.getElementById('import-students-btn')?.addEventListener('click', openImportModal);

    // Filter to teacher's class if teacher role
    if (session.role === 'teacher' && session.classId) {
      state.classId = String(session.classId);
    }

    await loadStudents();
  }

  async function loadStudents() {
    const [students, total] = await Promise.all([
      window.apiService.students.getPaginated({ page: state.page, pageSize: state.pageSize, search: state.search, classId: state.classId, sort: state.sort }),
      window.apiService.students.getCount({ search: state.search, classId: state.classId })
    ]);
    state.total = total;
    renderTable(students);
    updatePagination();
  }

  function renderTable(students) {
    const tbody = document.getElementById('students-tbody');
    if (!tbody) return;

    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        <div class="empty-state-title">No Students Found</div>
        <div class="empty-state-desc">Try adjusting your search or adding students.</div>
      </div></td></tr>`;
      return;
    }

    tbody.innerHTML = students.map(s => `
      <tr>
        <td><div style="font-weight:600;color:var(--text-main);">${s.name}</div></td>
        <td><code style="background:var(--bg-surface-hover);padding:2px 8px;border-radius:4px;font-size:11px;">${s.roll_number}</code></td>
        <td><span style="background:var(--color-secondary-light);color:var(--color-secondary);padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;">${s.class_name}</span></td>
        <td>${s.parent_name}</td>
        <td><a href="tel:${s.parent_phone}" style="color:var(--color-primary);text-decoration:none;">${s.parent_phone}</a></td>
        <td>
          <div class="flex-group">
            <button class="btn btn-ghost btn-sm" onclick="window.StudentsPage._edit(${s.id})">Edit</button>
            <button class="btn btn-ghost btn-sm text-danger" onclick="window.StudentsPage._delete(${s.id}, '${s.name}')">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  function updatePagination() {
    const info = document.getElementById('pagination-info');
    const prev = document.getElementById('prev-page-btn');
    const next = document.getElementById('next-page-btn');
    const maxPage = Math.ceil(state.total / state.pageSize);
    const start = Math.min((state.page - 1) * state.pageSize + 1, state.total);
    const end = Math.min(state.page * state.pageSize, state.total);

    if (info) info.textContent = state.total > 0 ? `Showing ${start}–${end} of ${state.total} students` : 'No students found';
    if (prev) prev.disabled = state.page <= 1;
    if (next) next.disabled = state.page >= maxPage;
  }

  async function openStudentModal(existing) {
    const classes = await window.apiService.classes.getAll();
    const isEdit = !!existing;
    const classOptions = classes.map(c => `<option value="${c.id}" ${existing?.class_id === c.id ? 'selected' : ''}>${c.name}</option>`).join('');

    Modal.open({
      title: isEdit ? 'Edit Student' : 'Add Student',
      body: `
        <form class="form-grid form-grid-2" novalidate>
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">Full Name *</label>
            <input type="text" class="form-input" id="s-name" value="${existing?.name || ''}" placeholder="Student's full name" />
            <div class="form-validation" id="s-name-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Roll Number *</label>
            <input type="text" class="form-input" id="s-roll" value="${existing?.roll_number || ''}" placeholder="e.g. 1001" />
            <div class="form-validation" id="s-roll-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Class *</label>
            <select class="form-input" id="s-class">
              <option value="">Select class...</option>
              ${classOptions}
            </select>
            <div class="form-validation" id="s-class-err"></div>
          </div>
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">Parent / Guardian Name *</label>
            <input type="text" class="form-input" id="s-parent-name" value="${existing?.parent_name || ''}" placeholder="Parent or Guardian name" />
            <div class="form-validation" id="s-parent-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Parent Phone (WhatsApp) *</label>
            <input type="text" class="form-input" id="s-phone" value="${existing?.parent_phone || ''}" placeholder="+1234567890" />
            <div class="form-validation" id="s-phone-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Parent Email</label>
            <input type="email" class="form-input" id="s-email" value="${existing?.parent_email || ''}" placeholder="parent@email.com" />
          </div>
        </form>
      `,
      actions: [
        { label: 'Cancel', class: 'btn-outline', id: 'sm-cancel', onClick: Modal.close },
        { label: isEdit ? 'Save Changes' : 'Add Student', class: 'btn-primary', id: 'sm-save', onClick: () => saveStudent(existing?.id) }
      ]
    });
  }

  async function saveStudent(editId) {
    const name = document.getElementById('s-name')?.value.trim();
    const roll = document.getElementById('s-roll')?.value.trim();
    const classId = document.getElementById('s-class')?.value;
    const parentName = document.getElementById('s-parent-name')?.value.trim();
    const phone = document.getElementById('s-phone')?.value.trim();
    const email = document.getElementById('s-email')?.value.trim();

    let valid = true;
    ['s-name-err','s-roll-err','s-class-err','s-parent-err','s-phone-err'].forEach(id => {
      const el = document.getElementById(id); if (el) el.textContent = '';
    });

    if (!name) { document.getElementById('s-name-err').textContent = 'Name required.'; valid = false; }
    if (!roll) { document.getElementById('s-roll-err').textContent = 'Roll number required.'; valid = false; }
    if (!classId) { document.getElementById('s-class-err').textContent = 'Class required.'; valid = false; }
    if (!parentName) { document.getElementById('s-parent-err').textContent = 'Parent name required.'; valid = false; }
    if (!phone) { document.getElementById('s-phone-err').textContent = 'Parent phone required.'; valid = false; }
    if (!valid) return;

    try {
      // Check roll duplicate
      const duplicate = await window.apiService.students.checkRoll(parseInt(classId), roll, editId || null);
      if (duplicate) {
        document.getElementById('s-roll-err').textContent = 'Roll number already exists in this class.';
        return;
      }

      const data = { name, rollNumber: roll, classId: parseInt(classId), parentName, parentPhone: phone, parentEmail: email || 'parent@school.com' };
      if (editId) {
        await window.apiService.students.update(editId, data);
        Toast.success('Student Updated', `${name}'s profile saved.`);
      } else {
        await window.apiService.students.create(data);
        Toast.success('Student Added', `${name} enrolled successfully.`);
      }
      Modal.close();
      await loadStudents();
    } catch (err) {
      Toast.error('Save Failed', err.message);
    }
  }

  async function openImportModal() {
    const classes = await window.apiService.classes.getAll();
    const classOptions = classes.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    Modal.open({
      title: 'Import Students from CSV / Excel',
      body: `
        <div class="form-grid" style="gap:20px;">
          <div style="background:var(--color-primary-light);border-radius:var(--radius-md);padding:16px;font-size:12px;color:var(--color-primary);line-height:1.6;">
            <strong>📋 Required Columns:</strong> <code>Name</code>, <code>Roll Number</code><br>
            <strong>Optional:</strong> <code>Class</code>, <code>Parent Name</code>, <code>Phone</code>, <code>Email</code><br>
            Classes not found will be created automatically.
          </div>
          <div class="form-field">
            <label class="form-label">Select File (CSV or Excel)</label>
            <input type="file" class="form-input" id="import-file-input" accept=".csv,.xlsx,.xls" />
          </div>
          <div class="form-field">
            <label class="form-label">Override Class (optional)</label>
            <select class="form-input" id="import-class-override">
              <option value="">Use class column from file</option>
              ${classOptions}
            </select>
          </div>
          <div id="import-preview" style="font-size:12px;color:var(--text-muted);"></div>
        </div>
      `,
      actions: [
        { label: 'Cancel', class: 'btn-outline', id: 'import-cancel', onClick: Modal.close },
        { label: 'Import Students', class: 'btn-success', id: 'import-execute-btn', onClick: executeImport }
      ]
    });

    document.getElementById('import-file-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      const preview = document.getElementById('import-preview');
      if (!file || !preview) return;
      preview.textContent = `📂 File selected: ${file.name} (${Math.round(file.size / 1024)} KB)`;
    });
  }

  async function executeImport() {
    const fileInput = document.getElementById('import-file-input');
    const classOverride = document.getElementById('import-class-override')?.value;

    if (!fileInput?.files?.[0]) {
      Toast.warning('No File', 'Please select a CSV or Excel file first.');
      return;
    }

    const btn = document.getElementById('import-execute-btn');
    if (btn) { btn.classList.add('btn-loading'); btn.disabled = true; }

    try {
      const filePath = fileInput.files[0].path;
      const rows = await window.apiService.system.parseFile(filePath);
      const result = await window.apiService.system.executeImport(rows, classOverride ? parseInt(classOverride) : null);
      Modal.close();
      Toast.success('Import Complete', `${result.imported} student(s) imported. ${result.classesCreated} new class(es) created.`, 6000);
      await loadStudents();
    } catch (err) {
      Toast.error('Import Failed', err.message);
    } finally {
      if (btn) { btn.classList.remove('btn-loading'); btn.disabled = false; }
    }
  }

  async function _edit(id) {
    try {
      const students = await window.apiService.students.getPaginated({ page: 1, pageSize: 9999, search: '', classId: '', sort: 'name_asc' });
      const s = students.find(x => x.id === id);
      if (s) openStudentModal(s);
    } catch (err) {
      Toast.error('Load Error', err.message);
    }
  }

  async function _delete(id, name) {
    const confirmed = await Modal.confirm('Delete Student', `Permanently remove <strong>${name}</strong> from the system?`, 'Delete', 'btn-danger');
    if (!confirmed) return;
    try {
      await window.apiService.students.delete(id);
      Toast.success('Student Removed', `${name} has been deleted.`);
      await loadStudents();
    } catch (err) {
      Toast.error('Delete Failed', err.message);
    }
  }

  function debounce(fn, ms) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  }

  window.StudentsPage = { render, _edit, _delete };
  return { render, _edit, _delete };
})();
