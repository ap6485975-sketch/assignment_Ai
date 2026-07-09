/**
 * Teachers Page Controller
 * Full CRUD for teacher records with class assignment management.
 */
const TeachersPage = (() => {
  let allTeachers = [];

  async function render(container, session) {
    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Teachers</h2>
          <p>Manage educator accounts and class assignments.</p>
        </div>
        ${session.role === 'admin' ? `<button class="btn btn-primary" id="add-teacher-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Teacher
        </button>` : ''}
      </div>

      <div class="card" style="padding:16px 20px;">
        <input type="text" class="form-input" id="teacher-search" placeholder="Search teachers by name or email..." style="max-width:360px;" />
      </div>

      <div class="table-container">
        <div class="table-scroll">
          <table>
            <thead><tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Assigned Class</th>
              ${session.role === 'admin' ? '<th>Actions</th>' : ''}
            </tr></thead>
            <tbody id="teachers-tbody"></tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('teacher-search')?.addEventListener('input', (e) => {
      renderTable(e.target.value, session);
    });

    if (session.role === 'admin') {
      document.getElementById('add-teacher-btn')?.addEventListener('click', () => openTeacherModal(null, session));
    }

    await loadTeachers(session);
  }

  async function loadTeachers(session) {
    allTeachers = await window.apiService.teachers.getAll();
    renderTable('', session);
  }

  function renderTable(search, session) {
    const tbody = document.getElementById('teachers-tbody');
    if (!tbody) return;
    const filtered = allTeachers.filter(t =>
      !search || t.name.toLowerCase().includes(search.toLowerCase()) || t.email.toLowerCase().includes(search.toLowerCase())
    );

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        <div class="empty-state-title">No Teachers Found</div>
        <div class="empty-state-desc">Add a teacher account to get started.</div>
      </div></td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(t => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:32px;height:32px;border-radius:50%;background:var(--color-secondary-light);color:var(--color-secondary);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0;">${t.name.charAt(0).toUpperCase()}</div>
            <div style="font-weight:600;color:var(--text-main);">${t.name}</div>
          </div>
        </td>
        <td>${t.email}</td>
        <td>${t.phone}</td>
        <td>${t.class_name ? `<span style="background:var(--color-primary-light);color:var(--color-primary);padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;">${t.class_name}</span>` : '<span class="text-muted" style="font-size:11px;">Unassigned</span>'}</td>
        ${session.role === 'admin' ? `
        <td>
          <div class="flex-group">
            <button class="btn btn-ghost btn-sm" onclick="window.TeachersPage._edit(${t.id})">Edit</button>
            <button class="btn btn-ghost btn-sm text-danger" onclick="window.TeachersPage._delete(${t.id}, '${t.name}')">Delete</button>
          </div>
        </td>` : ''}
      </tr>
    `).join('');
  }

  async function openTeacherModal(existing, session) {
    const classes = await window.apiService.classes.getAll();
    const isEdit = !!existing;

    const classOptions = `<option value="">None / Floating</option>` +
      classes.map(c => `<option value="${c.id}" ${existing?.class_id === c.id ? 'selected' : ''}>${c.name}</option>`).join('');

    Modal.open({
      title: isEdit ? 'Edit Teacher' : 'Add Teacher',
      body: `
        <form class="form-grid form-grid-2" id="teacher-form" novalidate>
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">Full Name *</label>
            <input type="text" class="form-input" id="t-name" value="${existing?.name || ''}" placeholder="Full name" />
            <div class="form-validation" id="t-name-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Email *</label>
            <input type="email" class="form-input" id="t-email" value="${existing?.email || ''}" placeholder="email@school.com" />
            <div class="form-validation" id="t-email-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Phone *</label>
            <input type="text" class="form-input" id="t-phone" value="${existing?.phone || ''}" placeholder="+1234567890" />
            <div class="form-validation" id="t-phone-err"></div>
          </div>
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">${isEdit ? 'New Password' : 'Password *'} ${isEdit ? '(leave blank to keep)' : ''}</label>
            <input type="password" class="form-input" id="t-password" placeholder="${isEdit ? 'New password' : 'Set a password'}" />
            <div class="form-validation" id="t-password-err"></div>
          </div>
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">Assign Class</label>
            <select class="form-input" id="t-class">${classOptions}</select>
          </div>
        </form>
      `,
      actions: [
        { label: 'Cancel', class: 'btn-outline', id: 'tm-cancel', onClick: Modal.close },
        { label: isEdit ? 'Save Changes' : 'Add Teacher', class: 'btn-primary', id: 'tm-save', onClick: () => saveTeacher(existing?.id, session) }
      ]
    });
  }

  async function saveTeacher(editId, session) {
    const name = document.getElementById('t-name')?.value.trim();
    const email = document.getElementById('t-email')?.value.trim();
    const phone = document.getElementById('t-phone')?.value.trim();
    const password = document.getElementById('t-password')?.value;
    const classId = document.getElementById('t-class')?.value || null;

    let valid = true;
    ['t-name-err','t-email-err','t-phone-err','t-password-err'].forEach(id => {
      const el = document.getElementById(id); if (el) el.textContent = '';
    });

    if (!name) { document.getElementById('t-name-err').textContent = 'Name is required.'; valid = false; }
    if (!email || !/^[^@]+@[^@]+\.[^@]+$/.test(email)) { document.getElementById('t-email-err').textContent = 'Valid email required.'; valid = false; }
    if (!phone) { document.getElementById('t-phone-err').textContent = 'Phone is required.'; valid = false; }
    if (!editId && !password) { document.getElementById('t-password-err').textContent = 'Password is required.'; valid = false; }
    if (!valid) return;

    try {
      const existing = editId ? allTeachers.find(t => t.id === editId) : null;
      const teacherData = {
        name, email, phone,
        password: password || existing?.password || '',
        classId: classId ? parseInt(classId) : null
      };

      if (editId) {
        await window.apiService.teachers.update(editId, teacherData);
        Toast.success('Teacher Updated', `${name}'s profile has been updated.`);
      } else {
        await window.apiService.teachers.create(teacherData);
        Toast.success('Teacher Added', `${name} has been added successfully.`);
      }
      Modal.close();
      await loadTeachers(session);
    } catch (err) {
      Toast.error('Save Failed', err.message);
    }
  }

  async function _edit(id) {
    const t = allTeachers.find(t => t.id === id);
    if (t) openTeacherModal(t, { role: 'admin' });
  }

  async function _delete(id, name) {
    const confirmed = await Modal.confirm('Delete Teacher', `Remove <strong>${name}</strong> from the system?`, 'Delete', 'btn-danger');
    if (!confirmed) return;
    try {
      await window.apiService.teachers.delete(id);
      Toast.success('Teacher Removed', `${name} has been deleted.`);
      allTeachers = allTeachers.filter(t => t.id !== id);
      renderTable('', { role: 'admin' });
    } catch (err) {
      Toast.error('Delete Failed', err.message);
    }
  }

  window.TeachersPage = { render, _edit, _delete };
  return { render, _edit, _delete };
})();
