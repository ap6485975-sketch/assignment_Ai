/**
 * Fees Page Controller
 * Monthly fee ledger with paid/unpaid toggle, late-fee detection, and parent notification.
 */
const FeesPage = (() => {
  let allClasses = [];
  let allStudents = [];
  let feeMap = {};
  let currentMonth = new Date().toISOString().substring(0, 7);
  let selectedClassId = '';
  let feeAmount = 5000;

  async function render(container, session) {
    allClasses = await window.apiService.classes.getAll();
    const amountSetting = await window.apiService.settings.get('monthly_fee_amount');
    feeAmount = parseFloat(amountSetting) || 5000;

    const classOptions = allClasses.map(c =>
      `<option value="${c.id}" ${c.id == session.classId ? 'selected' : ''}>${c.name}</option>`
    ).join('');

    if (session.role === 'teacher' && session.classId) {
      selectedClassId = String(session.classId);
    } else if (allClasses.length > 0) {
      selectedClassId = selectedClassId || String(allClasses[0].id);
    }

    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Fees Ledger</h2>
          <p>Track monthly fee payments and identify outstanding defaulters.</p>
        </div>
        <div class="flex-group">
          <button class="btn btn-warning btn-sm" id="notify-latefee-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.99 12 19.79 19.79 0 0 1 1.92 3.3 2 2 0 0 1 3.9 1.17H7a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 8.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            Notify Late Defaulters
          </button>
        </div>
      </div>

      <div class="card" style="padding:16px 20px;">
        <div class="flex-group" style="flex-wrap:wrap;gap:12px;">
          ${session.role === 'admin' ? `<select class="form-input" id="fees-class-sel" style="max-width:260px;">
            <option value="">All Classes</option>
            ${classOptions}
          </select>` : `<div style="font-weight:600;color:var(--text-main);">${allClasses.find(c => c.id == session.classId)?.name || 'My Class'}</div>`}
          <input type="month" class="form-input" id="fees-month-sel" value="${currentMonth}" style="max-width:180px;" />
          <div style="flex:1;"></div>
          <div style="font-size:13px;color:var(--text-secondary);">Monthly Fee: <strong style="color:var(--text-main);">${feeAmount.toLocaleString()}</strong></div>
        </div>
      </div>

      <!-- Stats row -->
      <div class="metric-grid" id="fees-stats" style="grid-template-columns:repeat(3,1fr);"></div>

      <div class="table-container" id="fees-table-wrap">
        <div class="table-scroll">
          <table>
            <thead><tr><th>Roll No</th><th>Student</th><th>Class</th><th>Status</th><th>Payment Date</th><th>Action</th></tr></thead>
            <tbody id="fees-tbody">
              <tr><td colspan="6" class="text-center"><p style="padding:24px;" class="text-muted">Loading...</p></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    if (session.role === 'admin') {
      document.getElementById('fees-class-sel')?.addEventListener('change', async (e) => {
        selectedClassId = e.target.value;
        await loadFees(session);
      });
    }

    document.getElementById('fees-month-sel')?.addEventListener('change', async (e) => {
      currentMonth = e.target.value;
      await loadFees(session);
    });

    document.getElementById('notify-latefee-btn')?.addEventListener('click', notifyAllLate);

    await loadFees(session);
  }

  async function loadFees(session) {
    // Load students for selected class (or all)
    if (selectedClassId) {
      allStudents = await window.apiService.students.getByClass(parseInt(selectedClassId));
    } else {
      const classes = await window.apiService.classes.getAll();
      allStudents = [];
      for (const c of classes) {
        const s = await window.apiService.students.getByClass(c.id);
        allStudents.push(...s.map(st => ({ ...st, class_name: c.name })));
      }
    }

    const feesRaw = await window.apiService.fees.getByMonth(currentMonth);
    feeMap = {};
    feesRaw.forEach(f => { feeMap[f.student_id] = f; });

    // Stats
    const paidCount = allStudents.filter(s => feeMap[s.id]?.status === 'Paid').length;
    const unpaidCount = allStudents.length - paidCount;
    const paidAmount = paidCount * feeAmount;

    const statsEl = document.getElementById('fees-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="card metric-card">
          <div class="metric-card-header"><div class="metric-card-title">Total Students</div></div>
          <div class="metric-card-value">${allStudents.length}</div>
        </div>
        <div class="card metric-card">
          <div class="metric-card-header"><div class="metric-card-title" style="color:var(--color-success);">Paid</div></div>
          <div class="metric-card-value" style="color:var(--color-success);">${paidCount}</div>
          <div class="metric-card-desc">${paidAmount.toLocaleString()} collected</div>
        </div>
        <div class="card metric-card">
          <div class="metric-card-header"><div class="metric-card-title" style="color:var(--color-warning);">Unpaid</div></div>
          <div class="metric-card-value" style="color:var(--color-warning);">${unpaidCount}</div>
          <div class="metric-card-desc">${(unpaidCount * feeAmount).toLocaleString()} outstanding</div>
        </div>
      `;
    }

    renderFeeTable(session);
  }

  function renderFeeTable(session) {
    const tbody = document.getElementById('fees-tbody');
    if (!tbody) return;

    if (allStudents.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="empty-state-title">No Students Found</div><div class="empty-state-desc">Select a class to view fees.</div></div></td></tr>`;
      return;
    }

    tbody.innerHTML = allStudents.map(s => {
      const fee = feeMap[s.id];
      const status = fee?.status || 'Unpaid';
      const payDate = fee?.payment_date || '—';
      const isPaid = status === 'Paid';

      return `
      <tr>
        <td><code style="font-size:11px;">${s.roll_number}</code></td>
        <td style="font-weight:500;color:var(--text-main);">${s.name}</td>
        <td>${s.class_name || '—'}</td>
        <td>
          <span style="padding:4px 12px;border-radius:20px;font-size:11px;font-weight:600;background:${isPaid ? 'var(--color-success-light)' : 'var(--color-warning-light)'};color:${isPaid ? 'var(--color-success)' : 'var(--color-warning)'};">
            ${isPaid ? '✓ Paid' : '⚠ Unpaid'}
          </span>
        </td>
        <td style="font-size:12px;">${payDate}</td>
        <td>
          <button class="btn btn-sm ${isPaid ? 'btn-outline' : 'btn-success'}" onclick="window.FeesPage._toggleFee(${s.id}, '${s.name}', '${s.parent_phone}')">
            ${isPaid ? 'Mark Unpaid' : 'Mark Paid'}
          </button>
        </td>
      </tr>`;
    }).join('');
  }

  async function _toggleFee(studentId, studentName, parentPhone) {
    const fee = feeMap[studentId];
    const newStatus = (fee?.status === 'Paid') ? 'Unpaid' : 'Paid';
    const paymentDate = newStatus === 'Paid' ? new Date().toISOString().split('T')[0] : null;

    try {
      await window.apiService.fees.toggleStatus(studentId, currentMonth, newStatus, feeAmount, paymentDate);
      feeMap[studentId] = { ...fee, status: newStatus, payment_date: paymentDate };

      if (newStatus === 'Paid') {
        Toast.success('Fee Marked Paid', `${studentName}'s fee for ${currentMonth} recorded.`);
      } else {
        Toast.info('Fee Reverted', `${studentName}'s payment status cleared.`);
      }

      renderFeeTable({ role: 'admin' });
    } catch (err) {
      Toast.error('Toggle Failed', err.message);
    }
  }

  async function notifyAllLate() {
    const today = new Date();
    const dayOfMonth = today.getDate();
    const currentM = today.toISOString().substring(0, 7);
    const lateStudents = await window.apiService.fees.getLate(currentM, dayOfMonth);

    if (lateStudents.length === 0) {
      Toast.info('No Defaulters', 'No outstanding late fee cases found.');
      return;
    }

    const btn = document.getElementById('notify-latefee-btn');
    if (btn) { btn.classList.add('btn-loading'); btn.disabled = true; }

    let sent = 0;
    for (const f of lateStudents) {
      const msg = `Dear Parent, this is a reminder that the monthly fee of ${feeAmount} for ${f.month} is pending for your child ${f.student_name} (${f.class_name}). Kindly clear the dues at the earliest. — School Management`;
      await window.notifyParent(f.parent_phone, f.student_name, f.class_name, 'Late Fee', msg);
      sent++;
    }

    if (btn) { btn.classList.remove('btn-loading'); btn.disabled = false; }
    Toast.success('Notifications Sent', `${sent} parent(s) notified about outstanding fees.`);
  }

  window.FeesPage = { render, _toggleFee };
  return { render, _toggleFee };
})();
