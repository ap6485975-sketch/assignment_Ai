/**
 * Dashboard Page Controller
 * Loads and renders the admin/teacher dashboard with metrics, charts, and recent activity.
 */
const DashboardPage = (() => {

  /**
   * Renders the dashboard view.
   * @param {HTMLElement} container - The main viewport element.
   * @param {Object} session - Current session object {role, classId, name}.
   */
  async function render(container, session) {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const currentMonth = todayStr.substring(0, 7);
    const dayOfMonth = today.getDate();

    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Dashboard</h2>
          <p>Welcome back, ${session.name}. Here's what's happening today.</p>
        </div>
        <div class="flex-group">
          <span style="font-size:12px;color:var(--text-muted);">${today.toLocaleDateString('en-US', {weekday:'long',year:'numeric',month:'long',day:'numeric'})}</span>
        </div>
      </div>

      <!-- Metrics -->
      <div class="metric-grid" id="metrics-grid">
        ${skeletonMetrics(4)}
      </div>

      <!-- Charts Row -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;" id="charts-row">
        <div class="card">
          <div style="font-size:13px;font-weight:600;color:var(--text-main);margin-bottom:16px;">Today's Attendance</div>
          <div id="attendance-donut"></div>
        </div>
        <div class="card">
          <div style="font-size:13px;font-weight:600;color:var(--text-main);margin-bottom:16px;">Fee Collection — ${currentMonth}</div>
          <div id="fee-donut"></div>
        </div>
      </div>

      <!-- Recent activity + absentees -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;" id="lower-row">
        <div class="card">
          <div style="font-size:13px;font-weight:600;color:var(--text-main);margin-bottom:16px;">Today's Absentees</div>
          <div class="table-scroll small-table">
            <table id="absentees-table">
              <thead><tr><th>Student</th><th>Class</th><th>Action</th></tr></thead>
              <tbody id="absentees-body">
                <tr><td colspan="3" class="text-center text-muted" style="padding:20px;">Loading...</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div style="font-size:13px;font-weight:600;color:var(--text-main);margin-bottom:16px;">Late Fee Defaulters</div>
          <div class="table-scroll small-table">
            <table>
              <thead><tr><th>Student</th><th>Month</th><th>Action</th></tr></thead>
              <tbody id="latefee-body">
                <tr><td colspan="3" class="text-center text-muted" style="padding:20px;">Loading...</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    // Load data in parallel
    const classId = session.role === 'teacher' ? session.classId : null;

    const [classes, students, absentees, lateFees] = await Promise.all([
      window.apiService.classes.getAll(),
      window.apiService.students.getByClass ? [] : window.apiService.students.count(),
      window.apiService.attendance.getAbsentees(todayStr, classId),
      session.role === 'admin' ? window.apiService.fees.getLate(currentMonth, dayOfMonth) : Promise.resolve([])
    ]);

    const totalStudents = await window.apiService.students.count();
    const totalClasses = classes.length;
    const absentCount = absentees.length;
    const presentCount = Math.max(0, totalStudents - absentCount);

    // --- Metrics ---
    const metricsGrid = document.getElementById('metrics-grid');
    metricsGrid.innerHTML = `
      ${metricCard('Total Students', totalStudents, 'var(--color-primary)', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`, 'All enrolled students')}
      ${metricCard('Total Classes', totalClasses, 'var(--color-secondary)', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`, 'Active class divisions')}
      ${metricCard('Today\'s Absentees', absentCount, 'var(--color-danger)', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`, 'Absent students today', 'var(--color-danger-light)')}
      ${metricCard('Late Fee Cases', lateFees.length, 'var(--color-warning)', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`, 'Unpaid after 10th', 'var(--color-warning-light)')}
    `;

    // --- Charts ---
    const attDonut = document.getElementById('attendance-donut');
    Chart.renderDonut(attDonut, [
      { label: 'Present', value: presentCount, color: 'var(--color-success)' },
      { label: 'Absent', value: absentCount, color: 'var(--color-danger)' }
    ], totalStudents);

    // Fee donut
    const feeData = await window.apiService.fees.getByMonth(currentMonth);
    const paidCount = feeData.filter(f => f.status === 'Paid').length;
    const unpaidCount = feeData.filter(f => f.status === 'Unpaid').length;
    const feeDonut = document.getElementById('fee-donut');
    Chart.renderDonut(feeDonut, [
      { label: 'Paid', value: paidCount, color: 'var(--color-success)' },
      { label: 'Unpaid', value: unpaidCount, color: 'var(--color-warning)' }
    ], paidCount + unpaidCount);

    // --- Absentees table ---
    const absenteesBody = document.getElementById('absentees-body');
    if (absentees.length === 0) {
      absenteesBody.innerHTML = `<tr><td colspan="3"><div class="empty-state"><div style="font-size:24px;">✅</div><div class="empty-state-title">Full Attendance!</div><div class="empty-state-desc">No absences recorded today.</div></div></td></tr>`;
    } else {
      absenteesBody.innerHTML = absentees.map(a => `
        <tr>
          <td><div style="font-weight:500;color:var(--text-main);">${a.student_name}</div><div style="font-size:11px;color:var(--text-muted);">${a.parent_phone}</div></td>
          <td>${a.class_name}</td>
          <td><button class="btn btn-sm btn-warning" onclick="window.notifyParent('${a.parent_phone}', '${a.student_name}', '${a.class_name}', 'Absentee')">Notify</button></td>
        </tr>
      `).join('');
    }

    // Notify-all button
    if (absentees.length > 0) {
      const header = container.querySelector('.view-header .flex-group');
      header.innerHTML = `
        <button class="btn btn-warning btn-sm" id="notify-all-absentees-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.99 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.9 1.17H7a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 8.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          Notify All Absent Parents
        </button>
      `;
      document.getElementById('notify-all-absentees-btn')?.addEventListener('click', async () => {
        const btn = document.getElementById('notify-all-absentees-btn');
        btn.classList.add('btn-loading');
        btn.disabled = true;
        for (const a of absentees) {
          await window.notifyParent(a.parent_phone, a.student_name, a.class_name, 'Absentee');
        }
        btn.classList.remove('btn-loading');
        btn.disabled = false;
        Toast.success('Notifications Sent', `${absentees.length} parent(s) notified.`);
      });
    }

    // --- Late Fees table ---
    const lateFeeBody = document.getElementById('latefee-body');
    if (lateFees.length === 0) {
      lateFeeBody.innerHTML = `<tr><td colspan="3"><div class="empty-state"><div style="font-size:24px;">💰</div><div class="empty-state-title">All fees cleared!</div><div class="empty-state-desc">No outstanding fee defaulters.</div></div></td></tr>`;
    } else {
      lateFeeBody.innerHTML = lateFees.map(f => `
        <tr>
          <td><div style="font-weight:500;color:var(--text-main);">${f.student_name}</div><div style="font-size:11px;color:var(--text-muted);">${f.parent_phone}</div></td>
          <td><span style="font-size:11px;">${f.month}</span></td>
          <td><button class="btn btn-sm btn-warning" onclick="window.notifyParent('${f.parent_phone}', '${f.student_name}', '${f.class_name}', 'Late Fee')">Notify</button></td>
        </tr>
      `).join('');
    }
  }

  function metricCard(title, value, color, iconSvg, desc = '', bgLight = 'var(--color-primary-light)') {
    return `
      <div class="card metric-card">
        <div class="metric-card-header">
          <div class="metric-card-title">${title}</div>
          <div class="metric-card-icon" style="color:${color};background:${bgLight};">${iconSvg}</div>
        </div>
        <div class="metric-card-value" style="color:${color};">${value}</div>
        <div class="metric-card-desc">${desc}</div>
      </div>
    `;
  }

  function skeletonMetrics(n) {
    return Array.from({length: n}).map(() => `
      <div class="card metric-card">
        <div class="skeleton skeleton-title" style="margin-bottom:12px;"></div>
        <div class="skeleton" style="height:32px;width:60%;margin-bottom:8px;"></div>
        <div class="skeleton skeleton-text" style="width:80%;"></div>
      </div>
    `).join('');
  }

  return { render };
})();

window.DashboardPage = DashboardPage;
