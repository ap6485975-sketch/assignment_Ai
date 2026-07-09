/**
 * Classes Page Controller
 * Full CRUD for academic class divisions with student count display.
 */
const ClassesPage = (() => {
  let allClasses = [];
  let searchTerm = '';

  async function render(container, session) {
    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Classes</h2>
          <p>Manage academic class divisions and their assignments.</p>
        </div>
        ${session.role === 'admin' ? `<button class="btn btn-primary" id="add-class-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          New Class
        </button>` : ''}
      </div>

      <div class="card" style="padding:16px 20px;">
        <div class="flex-group">
          <div style="position:relative;flex:1;max-width:360px;">
            <svg style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" class="form-input" id="class-search" placeholder="Search classes..." style="padding-left:36px;" />
          </div>
        </div>
      </div>

      <div class="table-container">
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Class Name</th>
                <th>Grade</th>
                <th>Students</th>
                <th>Teacher Assigned</th>
                ${session.role === 'admin' ? '<th>Actions</th>' : ''}
              </tr>
            </thead>
            <tbody id="classes-tbody">
              <tr><td colspan="5" class="text-center"><div style="padding:24px;" class="skeleton skeleton-text"></div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('class-search')?.addEventListener('input', (e) => {
      searchTerm = e.target.value;
      renderTable(session);
    });

    if (session.role === 'admin') {
      document.getElementById('add-class-btn')?.addEventListener('click', () => openClassModal(null, session));
    }

    await loadClasses(session);
  }

  async function loadClasses(session) {
    allClasses = await window.apiService.classes.getAll(searchTerm);
    renderTable(session);
  }

  function renderTable(session) {
    const tbody = document.getElementById('classes-tbody');
    if (!tbody) return;

    const filtered = allClasses.filter(c =>
      !searchTerm ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.grade.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
        <div class="empty-state-title">No Classes Found</div>
        <div class="empty-state-desc">Create a class division to get started.</div>
        ${session.role === 'admin' ? '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'add-class-btn\').click()">Create First Class</button>' : ''}
      </div></td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(c => `
      <tr>
        <td><div style="font-weight:600;color:var(--text-main);">${c.name}</div></td>
        <td><span style="background:var(--color-primary-light);color:var(--color-primary);padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;">Grade ${c.grade}</span></td>
        <td><span style="font-weight:600;">${c.student_count}</span> <span style="color:var(--text-muted);font-size:11px;">/ 100</span></td>
        <td>${c.teacher_name ? `<span style="color:var(--text-main);">${c.teacher_name}</span>` : '<span class="text-muted" style="font-size:11px;">Unassigned</span>'}</td>
        ${session.role === 'admin' ? `
        <td>
          <div class="flex-group">
            <button class="btn btn-ghost btn-sm" onclick="window.ClassesPage._edit(${c.id})">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Edit
            </button>
            <button class="btn btn-ghost btn-sm text-danger" onclick="window.ClassesPage._delete(${c.id}, '${c.name}')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
              Delete
            </button>
          </div>
        </td>` : ''}
      </tr>
    `).join('');
  }

  function openClassModal(existingClass, session) {
    const isEdit = !!existingClass;
    Modal.open({
      title: isEdit ? 'Edit Class' : 'New Class Division',
      body: `
        <form class="form-grid" id="class-form" novalidate>
          <div class="form-field">
            <label class="form-label">Class Name *</label>
            <input type="text" class="form-input" id="class-name-input" value="${existingClass?.name || ''}" placeholder="e.g. Grade 10-A Premium" required />
            <div class="form-validation" id="class-name-err"></div>
          </div>
          <div class="form-field">
            <label class="form-label">Grade Level *</label>
            <input type="text" class="form-input" id="class-grade-input" value="${existingClass?.grade || ''}" placeholder="e.g. 10" required />
            <div class="form-validation" id="class-grade-err"></div>
          </div>
        </form>
      `,
      actions: [
        { label: 'Cancel', class: 'btn-outline', id: 'class-modal-cancel', onClick: Modal.close },
        { label: isEdit ? 'Save Changes' : 'Create Class', class: 'btn-primary', id: 'class-modal-save', onClick: () => saveClass(existingClass?.id, session) }
      ]
    });
  }

  async function saveClass(editId, session) {
    const name = document.getElementById('class-name-input')?.value.trim();
    const grade = document.getElementById('class-grade-input')?.value.trim();
    let valid = true;

    document.getElementById('class-name-err').textContent = '';
    document.getElementById('class-grade-err').textContent = '';

    if (!name) { document.getElementById('class-name-err').textContent = 'Class name is required.'; valid = false; }
    if (!grade) { document.getElementById('class-grade-err').textContent = 'Grade level is required.'; valid = false; }
    if (!valid) return;

    try {
      if (editId) {
        await window.apiService.classes.update(editId, { name, grade });
        Toast.success('Class Updated', `"${name}" has been updated.`);
      } else {
        await window.apiService.classes.create({ name, grade });
        Toast.success('Class Created', `"${name}" division is ready.`);
      }
      Modal.close();
      await loadClasses(session);
    } catch (err) {
      Toast.error('Operation Failed', err.message || 'Could not save class.');
    }
  }

  async function _edit(id) {
    const classes = await window.apiService.classes.getAll();
    const cls = classes.find(c => c.id === id);
    if (cls) openClassModal(cls, { role: 'admin' });
  }

  async function _delete(id, name) {
    const confirmed = await Modal.confirm(
      'Delete Class',
      `This will permanently remove <strong>"${name}"</strong> and all students and attendance records in it. This cannot be undone.`,
      'Delete Permanently',
      'btn-danger'
    );
    if (!confirmed) return;
    try {
      await window.apiService.classes.delete(id);
      Toast.success('Class Deleted', `"${name}" has been removed.`);
      allClasses = allClasses.filter(c => c.id !== id);
      renderTable({ role: 'admin' });
    } catch (err) {
      Toast.error('Delete Failed', err.message);
    }
  }

  window.ClassesPage = { render, _edit, _delete };
  return { render, _edit, _delete };
})();
