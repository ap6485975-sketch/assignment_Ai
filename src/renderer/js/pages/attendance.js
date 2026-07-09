/**
 * Attendance Page Controller
 * Mark daily attendance per class with bulk-save transaction.
 */
const AttendancePage = (() => {
  let allClasses = [];
  let currentClassId = null;
  let currentDate = new Date().toISOString().split('T')[0];

  async function render(container, session) {
    allClasses = await window.apiService.classes.getAll();

    // For teachers, lock to their own class
    if (session.role === 'teacher' && session.classId) {
      currentClassId = session.classId;
    } else if (allClasses.length > 0) {
      currentClassId = currentClassId || allClasses[0].id;
    }

    const classOptions = allClasses.map(c =>
      `<option value="${c.id}" ${c.id == currentClassId ? 'selected' : ''}>${c.name}</option>`
    ).join('');

    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Attendance</h2>
          <p>Mark and review daily student attendance records.</p>
        </div>
        <button class="btn btn-success" id="save-attendance-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Save Attendance
        </button>
      </div>

      <div class="card" style="padding:16px 20px;">
        <div class="flex-group" style="flex-wrap:wrap;gap:12px;">
          ${session.role === 'admin' ? `<select class="form-input" id="attendance-class-sel" style="max-width:260px;">${classOptions}</select>` : `<div style="font-weight:600;color:var(--text-main);">${allClasses.find(c => c.id == currentClassId)?.name || 'My Class'}</div>`}
          <input type="date" class="form-input" id="attendance-date" value="${currentDate}" style="max-width:180px;" />
          <button class="btn btn-outline btn-sm" id="mark-all-present-btn">✅ Mark All Present</button>
          <button class="btn btn-outline btn-sm" id="mark-all-absent-btn">❌ Mark All Absent</button>
        </div>
      </div>

      <div id="attendance-table-wrap">
        <div class="card"><p class="text-muted text-center" style="padding:32px;">Select a class to load students...</p></div>
      </div>
    `;

    if (session.role === 'admin') {
      document.getElementById('attendance-class-sel')?.addEventListener('change', async (e) => {
        currentClassId = parseInt(e.target.value);
        await loadAttendance();
      });
    }

    document.getElementById('attendance-date')?.addEventListener('change', async (e) => {
      currentDate = e.target.value;
      await loadAttendance();
    });

    document.getElementById('mark-all-present-btn')?.addEventListener('click', () => markAll('Present'));
    document.getElementById('mark-all-absent-btn')?.addEventListener('click', () => markAll('Absent'));

    document.getElementById('save-attendance-btn')?.addEventListener('click', saveAttendance);

    if (currentClassId) await loadAttendance();
  }

  async function loadAttendance() {
    const wrap = document.getElementById('attendance-table-wrap');
    if (!wrap) return;
    wrap.innerHTML = `<div class="card"><p class="text-muted text-center" style="padding:24px;">Loading students...</p></div>`;

    const [students, existing] = await Promise.all([
      window.apiService.students.getByClass(currentClassId),
      window.apiService.attendance.getByClassAndDate(currentClassId, currentDate)
    ]);

    const existingMap = {};
    existing.forEach(r => { existingMap[r.student_id] = r.status; });

    if (students.length === 0) {
      wrap.innerHTML = `<div class="card"><div class="empty-state">
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
        <div class="empty-state-title">No Students in Class</div>
        <div class="empty-state-desc">Add students to this class first.</div>
      </div></div>`;
      return;
    }

    const presentCount = students.filter(s => (existingMap[s.id] || 'Present') === 'Present').length;

    wrap.innerHTML = `
      <div class="table-container">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--border-color);">
          <div style="font-size:12px;color:var(--text-muted);">${students.length} students — <span style="color:var(--color-success);font-weight:600;">${presentCount} present</span> · <span style="color:var(--color-danger);font-weight:600;">${students.length - presentCount} absent</span></div>
        </div>
        <div class="table-scroll">
          <table id="attendance-table">
            <thead><tr>
              <th>Roll No</th>
              <th>Student Name</th>
              <th style="text-align:center;">Present</th>
              <th style="text-align:center;">Absent</th>
            </tr></thead>
            <tbody>
              ${students.map(s => {
                const status = existingMap[s.id] || 'Present';
                return `
                <tr id="att-row-${s.id}" class="${status === 'Absent' ? 'row-highlight' : ''}">
                  <td><code style="font-size:11px;">${s.roll_number}</code></td>
                  <td style="font-weight:500;color:var(--text-main);">${s.name}</td>
                  <td style="text-align:center;">
                    <input type="radio" name="att-${s.id}" id="att-p-${s.id}" value="Present" ${status === 'Present' ? 'checked' : ''} style="cursor:pointer;width:16px;height:16px;" />
                  </td>
                  <td style="text-align:center;">
                    <input type="radio" name="att-${s.id}" id="att-a-${s.id}" value="Absent" ${status === 'Absent' ? 'checked' : ''} style="cursor:pointer;width:16px;height:16px;" />
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    // Live row highlight on change
    students.forEach(s => {
      ['att-p-' + s.id, 'att-a-' + s.id].forEach(id => {
        document.getElementById(id)?.addEventListener('change', () => {
          const row = document.getElementById(`att-row-${s.id}`);
          const isAbsent = document.getElementById(`att-a-${s.id}`)?.checked;
          if (row) row.className = isAbsent ? 'row-highlight' : '';
        });
      });
    });
  }

  function markAll(status) {
    const table = document.getElementById('attendance-table');
    if (!table) return;
    const radios = table.querySelectorAll(`input[value="${status}"]`);
    radios.forEach(r => { r.checked = true; r.dispatchEvent(new Event('change')); });
  }

  async function saveAttendance() {
    const table = document.getElementById('attendance-table');
    if (!table) { Toast.warning('No Data', 'Load a class first.'); return; }

    const rows = table.querySelectorAll('tbody tr');
    const records = [];

    rows.forEach(row => {
      const id = row.id.replace('att-row-', '');
      const absentRadio = document.getElementById(`att-a-${id}`);
      const status = absentRadio?.checked ? 'Absent' : 'Present';
      records.push({ studentId: parseInt(id), status });
    });

    const btn = document.getElementById('save-attendance-btn');
    if (btn) { btn.classList.add('btn-loading'); btn.disabled = true; }

    try {
      await window.apiService.attendance.save(records, currentDate);
      Toast.success('Attendance Saved', `${records.length} records saved for ${currentDate}.`);
    } catch (err) {
      Toast.error('Save Failed', err.message);
    } finally {
      if (btn) { btn.classList.remove('btn-loading'); btn.disabled = false; }
    }
  }

  window.AttendancePage = { render };
  return { render };
})();
