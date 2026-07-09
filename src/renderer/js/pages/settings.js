/**
 * Settings Page Controller
 * Application configuration for school info, WhatsApp API, fees, and backups.
 */
const SettingsPage = (() => {
  async function render(container, session) {
    const settings = await window.apiService.settings.getAll();
    const sMap = {};
    settings.forEach(s => { sMap[s.key] = s.value; });

    container.innerHTML = `
      <div class="view-header">
        <div class="view-header-title">
          <h2>Settings</h2>
          <p>Configure school information, WhatsApp gateway, and system preferences.</p>
        </div>
      </div>

      <!-- School Info -->
      <div class="card">
        <h3 style="font-size:14px;font-weight:700;color:var(--text-main);margin-bottom:20px;padding-bottom:12px;border-bottom:1px solid var(--border-color);">🏫 School Information</h3>
        <div class="form-grid form-grid-2">
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">School Name</label>
            <input type="text" class="form-input" id="set-school-name" value="${sMap['school_name'] || ''}" placeholder="Your school name" />
          </div>
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">Monthly Fee Amount (per student)</label>
            <input type="number" class="form-input" id="set-fee-amount" value="${sMap['monthly_fee_amount'] || 5000}" min="0" />
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="save-school-btn" style="margin-top:16px;">Save School Info</button>
      </div>

      <!-- WhatsApp Gateway -->
      <div class="card">
        <h3 style="font-size:14px;font-weight:700;color:var(--text-main);margin-bottom:20px;padding-bottom:12px;border-bottom:1px solid var(--border-color);">📱 WhatsApp Notification Gateway</h3>
        <div class="form-grid form-grid-2">
          <div class="form-field" style="grid-column:1/-1;">
            <label class="form-label">Mode</label>
            <select class="form-input" id="set-wa-mode">
              <option value="mock" ${sMap['whatsapp_mode'] === 'mock' ? 'selected' : ''}>Mock (Simulated — offline testing)</option>
              <option value="live" ${sMap['whatsapp_mode'] === 'live' ? 'selected' : ''}>Live (Real WhatsApp API)</option>
            </select>
          </div>
          <div class="form-field" style="grid-column:1/-1;" id="wa-live-settings" style="${sMap['whatsapp_mode'] === 'mock' ? 'display:none' : ''}">
            <label class="form-label">API Endpoint URL</label>
            <input type="text" class="form-input" id="set-wa-url" value="${sMap['whatsapp_api_url'] || ''}" placeholder="https://api.whatsapp-gateway.com/send" />
          </div>
          <div class="form-field" id="wa-live-token">
            <label class="form-label">API Token / Key</label>
            <input type="password" class="form-input" id="set-wa-token" value="${sMap['whatsapp_api_token'] || ''}" placeholder="Your API access token" />
          </div>
          <div class="form-field" id="wa-live-sender">
            <label class="form-label">Sender / Instance ID</label>
            <input type="text" class="form-input" id="set-wa-sender" value="${sMap['whatsapp_sender_id'] || ''}" placeholder="Instance ID or Sender ID" />
          </div>
        </div>
        <div id="wa-mock-info" style="${sMap['whatsapp_mode'] === 'live' ? 'display:none' : ''};margin-top:12px;padding:12px;background:var(--color-primary-light);border-radius:var(--radius-sm);font-size:12px;color:var(--color-primary);">
          📋 Mock mode simulates notifications without sending real messages. Switch to Live mode to send actual WhatsApp messages.
        </div>
        <button class="btn btn-primary btn-sm" id="save-wa-btn" style="margin-top:16px;">Save WhatsApp Settings</button>
      </div>

      <!-- Backup -->
      ${session.role === 'admin' ? `
      <div class="card">
        <h3 style="font-size:14px;font-weight:700;color:var(--text-main);margin-bottom:20px;padding-bottom:12px;border-bottom:1px solid var(--border-color);">💾 Database Backup</h3>
        <p style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;">Create a copy of your local database file to an external folder. It is recommended to backup regularly.</p>
        <div class="flex-group">
          <input type="text" class="form-input" id="backup-path-display" placeholder="No folder selected..." readonly style="flex:1;cursor:pointer;" />
          <button class="btn btn-outline btn-sm" id="pick-backup-dir-btn">Browse Folder</button>
          <button class="btn btn-primary btn-sm" id="execute-backup-btn">Create Backup</button>
        </div>
        <div id="backup-result" style="margin-top:12px;font-size:12px;"></div>
      </div>` : ''}
    `;

    // Mode toggle logic
    const modeSelector = document.getElementById('set-wa-mode');
    const liveSettings = document.getElementById('wa-live-settings');
    const liveToken = document.getElementById('wa-live-token');
    const liveSender = document.getElementById('wa-live-sender');
    const mockInfo = document.getElementById('wa-mock-info');

    function toggleWaMode() {
      const isLive = modeSelector?.value === 'live';
      if (liveSettings) liveSettings.style.display = isLive ? '' : 'none';
      if (liveToken) liveToken.style.display = isLive ? '' : 'none';
      if (liveSender) liveSender.style.display = isLive ? '' : 'none';
      if (mockInfo) mockInfo.style.display = isLive ? 'none' : '';
    }
    modeSelector?.addEventListener('change', toggleWaMode);
    toggleWaMode();

    // Save school info
    document.getElementById('save-school-btn')?.addEventListener('click', async () => {
      const name = document.getElementById('set-school-name')?.value.trim();
      const fee = document.getElementById('set-fee-amount')?.value;
      if (!name) { Toast.warning('Missing Field', 'School name is required.'); return; }

      const btn = document.getElementById('save-school-btn');
      btn.classList.add('btn-loading'); btn.disabled = true;
      try {
        await window.apiService.settings.set('school_name', name);
        await window.apiService.settings.set('monthly_fee_amount', fee);
        // Update visible school name in sidebar
        const sidebarName = document.getElementById('sidebar-school-name');
        if (sidebarName) sidebarName.textContent = name;
        Toast.success('Settings Saved', 'School info updated successfully.');
      } catch (err) {
        Toast.error('Save Failed', err.message);
      } finally {
        btn.classList.remove('btn-loading'); btn.disabled = false;
      }
    });

    // Save WhatsApp settings
    document.getElementById('save-wa-btn')?.addEventListener('click', async () => {
      const mode = document.getElementById('set-wa-mode')?.value;
      const url = document.getElementById('set-wa-url')?.value.trim();
      const token = document.getElementById('set-wa-token')?.value;
      const sender = document.getElementById('set-wa-sender')?.value.trim();

      const btn = document.getElementById('save-wa-btn');
      btn.classList.add('btn-loading'); btn.disabled = true;
      try {
        await window.apiService.settings.set('whatsapp_mode', mode);
        await window.apiService.settings.set('whatsapp_api_url', url);
        await window.apiService.settings.set('whatsapp_api_token', token);
        await window.apiService.settings.set('whatsapp_sender_id', sender);
        Toast.success('Settings Saved', `WhatsApp gateway set to ${mode === 'live' ? 'Live Mode ✅' : 'Mock Mode (Offline)'}.`);
      } catch (err) {
        Toast.error('Save Failed', err.message);
      } finally {
        btn.classList.remove('btn-loading'); btn.disabled = false;
      }
    });

    if (session.role === 'admin') {
      let backupDir = '';

      document.getElementById('pick-backup-dir-btn')?.addEventListener('click', async () => {
        const dir = await window.apiService.system.selectDirectory();
        if (dir) {
          backupDir = dir;
          document.getElementById('backup-path-display').value = dir;
        }
      });

      document.getElementById('backup-path-display')?.addEventListener('click', async () => {
        const dir = await window.apiService.system.selectDirectory();
        if (dir) {
          backupDir = dir;
          document.getElementById('backup-path-display').value = dir;
        }
      });

      document.getElementById('execute-backup-btn')?.addEventListener('click', async () => {
        if (!backupDir) { Toast.warning('No Folder', 'Select a destination folder first.'); return; }
        const btn = document.getElementById('execute-backup-btn');
        btn.classList.add('btn-loading'); btn.disabled = true;
        try {
          const result = await window.apiService.system.backupDatabase(backupDir);
          const resEl = document.getElementById('backup-result');
          if (result.success) {
            if (resEl) resEl.innerHTML = `<span style="color:var(--color-success);">✓ Backup created: ${result.path}</span>`;
            Toast.success('Backup Created', 'Database file backed up successfully.');
          } else {
            if (resEl) resEl.innerHTML = `<span style="color:var(--color-danger);">✗ Error: ${result.error}</span>`;
            Toast.error('Backup Failed', result.error);
          }
        } catch (err) {
          Toast.error('Backup Failed', err.message);
        } finally {
          btn.classList.remove('btn-loading'); btn.disabled = false;
        }
      });
    }
  }

  window.SettingsPage = { render };
  return { render };
})();
