/**
 * Messages Page Controller
 * Displays the message transmission log with search, type filter, and delivery status.
 */
const MessagesPage = (() => {
  async function render(container, session) {
    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Message Logs</h2>
          <p>Review all WhatsApp notification transmissions sent to parents.</p>
        </div>
      </div>

      <div class="card" style="padding:16px 20px;">
        <div class="flex-group" style="flex-wrap:wrap;gap:12px;">
          <div style="position:relative;flex:1;min-width:220px;max-width:360px;">
            <svg style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" class="form-input" id="msg-search" placeholder="Search by name, phone, or message..." style="padding-left:36px;" />
          </div>
          <select class="form-input" id="msg-type-filter" style="max-width:180px;">
            <option value="">All Types</option>
            <option value="Absentee">Absentee Alerts</option>
            <option value="Late Fee">Late Fee Alerts</option>
          </select>
        </div>
      </div>

      <div class="table-container">
        <div class="table-scroll">
          <table>
            <thead><tr>
              <th>Recipient</th>
              <th>Phone</th>
              <th>Type</th>
              <th>Message</th>
              <th>Status</th>
              <th>Timestamp</th>
            </tr></thead>
            <tbody id="msg-tbody">
              <tr><td colspan="6" class="text-center"><p style="padding:24px;" class="text-muted">Loading...</p></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('msg-search')?.addEventListener('input', debounce(loadMessages, 350));
    document.getElementById('msg-type-filter')?.addEventListener('change', loadMessages);

    await loadMessages();
  }

  async function loadMessages() {
    const search = document.getElementById('msg-search')?.value || '';
    const typeFilter = document.getElementById('msg-type-filter')?.value || '';
    const logs = await window.apiService.messageLogs.getAll(search, typeFilter);
    renderTable(logs);
  }

  function renderTable(logs) {
    const tbody = document.getElementById('msg-tbody');
    if (!tbody) return;

    if (logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">
        <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <div class="empty-state-title">No Messages Found</div>
        <div class="empty-state-desc">Messages sent to parents will appear here.</div>
      </div></td></tr>`;
      return;
    }

    tbody.innerHTML = logs.map(log => {
      const isDelivered = log.status === 'Delivered';
      const isAbsentee = log.type === 'Absentee';
      return `
        <tr>
          <td style="font-weight:500;color:var(--text-main);">${log.recipient_name}</td>
          <td style="font-size:12px;">${log.recipient_phone}</td>
          <td>
            <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;background:${isAbsentee ? 'var(--color-danger-light)' : 'var(--color-warning-light)'};color:${isAbsentee ? 'var(--color-danger)' : 'var(--color-warning)'};">
              ${log.type}
            </span>
          </td>
          <td style="max-width:300px;font-size:11px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${log.message}">${log.message}</td>
          <td>
            <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;background:${isDelivered ? 'var(--color-success-light)' : 'var(--color-danger-light)'};color:${isDelivered ? 'var(--color-success)' : 'var(--color-danger)'};">
              ${isDelivered ? '✓ Delivered' : '✗ Failed'}
            </span>
          </td>
          <td style="font-size:11px;color:var(--text-muted);">${log.timestamp}</td>
        </tr>
      `;
    }).join('');
  }

  function debounce(fn, ms) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  }

  window.MessagesPage = { render };
  return { render };
})();
